// Small pure statistics helpers for the evaluation scripts (OpenSpec changes
// evaluate-coffee-accuracy and decide-coffee-model). No model code and no file
// access, so they can be checked by hand on toy inputs:
//   node -e "import('./eval/stats.mjs').then(s => console.log(s.auc([2, 3], [1])))"

// AUC (Mann-Whitney): chance that a random positive scores higher than a
// random negative. Ties count half. 0.5 = guessing, 1.0 = perfect.
export function auc(pos, neg) {
  if (!pos.length || !neg.length) return null;
  const all = [...pos.map((v) => [v, 1]), ...neg.map((v) => [v, 0])].sort((a, b) => a[0] - b[0]);
  let rankSum = 0;
  for (let i = 0; i < all.length; ) {
    let j = i;
    while (j < all.length && all[j][0] === all[i][0]) j++;
    const avgRank = (i + 1 + j) / 2;
    for (let t = i; t < j; t++) if (all[t][1]) rankSum += avgRank;
    i = j;
  }
  return (rankSum - (pos.length * (pos.length + 1)) / 2) / (pos.length * neg.length);
}

// Small seeded random number generator (mulberry32), so bootstrap ranges are
// the same on every run with the same seed.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Paired, stratified block bootstrap. Returns `resamples` lists of item
 * indices. Within each stratum (e.g. a RoCoLe class), items are grouped into
 * blocks by blockOf(item); each resample draws as many blocks as the stratum
 * has, with replacement, and keeps every item of each drawn block. Use the
 * same lists for every model to get paired comparisons.
 */
export function blockResamples(items, { stratumOf, blockOf, resamples, seed }) {
  const strata = new Map();
  items.forEach((item, i) => {
    const s = String(stratumOf(item));
    if (!strata.has(s)) strata.set(s, new Map());
    const blocks = strata.get(s);
    const b = String(blockOf(item));
    if (!blocks.has(b)) blocks.set(b, []);
    blocks.get(b).push(i);
  });
  // Sorted keys so the result does not depend on item order in the input.
  const blockLists = [...strata.keys()].sort().map((s) => {
    const blocks = strata.get(s);
    return [...blocks.keys()].sort((a, b) => Number(a) - Number(b) || a.localeCompare(b)).map((b) => blocks.get(b));
  });
  const rand = mulberry32(seed);
  const out = [];
  for (let r = 0; r < resamples; r++) {
    const idx = [];
    for (const list of blockLists) for (let k = 0; k < list.length; k++) idx.push(...list[Math.floor(rand() * list.length)]);
    out.push(idx);
  }
  return out;
}

/** q-th quantile (0–1) of a list, with linear interpolation. */
export function percentile(values, q) {
  const v = values.filter((x) => x != null && !Number.isNaN(x)).sort((a, b) => a - b);
  if (!v.length) return null;
  const pos = (v.length - 1) * q;
  const lo = Math.floor(pos), hi = Math.ceil(pos);
  return v[lo] + (v[hi] - v[lo]) * (pos - lo);
}

/** 95% percentile range of bootstrap values. */
export const range95 = (values) => ({ lo: percentile(values, 0.025), hi: percentile(values, 0.975) });

/**
 * One upper-limit pass condition. 'pass' when the estimate and the upper end
 * of its 95% range are within the limit, 'borderline' when only the estimate
 * is, 'fail' when the estimate is over the limit.
 */
export function judge(estimate, upper, limit) {
  if (estimate == null) return 'fail';
  if (estimate > limit) return 'fail';
  if (upper != null && upper > limit) return 'borderline';
  return 'pass';
}

/**
 * The SigLIP switch rule (decide-coffee-model). Checks run in order; the
 * first that decides wins:
 *   1. AUC difference not clearly above the threshold → keep CLIP
 *   2. SigLIP fails a pass condition                  → keep CLIP
 *   3. no phone timing                                → pending phone timing
 *   4. phone too slow                                 → keep CLIP
 *   otherwise                                         → switch
 */
export function switchDecision({ aucDiffLo, candidatePasses, phoneSeconds, rule }) {
  if (aucDiffLo == null || !(aucDiffLo > rule.aucDiffLowerBoundAbove))
    return { recommendation: 'keep', because: 'auc' };
  if (!candidatePasses) return { recommendation: 'keep', because: 'pass' };
  if (phoneSeconds == null) return { recommendation: 'pending', because: 'phone' };
  if (phoneSeconds > rule.maxPhoneSeconds) return { recommendation: 'keep', because: 'slow' };
  return { recommendation: 'switch', because: null };
}
