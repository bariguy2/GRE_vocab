import test from 'node:test';
import assert from 'node:assert/strict';
import {makeRecording} from '../public/playlist.js';

test('resume near the end, start early and join the full loop without replaying the first batch',async()=>{
 const bank=Array.from({length:20},(_,i)=>({word:'item'+i,en:'example',synonyms:[]}));
 const controls=new Map();
 const get=id=>{if(!controls.has(id))controls.set(id,{});return controls.get(id)};
 globalThis.document={getElementById:get};
 globalThis.localStorage={getItem:()=>JSON.stringify({word:'item18',order:bank.map(t=>t.word)}),setItem(){}};
 let player,worker;
 globalThis.Audio=class{
  paused=true;
  constructor(){player=this}
  pause(){this.paused=true}
  play(){this.paused=false}
  load(){}
  removeAttribute(){}
 };
 globalThis.Worker=class{
  constructor(){worker=this}
  postMessage({start}){assert.equal(start,18)}
  terminate(){}
 };
 const {listenPage}=await import('../public/listen.js');
 listenPage(bank,()=>{});
 const play=get('listen-play');
 play.onclick();
 const clips=bank.map(()=>new Blob([new Uint8Array(48000)]));
 let count=0;
 for(const index of [19,0,1,2,18]){
  assert.equal(play.textContent,'Cancel');
  worker.onmessage({data:{count:++count,index,clip:clips[index]}});
 }
 assert.equal(play.textContent,'Play');
 play.onclick();
 assert.equal(player.paused,false);
 const first=player.src;
 worker.onmessage({data:{clips,...makeRecording(clips,24000)}});
 assert.equal(player.src,first);
 player.onended();
 assert.equal(get('listen-word').textContent,'item3');
 assert.equal(player.currentTime,3*2.25);
 assert.equal(player.loop,true);
 assert.equal(player.paused,false);
});
