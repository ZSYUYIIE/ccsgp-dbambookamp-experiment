import fs from 'node:fs';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
const {onnx}=createRequire(import.meta.url)('../results/graph/node_modules/onnx-proto');
for(const [key,src,sha] of [['v2','mobile','cc028fe6cae7bc11a4ff53cfc9b79c920e8be65ce33a904ec3e2a8f66d77f95f'],['v3','v3','c3ffeca439d855f7bf1b7d2f95631d7885169fd16d426434a34b828d567aa0a7']]){
 const b=fs.readFileSync('results/'+src+'.onnx');
 if(createHash('sha256').update(b).digest('hex')!==sha)throw Error(src);
 const model=onnx.ModelProto.decode(b),g=model.graph;
 const out=key==='v2'?'features':'/flatten/Flatten_output_0';
 if(key==='v2')g.node.push(onnx.NodeProto.create({opType:'DequantizeLinear',input:['472_quantized','464_scale','464_zero_point'],output:[out]}));
 const use=new Set([out]);
 g.node=g.node.reverse().filter(n=>{if(!n.output.some(o=>use.has(o)))return false;n.input.forEach(k=>use.add(k));return true}).reverse();
 g.initializer=g.initializer.filter(n=>use.has(n.name));
 g.valueInfo=[];
 g.output[0].name=out;
 g.output[0].type.tensorType.shape.dim[1].dimValue=1280;
 fs.writeFileSync('results/'+key+'-features.onnx',onnx.ModelProto.encode(model).finish());
}
