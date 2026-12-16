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
