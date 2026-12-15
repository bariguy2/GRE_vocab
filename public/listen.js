import {playlist,makeRecording} from './playlist.js';
import {gregmatGroups,groupsForWord} from './gregmat-groups.js';

const audio=new Audio(),key='gre-listen-v1', $=id=>document.getElementById(id);
audio.loop=true;
let saved={};
try{saved=JSON.parse(localStorage.getItem(key))||{}}catch{}
let natural=saved.natural!==false,sample=null;
let scope=saved.scope||'',rate=saved.rate||1,tracks=[],index=0,recording,worker,one=false,status='',url,bankRef;
function remember(){
 try{localStorage.setItem(key,JSON.stringify({scope,rate,natural,order:tracks.map(t=>t.word),word:tracks[index]?.word}))}catch{}
}
function display(){
 const t=tracks[index];
 if(t&&navigator.mediaSession&&window.MediaMetadata){
  navigator.mediaSession.metadata=new MediaMetadata({title:t.word,artist:t.meaning,album:'GRE Pocket'});
 }
 if(!$('listen-play'))return;
 $('listen-word').textContent=t?.word||'No words yet';
 $('listen-meaning').textContent=t?.meaning||'Choose another playlist or add words to your bank.';
 $('listen-count').textContent=t?'Word '+(index+1)+' of '+tracks.length:'Empty playlist';
 $('listen-position').max=tracks.length||1;
 $('listen-position').value=index+1;
 $('listen-play').textContent=worker?'Cancel':!recording?'Prepare audio':audio.paused?'Play':'Pause';
 $('listen-status').textContent=status||(recording?'Loops continuously. You can lock your screen after playback starts.':'Keep this screen open while preparing audio.');
 $('listen-sample').hidden=!natural||!!recording;
 $('listen-sample').disabled=!t||!!worker;
 $('listen-sample').textContent=sample?'Play sample':'Prepare 1-word sample';
 $('listen-cost').textContent=natural?'AI voice by OpenAI. Each uncached word and meaning is sent to OpenAI and billed to your API account. Saved clips replay free.':'Offline voice · Free after a 15 MB download.';
 $('listen-repeat').textContent=one?'Repeat word':'Repeat all';
 for(const id of ['play','shuffle','position','prev','next','repeat'])$('listen-'+id).disabled=!t||!!worker&&id!=='play';
}
function clearSample(){
 if(sample){sample.pause();URL.revokeObjectURL(sample.src);sample=null}
}
function release(){
 clearSample();
 worker?.terminate();worker=null;
 audio.pause();audio.removeAttribute('src');audio.load();
 if(url)URL.revokeObjectURL(url);
 url=null;recording=null;status='';
}
function loadTrack(){
 if(url)URL.revokeObjectURL(url);
 const blob=one?makeRecording([recording.clips[index]],natural?24000:16000).blob:recording.blob;
 url=URL.createObjectURL(blob);
 audio.src=url;audio.defaultPlaybackRate=rate;audio.playbackRate=rate;
 const start=one?0:recording.offsets[index];
 audio.onloadedmetadata=()=>{if(start)audio.currentTime=start};
 audio.currentTime=start;
}
async function play(){
 if(!recording)return;
 status='';
 try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch{}
 try{await audio.play()}catch(e){if(e.name!=='AbortError')status='Tap Play to start audio.'}
 display();
}
function jump(i){
 if(!tracks.length||worker)return;
 clearSample();status="";index=(i+tracks.length)%tracks.length;
 if(recording){
  const playing=!audio.paused;
  if(one)loadTrack();else audio.currentTime=recording.offsets[index];
  if(playing)play();
 }
 remember();display();
}
audio.ontimeupdate=()=>{
 if(!recording||one||audio.readyState<1)return;
 const i=recording.offsets.findLastIndex(t=>t<=audio.currentTime);
 if(i>=0&&i!==index){index=i;remember();display()}
};
audio.onplay=audio.onpause=display;
audio.onerror=()=>{if(url){release();status='Playback failed. Try preparing audio again.';display()}};
if(navigator.mediaSession){
 for(const [action,fn] of Object.entries({play,pause:()=>audio.pause(),previoustrack:()=>jump(index-1),nexttrack:()=>jump(index+1),stop:()=>audio.pause()})){
  try{navigator.mediaSession.setActionHandler(action,fn)}catch{}
 }
}
function prepare(preview=false){
 clearSample();
 const list=preview?[tracks[index]]:tracks;
 status='Preparing 0 of '+list.length+'…';
 worker=new Worker('/listen-worker.js',{type:'module'});
 const fail=()=>{release();status='Audio preparation failed. Reopen online and check available storage.';display()};
 worker.onerror=fail;
 worker.onmessage=({data})=>{
  if(data.error){release();status=data.error+' Previously saved clips will be reused.';display();return}
  if(preview&&data.blob){
   worker.terminate();worker=null;
   sample=new Audio(URL.createObjectURL(data.blob));
   status='Sample ready. Tap Play sample.';display();return;
  }
  if(data.blob){
   worker.terminate();worker=null;recording=data;
   status='Ready. Tap Play to start listening.';loadTrack();
  }else status='Preparing '+data.count+' of '+list.length+'…';
  display();
 };
 worker.postMessage({tracks:list,natural});display();
}
function reset(bank,order=[],word){
 release();
 tracks=playlist(bank,scope,order);
 index=Math.max(0,tracks.findIndex(t=>t.word===word));
 bankRef=bank;remember();
}
export function listenPage(bank,setPage){
 if(!bankRef)reset(bank,saved.order,saved.word);
 else if(bankRef!==bank&&audio.paused&&!worker)reset(bank,tracks.map(t=>t.word),tracks[index]?.word);
 const counts={};
 for(const c of bank)for(const g of groupsForWord(c.word))counts[g]=(counts[g]||0)+1;
 setPage(`<p class="eyebrow">Hands-free study</p><h1>Listen</h1>
 <label for="listen-scope">Playlist</label><select id="listen-scope">
 <option value="">All saved words · ${bank.length}</option><option value="stars">Starred words · ${bank.filter(c=>c.starred).length}</option>
 ${gregmatGroups.map(g=>'<option value="'+g.id+'">Group '+g.id+' · '+(counts[g.id]||0)+'</option>').join('')}</select>
 <label for="listen-voice">Voice</label><select id="listen-voice"><option value="natural">Marin · Natural English</option><option value="local">Original · Offline</option></select>
 <p id="listen-cost" class="help"></p>
 <button class="secondary full" id="listen-sample"></button>
 <section class="hero player"><p id="listen-count" class="eyebrow"></p>
 <h1 id="listen-word"></h1><p id="listen-meaning"></p>
 <input id="listen-position" aria-label="Word position" type="range" min="1" step="1">
 <div class="transport"><button id="listen-prev" aria-label="Previous word">|◀︎</button><button id="listen-play" class="primary"></button><button id="listen-next" aria-label="Next word">▶︎|</button></div></section>
 <div class="listen-options"><button class="secondary" id="listen-shuffle">Shuffle</button><button class="secondary" id="listen-repeat"></button>
 <select id="listen-speed" aria-label="Playback speed">${[0.75,1,1.25,1.5,1.75,2].map(r=>'<option value="'+r+'">'+r+'×</option>').join('')}</select></div>
 <p role="status" id="listen-status"></p><p class="muted">Each word plays once, followed by a saved synonym or its English meaning. Listening keeps your review schedule unchanged.</p>`);
 $('listen-voice').value=natural?'natural':'local';
 $('listen-voice').onchange=e=>{release();natural=e.target.value==='natural';remember();display()};
 $('listen-sample').onclick=async()=>{
  if(!sample)return prepare(true);
  sample.currentTime=0;sample.playbackRate=rate;
  try{await sample.play()}catch{status='Tap Play sample to retry.';display()}
 };
 $('listen-scope').value=scope;
 $('listen-scope').onchange=e=>{scope=e.target.value;reset(bank);display()};
 $('listen-speed').value=rate;
 $('listen-speed').onchange=e=>{rate=Number(e.target.value);audio.defaultPlaybackRate=audio.playbackRate=rate;remember()};
 $('listen-play').onclick=()=>{if(worker){release();display()}else if(!recording)prepare();else if(audio.paused)play();else audio.pause()};
 $('listen-prev').onclick=()=>jump(index-1);
 $('listen-next').onclick=()=>jump(index+1);
 $('listen-position').onchange=e=>jump(+e.target.value-1);
 $('listen-repeat').onclick=()=>{const playing=!audio.paused;one=!one;if(recording){loadTrack();if(playing)play()}display()};
 $('listen-shuffle').onclick=()=>{
  const playing=!audio.paused,clips=recording&&new Map(tracks.map((t,i)=>[t.word,recording.clips[i]]));
  tracks=playlist(bank,scope);index=0;
  if(clips&&tracks.length&&tracks.every(t=>clips.has(t.word))&&bank===bankRef){
   const next=tracks.map(t=>clips.get(t.word));recording={clips:next,...makeRecording(next,natural?24000:16000)};loadTrack();if(playing)play();
  }else reset(bank,tracks.map(t=>t.word));
  remember();display();
 };
 display();
}

