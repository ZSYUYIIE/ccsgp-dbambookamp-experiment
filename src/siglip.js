// Loads SigLIP's vision and text parts, with the same interface as clip.js,
// so the evaluation and the test page can compare the two models (D2).
//
// SigLIP differs from CLIP in two ways that matter here:
// - texts must be padded to 64 tokens, the length it was trained with;
// - scores use a sigmoid per prompt with a learned scale and bias
//   (see "scoring" in verdict.js and the values in config/prompts.json).

import { AutoProcessor, AutoTokenizer, RawImage, SiglipTextModel, SiglipVisionModel } from '@huggingface/transformers';
import { normalize } from './verdict.js';

export async function loadSiglip({ modelId, revision = 'main', device = 'wasm', dtype = 'q8', onProgress } = {}) {
  const opts = { revision, device, dtype, progress_callback: onProgress };
  const t0 = performance.now();
  const [tokenizer, processor, textModel, visionModel] = await Promise.all([
    AutoTokenizer.from_pretrained(modelId, { revision, progress_callback: onProgress }),
    AutoProcessor.from_pretrained(modelId, { revision, progress_callback: onProgress }),
    SiglipTextModel.from_pretrained(modelId, opts),
    SiglipVisionModel.from_pretrained(modelId, opts),
  ]);
  const loadMs = performance.now() - t0;

  async function embedTexts(texts) {
    const inputs = tokenizer(texts, { padding: 'max_length', truncation: true, max_length: 64 });
    const { pooler_output } = await textModel(inputs);
    const [n, d] = pooler_output.dims;
    const data = pooler_output.data;
    return Array.from({ length: n }, (_, i) => normalize(data.subarray(i * d, (i + 1) * d)));
  }

  /** input: URL, file path (Node), Blob/File (browser) or RawImage. */
  async function embedImage(input) {
    const image =
      input instanceof RawImage ? input : typeof Blob !== 'undefined' && input instanceof Blob ? await RawImage.fromBlob(input) : await RawImage.read(input);
    const t = performance.now();
    const { pooler_output } = await visionModel(await processor(image));
    return { emb: normalize(pooler_output.data), ms: performance.now() - t };
  }

  return { loadMs, embedTexts, embedImage, dispose: () => Promise.all([textModel.dispose(), visionModel.dispose()]) };
}
