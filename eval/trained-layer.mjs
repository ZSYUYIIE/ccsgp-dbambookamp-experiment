// Trained layer (OpenSpec change evaluate-trained-layer): a small classifier
// fitted on cached image embeddings, measured for information only. Pure
// functions, no file access and no model code, so they can be checked on toy
// inputs like eval/stats.mjs:
//   node -e "import('./eval/trained-layer.mjs').then(t => console.log(t.contiguousFolds([{cls:'a',block:0},{cls:'a',block:1}], 2)))"
//
// Items are { cls, block }: the RoCoLe class and the 20-row block within it.
// Labels are 1 = healthy, 0 = damaged. Scores are higher = more likely healthy.

const blockKey = (cls, block) => `${cls}/${block}`;

/**
 * Fold index per item. Within each class the blocks are sorted and split in
 * order into `folds` contiguous groups, so long runs of neighbouring rows stay
 * on one side.
 */
export function contiguousFolds(items, folds) {
  const blocksBy = new Map();
  for (const it of items) {
    if (!blocksBy.has(it.cls)) blocksBy.set(it.cls, new Set());
    blocksBy.get(it.cls).add(it.block);
  }
  const foldOfBlock = new Map();
  for (const [cls, set] of blocksBy) {
    const blocks = [...set].sort((a, b) => a - b);
    blocks.forEach((b, i) => foldOfBlock.set(blockKey(cls, b), Math.floor((i * folds) / blocks.length)));
  }
  return items.map((it) => foldOfBlock.get(blockKey(it.cls, it.block)));
}

/**
 * Indices (from `pool`) a layer may be fitted on when `testFold` is scored:
 * not in the test fold, and not within `buffer` blocks of a test block in the
 * same class.
 */
export function trainingIndices(items, foldOf, testFold, buffer, pool) {
  const banned = new Set();
  items.forEach((it, i) => {
    if (foldOf[i] !== testFold) return;
    for (let k = -buffer; k <= buffer; k++) banned.add(blockKey(it.cls, it.block + k));
  });
  return pool.filter((i) => foldOf[i] !== testFold && !banned.has(blockKey(items[i].cls, items[i].block)));
}

function dot(a, b) {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
}
const sigmoid = (z) => (z >= 0 ? 1 / (1 + Math.exp(-z)) : Math.exp(z) / (1 + Math.exp(z)));

/**
 * L2-regularised logistic regression. Features are standardised with the
 * training mean and spread; loss = mean log-loss + lambda/2 * |w|^2 (bias not
 * penalised); L-BFGS from zero weights until the gradient is below `tol`,
 * so the result is the same on every run (the loss is convex, so this is its
 * single minimum). Returns weights with the standardisation folded in:
 * score(x) = w·x + b, P(healthy) = sigmoid(score).
 */
