import test from 'node:test';
import assert from 'node:assert/strict';
test('natural samples are reused in playlists and preserve 24 kHz playback and timing',async()=>{
 const saved=new Map(),requests=[],messages=[];
 globalThis.self=globalThis;
 globalThis.caches={open:async name=>({match:async k=>saved.get(name+k)?.clone(),put:async(k,v)=>saved.set(name+k,v)})};
 globalThis.postMessage=m=>messages.push(m);
 globalThis.fetch=async(url,opts)=>{
  assert.equal(url,'/api/speech');
  requests.push(JSON.parse(opts.body));
  return new Response(new Uint8Array(48000),{headers:{'Content-Type':'application/octet-stream'}});
 };
 await import('../public/listen-worker.js');
 const tracks=[{word:'abound',meaning:'proliferate'},{word:'candid',meaning:'frank'}];
 await self.onmessage({data:{tracks:tracks.slice(0,1),natural:true}});
 await self.onmessage({data:{tracks,natural:true}});
 assert.deepEqual(requests,tracks);
 const {blob,offsets}=messages.at(-1);
 assert.deepEqual(offsets,[0,2.25]);
 assert.equal(Buffer.from(await blob.arrayBuffer()).readUInt32LE(24),24000);
 globalThis.fetch=async()=>new Response(JSON.stringify({error:'Limit reached'}),{status:429});
 await self.onmessage({data:{tracks:[{word:'test',meaning:'trial'}],natural:true}});
 assert.equal(messages.at(-1).error,'Limit reached');
});
