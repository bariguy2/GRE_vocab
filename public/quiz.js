import {picker,bindPicker,groupLabel} from './group-picker.js';
import {quizCards,createPool,buildQuiz,shuffle,selectWord,evaluate} from './quiz-engine.js';
export {quizCards,choices} from './quiz-engine.js';

const modes={
 blind:['Blind Match','Find every synonym pair. The number of pairs is hidden.','M4 6h5m6 0h5M4 18h5m6 0h5M9 6l6 12M9 18l6-12'],
 sentence:['Sentence Equivalence','Choose two words that give the sentence the same meaning.','M3 5h18M3 12h4m4 0h10M3 19h18'],
 classic:['Classic','Pick the English definition that fits the word.','M3 5l2 2 3-4m3 2h10M3 12h4m4 0h10M3 19h4m4 0h10'],
 mixed:['Mixed','Switch between all available question types in random order.','M3 6h3c6 0 6 12 12 12h3m-4-4 4 4-4 4M3 18h3q2 0 4-3m4-6q2-3 4-3h3m-4-4 4 4-4 4']
};
const get=id=>document.getElementById(id);
let session,preferences;
try{preferences=JSON.parse(localStorage.getItem('gre-quiz-settings-v1'))}catch{}

// Star changes keep the active quiz, including unsubmitted guesses and filters.
export function syncQuizStars(previous,next){
 if(session?.bank===previous)session.bank=next;
}

function explanation(item,esc,starButton){
 const {mode,prompt,card}=item;
 const definitions=item.options.map(({word,card:c})=>`<div class="answer-meaning">
  <div><b>${esc(word)}</b> <span lang="ko">${esc(c.ko)}</span><p>${esc(c.en)}</p></div>
  ${starButton({word},c)}</div>`).join('');
 if(mode==='classic')return `<p><b>${esc(card.word)}</b> · ${esc(card.ko)}</p><p>${esc(card.en)}</p>
  <details><summary>Review choices</summary>${definitions}</details>`;
 const pairs=item.pairs.map(([a,b])=>{
  const source=item.options.find(o=>o.word===a).card;
  return `<p class="answer-pair">${esc(a)} <span>≈</span> ${esc(b)}</p>`+
   (prompt?'':`<p class="pair-gloss">${esc(source.en)} · <span lang="ko">${esc(source.ko)}</span></p>`);
 }).join('');
 let reason='';
 if(prompt){
  reason=prompt.clue?`<p>“${esc(prompt.clue)}” points to this meaning.</p>`:
   `<p>${esc(card.example)}</p><p lang="ko">${esc(prompt.translation||'')}</p>`;
  reason+=`<p>${esc(card.en)} · ${esc(card.ko)}</p>`;
  if(item.trap){
   const other=item.options.find(o=>o.word===item.trap[0]).card;
   reason+=`<p class="help">The other pair, ${esc(item.trap.join(' / '))}, means “${esc(other.en)}”.</p>`;
  }
 }
 return `${pairs}${reason}<details><summary>All six meanings</summary>${definitions}</details>`;
}

