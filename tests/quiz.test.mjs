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
