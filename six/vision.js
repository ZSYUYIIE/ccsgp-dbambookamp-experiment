import { AutoProcessor, CLIPVisionModelWithProjection, RawImage } from '@huggingface/transformers';
import { normalize } from '../src/verdict.js';

export async function loadClip({modelId,revision,device,dtype,onProgress}) {
  const opts = {revision,progress_callback:onProgress};
  const [processor,vision] = await Promise.all([
    AutoProcessor.from_pretrained(modelId,opts),
    CLIPVisionModelWithProjection.from_pretrained(modelId,{...opts,device,dtype})
  ]);
  return {
    async embedImage(input) {
      const image = input instanceof RawImage ? input : await RawImage.read(input);
      const data = await processor(image);
      const start = performance.now();
      const {image_embeds} = await vision(data);
      return {emb:normalize(image_embeds.data),ms:performance.now()-start};
    },
    dispose:()=>vision.dispose()
  };
}