export function fitLogistic(X, y, { lambda = 0.01, maxSteps = 500, tol = 1e-6 } = {}) {
  const n = X.length, d = X[0].length;
  const mu = new Float64Array(d), sd = new Float64Array(d);
  for (const x of X) for (let j = 0; j < d; j++) mu[j] += x[j] / n;
  for (const x of X) for (let j = 0; j < d; j++) sd[j] += (x[j] - mu[j]) ** 2 / n;
  for (let j = 0; j < d; j++) sd[j] = Math.sqrt(sd[j]) || 1;
  // Standardised rows plus a constant 1 for the bias, in one flat array.
  const D = d + 1;
  const Z = new Float64Array(n * D);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < d; j++) Z[i * D + j] = (X[i][j] - mu[j]) / sd[j];
    Z[i * D + d] = 1;
  }
  const Zv = (v, out) => {
    for (let i = 0; i < n; i++) {
      let s = 0;
      const o = i * D;
      for (let j = 0; j < D; j++) s += Z[o + j] * v[j];
      out[i] = s;
    }
  };
  const Ztr = (r, out) => {
    out.fill(0);
    for (let i = 0; i < n; i++) {
      const ri = r[i];
      if (ri === 0) continue;
      const o = i * D;
      for (let j = 0; j < D; j++) out[j] += Z[o + j] * ri;
    }
  };
  // Loss and gradient at w.
  const zs = new Float64Array(n), r = new Float64Array(n);
  const lossGrad = (w, grad) => {
    Zv(w, zs);
    let f = 0;
    for (let i = 0; i < n; i++) {
      const z = zs[i];
      f += Math.max(z, 0) + Math.log1p(Math.exp(-Math.abs(z))) - y[i] * z;
      r[i] = (sigmoid(z) - y[i]) / n;
    }
    f /= n;
    Ztr(r, grad);
    for (let j = 0; j < d; j++) {
      f += (lambda / 2) * w[j] * w[j];
      grad[j] += lambda * w[j];
    }
    return f;
  };
  // L-BFGS (10 pairs) with a backtracking line search, from zero weights.
  const M = 10;
  const S = [], Y = [], RHO = [];
  let w = new Float64Array(D), g = new Float64Array(D);
  let f = lossGrad(w, g);
  const dir = new Float64Array(D), alpha = new Float64Array(M);
  let steps = 0;
  for (; steps < maxSteps && Math.sqrt(dot(g, g)) >= tol; steps++) {
    // Two-loop recursion: dir = -H g.
    for (let j = 0; j < D; j++) dir[j] = -g[j];
    for (let m = S.length - 1; m >= 0; m--) {
      alpha[m] = RHO[m] * dot(S[m], dir);
      for (let j = 0; j < D; j++) dir[j] -= alpha[m] * Y[m][j];
    }
    const gamma = S.length ? dot(S.at(-1), Y.at(-1)) / dot(Y.at(-1), Y.at(-1)) : 1 / Math.sqrt(dot(g, g));
    for (let j = 0; j < D; j++) dir[j] *= gamma;
    for (let m = 0; m < S.length; m++) {
      const beta = RHO[m] * dot(Y[m], dir);
      for (let j = 0; j < D; j++) dir[j] += S[m][j] * (alpha[m] - beta);
    }
    const slope = dot(g, dir);
    let t = 1, wNew, gNew = new Float64Array(D), fNew;
    for (let k = 0; k < 30; k++, t /= 2) {
      wNew = w.map((v, j) => v + t * dir[j]);
      fNew = lossGrad(wNew, gNew);
      if (fNew <= f + 1e-4 * t * slope) break;
    }
    const s = wNew.map((v, j) => v - w[j]), yy = gNew.map((v, j) => v - g[j]);
    const sy = dot(s, yy);
    if (sy > 1e-12) {
      S.push(s), Y.push(yy), RHO.push(1 / sy);
      if (S.length > M) S.shift(), Y.shift(), RHO.shift();
    }
    if (f - fNew < 1e-14 * Math.max(1, Math.abs(f))) {
      w = wNew, g = gNew, f = fNew;
      break;
    }
    w = wNew, g = gNew, f = fNew;
  }
  const wf = new Float64Array(d);
  let b = w[d];
  for (let j = 0; j < d; j++) {
    wf[j] = w[j] / sd[j];
    b -= (w[j] * mu[j]) / sd[j];
  }
  return { w: wf, b, steps };
}

/** Score function of a fitted logistic layer (higher = more likely healthy). */
export const logisticScorer = ({ w, b }) => (x) => dot(w, x) + b;

/**
 * Baseline with no fitting beyond averaging: cosine to the average healthy
 * training embedding minus cosine to the average damaged one.
 */
export function fitCentroid(X, y) {
  const d = X[0].length;
  const mean = (label) => {
    const m = new Float64Array(d);
    for (let i = 0; i < X.length; i++) if (y[i] === label) for (let j = 0; j < d; j++) m[j] += X[i][j];
    const norm = Math.sqrt(dot(m, m)) || 1;
    return m.map((v) => v / norm);
  };
  return { healthy: mean(1), damaged: mean(0) };
}
export const centroidScorer = ({ healthy, damaged }) => (x) => {
  const nx = Math.sqrt(dot(x, x)) || 1;
  return (dot(x, healthy) - dot(x, damaged)) / nx;
};

