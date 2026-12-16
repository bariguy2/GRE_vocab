import {inStudySelection} from './gregmat-groups.js';
import {picker,bindPicker,groupLabel} from './group-picker.js';

function shuffle(items){
 for(let i=items.length-1;i>0;i--){
  const j=Math.floor(Math.random()*(i+1));
  [items[i],items[j]]=[items[j],items[i]];
 }
 return items;
}
export function quizCards(bank,scope,stars){
 return bank.filter(c=>inStudySelection(c,scope,stars)&&c.en.trim());
}
export function choices(card,pool){
 const result=[card.en.trim()];
 const known=new Set([result[0].toLowerCase()]);
 const alternatives=shuffle([...pool]);
 const unrelated=alternatives.filter(c=>!card.synonyms.includes(c.word)&&!c.synonyms.includes(card.word));
 for(const other of unrelated.length>=4?unrelated:alternatives){
  const text=other.en.trim(),key=text.toLowerCase();
  if(!text||known.has(key))continue;
  result.push(text);known.add(key);
  if(result.length===4)break;
 }
 return shuffle(result);
}

let session;
export function quizPage(bank,setPage,esc,scope,stars){
 const get=id=>document.getElementById(id);
 if(session&&session.bank===bank)return question();
 session=null;
 const cards=quizCards(bank,scope,stars);
 const pool=new Set(cards.map(c=>c.en.trim().toLowerCase())).size>=4?cards:bank;
 const available=new Set(pool.map(c=>c.en.trim().toLowerCase()).filter(Boolean)).size;
 const enabled=cards.length>0&&available>=2;
 setPage(`<p class="eyebrow">Test your recall</p><h1>Quiz</h1>
 ${picker('Quiz collection',scope,stars)}
 <section class="hero"><p class="eyebrow">English meanings</p><div class="count">${cards.length}</div>
 <p>${cards.length?'Choose the meaning of each word in random order.':'No saved words with English definitions in this selection.'}</p>
 <button class="primary full" id="start-quiz" ${enabled?'':'disabled'}>Start quiz</button></section>
 <p class="muted">${!enabled?'Save words with at least two different definitions to play. ':''}Quiz results do not change your review schedule.</p>
 <button class="secondary full" data-go="groups">Import GregMat groups</button>`);
 bindPicker(bank,scope,stars,(s,f)=>quizPage(bank,setPage,esc,s,f));
 get('start-quiz').onclick=()=>start(cards);
 function start(items){
  session={bank,scope,stars,pool,items:shuffle([...items]),i:0,missed:[],selected:null,options:null};
  question();
 }
 function question(){
  const q=session,card=q.items[q.i];
  if(!card)return finish(q);
  const answer=card.en.trim();
  q.options??=choices(card,q.pool);
  const done=q.selected!==null;
  setPage(`<div class="row"><span class="eyebrow">Quiz · ${q.i+1} / ${q.items.length}</span><button class="collection-link" id="quit-quiz">End quiz</button></div>
  <progress class="quiz-progress" max="${q.items.length}" value="${q.i+Number(done)}"></progress>
  <h1>${esc(card.word)}</h1><p class="muted">Which meaning fits?</p>
  <div class="stack">${q.options.map((text,i)=>'<button class="quiz-option '+(done?(text===answer?'correct':q.selected===i?'incorrect':''):'')+'" data-option="'+i+'" '+(done?'disabled':'')+'>'+ (done&&text===answer?'✓ ':done&&q.selected===i?'✕ ':'')+esc(text)+'</button>').join('')}</div>
  ${q.options.length===1&&!done?'<p>Only one distinct meaning available.</p>':''}
  ${done?'<section class="quiz-feedback" role="status"><strong>'+(q.options[q.selected]===answer?'Correct':'Correct answer · '+esc(answer))+'</strong><p>'+esc(card.ko)+'</p><button class="primary full" id="quiz-next">'+(q.i+1===q.items.length?'See results':'Next word')+'</button></section>':''}`);
  get('quit-quiz').onclick=()=>{if(!q.i&&!done||confirm('End this quiz and discard its score?')){session=null;quizPage(bank,setPage,esc,q.scope,q.stars)}};
  if(done){
   get('quiz-next').onclick=()=>{q.i++;q.options=null;q.selected=null;question()};
   get('quiz-next').focus();
  }else for(const b of document.querySelectorAll('[data-option]'))b.onclick=()=>{
   if(q.selected!==null)return;
   q.selected=+b.dataset.option;
   if(q.options[q.selected]!==answer)q.missed.push(card);
   question();
  };
 }
 function finish(q){
  const score=q.items.length-q.missed.length;
  setPage(`<p class="eyebrow">${groupLabel(q.scope,q.stars)}</p><h1>Quiz complete</h1>
  <section class="hero"><p class="eyebrow">Correct answers</p><div class="count">${score} / ${q.items.length}</div>
  ${q.missed.length?'<button class="primary full" id="retry-quiz">Retry missed words · '+q.missed.length+'</button>':'<p>Every answer correct!</p>'}</section>
  <button class="secondary full" id="new-quiz">New quiz</button>
  ${q.missed.map(c=>'<article class="card"><h2>'+esc(c.word)+'</h2>'+esc(c.en)+'<p class="muted">'+esc(c.ko)+'</p></article>').join('')}`);
  if(q.missed.length)get('retry-quiz').onclick=()=>start(q.missed);
  get('new-quiz').onclick=()=>{session=null;quizPage(bank,setPage,esc,q.scope,q.stars)};
 }
}
