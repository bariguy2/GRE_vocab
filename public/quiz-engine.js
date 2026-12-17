import {normalizeWord as key} from './core.js';
import {inStudySelection} from './gregmat-groups.js';
import {prompts} from './quiz-prompts.js';

export function shuffle(items){
 for(let i=items.length-1;i>0;i--){
  const j=Math.floor(Math.random()*(i+1));
  [items[i],items[j]]=[items[j],items[i]];
 }
 return items;
}

export function quizCards(bank,scope,stars){
 return bank.filter(c=>inStudySelection(c,scope,stars)&&c.en.trim());
}

function pos(c){
 return c.pos?.toLowerCase().match(/adj|adv|^n|^v|verb/)?.[0]?.replace('verb','v');
}
function compatible(a,b){return !pos(a)||!pos(b)||pos(a)===pos(b)}
function words(list){return list.map(key).filter(w=>/^[a-z][a-z '-]{0,79}$/.test(w))}
function canonical(a,b){return [a,b].sort().join('|')}

// These links in the imported collection are near associations or refer to
// different senses. Keep them out of both the answer and the distractors.
const conflicting=new Set([
 'aloof misanthropic','didactic pedantic','pedantic scrupulous','advocate exhort',
 'incongruous paradoxical','spartan stoic','tentative irresolute',
 'vacillate equivocate','pious sanctimonious','perfunctory cavalier','agitate fret',
 'fervor rhapsody','fabricate coin','compromise mediate','draconian austere',
 'erratic whimsical','abstain eschew','nimble deft','audacious insolent',
 'covert ulterior','tangential divergent','abstract synoptic','impetuous foolhardy',
 'incidental circumstantial','fallible errant','oblivious ignorant','precocious early',
 'reticent laconic','cogent forceful','evade prevaricate','elusive subtle',
 'deify canonize','ambivalent uncertain','fret anxious','indiscriminate nonjudgmental'
].map(s=>canonical(...s.split(' '))));

// Some example sentences use a specific sense or require a particular complement.
// Skip a prompt if none of its preferred bank partners fit that construction.
const contextMatches={
 patronize:['support'],remote:['distant','isolated'],encroach:['intrude','trespass'],
 comply:['adhere'],disclose:['reveal','divulge'],divulge:['reveal','disclose'],
 keen:['acute','sharp'],indiscriminate:['unselective','random'],nominal:['minimal','token'],
 jettison:['discard','dump'],deflect:['dodge'],intrigue:['fascinate','captivate'],
 fallible:['imperfect'],retaliate:['counterattack'],precocious:['advanced'],
 correlative:['related'],abstain:['refrain'],forbear:['refrain'],profuse:['abundant'],
 mundane:['prosaic','ordinary'],spartan:['austere','ascetic'],taciturn:['reticent','reserved','laconic']
};

// Index the whole bank once. The selection limits targets, not their possible partners.
const indices=new WeakMap();
function indexFor(bank){
 if(indices.has(bank))return indices.get(bank);
 const saved=new Map(),links=new Map(),opposites=new Set();
 function link(a,b){
  if(!links.has(a))links.set(a,new Set());
  links.get(a).add(b);
 }
 for(const c of bank){
  const w=key(c.word);
  saved.set(w,c);
  for(const s of words(c.synonyms)){link(w,s);link(s,w)}
  for(const s of words(c.antonyms||[]))opposites.add(canonical(w,s));
 }
 const index={saved,links,opposites};
 indices.set(bank,index);
 return index;
}

function sentence(c){
 const w=key(c.word);
 if(prompts.has(w)&&pos(c)==='adj')return prompts.get(w);
 if(!c.example||!/^[a-z][a-z '-]*$/.test(w))return;
 const pattern=new RegExp('(?<![a-z-])'+w+'(?![a-z-])','gi');
 const text=c.example.trim();
 if(text.match(pattern)?.length!==1||text.includes('___')||text.split(/\s+/).length<6)return;
 return {text:text.replace(pattern,'___'),translation:c.translation};
}

export function createPool(bank,cards){
 const {saved,links,opposites}=indexFor(bank);
 const selected=new Set(cards.map(c=>key(c.word)));
 const others=bank.filter(c=>!selected.has(key(c.word))&&c.en.trim());
 const partners=new Map(),sentences=new Map();
 for(const c of cards){
  const w=key(c.word),listed=words(c.synonyms);
  // Accept reverse links too. Never fall through to an unsaved synonym when
  // a compatible, saved partner exists, even outside the active groups.
  const candidates=[...new Set([...listed,...(links.get(w)||[])])].filter(s=>
   s!==w&&!opposites.has(canonical(w,s))&&!conflicting.has(canonical(w,s))&&
   (!saved.has(s)||compatible(c,saved.get(s))));
  const local=candidates.filter(s=>selected.has(s));
  const known=candidates.filter(s=>saved.has(s));
  const best=local.length?local:known.length?known:candidates;
  if(!best.length)continue;
  const direct=best.filter(s=>listed.includes(s));
  partners.set(c,direct.length?direct:best);
  const prompt=sentence(c);
  if(prompt){
   const fits=Object.hasOwn(contextMatches,w)?(known.length?known:best).filter(s=>contextMatches[w].includes(s)):partners.get(c);
   if(fits.length)sentences.set(c,{...prompt,fits});
  }
 }
 function related(a,b){
  if(a===b||links.get(a)?.has(b))return true;
  const x=saved.get(a),y=saved.get(b);
  if(x&&y&&key(x.en)&&key(x.en)===key(y.en))return true;
  for(const s of links.get(a)||[])if(links.get(b)?.has(s))return true;
  return false;
 }
 return {cards,others,saved,related,partners,sentences};
}

function pick(items){return items[Math.floor(Math.random()*items.length)]}
function option(word,c){return {word,card:c}}
function ordered(pool,ref,strict=false){
 // Sample without replacement, without copying the whole bank per question.
 const sources=[pool.cards,pool.others];
 return (function*(){
  for(const same of strict?[true]:[true,false]){
   for(const list of sources){
    const swaps=new Map();
    for(let i=0;i<list.length;i++){
     const j=i+Math.floor(Math.random()*(list.length-i));
     const c=list[swaps.get(j)??j];
     swaps.set(j,swaps.get(i)??i);
     if(compatible(ref,c)===same)yield c;
    }
   }
  }
 })();
}

function classic(card,pool){
 const opts=[card],seen=new Set([key(card.en)]);
 for(const c of ordered(pool,card)){
  if(seen.has(key(c.en))||pool.related(key(card.word),key(c.word)))continue;
  opts.push(c);seen.add(key(c.en));
  if(opts.length===4)break;
 }
 if(opts.length<2)return;
 return {mode:'classic',card,options:shuffle(opts).map(c=>option(c.word,c))};
}
export function choices(card,cards){
 return classic(card,createPool(cards,cards))?.options.map(o=>o.card.en.trim())||[];
}

function paired(card,pool,mode,count){
 const prompt=mode==='sentence'?pool.sentences.get(card):null;
 const options=[],pairs=[];
 let trap;
 const article=prompt?.text.match(/\b(an?) ___/i)?.[1].toLowerCase();
 const allowed=w=>!options.some(o=>pool.related(w,o.word))&&
  (!prompt||!(' '+key(prompt.text).replace(/[^a-z'-]+/g,' ')+' ').includes(' '+w+' '));
 function addPair(c,answer){
  const w=key(c.word);
  if(!allowed(w))return false;
  const candidates=(prompt&&answer?prompt.fits:pool.partners.get(c))?.filter(s=>allowed(s)&&
   (!article||/^[aeiou]/.test(s)===(article==='an')));
  if(!candidates?.length)return false;
  const s=pick(candidates);
  options.push(option(w,c),option(s,pool.saved.get(s)||c));
  if(answer)pairs.push([w,s]);
  else trap=[w,s];
  return true;
 }
 if(!addPair(card,true))return;
 const strict=mode==='sentence';
 // Sentence questions can have a second real pair whose meaning doesn't fit.
 if(count>1||strict){
  for(const c of ordered(pool,card,strict)){
   if(!pool.partners.has(c))continue;
   if(strict&&!pool.partners.get(c).some(w=>pool.saved.has(w)))continue;
   if(addPair(c,!strict)&&(strict||pairs.length===count))break;
  }
 }
 if(pairs.length!==count)return;
 for(const c of ordered(pool,card,strict)){
  if(options.length===6)break;
  const w=key(c.word);
  if(allowed(w))options.push(option(w,c));
 }
 if(options.length!==6)return;
 return {mode,card,options:shuffle(options),pairs,prompt,trap};
}

export function buildQuiz(pool,mode,limit=10){
 const items=[],seen=new Set(),used=new Set();
 const modes=mode==='mixed'?['classic','blind','sentence']:[mode];
 const queues=new Map(modes.map(m=>{
  let cards=shuffle([...(m==='classic'?pool.cards:m==='blind'?pool.partners.keys():pool.sentences.keys())]);
  if(m==='sentence'){
   // Give authored clues more weight without excluding other cards on short runs.
   const weights=new Map(cards.map(c=>[c,Math.random()**(pool.sentences.get(c).clue?8:1)]));
   cards.sort((a,b)=>weights.get(b)-weights.get(a));
  }
  return [m,cards.reverse()];
 }));
 const max=Math.min(limit,pool.cards.length);
 let previous;
 while(items.length<max){
  const round=shuffle([...modes]);
  if(round[0]===previous&&round.length>1)round.push(round.shift());
  const before=items.length;
  for(const m of round){
   const queue=queues.get(m);
   while(queue.length){
    const card=queue.pop();
    if(used.has(card))continue;
    let item;
    if(m==='classic')item=classic(card,pool);
    else for(const n of m==='blind'?shuffle([1,2,3]):[1]){
     item=paired(card,pool,m,n);
     if(item)break;
    }
    if(!item)continue;
    const id=m+'|'+item.options.map(o=>o.word).sort().join('|');
    if(m==='blind'&&seen.has(id))continue;
    seen.add(id);used.add(card);items.push(item);previous=m;break;
   }
   if(items.length>=max)break;
  }
  if(before===items.length)break;
 }
 return items;
}

export function selectWord(item,draft,word){
 if(item.mode==='sentence'){
  if(draft.includes(word))return draft.filter(w=>w!==word);
  return draft.length<2?[...draft,word]:draft;
 }
 if(draft.some(pair=>pair.includes(word)))return draft.filter(pair=>!pair.includes(word));
 if(draft.at(-1)?.length===1)return [...draft.slice(0,-1),[draft.at(-1)[0],word]];
 return [...draft,[word]];
}

export function evaluate(item,selection){
 if(item.mode==='classic')return selection===item.card.word?'perfect':'incorrect';
 if(item.mode==='sentence')return selection.length===2&&canonical(...selection)===canonical(...item.pairs[0])?'perfect':'incorrect';
 const correct=new Set(item.pairs.map(p=>canonical(...p)));
 for(const pair of selection)if(pair.length!==2||!correct.delete(canonical(...pair)))return 'incorrect';
 return correct.size?'incomplete':'perfect';
}
