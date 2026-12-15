import { AutoProcessor, CLIPVisionModelWithProjection, SiglipVisionModel, RawImage } from '@huggingface/transformers';
import { normalize } from '../src/verdict.js';

export async function loadVision({key,url,sha256,modelId,revision,device,dtype,onProgress}) {
  if (key === 'mobile') return (await import('./mobile.js')).loadMobile({url,sha256,onProgress});
  const Encoder = key === 'siglip' ? SiglipVisionModel : CLIPVisionModelWithProjection;
  const opts = {revision,progress_callback:onProgress};
  const [processor,vision] = await Promise.all([
    AutoProcessor.from_pretrained(modelId,opts),
    Encoder.from_pretrained(modelId,{...opts,device,dtype})
  ]);
  return {
    async embedImage(input) {
      const image = input instanceof RawImage ? input : await RawImage.read(input);
      const data = await processor(image);
      const start = performance.now();
      const outputs = await vision(data);
      const vector = key === 'siglip' ? outputs.pooler_output : outputs.image_embeds;
      return {emb:normalize(vector.data),ms:performance.now()-start};
    },
    dispose:()=>vision.dispose()
  };
}
