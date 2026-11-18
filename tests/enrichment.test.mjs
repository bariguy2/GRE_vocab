import test from 'node:test';
import assert from 'node:assert/strict';
import {mergeDetails,needsDetails} from '../public/core.js';
const card={word:'probity',pos:'n.',ko:'청렴',en:'',example:'',translation:'',breakdown:'',synonyms:['integrity'],antonyms:[],question:'TCSE-3514',note:'my note',due:123,interval:7,reviews:4,lastReview:100,tableSource:true,enrichmentPending:true};
const generated={word:'probity',pos:'noun',ko:'정직',en:'honesty',example:'She showed probity.',translation:'그녀는 청렴함을 보였다.',breakdown:'From Latin probitas.',memoryTip:'Picture an honest judge; recall the meaning tomorrow.',synonyms:['honesty'],antonyms:['dishonesty']};
test('enrichment fills missing content and preserves source and study history',()=>{const next=mergeDetails(card,generated);assert.equal(needsDetails(next),false);for(const k of ['word','pos','ko','synonyms','question','note','due','interval','reviews','lastReview','tableSource'])assert.deepEqual(next[k],card[k]);assert.equal(next.example,generated.example);assert.equal(next.enrichmentPending,false);assert.equal(card.example,'');});
test('enrichment preserves manually edited content',()=>{assert.equal(mergeDetails({...card,example:'My example.'},generated).example,'My example.');});
test('incomplete generation cannot replace a saved entry',()=>{assert.throws(()=>mergeDetails(card,{...generated,breakdown:''}));assert.equal(card.enrichmentPending,true);});