export function quizPage(bank,setPage,esc,scope,stars,starButton=()=>''){
 if(session?.bank===bank)return question();
 session=null;
 if(preferences?.scope!==undefined){scope=preferences.scope;stars=preferences.stars}
 const cards=quizCards(bank,scope,stars);
 const pool=createPool(bank,cards);
 let mode=Object.hasOwn(modes,preferences?.mode)?preferences.mode:bank.length>=6?'blind':'classic';
 let size=[5,10,20,0].includes(preferences?.size)?preferences.size:10;
 function remember(){
  preferences={scope,stars,mode,size};
  try{localStorage.setItem('gre-quiz-settings-v1',JSON.stringify(preferences))}catch{}
 }
 function setup(){
  const count=mode==='sentence'?pool.sentences.size:mode==='blind'?pool.partners.size:cards.length;
  const total=cards.length+pool.others.length;
  const ready=count>0&&total>=2;
  const info=!cards.length?'Choose a group with saved words and English definitions.':
   !count?'No suitable synonym pairs here. Try a wider selection or Classic.':
   total<2?'Save more words to create answer choices.':'';
  setPage(`<h1>Quiz</h1>${picker('Quiz collection',scope,stars)}
   <div class="quiz-modes" role="group" aria-label="Quiz mode">${Object.entries(modes).map(([id,[name,,icon]])=>
    `<button id="mode-${id}" aria-pressed="${mode===id}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icon}"/></svg>${name}</button>`).join('')}</div>
   <section class="hero quiz-launch">
    <p class="eyebrow">${cards.length} selected ${cards.length===1?'word':'words'}</p>
    <p>${modes[mode][1]}</p>
    <div class="quiz-length" role="group" aria-label="Maximum questions">${[5,10,20,0].map(n=>`<button id="size-${n}" aria-pressed="${size===n}">${n||'All'}</button>`).join('')}</div>
    <button class="primary full" id="start-quiz" ${ready?'':'disabled'}>Start quiz</button>
   </section>
   <p id="quiz-status" role="status">${info}</p>
   <p class="help">Up to ${Math.min(size||count,count)} questions. Targets come from your selection. Other choices may come from your bank. ${mode==='classic'?'':'Saved synonyms come first. Unsaved ones are included only when needed.'}</p>
   <p class="help">Quizzes don’t change your review schedule.</p>
   <button class="secondary full" data-go="groups">Import GregMat groups</button>`);
  bindPicker(bank,scope,stars,(s,f)=>{scope=s;stars=f;remember();quizPage(bank,setPage,esc,s,f,starButton)});
  for(const id of Object.keys(modes))get('mode-'+id).onclick=()=>{mode=id;remember();setup()};
  for(const n of [5,10,20,0])get('size-'+n).onclick=()=>{size=n;remember();setup()};
  get('start-quiz').onclick=()=>{
   const items=buildQuiz(pool,mode,size||Infinity);
   if(!items.length){
    get('quiz-status').textContent='Too few distinct choices to make a fair question. Try Classic or save more words.';
    return;
   }
   remember();start(items);
  };
 }
 setup();
 function start(items){
  session={bank,scope:preferences.scope,stars:preferences.stars,items,i:0,answers:new Map(),drafts:new Map(),incomplete:new Set(),misses:new Set()};
  question();
 }
 function question(){
  const q=session,item=q.items[q.i];
  if(!item)return finish(q);
  const {card,options,mode:type}=item;
  const classic=type==='classic',blind=type==='blind';
  const selected=q.answers.get(q.i),done=!!selected,last=q.i===q.items.length-1;
  const remaining=q.items.length-q.answers.size;
  const nextLabel=!last?'Next':!remaining||(!done&&remaining===1)?'See results':'Unanswered ('+remaining+')';
  let draft=q.drafts.get(q.i)||[];
  const correct=selected?.result==='perfect';
  const label=correct?(q.misses.has(q.i)?'Correct on retry':classic?'Correct':'Perfect'):selected?.result==='incomplete'?'Incomplete':'Incorrect';
  function feedback(){
   if(!done){
    if(!blind)return '';
    const hidden=q.incomplete.has(q.i)?'':'hidden';
    return `<div id="partial-match" ${hidden}>
     <div id="quiz-feedback" class="quiz-feedback incomplete" role="status"><strong>Incomplete</strong></div>
     <button class="collection-link full" id="reveal-match">Show answer and mark missed</button>
    </div>`;
   }
   const explanationView=classic&&correct?explanation(item,esc,starButton):
    `<details ${selected.result==='incomplete'?'open':''}><summary>Answer explanation</summary>${explanation(item,esc,starButton)}</details>`;
   return `<section id="quiz-feedback" class="quiz-feedback ${selected.result}" role="status">
    <strong>${label}</strong>
    ${correct?'':'<button class="secondary full" id="retry-question">Try again</button>'}
    ${explanationView}</section>`;
  }
  function classicView(){
   return `<div class="row quiz-word"><h1>${esc(card.word)}</h1>${starButton(card)}</div><p class="muted">Which meaning fits?</p>
    <div class="stack">${options.map(({word,card:c},i)=>{
     const mark=done&&selected.word===word?(correct?'correct':'incorrect'):'';
     return `<button class="quiz-option ${mark}" data-option="${i}" ${done?'disabled':''}>${mark==='correct'?'✓ ':mark?'✕ ':''}${esc(c.en.trim())}</button>`;
    }).join('')}</div>`;
  }
  function pairView(){
   return `<p class="eyebrow">${modes[type][0]}</p>
    ${blind?'<h2>Match all synonyms</h2><p class="help">Tap two words to pair them. Tap either again to undo.</p>':
     `<p class="quiz-sentence">${esc(item.prompt.text).replace('___','<span aria-label="blank">_____</span>')}</p><p class="help">Choose two words that give the same meaning.</p>`}
    <div class="pair-grid">${options.map(({word,card:c},i)=>`
     <div class="pair-tile"><button class="pair-word" id="pick-${i}" ${done?'disabled':''}><span></span>${esc(word)}</button>${starButton({word},c)}</div>`).join('')}</div>`;
  }
  setPage(`<div class="quiz-bar"><div class="row"><div><strong>Question ${q.i+1} of ${q.items.length}</strong>
   <small>${q.answers.size} answered</small></div>
   <button id="quit-quiz"><span aria-hidden="true">×</span> End quiz</button></div>
   <progress aria-label="Questions answered" class="quiz-progress" max="${q.items.length}" value="${q.answers.size}"></progress></div>
   ${classic?classicView():pairView()}
   ${feedback()}
   <div class="quiz-nav ${!classic&&!done?'quiz-submit-nav':''}"><button class="secondary" id="quiz-prev" ${q.i===0?'disabled':''}>Previous</button>
   ${classic||done?'':'<button class="primary" id="submit-match">Submit</button>'}
   <button class="${classic||done?'primary':'secondary'}" id="quiz-next" ${last&&!done&&remaining===1?'disabled':''}>${nextLabel}</button></div>
   ${!remaining&&!last?'<button id="quiz-results" class="collection-link full">See results</button>':''}`);
  get('quit-quiz').onclick=()=>{
   if((!q.answers.size&&!q.misses.size&&![...q.drafts.values()].some(d=>d.length))||confirm('End this quiz and discard your answers?')){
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
  if(done&&!correct)get('retry-question').onclick=()=>{
   // Keep the first miss and every other answer. Reopen just this question.
   q.answers.delete(q.i);
   q.drafts.delete(q.i);
   question();
  };
  function submit(selection,reveal=false){
   if(q.answers.has(q.i)||item!==q.items[q.i])return;
   const result=evaluate(item,selection);
   if(result==='incomplete'&&!reveal){
    // A correct subset is still a draft. Don't expose the key or record a miss.
    q.incomplete.add(q.i);
    get('partial-match').hidden=false;
    get('partial-match').scrollIntoView({block:'nearest'});
    return;
   }
   q.incomplete.delete(q.i);
   if(result!=='perfect')q.misses.add(q.i);
   q.answers.set(q.i,{result,word:classic?selection:null});
   question();
   get('quiz-next').focus({preventScroll:true});
   get('quiz-feedback').scrollIntoView?.({block:'nearest'});
  }
  if(classic){
   if(!done)for(const b of document.querySelectorAll('[data-option]'))b.onclick=()=>submit(options[+b.dataset.option].word);
   return;
  }
  function paint(){
   options.forEach(({word},i)=>{
    const b=get('pick-'+i);
    const group=blind?draft.findIndex(pair=>pair.includes(word)):draft.indexOf(word);
    const pending=blind&&draft[group]?.length===1;
    const mark=group<0?'':pending?'•':blind?String(group+1):'✓';
    b.parentElement.dataset.pair=group<0?'':pending?'pending':blind?mark:'1';
    b.setAttribute('aria-pressed',String(group>=0));
    b.setAttribute('aria-label',word+(pending?', select a partner':blind&&mark?', pair '+mark:''));
    b.firstElementChild.textContent=mark;
   });
   if(!done){
    get('submit-match').disabled=blind?!draft.length||draft.some(p=>p.length!==2):draft.length!==2;
    if(!blind)options.forEach(({word},i)=>{get('pick-'+i).disabled=draft.length===2&&!draft.includes(word)});
   }
  }
  paint();
  if(!done){
   if(blind)get('reveal-match').onclick=()=>submit(draft,true);
   options.forEach(({word},i)=>get('pick-'+i).onclick=()=>{
    if(q.incomplete.delete(q.i))get('partial-match').hidden=true;
    draft=selectWord(item,draft,word);
    q.drafts.set(q.i,draft);paint();
   });
   get('submit-match').onclick=()=>submit(draft);
  }
 }
 function finish(q){
  const missed=q.items.filter((_,i)=>q.misses.has(i));
  const corrected=[...q.misses].filter(i=>q.answers.get(i)?.result==='perfect').length;
  const score=q.items.length-missed.length;
  setPage(`<p class="eyebrow">${groupLabel(q.scope,q.stars)}</p><h1>Quiz complete</h1>
   <section class="hero"><p class="eyebrow">First try score</p><div class="count">${score} / ${q.items.length}</div>
   ${corrected?`<p>${corrected} corrected on retry</p>`:''}
   ${missed.length?'<button class="primary full" id="retry-quiz">Retry missed · '+missed.length+'</button>':'<p>Every answer correct!</p>'}</section>
   <button class="${missed.length?'secondary':'primary'} full" id="retry-all">Retry quiz</button>
   <button class="collection-link full" id="new-quiz">New quiz</button>
   ${missed.length?`<details class="quiz-misses"><summary>Review missed answers</summary>
    ${missed.map(item=>`<article class="card"><p class="eyebrow">${modes[item.mode][0]}</p>${explanation(item,esc,starButton)}</article>`).join('')}</details>`:''}`);
  // Reuse the exact questions, including their partners and distractors.
  function replay(items){
   start(shuffle(items.map(item=>({...item,options:shuffle([...item.options])}))));
  }
  get('retry-all').onclick=()=>replay(q.items);
  if(missed.length)get('retry-quiz').onclick=()=>replay(missed);
  get('new-quiz').onclick=()=>{session=null;quizPage(bank,setPage,esc,q.scope,q.stars,starButton)};
 }
}
