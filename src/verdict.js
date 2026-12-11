// Pure scoring and verdict logic. No model code here, so the same file runs in
// the browser test page, the Node evaluation script and (later) the app.

export const GROUPS = ['healthy', 'stressed', 'not_leaf'];

// Draft Indonesian text. The owner should approve the wording before D4.
export const VERDICT_TEXT_ID = {
  healthy: 'Terlihat sehat',
  stressed: 'Ada tanda stres/kerusakan',
  unsure: 'Tidak dapat dipastikan',
};
export const REASON_TEXT_ID = {
  not_leaf: 'Foto ini sepertinya bukan daun. Ambil foto ulang dari dekat.',
  close: 'Hasilnya kurang jelas. Coba foto ulang dengan cahaya yang lebih terang.',
};
export const DISCLAIMER_ID = 'Pemeriksaan awal, bukan diagnosis.';

/** Returns [{ group, text }] for one species, with {leaf} filled in. */
export function buildPrompts(config, species) {
  const sp = config.species[species];
  if (!sp) throw new Error(`Unknown species "${species}" in prompts.json`);
  const fill = (t) => t.replaceAll('{leaf}', sp.leafName);
  return [
    ...sp.healthy.map((t) => ({ group: 'healthy', text: fill(t) })),
    ...sp.stressed.map((t) => ({ group: 'stressed', text: fill(t) })),
    ...config.sharedPrompts.not_leaf.map((t) => ({ group: 'not_leaf', text: fill(t) })),
  ];
}

export function normalize(vec) {
  let n = 0;
  for (const v of vec) n += v * v;
  n = Math.sqrt(n) || 1;
  return Float32Array.from(vec, (v) => v / n);
}

function dot(a, b) {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
}

function softmax(xs) {
  const m = Math.max(...xs);
  const e = xs.map((x) => Math.exp(x - m));
  const sum = e.reduce((a, b) => a + b, 0);
  return e.map((x) => x / sum);
}

/**
 * imageEmb: normalized Float32Array.
 * prompts: [{ group, text, emb }] with normalized emb.
 * Returns group probabilities (healthy + stressed + not_leaf = 1) and the
 * per-prompt logits for debugging.
 *
 * groupMethod 'max': each group's logit is its best-matching prompt, so a
 * group with more prompts does not win just by having more prompts.
 * groupMethod 'mean': each group's prompt embeddings are averaged into one.
 */
export function scoreImage(imageEmb, prompts, { logitScale = 100, groupMethod = 'max' } = {}) {
  const promptScores = prompts.map((p) => ({ group: p.group, text: p.text, logit: logitScale * dot(imageEmb, p.emb) }));
  const groupLogits = GROUPS.map((g) => {
    const inGroup = prompts.filter((p) => p.group === g);
    if (groupMethod === 'mean') {
      const mean = new Float32Array(imageEmb.length);
      for (const p of inGroup) for (let i = 0; i < mean.length; i++) mean[i] += p.emb[i];
      return logitScale * dot(imageEmb, normalize(mean));
    }
    return Math.max(...promptScores.filter((s) => s.group === g).map((s) => s.logit));
  });
  const probs = softmax(groupLogits);
  const groupProbs = Object.fromEntries(GROUPS.map((g, i) => [g, probs[i]]));
  return { groupProbs, promptScores: promptScores.sort((a, b) => b.logit - a.logit) };
}

/**
 * gap = (healthy - stressed) / (healthy + stressed), between -1 and 1, so the
 * margins do not depend on how much probability went to "not a leaf".
 * healthyMargin is set higher than stressedMargin on purpose: a damaged leaf
 * called "healthy" is the worst mistake.
 */
export function decide(groupProbs, { healthyMargin = 0.3, stressedMargin = 0.1, notLeafMax = 0.5 } = {}) {
  const { healthy: h, stressed: s, not_leaf: n } = groupProbs;
  const gap = (h - s) / (h + s || 1);
  if (n >= notLeafMax) return { verdict: 'unsure', reason: 'not_leaf', gap };
  if (gap >= healthyMargin) return { verdict: 'healthy', reason: null, gap };
  if (gap <= -stressedMargin) return { verdict: 'stressed', reason: null, gap };
  return { verdict: 'unsure', reason: 'close', gap };
}
