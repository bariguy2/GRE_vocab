import {speak} from './voice.js';
import {makeRecording} from './playlist.js';
import {runGenerationPool} from './generation.js';

async function engine(cache){
 const file='/flite.bin';
 let response=await cache?.match(file);
 if(!response){
  response=await fetch(file);
  if(!response.ok)throw Error('Open online to download the English voice.');
  try{await cache?.put(file,response.clone())}catch{}
 }
 const stream=response.body.pipeThrough(new DecompressionStream('gzip'));
 return WebAssembly.compile(await new Response(stream).arrayBuffer());
}
self.onmessage=async ({data:{tracks,natural,start=0}})=>{
 try{
  const cache=await caches.open(natural?'pocket-marin-1':'pocket-speech-1').catch(()=>null);
  const clips=new Array(tracks.length);
  let module,completed=0;
  // Network requests can overlap. Local synthesis uses a single WASM engine.
  const order=tracks.map((_,i)=>(start+i)%tracks.length);
  const failures=await runGenerationPool(order,async index=>{
   const {word,meaning}=tracks[index];
   const text=word+'. '+meaning.replace(/[.!?]+$/,'')+'.';
   const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));
   const key='/speech-cache/'+Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('');
   let clip=await (await cache?.match(key))?.blob();
   if(!clip&&natural){
    if(!cache)throw Error('Enable browser storage to save natural audio.');
    const response=await fetch('/api/speech',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({word,meaning})});
    if(!response.ok)throw Error((await response.json().catch(()=>null))?.error||'Open online and sign in to prepare natural audio.');
    if(!response.headers.get('Content-Type')?.includes('application/octet-stream'))throw Error('Please sign in again to prepare natural audio.');
    clip=await response.blob();
    if(clip.size<4800||clip.size%2)throw Error('Incomplete audio. Try again.');
    await cache.put(key,new Response(clip)).catch(()=>{throw Error('Storage full. Free space before preparing more audio.')});
   }
   if(!clip){
    module??=await engine(cache);
    const wav=speak(module,text);
    clip=new Blob([wav.subarray(44)]);
    try{await cache?.put(key,new Response(clip))}catch{}
   }
   clips[index]=clip;
   completed++;
   if(natural)postMessage({count:completed,index,clip});
   else if(completed%5===0||completed===1)postMessage({count:completed});
  },natural?10:1);
  if(failures.length)throw failures[0].error;
  postMessage({clips,...makeRecording(clips,natural?24000:16000)});
 }catch(e){postMessage({error:natural?e.message:'Could not prepare audio. Check your connection and available storage, then try again.'})}
};
