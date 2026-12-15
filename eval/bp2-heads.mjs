// Pure helpers for the banana and papaya heads (OpenSpec change
// add-banana-papaya-heads, task 3.2). No file access, so eval/bp2-fit-check.mjs
// can run them on toy inputs. Rules: config/crop-promotion.json selection.
//
// Rows are {x: features, y: 1 healthy / 0 damaged, source}.
import {auc} from './stats.mjs';

const sigmoid = z => (z >= 0 ? 1 / (1 + Math.exp(-z)) : Math.exp(z) / (1 + Math.exp(z)));
const logLoss = (z, y) => Math.max(z, 0) - z * y + Math.log1p(Math.exp(-Math.abs(z)));
function dot(a, b) { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; }

/**
 * Training weights, scaled to mean 1. perPhoto: all equal. perSource: each
 * source present in `rows` gets the same total weight, shared equally by its
 * photos (so a fold that removes a source re-shares the weight over the rest).
 */
export function sampleWeights(rows, weighting) {
  if (weighting === 'perPhoto') return rows.map(() => 1);
  if (weighting !== 'perSource') throw new Error('unknown weighting ' + weighting);
  const n = new Map();
  for (const r of rows) n.set(r.source, (n.get(r.source) ?? 0) + 1);
  return rows.map(r => rows.length / n.size / n.get(r.source));
}

/**
 * Weighted L2 logistic regression. Features are standardised with the training
 * mean and spread; loss = sum(wt * log-loss) / n + l2/2 * |w|^2 (bias not
 * penalised); L-BFGS from zero, so the result is the same on every run. Same
 * method as eval/trained-layer.mjs fitLogistic, plus sample weights. Returns
 * weights on the raw features: logit(x) = w.x + b.
 */
export function fitWeightedLogistic(X, y, wt, {l2, maxSteps = 1000, tol = 1e-6}) {
  const n = X.length, d = X[0].length, D = d + 1;
  const mu = new Float64Array(d), sd = new Float64Array(d);
  for (const x of X) for (let j = 0; j < d; j++) mu[j] += x[j] / n;
  for (const x of X) for (let j = 0; j < d; j++) sd[j] += (x[j] - mu[j]) ** 2 / n;
  // A constant column can get a rounding-sized spread (~1e-16); treat it as constant.
  for (let j = 0; j < d; j++) sd[j] = Math.sqrt(sd[j]) > 1e-9 ? Math.sqrt(sd[j]) : 1;
  const Z = new Float64Array(n * D);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < d; j++) Z[i * D + j] = (X[i][j] - mu[j]) / sd[j];
    Z[i * D + d] = 1;
  }
  const zs = new Float64Array(n), r = new Float64Array(n);
  const lossGrad = (w, grad) => {
    let f = 0;
    for (let i = 0; i < n; i++) {
      let s = 0; const o = i * D;
      for (let j = 0; j < D; j++) s += Z[o + j] * w[j];
      zs[i] = s;
      f += wt[i] * logLoss(s, y[i]);
      r[i] = wt[i] * (sigmoid(s) - y[i]) / n;
    }
    f /= n;
    grad.fill(0);
    for (let i = 0; i < n; i++) { const ri = r[i], o = i * D; for (let j = 0; j < D; j++) grad[j] += Z[o + j] * ri; }
    for (let j = 0; j < d; j++) { f += (l2 / 2) * w[j] * w[j]; grad[j] += l2 * w[j]; }
    return f;
  };
  const M = 10, S = [], Y = [], RHO = [];
  let w = new Float64Array(D), g = new Float64Array(D), f = lossGrad(w, g);
  const dir = new Float64Array(D), alpha = new Float64Array(M);
  let steps = 0;
  for (; steps < maxSteps && Math.sqrt(dot(g, g)) >= tol; steps++) {
    for (let j = 0; j < D; j++) dir[j] = -g[j];
    for (let m = S.length - 1; m >= 0; m--) { alpha[m] = RHO[m] * dot(S[m], dir); for (let j = 0; j < D; j++) dir[j] -= alpha[m] * Y[m][j]; }
    const gamma = S.length ? dot(S.at(-1), Y.at(-1)) / dot(Y.at(-1), Y.at(-1)) : 1 / Math.sqrt(dot(g, g));
    for (let j = 0; j < D; j++) dir[j] *= gamma;
    for (let m = 0; m < S.length; m++) { const beta = RHO[m] * dot(Y[m], dir); for (let j = 0; j < D; j++) dir[j] += S[m][j] * (alpha[m] - beta); }
    const slope = dot(g, dir);
    let t = 1, wNew, gNew = new Float64Array(D), fNew;
    for (let k = 0; k < 30; k++, t /= 2) {
      wNew = w.map((v, j) => v + t * dir[j]);
      fNew = lossGrad(wNew, gNew);
      if (fNew <= f + 1e-4 * t * slope) break;
    }
    const s = wNew.map((v, j) => v - w[j]), yy = gNew.map((v, j) => v - g[j]), sy = dot(s, yy);
    if (sy > 1e-12) { S.push(s), Y.push(yy), RHO.push(1 / sy); if (S.length > M) S.shift(), Y.shift(), RHO.shift(); }
    const done = f - fNew < 1e-14 * Math.max(1, Math.abs(f));
    w = wNew, g = gNew, f = fNew;
    if (done) break;
  }
  const wf = new Array(d);
  let b = w[d];
  for (let j = 0; j < d; j++) { wf[j] = w[j] / sd[j]; b -= (w[j] * mu[j]) / sd[j]; }
  return {w: wf, b, steps, gradNorm: Math.sqrt(dot(g, g))};
}

