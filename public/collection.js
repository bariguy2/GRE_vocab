import {appendNewCards,normalizeWord,validCard,needsDetails} from './core.js';
import {gregmatGroups} from './gregmat-groups.js';

// Build the full result before saving so an invalid download never partly imports.
export function planCollectionImport(bank,entries,groupIds,now=Date.now()){
 const ids=new Set(groupIds.map(Number));
 if(!ids.size||[...ids].some(id=>!gregmatGroups.some(g=>g.id===id)))throw Error('Select valid groups to import.');
 const words=[...new Set(gregmatGroups.filter(g=>ids.has(g.id)).flatMap(g=>g.words))];
 const existing=new Set(bank.map(c=>normalizeWord(c.word)));
 const cards=words.filter(w=>!existing.has(w)).map(word=>{
  const entry=entries[word];
  if(!entry||normalizeWord(entry.word)!==word)throw Error('The collection is incomplete. Reopen online and try again.');
  const card={...entry,word,note:'',question:'',due:now,interval:0,reviews:0,created:now,tableSource:false};
  if(!validCard(card)||needsDetails(card))throw Error('The collection has an incomplete entry. Your bank is unchanged.');
  return card;
 });
 return {bank:appendNewCards(bank,cards),added:cards.length,skipped:words.length-cards.length};
}
