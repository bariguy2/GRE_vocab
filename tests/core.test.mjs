import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeQuestion,parseTable,schedule,validCard,vocabularyWord,DAY} from '../public/core.js';
test('normalizes only supported question IDs',()=>{assert.equal(normalizeQuestion('tcse 03674'),'TCSE-3674');assert.equal(normalizeQuestion('RCCR-10'),'RCCR-10');assert.equal(normalizeQuestion('../secrets'),null);});
test('extracts table columns without changing source synonyms',()=>{const rows=parseTable('| 단어 | 품사 | 핵심뜻 | 대표 동의어 |\n| --- | --- | --- | --- |\n| **expedient** | adj. | 실리적인 | advantageous, politic |');assert.deepEqual(rows,[{word:'expedient',pos:'adj.',ko:'실리적인',synonyms:['advantageous','politic'],tableSource:true}]);});
test('tab-separated source tables work',()=>assert.equal(parseTable('erratic\tadj.\t변덕스러운\tinconsistent, unpredictable')[0].synonyms[1],'unpredictable'));
test('review schedules persist meaningful future intervals',()=>{const c={interval:0,reviews:0};assert.equal(schedule(c,'again',0).due,600000);assert.equal(schedule(c,'good',0).due,DAY);const easy=schedule(c,'easy',0);assert.equal(easy.due,4*DAY);assert.equal(schedule(easy,'good',0).interval,10);assert.equal(c.reviews,0);assert.throws(()=>schedule(c,'invalid'));});
test('invalid backups cannot overwrite the bank',()=>{assert.equal(validCard({word:'test'}),false);assert.equal(validCard({word:'test',ko:'뜻',en:'meaning',example:'example',translation:'예문',breakdown:'root',pos:'n.',note:'',question:'',synonyms:[],antonyms:[],due:0,interval:0,reviews:0}),true);});

test('word-form normalization supports arrows without permitting arbitrary symbols',()=>{assert.equal(vocabularyWord('renounce → renouncing'),'renouncing');assert.equal(vocabularyWord('renounce -> renouncing'),'renouncing');assert.equal(vocabularyWord('derive from'),'derive from');assert.equal(vocabularyWord('bad / input → word'),'bad / input → word');assert.equal(vocabularyWord('renounce →'),'renounce →');});