/**
 * "Can't tell" cut-offs from scores of training photos:
 * tH = lowest cut-off that calls at most `damagedCalledHealthy` of the damaged
 *      photos healthy (score >= tH);
 * tD = highest cut-off that calls at most `healthyCalledDamaged` of the
 *      healthy photos damaged (score <= tD).
 * Each cut-off sits halfway between two distinct scores.
 */
export function chooseCutoffs(scores, labels, { damagedCalledHealthy, healthyCalledDamaged }) {
  const dmg = scores.filter((_, i) => labels[i] === 0).sort((a, b) => b - a);
  const hl = scores.filter((_, i) => labels[i] === 1).sort((a, b) => a - b);
  const k = Math.floor(damagedCalledHealthy * dmg.length);
  const m = Math.floor(healthyCalledDamaged * hl.length);
  // First value strictly beyond list[idx] in the list's own order.
  const between = (list, idx, dir) => {
    if (idx >= list.length) return list[list.length - 1] - dir * 1e-9;
    let j = idx - 1;
    while (j >= 0 && list[j] === list[idx]) j--;
    return j >= 0 ? (list[j] + list[idx]) / 2 : list[idx] + dir * 1e-9;
  };
  return { tH: between(dmg, k, 1), tD: between(hl, m, -1) };
}

export function verdictFor(score, { tH, tD }) {
  if (score >= tH) return 'healthy';
  if (score <= tD) return 'stressed';
  return 'unsure';
}

/**
 * Block cross-validation. For each fold g: fit on the training indices of g
 * (other folds minus the buffer); choose cut-offs from inner cross-validation
 * on those training indices only (each other fold in turn, with the same
 * buffer); refit on all training indices; score fold g.
 *
 * X: embeddings, y: labels, items: { cls, block }.
 * method: 'logistic' | 'centroid'.
 * Returns per-item held-out score and verdict, and per-fold cut-offs.
 */
export function crossValidate(X, y, items, { method, folds, bufferBlocks, lambda, maxSteps, cutoffTargets }) {
  const fit = (idx) => {
    const Xs = idx.map((i) => X[i]), ys = idx.map((i) => y[i]);
    return method === 'logistic' ? logisticScorer(fitLogistic(Xs, ys, { lambda, maxSteps })) : centroidScorer(fitCentroid(Xs, ys));
  };
  const foldOf = contiguousFolds(items, folds);
  const all = items.map((_, i) => i);
  const score = new Array(items.length).fill(null);
  const verdict = new Array(items.length).fill(null);
  const perFold = [];
  for (let g = 0; g < folds; g++) {
    const test = all.filter((i) => foldOf[i] === g);
    if (!test.length) continue;
    const train = trainingIndices(items, foldOf, g, bufferBlocks, all);
    // Inner cross-validation on the training indices only.
    const inner = new Map();
    for (let h = 0; h < folds; h++) {
      if (h === g) continue;
      const innerTest = train.filter((i) => foldOf[i] === h);
      if (!innerTest.length) continue;
      const scorer = fit(trainingIndices(items, foldOf, h, bufferBlocks, train));
      for (const i of innerTest) inner.set(i, scorer(X[i]));
    }
    const innerIdx = [...inner.keys()];
    const cut = chooseCutoffs(innerIdx.map((i) => inner.get(i)), innerIdx.map((i) => y[i]), cutoffTargets);
    const scorer = fit(train);
    for (const i of test) {
      score[i] = scorer(X[i]);
      verdict[i] = verdictFor(score[i], cut);
    }
    perFold.push({ fold: g, nTrain: train.length, nTest: test.length, ...cut });
  }
  return { score, verdict, perFold, foldOf };
}

