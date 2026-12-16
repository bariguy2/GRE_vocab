import test from 'node:test';
import assert from 'node:assert/strict';
import {createReviewSession,DAY} from '../public/core.js';

const words=['abound','cursory','erratic'].map(word=>({word,interval:5,reviews:4}));

test('previous follows the shuffle, preserves reveals and cannot skip unrated words',()=>{
 const session=createReviewSession(words,()=>0);
 session.previous();
 session.next();
 assert.equal(session.index,0);
 const order=[];
 for(let i=0;i<3;i++){
  order.push(session.current.word);
  session.current.revealed=true;
  if(i<2)session.rate(session.current,'good',()=>{});
 }
 assert.deepEqual(order,['cursory','erratic','abound']);
 session.previous();
 session.previous();
 assert.equal(session.current.word,order[0]);
 assert.equal(session.current.grade,'good');
 session.next();
 session.next();
 session.next();
 assert.equal(session.current.word,order[2]);
 assert.equal(session.current.revealed,true);
 assert.equal(session.current.grade,null);
});

test('revisiting the last card preserves its rating or replaces it without double counting',()=>{
 let card=words[0];
 const session=createReviewSession([card]);
 const save=updated=>{card=updated};
 session.current.revealed=true;
 session.rate(card,'again',save);
 assert.equal(session.current,undefined);
 session.previous();
 assert.equal(session.current.grade,'again');
 session.rate(card,'again',()=>assert.fail('same grade must not reschedule'));
 session.previous();
 session.rate({...card,starred:true},'good',save);
 assert.equal(card.reviews,5);
 assert.equal(card.starred,true);
 assert.equal(card.interval,12);
 assert.equal(card.due-card.lastReview,12*DAY);
 session.previous();
 session.rate(card,'again',save);
 assert.equal(card.due-card.lastReview,600000);
 assert.equal(card.reviews,5);
});

test('a failed save keeps the current card and its previous rating',()=>{
 const session=createReviewSession([words[0]]);
 session.current.revealed=true;
 session.rate(words[0],'good',()=>{});
 session.previous();
 assert.throws(()=>session.rate(words[0],'again',()=>{throw Error('full')}),/full/);
 assert.equal(session.index,0);
 assert.equal(session.current.grade,'good');
});
