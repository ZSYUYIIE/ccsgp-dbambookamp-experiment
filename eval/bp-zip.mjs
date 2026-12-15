import fs from 'node:fs';import {inflateRawSync} from 'node:zlib';
export async function bytes(url,start,end){
 if(start>=0&&(!Number.isSafeInteger(end)||end<start||end-start>16*1024*1024))throw Error('Unexpected ZIP range size');
 for(let k=0;k<4;k++)try{const r=await fetch(url,{headers:{Range:start<0?'bytes='+start:'bytes='+start+'-'+end},signal:AbortSignal.timeout(60000)});if(r.status!==206){await r.body?.cancel();throw Error('Range response '+r.status)}return Buffer.from(await r.arrayBuffer())}catch(e){if(k===3)throw e;await new Promise(r=>setTimeout(r,1500*(k+1)))}
}
export async function index(url){
 const tail=await bytes(url,-65557);let p=tail.length-22;while(p>=0&&tail.readUInt32LE(p)!==0x06054b50)p--;if(p<0)throw Error('ZIP end missing');
 let count=tail.readUInt16LE(p+10),size=tail.readUInt32LE(p+12),offset=tail.readUInt32LE(p+16);
 if(offset===0xffffffff||size===0xffffffff||count===0xffff){if(tail.readUInt32LE(p-20)!==0x07064b50)throw Error('ZIP64 locator');const at=Number(tail.readBigUInt64LE(p-12)),z=await bytes(url,at,at+55);count=Number(z.readBigUInt64LE(32));size=Number(z.readBigUInt64LE(40));offset=Number(z.readBigUInt64LE(48));}
 const central=await bytes(url,offset,offset+size-1),out=[];
 for(let i=0,p=0;i<count;i++){if(central.readUInt32LE(p)!==0x02014b50)throw Error('Central entry');const len=central.readUInt16LE(p+28),extra=central.readUInt16LE(p+30),comment=central.readUInt16LE(p+32),e={name:central.subarray(p+46,p+46+len).toString('utf8'),method:central.readUInt16LE(p+10),compressed:central.readUInt32LE(p+20),size:central.readUInt32LE(p+24),offset:central.readUInt32LE(p+42)};
 for(let q=p+46+len;q<p+46+len+extra;){const tag=central.readUInt16LE(q),length=central.readUInt16LE(q+2);if(tag===1){let at=q+4;for(const key of ['size','compressed','offset'])if(e[key]===0xffffffff){e[key]=Number(central.readBigUInt64LE(at));at+=8;}}q+=4+length;}
 out.push(e);p+=46+len+extra+comment;}
 return out;
}
export async function extract(url,e){const h=await bytes(url,e.offset,e.offset+29);if(h.readUInt32LE(0)!==0x04034b50)throw Error('Local entry');const pos=e.offset+30+h.readUInt16LE(26)+h.readUInt16LE(28),b=await bytes(url,pos,pos+e.compressed-1),out=e.method===8?inflateRawSync(b):e.method===0?b:null;if(!out||out.length!==e.size)throw Error('ZIP size mismatch');return out;}
if(process.argv[1]?.endsWith('bp-zip.mjs')){
 const [url,output]=process.argv.slice(2);if(!url||!output)throw Error('Usage: bp-zip.mjs PUBLIC_ZIP_URL OUTPUT_JSON');const entries=await index(url);fs.writeFileSync(output,JSON.stringify({url,entries}));console.log(entries.length,'ZIP entries indexed');
}
