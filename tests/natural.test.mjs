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

test('Marin overlaps ten requests, keeps playlist order and resumes after a rate limit',async()=>{
 const tracks=Array.from({length:23},(_,i)=>({word:'word'+i,meaning:'meaning'}));
 const saved=new Map(),messages=[];
 globalThis.self=globalThis;
 globalThis.caches={open:async()=>({match:async k=>saved.get(k)?.clone(),put:async(k,v)=>saved.set(k,v)})};
 globalThis.postMessage=m=>messages.push(m);
 await import('../public/listen-worker.js');
 let active=0,peak=0,limited=true;
 const calls=[];
 globalThis.fetch=async(_,opts)=>{
  const i=Number(JSON.parse(opts.body).word.slice(4));
  calls.push(i);
  peak=Math.max(peak,++active);
  await new Promise(resolve=>setTimeout(resolve,i===0?2:40-i));
  active--;
  if(limited&&i===0)return new Response(JSON.stringify({error:'Rate limited'}),{status:429});
  return new Response(new Uint8Array(4800).fill(i),{headers:{'Content-Type':'application/octet-stream'}});
 };
 const run=()=>self.onmessage({data:{tracks,natural:true}});
 await run();
 assert.equal(messages.at(-1).error,'Rate limited');
 assert.equal(peak,10);
 assert.equal(calls.length,10);
 assert.equal(saved.size,9);
 limited=false;messages.length=0;
 await run();
 assert.equal(calls.length,24);
 assert.equal(peak,10);
 assert.deepEqual(messages.slice(0,-1).map(m=>m.count),tracks.map((_,i)=>i+1));
 const {clips}=messages.at(-1);
 assert.deepEqual(await Promise.all(clips.map(async c=>new Uint8Array(await c.arrayBuffer())[0])),tracks.map((_,i)=>i));
});
