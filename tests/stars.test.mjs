import test from 'node:test';
import assert from 'node:assert/strict';
import {toggleStar,removeStars,schedule,validCard,appendNewCards} from '../public/core.js';
import {createBankIndex,searchBank} from '../public/search.js';
import {inStudySelection} from '../public/gregmat-groups.js';
const card={word:'abound',ko:'풍부하다',en:'exist in large numbers',pos:'v.',example:'Birds abound here.',translation:'새가 많다.',breakdown:'root',memoryTip:'tip',synonyms:[],antonyms:[],note:'My note',question:'',due:100,interval:12,reviews:9,lastReview:50};
test('starring old cards changes no vocabulary or review data and survives backup serialization',()=>{
 assert.ok(validCard(card));const starred=toggleStar(card);assert.equal(starred.starred,true);
 const {starred:flag,...rest}=starred;assert.deepEqual(rest,card);assert.equal(card.starred,undefined);
 const restored=JSON.parse(JSON.stringify({version:1,words:[starred]})).words[0];assert.ok(validCard(restored));assert.equal(restored.starred,true);
 assert.equal(toggleStar(restored).starred,false);
});
test('review ratings and duplicate imports preserve the saved star choice',()=>{
 for(const starred of [true,false]){const saved={...card,starred};assert.equal(schedule(saved,'good',1000).starred,starred);assert.equal(schedule(saved,'again',1000).starred,starred);assert.deepEqual(appendNewCards([saved],[{...card,starred:!starred}]),[saved]);}
});
test('bulk removal respects group and search filters and only changes stars',()=>{
 const saved={...card,starred:true};
 const cards=[saved,{...saved,word:'adulterate'},{...saved,word:'amorphous',en:'shapeless'},{...card,word:'austere'}];
 const matches=searchBank(createBankIndex(cards),'large numbers','1',true);
 const next=removeStars(cards,matches);
 assert.deepEqual(next,[{...saved,starred:false},...cards.slice(1)]);
 assert.equal(saved.starred,true);
 assert.deepEqual(removeStars(next,[]),next);
});
test('bulk removal includes every page and keeps unstarred entries unchanged',()=>{
 const cards=Array.from({length:135},(_,i)=>({...card,word:'term '+i,starred:i%2===0}));
 const matches=searchBank(createBankIndex(cards),'','',true);
 assert.equal(matches.length,68);
 assert.deepEqual(removeStars(cards,matches),cards.map(c=>({...c,starred:false})));
});
test('starred filter combines with groups and supports non-GregMat words',()=>{
 const cards=[{...card,starred:true},{...card,word:'adulterate',starred:true},{...card,word:'amorphous'},{...card,word:'my own phrase',starred:true}];
 assert.equal(cards.filter(c=>inStudySelection(c,'',true)).length,3);
 assert.deepEqual(cards.filter(c=>inStudySelection(c,1,true)).map(c=>c.word),['abound']);
 assert.equal(cards.filter(c=>inStudySelection(c,1,false)).length,2);
 assert.equal(cards.filter(c=>inStudySelection(c,'',false)).length,4);
});
