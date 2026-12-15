// Frozen image features for the add-banana-papaya-heads confirmation photos
// (tasks 4.2 parity check and 5.1). Same preprocessing as eval/round-features.mjs,
// which made the development features in the handoff pack (lab/bp2/pack.json):
//   v2:  sharp, alpha dropped, sRGB, 256x256 cover resize, centre 224 crop,
//        ImageNet mean/sd, first ONNX output, L2-normalised;
//   sig: Xenova/siglip-base-patch16-224 (rev from six/prompts.json) q8 vision model,
//        its AutoProcessor, pooler_output, L2-normalised.
// The pack's MobileNetV2 features came from results/v2-features.onnx (only on the
// user's machine); here the model file is a parameter, and eval/bp2-parity.mjs
// checks it against the pack before anything is scored.
import fs from 'node:fs';
import ort from 'onnxruntime-node';
import sharp from 'sharp';
import {normalize} from '../src/verdict.js';

const sigCfg = JSON.parse(fs.readFileSync('six/prompts.json')).compareModels.siglip;
export const encoderFiles = {
  v2: 'mobile-test/models/mobilenet-v2.onnx',
  sig: 'node_modules/@huggingface/transformers/.cache/' + sigCfg.id + '/' + sigCfg.revision + '/onnx/vision_model_quantized.onnx',
};
const mean = [.485, .456, .406], sd = [.229, .224, .225];

/** Opens the requested encoders. embed(path) returns {v2?, sig?} as Float32Arrays. */
export async function openEncoders(models, files = encoderFiles) {
  const sessions = {};
  for (const m of models) sessions[m] = await ort.InferenceSession.create(files[m], {intraOpNumThreads: 3});
  let transformers, processor;
  if (sessions.sig) {
    transformers = await import('@huggingface/transformers');
    processor = await transformers.AutoProcessor.from_pretrained(sigCfg.id, {revision: sigCfg.revision, local_files_only: true});
  }
  async function embed(path) {
    const out = {};
    for (const [m, s] of Object.entries(sessions)) {
      let x;
      if (m === 'sig') x = (await processor(await transformers.RawImage.read(path))).pixel_values.data;
      else {
        const pixels = await sharp(path).removeAlpha().toColourspace('srgb').resize(256, 256, {fit: 'cover'}).extract({left: 16, top: 16, width: 224, height: 224}).raw().toBuffer();
        x = new Float32Array(3 * 224 * 224);
        for (let c = 0; c < 3; c++) for (let j = 0; j < 50176; j++) x[c * 50176 + j] = (pixels[j * 3 + c] / 255 - mean[c]) / sd[c];
      }
      const res = await s.run({[s.inputNames[0]]: new ort.Tensor('float32', x, [1, 3, 224, 224])});
      const emb = normalize(res[m === 'sig' ? 'pooler_output' : s.outputNames[0]].data);
      if (!emb.every(Number.isFinite) || !emb.some(Boolean)) throw new Error('bad features for ' + path);
      out[m] = emb;
    }
    return out;
  }
  return {embed, release: async () => { for (const s of Object.values(sessions)) await s.release(); }};
}

export const cosine = (a, b) => { let d = 0, na = 0, nb = 0; for (let i = 0; i < a.length; i++) { d += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; } return d / Math.sqrt(na * nb); };
