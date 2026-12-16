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
// A star change keeps the active question set fixed, even in a starred-only quiz.
export function syncQuizStars(previous,next){
 if(session?.bank===previous)session.bank=next;
}
export function quizPage(bank,setPage,esc,scope,stars,starButton=()=>''){
 const get=id=>document.getElementById(id);
 if(session&&session.bank===bank)return question();
 session=null;
 const cards=quizCards(bank,scope,stars);
 const pool=new Set(cards.map(c=>c.en.trim().toLowerCase())).size>=4?cards:bank;
 const available=new Set(pool.map(c=>c.en.trim().toLowerCase()).filter(Boolean)).size;
 const enabled=cards.length>0&&available>=2;
 setPage(`<p class="eyebrow">Test your recall</p><h1>Quiz</h1>
 ${picker('Quiz collection',scope,stars)}
 <section class="hero quiz-start"><p class="eyebrow">English meanings</p><div class="count">${cards.length}</div>
 <p>${cards.length?'words in random order':'No saved words with English definitions in this selection.'}</p>
 <button class="primary full" id="start-quiz" ${enabled?'':'disabled'}>Start quiz</button></section>
 <p class="muted">${!enabled?'Save words with at least two different definitions to play. ':''}Quiz scores are separate from your review schedule.</p>
 <button class="secondary full" data-go="groups">Import GregMat groups</button>`);
 bindPicker(bank,scope,stars,(s,f)=>quizPage(bank,setPage,esc,s,f,starButton));
 get('start-quiz').onclick=()=>start(cards);
 function start(items,source={bank,scope,stars,pool}){
  session={bank:source.bank,scope:source.scope,stars:source.stars,pool:source.pool,
   items:shuffle([...items]),i:0,missed:[],answers:new Map(),options:new Map()};
  question();
 }
 function question(){
  const q=session,card=q.items[q.i];
  if(!card)return finish(q);
  const answer=card.en.trim();
  if(!q.options.has(q.i))q.options.set(q.i,choices(card,q.pool));
  const options=q.options.get(q.i),selected=q.answers.get(q.i);
  const done=q.answers.has(q.i),last=q.i===q.items.length-1;
  const remaining=q.items.length-q.answers.size;
  const nextLabel=!last?'Next':!remaining?'See results':'Unanswered ('+remaining+')';
  setPage(`<div class="quiz-bar"><div class="row"><div><strong>Question ${q.i+1} of ${q.items.length}</strong>
   <small>${q.answers.size} answered</small></div>
   <button id="quit-quiz"><span aria-hidden="true">×</span> End quiz</button></div>
   <progress aria-label="Questions answered" class="quiz-progress" max="${q.items.length}" value="${q.answers.size}"></progress></div>
  <div class="row quiz-word"><h1>${esc(card.word)}</h1>${starButton(card)}</div><p class="muted">Which meaning fits?</p>
  <div class="stack">${options.map((text,i)=>'<button class="quiz-option '+(done?(text===answer?'correct':selected===i?'incorrect':''):'')+'" data-option="'+i+'" '+(done?'disabled':'')+'>'+ (done&&text===answer?'✓ ':done&&selected===i?'✕ ':'')+esc(text)+'</button>').join('')}</div>
  ${done?'<section class="quiz-feedback" role="status"><strong>'+(options[selected]===answer?'Correct':'Correct answer · '+esc(answer))+'</strong><p>'+esc(card.ko)+'</p></section>':''}
  <div class="quiz-nav"><button class="secondary" id="quiz-prev" ${q.i===0?'disabled':''}>Previous</button>
  <button class="primary" id="quiz-next" ${last&&!done&&remaining===1?'disabled':''}>${last&&!done&&remaining===1?'See results':nextLabel}</button></div>
  ${!remaining&&!last?'<button id="quiz-results" class="collection-link full">See results</button>':''}`);
  get('quit-quiz').onclick=()=>{
   if(!q.answers.size||confirm('End this quiz and discard your answers?')){
    session=null;quizPage(bank,setPage,esc,q.scope,q.stars,starButton);
   }
  };
  function move(i){q.i=i;question()}
  get('quiz-prev').onclick=()=>move(q.i-1);
  get('quiz-next').onclick=()=>{
   if(last&&remaining)move(q.items.findIndex((_,i)=>!q.answers.has(i)));
   else move(q.i+1);
  };
  if(get('quiz-results'))get('quiz-results').onclick=()=>move(q.items.length);
  if(!done)for(const b of document.querySelectorAll('[data-option]'))b.onclick=()=>{
   if(q.answers.has(q.i))return;
   const picked=+b.dataset.option;
   q.answers.set(q.i,picked);
   if(options[picked]!==answer)q.missed.push(card);
   question();
   get('quiz-next').focus({preventScroll:true});
  };
 }
 function finish(q){
  const score=q.items.length-q.missed.length;
  setPage(`<p class="eyebrow">${groupLabel(q.scope,q.stars)}</p><h1>Quiz complete</h1>
  <section class="hero"><p class="eyebrow">Correct answers</p><div class="count">${score} / ${q.items.length}</div>
  ${q.missed.length?'<button class="primary full" id="retry-quiz">Retry missed words · '+q.missed.length+'</button>':'<p>Every answer correct!</p>'}</section>
  <button class="secondary full" id="new-quiz">New quiz</button>
  ${q.missed.map(c=>'<article class="card"><div class="row quiz-word"><h2>'+esc(c.word)+'</h2>'+starButton(c)+'</div>'+esc(c.en)+'<p class="muted">'+esc(c.ko)+'</p></article>').join('')}`);
  if(q.missed.length)get('retry-quiz').onclick=()=>start(q.missed,q);
  get('new-quiz').onclick=()=>{session=null;quizPage(bank,setPage,esc,q.scope,q.stars,starButton)};
 }
}
