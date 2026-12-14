// A healthy/damaged classifier conditional on the input being a leaf.
// The separately displayed not-a-leaf score still comes from the base model.
export function trainedScores(embedding, head) {
  if (!head || embedding.length !== head.w.length || !Number.isFinite(head.temperature) || head.temperature <= 0) {
    throw new Error('Trained classifier does not match the image model');
  }
  let logit = head.b;
  for (let i = 0; i < embedding.length; i++) logit += embedding[i] * head.w[i];
  logit /= head.temperature;
  const healthy = logit >= 0 ? 1 / (1 + Math.exp(-logit)) : Math.exp(logit) / (1 + Math.exp(logit));
  if (!Number.isFinite(healthy)) throw new Error('Invalid trained score');
  return { healthy, stressed: 1 - healthy };
}

