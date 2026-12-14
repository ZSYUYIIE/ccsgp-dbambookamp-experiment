// Loads CLIP's vision and text parts separately. The app will later ship only
// the vision part (89 MB at q8) plus precomputed text embeddings; for D1 we
// load both so prompts can be edited freely.

import {
  AutoProcessor,
  AutoTokenizer,
  CLIPTextModelWithProjection,
  CLIPVisionModelWithProjection,
  RawImage,
} from '@huggingface/transformers';
import { normalize } from './verdict.js';

/**
 * device: 'wasm' | 'webgpu' (browser) or 'cpu' (Node).
 * dtype: 'q8' (int8, works everywhere), 'fp16', 'q4f16' (WebGPU), 'fp32'.
 */
export async function loadClip({ modelId, revision = 'main', device = 'wasm', dtype = 'q8', onProgress } = {}) {
  const opts = { revision, device, dtype, progress_callback: onProgress };
  const t0 = performance.now();
  const [tokenizer, processor, textModel, visionModel] = await Promise.all([
    AutoTokenizer.from_pretrained(modelId, { revision, progress_callback: onProgress }),
    AutoProcessor.from_pretrained(modelId, { revision, progress_callback: onProgress }),
    CLIPTextModelWithProjection.from_pretrained(modelId, opts),
    CLIPVisionModelWithProjection.from_pretrained(modelId, opts),
  ]);
  const loadMs = performance.now() - t0;

  async function embedTexts(texts) {
    const inputs = tokenizer(texts, { padding: true, truncation: true });
    const { text_embeds } = await textModel(inputs);
    const [n, d] = text_embeds.dims;
    const data = text_embeds.data;
    return Array.from({ length: n }, (_, i) => normalize(data.subarray(i * d, (i + 1) * d)));
  }

  /** input: URL, file path (Node), Blob/File (browser) or RawImage. */
  async function embedImage(input) {
    const image =
      input instanceof RawImage ? input : typeof Blob !== 'undefined' && input instanceof Blob ? await RawImage.fromBlob(input) : await RawImage.read(input);
    const t = performance.now();
    const inputs = await processor(image);
    const { image_embeds } = await visionModel(inputs);
    return { emb: normalize(image_embeds.data), ms: performance.now() - t };
  }

  return { loadMs, embedTexts, embedImage, dispose: () => Promise.all([textModel.dispose(), visionModel.dispose()]) };
}