export const logit = (h, x) => dot(h.w, x) + h.b;

/** Brier (mean over photos) and AUC of logits z against labels y, at temperature t. */
export function scoreFold(z, y, t = 1) {
  const p = z.map(v => sigmoid(v / t));
  return {
    n: y.length, healthy: y.filter(v => v === 1).length, damaged: y.filter(v => v === 0).length,
    brier: p.reduce((s, v, i) => s + (v - y[i]) ** 2, 0) / y.length,
    auc: auc(p.filter((_, i) => y[i] === 1), p.filter((_, i) => y[i] === 0)),
  };
}

/**
 * Leave-one-source-out over the grid. Returns one cell per (l2, weighting) with
 * each held-out source's Brier/AUC and out-of-fold logits.
 */
export function leaveOneSourceOut(rows, {l2: l2s, weighting: weightings}, fit = fitWeightedLogistic) {
  const sources = [...new Set(rows.map(r => r.source))];
  const cells = [];
  for (const l2 of l2s) for (const weighting of weightings) {
    const folds = {};
    for (const s of sources) {
      const train = rows.filter(r => r.source !== s), test = rows.filter(r => r.source === s);
      const h = fit(train.map(r => r.x), train.map(r => r.y), sampleWeights(train, weighting), {l2});
      const z = test.map(r => logit(h, r.x));
      folds[s] = {...scoreFold(z, test.map(r => r.y)), steps: h.steps, gradNorm: h.gradNorm, oof: z};
    }
    cells.push({l2, weighting, folds});
  }
  return cells;
}

/** Worst held-out Brier over the deciding folds, and the pooled (per-photo) Brier over them. */
export function summarise(cell, deciding) {
  const f = deciding.map(s => cell.folds[s]);
  return {maxBrier: Math.max(...f.map(x => x.brier)), pooledBrier: f.reduce((s, x) => s + x.brier * x.n, 0) / f.reduce((s, x) => s + x.n, 0)};
}

/** Index of the cell with the lowest worst-source Brier (minimax); ties keep grid order. */
export function chooseMinimax(cells, deciding) {
  let best = 0;
  cells.forEach((c, i) => { if (summarise(c, deciding).maxBrier < summarise(cells[best], deciding).maxBrier) best = i; });
  return best;
}

/** Index of the cell with the lowest pooled Brier: the rule this change replaces, for comparison only. */
export function choosePooled(cells, deciding) {
  let best = 0;
  cells.forEach((c, i) => { if (summarise(c, deciding).pooledBrier < summarise(cells[best], deciding).pooledBrier) best = i; });
  return best;
}

/**
 * Temperature t > 0 minimising mean log-loss of sigmoid(z / t). The loss is
 * convex in a = 1/t, so bisect its derivative over a in [0.001, 100].
 */
export function fitTemperature(z, y) {
  const grad = a => z.reduce((s, v, i) => s + (sigmoid(a * v) - y[i]) * v, 0);
  let lo = 1e-3, hi = 100;
  if (grad(lo) >= 0) return 1 / lo;
  if (grad(hi) <= 0) return 1 / hi;
  for (let i = 0; i < 100; i++) { const m = (lo + hi) / 2; if (grad(m) < 0) lo = m; else hi = m; }
  return 2 / (lo + hi);
}
