export const DAY=86400000;

// Keep the shuffled order and original scheduling inputs for this session only.
export function createReviewSession(words,random=Math.random){
 const items=words.map(({word,interval,reviews})=>({word,interval,reviews,revealed:false,grade:null}));
 for(let i=items.length-1;i>0;i--){
  const j=Math.floor(random()*(i+1));
  [items[i],items[j]]=[items[j],items[i]];
 }
 let index=0;
 return {
  get current(){return items[index]},
  get index(){return index},
  total:items.length,
  previous(){if(index>0)index--},
  next(){if(items[index]?.grade)index++},
  rate(card,grade,persist){
   const item=items[index];
   if(!item?.revealed||item.word!==card.word)return;
   if(item.grade!==grade){
    // Replacing a rating must preserve later edits and stars, and count only once.
    persist(schedule({...card,interval:item.interval,reviews:item.reviews},grade));
    item.grade=grade;
   }
   index++;
  }
 };
}
export function schedule(card,grade,now=Date.now()){if(!['again','good','easy'].includes(grade))throw Error('Invalid grade');const interval=grade==='again'?0:grade==='easy'?Math.max(4,Math.round((card.interval||1)*3.2)):Math.max(1,Math.round((card.interval||0)*2.4));return {...card,interval,due:now+(grade==='again'?600000:interval*DAY),reviews:(card.reviews||0)+1,lastReview:now};}
export function normalizeWord(v){return String(v).trim().toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g,' ');}
export function toggleStar(card){return {...card,starred:card.starred!==true};}
export function removeStars(bank,matches){
 const targets=new Set(matches);
 return bank.map(card=>card.starred===true&&targets.has(card)?{...card,starred:false}:card);
}
export function validCard(c){return c&&(c.memoryTip===undefined||typeof c.memoryTip==='string')&&typeof c.word==='string'&&c.word.length>0&&c.word.length<100&&['ko','en','example','translation','breakdown','pos','note','question'].every(k=>typeof c[k]==='string')&&['synonyms','antonyms'].every(k=>Array.isArray(c[k])&&c[k].every(v=>typeof v==='string'))&&Number.isFinite(c.due)&&Number.isFinite(c.interval)&&Number.isFinite(c.reviews)&&c.interval>=0&&c.reviews>=0;}

export function needsDetails(c){return ['en','example','translation','breakdown','memoryTip'].some(k=>!c[k]?.trim());}
export function mergeDetails(card,generated){const next={...card};for(const key of ['pos','ko','en','example','translation','breakdown','memoryTip'])if(!next[key]?.trim())next[key]=generated[key];if(!next.antonyms.length)next.antonyms=generated.antonyms;if(!next.tableSource&&!next.synonyms.length)next.synonyms=generated.synonyms;if(!validCard(next)||needsDetails(next))throw Error('The generated entry is incomplete. Please try again.');next.enrichmentPending=false;return next;}

// Accept word-form annotations such as "base → form"; keep the studied form.
export function vocabularyWord(value){
 const text=String(value).trim().toLowerCase().replace(/[’‘]/g,"'");
 const parts=text.split(/\s*(?:→|->|⇒)\s*/);
 return parts.length>1&&parts.every(p=>/^[a-z][a-z '\-]{0,79}$/.test(p))?parts.at(-1):text;
}

export function appendNewCards(existing,incoming){const seen=new Set(existing.map(c=>normalizeWord(c.word)));const result=[...existing];for(const c of incoming){const word=normalizeWord(c.word);if(seen.has(word))continue;if(!validCard(c))throw Error('This entry is incomplete. Please try again.');result.push({...c,word});seen.add(word);}return result;}
export function planWordBatch(raw,existing=[]){const seen=new Set(existing.map(c=>normalizeWord(c.word)));const words=[],skipped=[],invalid=[];for(const token of String(raw).split(/[,;\r\n]+/)){const word=normalizeWord(token);if(!word)continue;if(!/^[a-z][a-z '\-]{0,79}$/.test(word)){invalid.push(token.trim());continue;}if(seen.has(word)){skipped.push(word);continue;}seen.add(word);words.push(word);}return {words,skipped,invalid};}
