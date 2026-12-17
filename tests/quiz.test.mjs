import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {quizCards,choices} from '../public/quiz.js';
import {groupLabel} from '../public/group-picker.js';
import {createBankIndex,searchBank} from '../public/search.js';
import {playlist} from '../public/playlist.js';
const bank=Object.values(JSON.parse(fs.readFileSync('public/gregmat-entries.json'))).map(c=>({...c,starred:c.word==='cumbersome'}));
test('overlapping and non-adjacent groups match across study, search, quiz and listening',()=>{
 const index=createBankIndex(bank);
 assert.equal(groupLabel('3,4,5,6,7,12'),'Groups 3–7, 12');
 for(const stars of [false,true]){
  const cards=quizCards(bank,'11,22',stars);
  assert.equal(cards.length,stars?1:59);
  const words=cards.map(c=>c.word).sort();
  assert.deepEqual(searchBank(index,'','11,22',stars).map(c=>c.word).sort(),words);
  assert.deepEqual(playlist(bank,'11,22',[],stars).map(c=>c.word).sort(),words);
 }
});
test('quiz answers are distinct and avoid known synonyms when alternatives exist',()=>{
 const pool=bank.slice(0,30);
 const card={...pool[0],synonyms:[pool[1].word]};
 const options=choices(card,pool);
 assert.equal(new Set(options).size,4);
 assert.ok(options.includes(card.en.trim()));
 assert.ok(!options.includes(pool[1].en.trim()));
});

test('skipping and revisiting questions preserves choices, grades once and returns to unanswered items',async()=>{
 const {quizPage}=await import('../public/quiz.js');
 let html,buttons,options;
 const get=id=>buttons.get(id);
 const render=s=>{
  html=s;
  buttons=new Map([...s.matchAll(/id="([^"]+)"/g)].map(([,id])=>[id,{focus(){}}]));
  options=[...s.matchAll(/data-option="(\d+)"[^>]*>([^<]+)/g)].map(([,option,text])=>({dataset:{option},text}));
 };
 globalThis.document={getElementById:get,querySelectorAll:()=>options};
 try{
  quizPage(bank.slice(0,4),render,String,'',false);
  get('start-quiz').onclick();
  const first=options.map(o=>o.text);
  get('quiz-next').onclick();
  const second=options.map(o=>o.text);
  options[1].onclick();
  get('quiz-prev').onclick();
  assert.deepEqual(options.map(o=>o.text),first);
  get('quiz-next').onclick();
  assert.match(html,/1 answered/);
  assert.deepEqual(options.map(o=>o.text.replace(/^[✓✕] /,'')),second);
  assert.ok(options.every(o=>!o.onclick));
  for(let i=0;i<2;i++){get('quiz-next').onclick();options[0].onclick()}
  get('quiz-next').onclick();
  assert.match(html,/Question 1 of 4/);
  options[0].onclick();
  get('quiz-results').onclick();
  assert.match(html,/Quiz complete/);
  get('new-quiz').onclick();
 }finally{delete globalThis.document}
});

test('question retries preserve other answers and first-try scores, both replays reset progress',async()=>{
 const {quizPage}=await import('../public/quiz.js');
 const cards=bank.slice(0,4);
 let html,buttons,options;
 const get=id=>buttons.get(id);
 const render=s=>{
  html=s;
  buttons=new Map([...s.matchAll(/id="([^"]+)"/g)].map(([,id])=>[id,{focus(){}}]));
  options=[...s.matchAll(/data-option="(\d+)"[^>]*>([^<]+)/g)].map(([,option,text])=>({dataset:{option},text}));
 };
 const current=()=>cards.find(c=>html.includes('<h1>'+c.word+'</h1>'));
 const answer=right=>options.find(o=>(o.text===current().en.trim())===right).onclick();
 globalThis.document={getElementById:get,querySelectorAll:()=>options};
 try{
  quizPage(cards,render,String,'',false);
  get('mode-classic').onclick();
  get('start-quiz').onclick();
  answer(true);
  get('quiz-next').onclick();
  const missed=current();
  for(let i=0;i<2;i++){
   answer(false);
   assert.doesNotMatch(html,/quiz-option correct/);
   get('retry-question').onclick();
   assert.equal(current(),missed);
   assert.match(html,/1 answered/);
  }
  answer(true);
  assert.match(html,/Correct on retry/);
  for(let i=0;i<2;i++){get('quiz-next').onclick();answer(true)}
  get('quiz-next').onclick();
  assert.match(html,/3 \/ 4/);
  assert.match(html,/1 corrected on retry/);
  assert.match(html,/Retry missed · 1/);
  get('retry-all').onclick();
  assert.match(html,/0 answered/);
  const replayed=new Set();
  for(let i=0;i<4;i++){
   replayed.add(current());
   answer(current()!==missed);
   get('quiz-next').onclick();
  }
  assert.deepEqual(replayed,new Set(cards));
  get('retry-quiz').onclick();
  assert.equal(current(),missed);
  assert.match(html,/Question 1 of 1/);
  answer(true);get('quiz-next').onclick();
  assert.match(html,/1 \/ 1/);
  assert.ok(get('retry-all'));
  assert.ok(!get('retry-quiz'));
  get('new-quiz').onclick();
 }finally{delete globalThis.document}
});

test('incomplete Blind Match guesses stay editable, unscored and spoiler-free until solved',async()=>{
 const {quizPage}=await import('../public/quiz.js');
 // With three disjoint pairs and no other cards, every valid board needs all three.
 const words=['quiet','silent','quick','fast','little','small'];
 const cards=words.map((word,i)=>({word,en:word,ko:'뜻',pos:'adj',synonyms:[words[i^1]]}));
 let html,controls,tiles;
 const get=id=>controls.get(id);
 const render=markup=>{
  html=markup;
  controls=new Map([...html.matchAll(/id="([^"]+)"([^>]*)/g)].map(([,id,attrs])=>[id,{
   hidden:attrs.includes('hidden'),parentElement:{dataset:{}},firstElementChild:{},
   setAttribute(){},focus(){},scrollIntoView(){}
  }]));
  tiles=new Map([...html.matchAll(/id="(pick-\d+)"[^>]*><span><\/span>(\w+)/g)].map(([,id,w])=>[w,get(id)]));
 };
 globalThis.document={getElementById:get};
 try{
  quizPage(cards,render,String,'',false);
  get('mode-blind').onclick();
  get('start-quiz').onclick();
  for(let i=0;i<words.length;i+=2){
   tiles.get(words[i]).onclick();
   assert.equal(get('partial-match').hidden,true);
   tiles.get(words[i+1]).onclick();
   get('submit-match').onclick();
   if(i<4){
    assert.equal(get('partial-match').hidden,false);
    assert.match(html,/0 answered/);
    assert.doesNotMatch(html,/answer-pair|answer-meaning|pair-gloss/);
   }
  }
  assert.match(html,/1 answered/);
  assert.match(html,/Perfect/);
  get('quiz-next').onclick();
  assert.match(html,/1 \/ 1/);
  get('new-quiz').onclick();
 }finally{delete globalThis.document}
});
