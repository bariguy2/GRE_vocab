import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createBankIndex,searchBank} from '../public/search.js';
import {inStudySelection} from '../public/gregmat-groups.js';
const bank=Object.values(JSON.parse(fs.readFileSync(new URL('../public/gregmat-entries.json',import.meta.url),'utf8'))).map((c,i)=>({...c,starred:i%3===0}));
test('indexed search preserves English, Korean, synonym and group/star matching',()=>{
 const index=createBankIndex(bank);
 for(const q of ['', 'a','ABOUND','풍부','impartial','stem from','no-match-xyz'])for(const group of ['',1,22,34])for(const starred of [false,true]){
  const before=bank.filter(c=>inStudySelection(c,group,starred)).filter(c=>[c.word,c.ko,c.en,...c.synonyms].join(' ').toLowerCase().includes(q.toLowerCase())).sort((a,b)=>a.word.localeCompare(b.word));
  assert.deepEqual(searchBank(index,q,group,starred).map(c=>c.word),before.map(c=>c.word));
 }
});
test('index refresh reflects edited definitions, stars, additions and removals',()=>{
 const first=createBankIndex(bank),changed={...bank[0],ko:'새로운뜻',starred:true};
 const next=[changed,...bank.slice(2),{...changed,word:'new entry'}];const refreshed=createBankIndex(next);
 assert.equal(refreshed.byWord.get(changed.word),changed);
 assert.equal(refreshed.byWord.has(bank[1].word),false);
 assert.equal(searchBank(refreshed,'새로운뜻').length,2);
 assert.equal(first.byWord.get(bank[0].word),bank[0]);
});
test('full collection remains available for paging and counts shared group words',()=>{
 const index=createBankIndex(bank),matches=searchBank(index);
 const paged=[];for(let offset=0;offset<matches.length;offset+=60)paged.push(...matches.slice(offset,offset+60));
 assert.equal(paged.length,1019);assert.equal(new Set(paged.map(c=>c.word)).size,1019);
 assert.equal(index.groupCounts.get(11),30);assert.equal(index.groupCounts.get(22),30);
});
