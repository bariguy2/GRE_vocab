import {normalizeWord} from './core.js';
import {groupsForWord} from './gregmat-groups.js';

// Rebuild only after the bank changes, never for each typed character.
export function createBankIndex(bank){
 const byWord=new Map(),groupCounts=new Map();
 const entries=bank.map(card=>{
  byWord.set(normalizeWord(card.word),card);
  const groups=groupsForWord(card.word);
  for(const id of groups)groupCounts.set(id,(groupCounts.get(id)||0)+1);
  return {card,groups,text:[card.word,card.ko,card.en,...card.synonyms].join(' ').toLowerCase()};
 }).sort((a,b)=>a.card.word.localeCompare(b.card.word));
 return {byWord,groupCounts,entries};
}
export function searchBank(index,query='',group='',starredOnly=false){
 const q=String(query).toLowerCase(),ids=new Set(String(group).split(',').map(Number));
 return index.entries.filter(e=>(!group||e.groups.some(id=>ids.has(id)))&&(!starredOnly||e.card.starred===true)&&e.text.includes(q)).map(e=>e.card);
}
