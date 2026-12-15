import {speak} from './voice.js';
import {makeRecording} from './playlist.js';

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
self.onmessage=async ({data:tracks})=>{
 try{
  const cache=await caches.open('pocket-speech-1').catch(()=>null);
  const clips=[];
  let module;
  for(const {word,meaning} of tracks){
   const text=word+'. '+meaning.replace(/[.!?]+$/,'')+'.';
   const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));
   const key='/speech-cache/'+Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('');
   let clip=await (await cache?.match(key))?.blob();
   if(!clip){
    module??=await engine(cache);
    const wav=speak(module,text);
    clip=new Blob([wav.subarray(44)]);
    try{await cache?.put(key,new Response(clip))}catch{}
   }
   clips.push(clip);
   if(clips.length%5===0||clips.length===1)postMessage({count:clips.length});
  }
  postMessage({clips,...makeRecording(clips)});
 }catch(e){postMessage({error:'Could not prepare audio. Check your connection and available storage, then try again.'})}
};
