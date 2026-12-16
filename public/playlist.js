import {normalizeWord} from './core.js';
import {inStudySelection} from './gregmat-groups.js';

export function playlist(bank,scope,order=[],stars=false){
 const saved=new Set(bank.map(c=>normalizeWord(c.word)));
 const tracks=[];
 for(const card of bank){
  if(!inStudySelection(card,scope==='stars'?'':scope,stars||scope==='stars'))continue;
  const word=normalizeWord(card.word);
  const synonym=card.synonyms.map(normalizeWord).find(s=>s!==word&&saved.has(s));
  const meaning=synonym||card.en.split(/[;\n]|[.!?](?:\s|$)/)[0].trim()||card.synonyms.find(s=>s.trim());
  if(meaning)tracks.push({word,meaning});
 }
 const remaining=new Map(tracks.map(t=>[t.word,t]));
 const kept=[];
 for(const word of order)if(remaining.has(word)){kept.push(remaining.get(word));remaining.delete(word)}
 const fresh=[...remaining.values()];
 for(let i=fresh.length-1;i>0;i--){
  const j=Math.floor(Math.random()*(i+1));
  [fresh[i],fresh[j]]=[fresh[j],fresh[i]];
 }
 return kept.concat(fresh);
}

export function makeRecording(clips,rate=16000){
 const offsets=[],parts=[],gap=new Uint8Array(rate*2.5);
 let size=0;
 for(const clip of clips){
  offsets.push(size/(rate*2));
  parts.push(clip,gap);
  size+=clip.size+gap.length;
 }
 const header=new ArrayBuffer(44),v=new DataView(header);
 for(const [i,s] of [[0,'RIFF'],[8,'WAVEfmt '],[36,'data']])new Uint8Array(header,i,s.length).set(new TextEncoder().encode(s));
 for(const [i,n] of [[4,size+36],[16,16],[24,rate],[28,rate*2],[40,size]])v.setUint32(i,n,true);
 for(const [i,n] of [[20,1],[22,1],[32,2],[34,16]])v.setUint16(i,n,true);
 return {offsets,blob:new Blob([header,...parts],{type:'audio/wav'})};
}
