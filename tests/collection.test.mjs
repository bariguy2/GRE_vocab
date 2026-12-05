import test from 'node:test';
import assert from 'node:assert/strict';
import {gregmatGroups,groupsForWord,inGroup} from '../public/gregmat-groups.js';
import {planCollectionImport} from '../public/collection.js';
import fs from 'node:fs';
const entry=word=>({word,pos:'adj.',ko:'뜻',en:'meaning',example:'An example sentence.',translation:'예문',breakdown:'어원',memoryTip:'기억법',synonyms:[],antonyms:[]});
const entries=Object.fromEntries(gregmatGroups.flatMap(g=>g.words).map(w=>[w,entry(w)]));
test('all 34 screenshot groups have 30 entries, with 1019 unique words',()=>{
 assert.equal(gregmatGroups.length,34);assert.ok(gregmatGroups.every(g=>g.words.length===30));
 assert.equal(Object.keys(entries).length,1019);assert.deepEqual(groupsForWord('cumbersome'),[11,22]);
 assert.deepEqual(groupsForWord('stem from'),[33]);
});
test('import preserves existing cards byte for byte and is idempotent',()=>{
 const old={...entry('  ABOUND '),note:'My note',question:'old',due:9999999999999,interval:31,reviews:20,lastReview:123,created:1};
 const before=JSON.stringify(old);const result=planCollectionImport([old],entries,gregmatGroups.map(g=>g.id),1000);
 assert.equal(result.added,1018);assert.equal(result.skipped,1);assert.equal(JSON.stringify(result.bank[0]),before);
 assert.equal(result.bank[0],old);assert.equal(result.bank[1].due,1000);assert.equal(result.bank[1].reviews,0);
 const again=planCollectionImport(result.bank,entries,gregmatGroups.map(g=>g.id));
 assert.equal(again.added,0);assert.deepEqual(again.bank,result.bank);
});
test('selected group imports only its words and shared words are never duplicated',()=>{
 const first=planCollectionImport([],entries,[11]);assert.equal(first.added,30);
 const second=planCollectionImport(first.bank,entries,[22]);assert.equal(second.added,29);assert.equal(second.skipped,1);
 assert.equal(second.bank.filter(c=>inGroup(c,22)).length,30);
 assert.equal(second.bank.filter(c=>c.word==='cumbersome').length,1);
});
test('bad or partial collection leaves original bank untouched',()=>{
 const original=planCollectionImport([],entries,[1]).bank;const snapshot=JSON.stringify(original);
 assert.throws(()=>planCollectionImport(original,{},[2]),/incomplete/);
 assert.throws(()=>planCollectionImport(original,entries,[35]),/valid groups/);
 assert.throws(()=>planCollectionImport(original,entries,[]),/valid groups/);
 assert.equal(JSON.stringify(original),snapshot);
});
test('shipped cards cover every screenshot word with all study fields',()=>{
 const shipped=JSON.parse(fs.readFileSync(new URL('../public/gregmat-entries.json',import.meta.url),'utf8'));
 const result=planCollectionImport([],shipped,gregmatGroups.map(g=>g.id));
 assert.equal(result.added,1019);
 for(const c of result.bank){for(const field of ['ko','en','pos','example','translation','breakdown','memoryTip'])assert.ok(c[field].trim(),c.word+' '+field);assert.ok(c.synonyms.length,c.word);}
});
