import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createPool,quizCards,buildQuiz,evaluate,selectWord} from '../public/quiz-engine.js';
import {gregmatGroups} from '../public/gregmat-groups.js';
import {prompts} from '../public/quiz-prompts.js';

const bank=Object.values(JSON.parse(fs.readFileSync('public/gregmat-entries.json')));
const card=(word,synonyms=[])=>({word,synonyms,pos:'adj',en:'definition of '+word,ko:'뜻',example:'The speaker was remarkably '+word+' during the entire debate.'});

test('prefer selected, then other saved, then reverse-linked, then unsaved synonyms',()=>{
 const x=card('quiet',['silent','CALM',' still ']);
 const calm=card('calm'),still=card('still'),hushed=card('hushed',['quiet']);
 for(const [available,targets,expected] of [
  [[x,calm,still,hushed],[x,still],['still']],
  [[x,calm,hushed],[x],['calm']],
  [[x,hushed],[x],['hushed']],
  [[x],[x],['silent','calm','still']]
 ]){
  const pool=createPool([...available,...bank.slice(0,25)],targets);
  assert.deepEqual(pool.partners.get(x),expected);
  for(const mode of ['blind','sentence']){
   const item=buildQuiz(pool,mode).find(q=>q.card===x);
   assert.equal(item.card,x);
   assert.ok(expected.includes(item.pairs[0][1]));
  }
 }
});

test('all 34 groups work individually, with unique options and disjoint known matches',()=>{
 for(const group of gregmatGroups){
  const selected=quizCards(bank,String(group.id),false);
  const pool=createPool(bank,selected);
  for(const mode of ['mixed','classic','blind','sentence']){
   const items=buildQuiz(pool,mode,10);
   assert.equal(items.length,10,group.id+' '+mode);
   if(mode==='mixed')assert.equal(new Set(items.map(i=>i.mode)).size,3);
   for(const item of items){
    assert.ok(selected.includes(item.card));
    if(item.mode==='classic')continue;
    const words=item.options.map(o=>o.word);
    assert.equal(new Set(words).size,6);
    assert.equal(item.options.length,6);
    const paired=item.pairs.flat();
    assert.equal(new Set(paired).size,paired.length);
    assert.ok(paired.every(w=>words.includes(w)));
    if(item.mode==='sentence'){
     assert.equal(item.pairs.length,1);
     assert.equal(item.prompt.text.split('___').length,2);
     assert.equal(evaluate(item,[...item.pairs[0]].reverse()),'perfect');
     if(item.trap)assert.equal(evaluate(item,item.trap),'incorrect');
    }else{
     assert.ok(item.pairs.length>=1&&item.pairs.length<=3);
     for(const [i,a] of words.entries())for(const b of words.slice(i+1)){
      assert.equal(pool.related(a,b),item.pairs.some(p=>p.includes(a)&&p.includes(b)));
     }
    }
   }
  }
 }
});
test('matching is reversible and exact, partial and wrong matches have distinct scores',()=>{
 const item={mode:'blind',pairs:[['a','b'],['c','d'],['e','f']]};
 let draft=[];
 for(const word of ['b','a','c','d','e','f'])draft=selectWord(item,draft,word);
 assert.equal(evaluate(item,draft),'perfect');
 draft=selectWord(item,draft,'c');
 assert.deepEqual(draft,[['b','a'],['e','f']]);
 assert.equal(evaluate(item,draft),'incomplete');
 assert.equal(evaluate(item,[['a','d']]),'incorrect');
 assert.equal(evaluate(item,[['b','a'],['a','b']]),'incorrect');
 assert.deepEqual(selectWord(item,[['b']],'b'),[]);
 assert.deepEqual(selectWord({mode:'sentence'},['a','b'],'c'),['a','b']);
});
test('star-only targets remain in scope and examples use whole words only',()=>{
 const cards=bank.map(c=>({...c,starred:c.word==='taciturn'}));
 const pool=createPool(cards,quizCards(cards,'1,2',true));
 for(const mode of ['blind','sentence','mixed','classic']){
  const q=buildQuiz(pool,mode);
  assert.equal(q.length,1);
  assert.equal(q[0].card.word,'taciturn');
  if(q[0].pairs)assert.ok(['reticent','laconic'].includes(q[0].pairs[0][1]));
 }
 const bad={...card('art',['craft']),example:'The artist made a particularly fine drawing.'};
 assert.equal(createPool([bad],[bad]).sentences.size,0);
 assert.deepEqual(buildQuiz(createPool([bad],[bad]),'blind'),[]);
});
test('authored prompts cover each group, contain one blank and include a real clue',()=>{
 for(const g of gregmatGroups)assert.ok(g.words.some(w=>prompts.has(w)));
 for(const [w,p] of prompts){
  assert.ok(bank.some(c=>c.word===w));
  assert.ok(p.clue&&p.text.includes(p.clue));
  assert.equal(p.text.split('___').length,2);
 }
});
