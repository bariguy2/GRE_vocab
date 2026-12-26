import {picker,bindPicker} from './group-picker.js';
import {quizPage,syncQuizStars} from './quiz.js';
import {listenPage} from './listen.js';
import {runGenerationPool,createGenerationCache} from './generation.js';
const cachedGeneration=createGenerationCache();
import {gregmatGroups,groupsForWord,inGroup,inStudySelection} from './gregmat-groups.js';
import {planCollectionImport} from './collection.js';
import {createBankIndex,searchBank} from './search.js';
let indexedBank=null,cachedBankIndex=null,searchFrame=0;
function bankIndex(){if(indexedBank!==bank){cachedBankIndex=createBankIndex(bank);indexedBank=bank;}return cachedBankIndex;}
const selectionKey='gre-pocket-selections-v1';
const selections={home:{scope:'',stars:false}};
try{
 const stored=JSON.parse(localStorage.getItem(selectionKey));
 for(const name of ['home','bank']){
  const pref=stored?.[name];
  if(typeof pref?.scope==='string'&&typeof pref.stars==='boolean'&&
   (!pref.scope||pref.scope.split(',').every(id=>gregmatGroups.some(g=>String(g.id)===id)))){
   selections[name]=pref;
  }
 }
}catch{}
// The bank follows Today until the user chooses a separate filter there.
function selection(){return tab==='bank'&&selections.bank?selections.bank:selections.home}
function saveSelection(name,scope,stars){
 selections[name]={scope,stars};
 try{localStorage.setItem(selectionKey,JSON.stringify(selections))}catch{
  notice('Your selection will last until you close the app.');
 }
}
function matchesStudy(c){const {scope,stars}=selection();return inStudySelection(c,scope,stars);}
function groupPicker(){const {scope,stars}=selection();return picker('Study collection',scope,stars);}
function bindGroupPicker(){
 const {scope,stars}=selection();
 bindPicker(bank,scope,stars,(s,f)=>{saveSelection(tab,s,f);render()});
}
function startReview(words){
 session=createReviewSession(words);
 review();
}
import {normalizeWord,schedule,createReviewSession,validCard,needsDetails,mergeDetails,appendNewCards,planWordBatch,toggleStar,removeStars} from './core.js';
const $=s=>document.querySelector(s), esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const KEY='gre-pocket-bank-v1';let bank=[],tab='home',session,drafts=[],busy=false,loadError=false;
try{const v=JSON.parse(localStorage.getItem(KEY)||'[]');if(!Array.isArray(v)||!v.every(validCard))throw Error();bank=v;}catch{loadError=true;}
function save(next){if(loadError)throw Error('Stored data could not be read. Export a raw backup in Settings before restoring a valid backup.');localStorage.setItem(KEY,JSON.stringify(next));bank=next;}
function notice(s){$('#notice').textContent=s;$('#notice').classList.add('show');clearTimeout(notice.timer);notice.timer=setTimeout(()=>$('#notice').classList.remove('show'),7000);}
function due(){return bank.filter(c=>matchesStudy(c)&&c.due<=Date.now()).sort((a,b)=>a.due-b.due);}
const pages=$('#pages');
function setPage(html){cancelAnimationFrame(searchFrame);searchFrame=0;$('#main').innerHTML=html;document.querySelectorAll('nav button,.settings-link').forEach(b=>{
 const current=(b.dataset.tab||b.dataset.go)===tab;
 b.classList.toggle('active',current);
 if(current)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');
});pages.scrollTop=0;}
function empty(){return '<div class="empty"><div class="glyph">Aa</div><h2>A little every day.</h2><p class="muted">아직 저장한 단어가 없어요.<br>기억하고 싶은 영어 단어를 직접 담아보세요.</p><button class="secondary" data-go="add">Add your first words ＋</button></div>';}
function row(c){return `<div class="saved-word-row"><button class="word-row" data-word="${esc(c.word)}"><div class="row"><b>${esc(c.word)}</b><span class="badge">${c.due<=Date.now()?'Due':c.interval>=7?'Growing':'Learning'}</span></div><small>${esc(c.ko)}</small></button>${starButton(c)}</div>`;}
function render(){if(tab==='home'){
 const d=due(),today=new Date(),reviewed=bank.filter(c=>c.lastReview&&new Date(c.lastReview).toDateString()===today.toDateString()).length;
 const filtered=selections.home.scope||selections.home.stars,all=bank.filter(matchesStudy);
 const date=today.toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric'});
 setPage(`<p class="eyebrow">${date}</p><h1>Today</h1>${groupPicker()}
 <section class="hero daily"><div class="hero-copy"><p class="eyebrow">Daily review</p>
 <div class="count">${d.length.toLocaleString('en-US')}</div>
 <p>${d.length===1?'word due':d.length?'words due':!bank.length?'Add your first word':!all.length?'No words selected':'All caught up'}</p></div>
 <button class="primary" id="start">${d.length?'Start review':all.length?'Practice again':bank.length?'Change selection':'Add words'}</button></section>
 ${filtered&&all.length>d.length&&d.length?'<button class="secondary full practice" id="practice-group">Practice all '+all.length+' selected words</button>':''}
 <div class="stats"><div class="stat"><b>${bank.length.toLocaleString('en-US')}</b><span>Saved words</span></div><div class="stat"><b>${reviewed}</b><span>Reviewed today</span></div><div class="stat"><b>${bank.filter(c=>c.starred).length}</b><span>Starred</span></div></div>
 ${bank.length?'<div class="row recent"><h2>Recently added</h2><button class="collection-link" data-go="bank">View bank</button></div><div class="list">'+bank.slice(-3).reverse().map(row).join('')+'</div>':'<button class="secondary full" data-go="groups">Import GregMat groups</button>'}`);
 $('#start').onclick=()=>{if(d.length)startReview(d);else if(all.length)startReview(all);else if(bank.length)$('#choose-groups').click();else go('add')};
 if($('#practice-group'))$('#practice-group').onclick=()=>startReview(all);
 bindGroupPicker();
}
else if(tab==='quiz')quizPage(bank,setPage,esc,selections.home.scope,selections.home.stars,starButton);else if(tab==='bank')bankPage();else if(tab==='listen')listenPage(bank,setPage);
else if(tab==='add')addPage();else if(tab==='groups')collectionPage();else settings();}
let bankReturn=null;
function go(t){if(busy){notice('Please wait for the current request to finish.');return;}if(t!=='bank')bankReturn=null;tab=t;render();}
function details(c,interactive=true){return `${interactive?starButton(c):''}<p class="eyebrow">${esc(c.pos)}</p><h1>${esc(c.word)}</h1>${groupsForWord(c.word).length?`<p class="help">GregMat · ${groupsForWord(c.word).map(id=>`Group ${id}`).join(' · ')}</p>`:''}<h2>${esc(c.ko)}</h2><p>${esc(c.en)}</p>${c.enrichmentPending?'<p class="status-box">Some details have not been generated yet.</p>':''}${needsDetails(c)&&bank.some(x=>x.word===c.word)?`<button class="primary full" data-enrich="${esc(c.word)}">Add missing details &amp; memory tips</button>`:''}<div class="section"><h3>In a sentence · 예문</h3><p class="example">${esc(c.example || (c.enrichmentPending?"Not generated yet.":""))}</p><p class="muted">${esc(c.translation)}</p></div><div class="section"><h3>Synonyms · 동의어</h3>${c.synonyms.map(s=>interactive?`<button type="button" class="chip synonym-chip${bankIndex().byWord.has(normalizeWord(s))?' synonym-saved':''}" data-synonym="${esc(s)}" data-context="${esc(`Synonym of ${c.word} in this sense: ${c.en||c.ko}`)}" aria-label="${esc((bankIndex().byWord.has(normalizeWord(s))?'Open saved word ':'Add synonym ')+s)}">${esc(s)} <span aria-hidden="true">${bankIndex().byWord.has(normalizeWord(s))?'✓':'＋'}</span></button>`:`<span class="chip">${esc(s)}</span>`).join('')||'<p class="muted">No close synonyms supplied.</p>'}${interactive&&c.synonyms.length?'<p class="help">Tap ✓ to open a saved word or ＋ to add one.</p>':''}<h3 style="margin-top:18px">Antonyms · 반의어</h3>${c.antonyms.map(s=>`<span class="chip">${esc(s)}</span>`).join('')||'<p class="muted">'+(c.enrichmentPending?'Not generated yet.':'No direct antonym for this sense.')+'</p>'}</div><div class="section"><h3>Word roots · 한눈에 이해하기</h3><p>${esc(c.breakdown || (c.enrichmentPending?"Not generated yet.":""))}</p></div><div class="section"><h3>How to remember · 암기 팁</h3><p class="memory-tip">${esc(c.memoryTip||'Tap Add missing details & memory tips above to generate tips for this saved word.')}</p></div>${c.note?`<div class="section"><h3>My note</h3><p>${esc(c.note)}</p></div>`:''}<footer>${c.enrichmentPending?"Saved vocabulary entry.":"Examples, antonyms and roots are AI-generated. Check uncertain meanings in a dictionary."}</footer>`;}
function dismissSynonym(dialog){try{if(dialog.open)dialog.close();}finally{dialog.remove();}}
function addSynonym(value,context){
 document.querySelectorAll('.synonym-dialog').forEach(dismissSynonym);
 const word=normalizeWord(value);if(bank.some(c=>c.word===word)){showWord(word);return;}
 const dialog=document.createElement('dialog');dialog.className='synonym-dialog';dialog.setAttribute('aria-labelledby','synonym-title');
 dialog.innerHTML=`<div class="synonym-heading"><h2 id="synonym-title">Add a synonym</h2><button type="button" class="secondary" id="close-synonym" aria-label="Close synonym window">Close ×</button></div><div class="synonym-body"><p class="help">Generate a preview, then tap Save to add this word.</p><form id="synonym-form"><label for="synonym-word">English word or phrase</label><input id="synonym-word" value="${esc(word)}" maxlength="80" required autocapitalize="none"><div class="spacer"></div><button class="primary full">Generate entry →</button></form><p id="synonym-error" role="status"></p><div id="synonym-preview"></div></div><div class="synonym-actions"><button type="button" class="secondary" id="cancel-synonym">Cancel</button><button type="button" class="primary" id="save-synonym" disabled>Save word</button></div>`;
 let draft=null;const status=dialog.querySelector('#synonym-error'),preview=dialog.querySelector('#synonym-preview'),saveButton=dialog.querySelector('#save-synonym'),input=dialog.querySelector('input');
 const dismiss=e=>{e?.preventDefault();e?.stopPropagation();dismissSynonym(dialog);};
 dialog.querySelector('#close-synonym').onclick=dismiss;dialog.querySelector('#cancel-synonym').onclick=dismiss;dialog.addEventListener('cancel',dismiss);dialog.addEventListener('close',()=>dialog.remove(),{once:true});
 input.oninput=()=>{draft=null;saveButton.disabled=true;saveButton.textContent='Save word';preview.innerHTML='';status.textContent='';};
 saveButton.onclick=e=>{e.preventDefault();e.stopPropagation();if(busy||!draft)return;try{
  if(!bank.some(c=>c.word===draft.word))save(appendNewCards(bank,[draft]));const savedWord=draft.word;dismissSynonym(dialog);showWord(savedWord);notice('Synonym saved for offline study.');}catch(err){status.textContent=err.message;}};
 document.body.append(dialog);dialog.showModal();
 dialog.querySelector('form').onsubmit=async e=>{e.preventDefault();if(busy)return;const chosen=normalizeWord(input.value);status.textContent='';preview.innerHTML='';draft=null;saveButton.disabled=true;if(!/^[a-z][a-z '\-]{0,79}$/.test(chosen)){status.textContent='Enter one English word or short phrase. You can edit the word above.';return;}if(bank.some(c=>c.word===chosen)){dismissSynonym(dialog);showWord(chosen);return;}
 input.disabled=true;await task(e.submitter,async()=>{try{const r=await api('/api/generate',{word:chosen,context});if(!dialog.isConnected)return;const card=makeCard(r,'');if(!validCard(card)||needsDetails(card))throw Error('This entry is incomplete. Please try again.');draft=card;preview.innerHTML=`<p class="help">Preview ready — tap Save below to add it to your bank.</p><article class="card">${details(card,false)}</article>`;saveButton.textContent='Save '+card.word;saveButton.disabled=false;}catch(err){status.textContent=err.message;}});input.disabled=false;
 };
}
function wordPager(word){const words=bank.filter(c=>matchesStudy(c)||c.word===word).map(c=>c.word).sort((a,b)=>a.localeCompare(b));const i=words.indexOf(word);return `<div class="word-pager" role="group" aria-label="Browse saved words"><button class="secondary" ${i>0?`data-word="${esc(words[i-1])}"`:'disabled'} aria-label="Previous word">← Previous</button><span class="help">${i+1} / ${words.length}</span><button class="secondary" ${i<words.length-1?`data-word="${esc(words[i+1])}"`:'disabled'} aria-label="Next word">Next →</button></div>`;}
function showWord(word){const c=bank.find(c=>c.word===word);if(!c)return;setPage(`<button class="back" data-go="bank">← Word bank</button>${wordPager(word)}<article class="card">${details(c)}</article>${wordPager(word)}<div class="stack"><button class="secondary" id="edit">Edit entry</button><button class="danger" id="delete">Remove word</button></div>`);$('#delete').onclick=()=>{if(confirm(`Remove “${c.word}” and its review history?`)){try{save(bank.filter(x=>x.word!==word));go('bank');}catch(e){notice(e.message);}}};$('#edit').onclick=()=>edit(c);}
function edit(c){setPage(`<button class="back" data-word="${esc(c.word)}">← Back</button><h1>Edit entry</h1><form id="editform">${[['ko','Korean definition'],['en','English definition'],['example','Example sentence'],['translation','Example translation'],['synonyms','Synonyms (comma separated)'],['antonyms','Antonyms (comma separated)'],['breakdown','Roots / breakdown'],['memoryTip','How to remember'],['note','My note']].map(([k,l])=>`<label for="${k}">${l}</label><textarea id="${k}" name="${k}" style="min-height:80px">${esc(Array.isArray(c[k])?c[k].join(', '):c[k])}</textarea>`).join('')}<div class="spacer"></div><button class="primary full">Save changes</button></form>`);$('#editform').onsubmit=e=>{e.preventDefault();const n={...c};for(const [k,v]of new FormData(e.target))n[k]=['synonyms','antonyms'].includes(k)?String(v).split(',').map(x=>x.trim()).filter(Boolean):String(v).trim();if(n.synonyms.join()!==c.synonyms.join())n.tableSource=false;try{save(bank.map(x=>x.word===c.word?n:x));showWord(c.word);notice('Changes saved.');}catch(err){notice(err.message);}};}
function review(){
 const {current:item,index,total}=session;
 const previous=()=>{session.previous();review()};
 if(!item){
  setPage('<p class="eyebrow">Session complete</p><div class="empty"><div class="glyph">✓</div><h1>Well remembered.</h1><p class="muted">복습을 마쳤어요. 다시 볼 단어는 10분 후에 만나요.</p><div class="stack"><button class="primary" data-go="home">Back to today</button><button class="secondary" id="review-prev">Previous word</button></div></div>');
  $('#review-prev').onclick=previous;
  return;
 }
 const c=bankIndex().byWord.get(normalizeWord(item.word));
 const pager=`<div class="row review-heading"><p class="eyebrow">Word review</p><button class="back" data-go="home">Finish for now</button></div>
  <div class="word-pager review-pager" role="group" aria-label="Browse review words">
   <button class="secondary" id="review-prev" aria-label="Previous word" ${index?'':'disabled'}>Previous</button>
   <span class="help" aria-live="polite">${index+1} / ${total}</span>
   <button class="secondary" id="review-next" ${item.grade?'':'disabled'}>${index+1===total?'Finish':'Next'}</button>
  </div>
  <div class="progress"><i style="width:${index/total*100}%"></i></div>`;
 const thumb='<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 10v12H3V10zM7 10l5-8a3 3 0 0 1 3 3l-1 5h5a2 2 0 0 1 2 2l-2 8a2 2 0 0 1-2 2H7"/></svg>';
 const days=schedule(item,'good').interval;
 const ratings=item.revealed?`<div class="review-ratings" role="group" aria-label="How well did you remember?">
  <button class="review-rating rating-down" data-grade="again" aria-pressed="${item.grade==='again'}" aria-label="Thumbs down: review again in 10 minutes">${thumb}<small>10 min</small></button>
  <button class="review-rating rating-up" data-grade="good" aria-pressed="${item.grade==='good'}" aria-label="Thumbs up: review in ${days} ${days===1?'day':'days'}">${thumb}<small>${days} ${days===1?'day':'days'}</small></button>
 </div>`:'';
 const front=`${starButton(c)}<div class="review-front"><p class="eyebrow">${esc(c.pos)}</p><h1>${esc(c.word)}</h1><p class="muted">뜻을 떠올려 보세요.</p></div>`;
 setPage(pager+ratings+'<article class="card">'+(item.revealed?details(c):front)+'</article>'+(item.revealed?'':'<button class="primary full" id="reveal">Reveal meaning</button>'));
 $('#review-prev').onclick=previous;
 $('#review-next').onclick=()=>{session.next();review()};
 if(!item.revealed)$('#reveal').onclick=()=>{item.revealed=true;review()};
 document.querySelectorAll('[data-grade]').forEach(b=>b.onclick=()=>{
  try{session.rate(c,b.dataset.grade,updated=>save(bank.map(x=>x.word===c.word?updated:x)));review()}
  catch(e){notice(e.message)}
 });
}
function addPage(){
 drafts=[];
 setPage(`<p class="eyebrow">Build your bank</p><h1>Add words</h1><form id="manual" class="card"><label for="word">English words or phrases</label><textarea id="word" placeholder="expedient, trenchant, probity" maxlength="5000" required autocapitalize="none"></textarea><p class="help">Add up to 20 words, separated by commas or new lines. Duplicates are skipped.</p><details><summary>Add context (optional)</summary><textarea id="context" maxlength="1500" placeholder="Optional context for these words"></textarea></details><button class="primary full">Generate entries</button></form><p id="batch-status" class="help" role="status"></p><div id="drafts"></div><section class="card import-callout"><h2>GregMat vocabulary</h2><p class="muted">34 groups · 1,019 words</p><button class="secondary full" data-go="groups">Browse &amp; import groups</button></section>`);
 $('#manual').onsubmit=async e=>{e.preventDefault();if(busy)return;const plan=planWordBatch($('#word').value,[...bank,...drafts]);const status=$('#batch-status');if(plan.invalid.length){status.textContent='Please correct these entries: '+plan.invalid.join(', ');return;}if(plan.words.length>20){status.textContent='Please enter at most 20 new words per batch.';return;}const skipped=plan.skipped.length?'Skipped already saved, previewed, or repeated words: '+[...new Set(plan.skipped)].join(', ')+'. ':'';if(!plan.words.length){status.textContent=skipped||'Enter at least one English word.';return;}const context=$('#context').value;let count=0;await task(e.submitter,async()=>{status.textContent=skipped+`Preparing up to 3 words at once · 0 / ${plan.words.length} ready…`;const failures=await runGenerationPool(plan.words,async word=>{const r=await api('/api/generate',{word,context});const card=makeCard(r);if(!validCard(card)||needsDetails(card))throw Error('This entry is incomplete.');drafts.push(card);count++;status.textContent=skipped+`${count} / ${plan.words.length} ready…`;renderDrafts();});status.textContent=failures.length?skipped+`${count} previews kept. Could not finish ${failures[0].item}: ${failures[0].error.message} Generate again to retry remaining words.`:skipped+`${count} entries ready. Review and save below.`;});renderDrafts();};
}
async function enrichWords(words,button){let done=0;const failures=await runGenerationPool(words,async word=>{const c=bank.find(x=>x.word===word);if(!c||!needsDetails(c))return;button.textContent=`Preparing up to 3 at once · ${done} / ${words.length} ready…`;const r=await api('/api/generate',{word:c.word,context:c.en||c.ko});const latest=bank.find(x=>x.word===word);if(!latest)return;const updated=mergeDetails(latest,r);save(bank.map(x=>x.word===word?updated:x));done++;button.textContent=`${done} / ${words.length} ready…`;});if(failures.length)throw Error(`${done} entries updated. ${failures[0].error.message} Retry to fill remaining details.`);notice('Missing details and memory tips saved for offline study.');}
function makeCard(r,q=''){return {...r,word:normalizeWord(r.word),question:q,note:'',due:Date.now(),interval:0,reviews:0,created:Date.now(),tableSource:false};}
function renderDrafts(){const isSaved=c=>bank.some(x=>normalizeWord(x.word)===normalizeWord(c.word));const unsaved=drafts.filter(c=>!isSaved(c));$('#drafts').innerHTML=`<div class="section"><h2>Preview before saving</h2><p class="help">Save all new entries together, or choose individual words. Existing entries stay unchanged.</p><button class="primary full" id="save-all" ${busy||!unsaved.length?'disabled':''}>Save all new words · ${unsaved.length}</button>${drafts.map((c,i)=>`<article class="card">${details(c)}<div class="spacer"></div><button class="primary full" data-save="${i}" ${busy||isSaved(c)?'disabled':''}>${isSaved(c)?'Already saved ✓':'Save '+esc(c.word)}</button></article>`).join('')}</div>`;$('#save-all').onclick=()=>{if(busy)return;try{const next=appendNewCards(bank,drafts),added=next.length-bank.length;save(next);renderDrafts();notice(added+' new words saved. Existing words were skipped.');}catch(e){notice(e.message);}};document.querySelectorAll('[data-save]').forEach(b=>b.onclick=()=>{if(busy)return;try{const c=drafts[+b.dataset.save];const next=appendNewCards(bank,[c]);const added=next.length-bank.length;if(added)save(next);renderDrafts();notice(added?'Saved for offline study.':'Already in your bank; no duplicate added.');}catch(e){notice(e.message);}});}
async function task(button,fn){if(busy)return;busy=true;const text=button.textContent;button.disabled=true;button.textContent='Preparing…';try{await fn();}catch(e){notice(e.message);}finally{busy=false;button.disabled=false;button.textContent=text;}}
async function api(url,body){if(url==='/api/generate'){const payload={...body,word:normalizeWord(body.word),context:body.context||''};return cachedGeneration(JSON.stringify(payload),()=>requestApi(url,payload));}return requestApi(url,body);}
async function requestApi(url,body){if(!navigator.onLine)throw Error('Go online to add AI-generated content. Saved words work offline.');const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(90000)});let d;try{d=await r.json();}catch{throw Error('Please reopen the app online and sign in, then try again.');}if(!r.ok)throw Error(d.error||'Request failed. Please try again.');return d;}
function download(data,name){const url=URL.createObjectURL(new Blob([data],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function appearanceControls(){
 const icons={
  System:'<circle cx="12" cy="12" r="9"/><path fill="currentColor" stroke="none" d="M12 3a9 9 0 0 1 0 18Z"/>',
  Light:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
  Dark:'<path d="M20.8 14.1A9 9 0 0 1 9.9 3.2a9 9 0 1 0 10.9 10.9Z"/>'
 };
 const choice=document.documentElement.dataset.appearance||'system';
 return `<section class="card appearance">
  <h2 id="appearance-title">Appearance</h2>
  <div class="theme-picker" role="radiogroup" aria-labelledby="appearance-title">
   ${Object.entries(icons).map(([label,icon])=>`<label>
    <input type="radio" class="sr-only" name="pocket-appearance" value="${label.toLowerCase()}" ${choice===label.toLowerCase()?'checked':''}>
    <span><svg viewBox="0 0 24 24" aria-hidden="true">${icon}</svg>${label}</span>
   </label>`).join('')}
  </div>
  <p class="help" id="appearance-note" role="status">System follows your iPhone’s appearance.</p>
 </section>`;
}
function settings(){setPage(`<p class="eyebrow">GRE Pocket</p><h1>Settings</h1>
${appearanceControls()}
<button class="secondary full" data-go="groups">Import GregMat groups</button><section class="card"><h2>Keep your words safe</h2><p class="muted">Words and review progress are stored on this phone. Export a backup before clearing browser data or changing devices.</p><div class="stack"><button class="primary" id="export">Export backup · ${bank.length} words</button><label class="secondary" style="margin:0;text-align:center" for="import">Import backup</label><input id="import" type="file" accept="application/json,.json" hidden></div>${loadError?'<p class="status-box">Stored data could not be read. Export the raw data before restoring a valid backup.</p>':''}</section>${localStorage.getItem('gre-pocket-before-gregmat-v1')?'<button class="secondary full" id="export-safety">Export pre-import safety backup</button>':''}<section class="card"><h2>On your iPhone</h2><p class="muted">Open this page in Safari → Share → Add to Home Screen → Open as Web App.</p><p class="help" id="offline-status">Checking offline availability…</p></section><section class="card"><h2>Connected learning</h2><p><a href="/signin-with-chatgpt?return_to=%2Fstudy.html" target="_top">Sign in with ChatGPT</a></p><p class="muted" id="ai-status">Checking AI connection…</p><p class="help">Your selected words and short context are sent to OpenAI only when you request generation. Saved cards need no AI requests.</p><p class="help">원하는 단어를 직접 추가하고, 저장한 단어는 오프라인에서도 복습하세요.</p></section><footer>GRE Pocket · A personal study companion<br>AI roots are explanations, not invented prefix/suffix splits.</footer>`);$('#export').onclick=()=>download(loadError?(localStorage.getItem(KEY)||'[]'):JSON.stringify({version:1,exported:new Date().toISOString(),words:bank},null,2),`gre-pocket-${new Date().toISOString().slice(0,10)}.json`);$('#import').onchange=async e=>{try{const file=e.target.files[0];if(!file)return;if(file.size>10000000)throw Error('Backup is too large (10 MB maximum).');const d=JSON.parse(await file.text());if(d.version!==1||!Array.isArray(d.words)||!d.words.every(validCard))throw Error('Invalid GRE Pocket backup. Your current words are unchanged.');if(!confirm(`Import ${d.words.length} words? Existing words and review history will be kept.`))return;const unique=new Map(bank.map(c=>[normalizeWord(c.word),c]));for(const c of d.words)if(!unique.has(normalizeWord(c.word)))unique.set(normalizeWord(c.word),{...c,word:normalizeWord(c.word)});const oldError=loadError;loadError=false;try{save([...unique.values()]);}catch(err){loadError=oldError;throw err;}settings();notice('Backup imported.');}catch(err){notice(err.message);}};if($('#export-safety'))$('#export-safety').onclick=()=>download(localStorage.getItem('gre-pocket-before-gregmat-v1'),'gre-pocket-pre-import-backup.json');
caches.match('/study.html').then(ready=>{if($('#offline-status'))$('#offline-status').textContent=ready?'Offline study is ready on this browser.':'Open this page online once to finish offline setup.';}).catch(()=>{if($('#offline-status'))$('#offline-status').textContent='Offline storage is unavailable in this browser.';});fetch('/api/status').then(r=>r.json()).then(d=>{if($('#ai-status'))$('#ai-status').textContent=d.ready?'AI generation is connected.':'AI key setup is still needed on the hosted app.';}).catch(()=>{if($('#ai-status'))$('#ai-status').textContent='Offline · saved words remain available.';});}
document.addEventListener('click',async e=>{const star=e.target.closest('[data-star]');if(star){e.preventDefault();if(!busy)changeStar(star.dataset.star);return;}const synonym=e.target.closest('[data-synonym]');if(synonym){if(!busy)addSynonym(synonym.dataset.synonym,synonym.dataset.context);return;}const enrich=e.target.closest('[data-enrich]');if(enrich){if(busy)return;await task(enrich,()=>enrichWords([enrich.dataset.enrich],enrich));showWord(enrich.dataset.enrich);return;}if(busy)return;const goButton=e.target.closest('[data-go]'),word=e.target.closest('[data-word]');if(goButton)go(goButton.dataset.go);else if(word)showWord(word.dataset.word);});document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>go(b.dataset.tab));
function connection(){$('#connection').textContent=navigator.onLine?'On this phone':'Offline';$('#connection').classList.toggle('offline',!navigator.onLine);}window.addEventListener('online',connection);window.addEventListener('offline',connection);connection();render();if(loadError)notice('Your saved data could not be read. See Settings to back it up.');if('serviceWorker'in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>notice('Offline setup failed. Reload online to retry.'));

function collectionPage(){
 const allWords=[...new Set(gregmatGroups.flatMap(g=>g.words))];
 const saved=new Set(bank.map(c=>normalizeWord(c.word)));
 setPage('<button class="back" data-go="add">Back to Add words</button><p class="eyebrow">Word bank · Import</p><h1>GregMat groups</h1><p>34 groups · 1,019 unique words. Complete bilingual cards are ready to save for offline study.</p><p class="help">Existing words, notes and review progress stay unchanged. Matching saved words also appear in their groups. Definitions and study tips are independently AI-generated, not GregMat explanations.</p><div class="stack"><button class="secondary" id="backup-before-import">Export current bank · '+bank.length+' words</button><button class="primary" id="import-all">Import all 34 groups · '+allWords.filter(w=>!saved.has(w)).length+' new words</button><button class="secondary" id="import-selected">Import selected groups</button></div><p id="collection-status" role="status" aria-live="polite" class="status-box">Choose all groups or select groups below. A local safety backup is saved before any new words are added.</p><div class="group-grid">'+gregmatGroups.map(g=>'<label class="selection"><input type="checkbox" name="collection-group" value="'+g.id+'"><span>Group '+g.id+'<small>'+g.words.filter(w=>saved.has(w)).length+' / '+g.words.length+' saved</small></span></label>').join('')+'</div><footer>Words shared across groups are saved once.</footer>');
 $('#backup-before-import').onclick=()=>download(loadError?(localStorage.getItem(KEY)||'[]'):JSON.stringify({version:1,words:bank},null,2),'gre-pocket-before-gregmat.json');
 const importGroups=async(ids,button)=>{if(busy)return;if(!ids.length){$('#collection-status').textContent='Select at least one group.';return;}await task(button,async()=>{const status=$('#collection-status');status.textContent='Loading ready-made cards…';try{
 if(!navigator.onLine)throw Error('Go online to import the collection. Imported words work offline.');const response=await fetch('/gregmat-entries.json',{signal:AbortSignal.timeout(30000)});if(!response.ok||!response.headers.get('content-type')?.includes('application/json'))throw Error('Could not load the collection. Please reopen online, sign in, and retry.');const entries=await response.json();
 const result=planCollectionImport(bank,entries,ids);
 if(result.added){if(loadError)throw Error('Export your raw data in Settings before importing.');if(!localStorage.getItem('gre-pocket-before-gregmat-v1'))localStorage.setItem('gre-pocket-before-gregmat-v1',JSON.stringify({version:1,exported:new Date().toISOString(),words:bank}));save(result.bank);}
 status.textContent=result.added+' new words imported. '+result.skipped+' existing words skipped; their entries and review progress are unchanged.';
 status.insertAdjacentHTML('beforeend','<div class="spacer"></div><button class="primary full" id="study-import">Study '+(ids.length===1?'Group '+ids[0]:'imported groups')+'</button>');
 $('#study-import').onclick=()=>{saveSelection('home',ids.join(','),false);go('home');};
 $('#import-all').textContent='Import all 34 groups · '+allWords.filter(w=>!bank.some(c=>normalizeWord(c.word)===w)).length+' new words';
 document.querySelectorAll('[name="collection-group"]').forEach(input=>{const g=gregmatGroups.find(g=>g.id===Number(input.value));input.closest('label').querySelector('small').textContent=g.words.filter(w=>bank.some(c=>normalizeWord(c.word)===w)).length+' / '+g.words.length+' saved';});
 }catch(e){status.textContent=e.name==='QuotaExceededError'?'Not enough storage. Your current bank is unchanged. Export a backup and free device storage before retrying.':e.message;}});$('#import-all').textContent='Import all 34 groups · '+allWords.filter(w=>!bank.some(c=>normalizeWord(c.word)===w)).length+' new words';};
 $('#import-all').onclick=e=>importGroups(gregmatGroups.map(g=>g.id),e.currentTarget);
 $('#import-selected').onclick=e=>importGroups([...document.querySelectorAll('[name="collection-group"]:checked')].map(x=>Number(x.value)),e.currentTarget);
}

function starButton(card){
 const saved=bankIndex().byWord.get(normalizeWord(card.word));if(!saved)return '';
 const active=saved.starred===true;
 return '<button type="button" class="star-toggle'+(active?' is-starred':'')+'" data-star="'+esc(saved.word)+'" aria-pressed="'+active+'" aria-label="'+esc((active?'Unstar ':'Star ')+saved.word)+'" title="'+(active?'Remove star':'Star word')+'"><span aria-hidden="true">'+(active?'★':'☆')+'</span></button>';
}
function changeStar(word){
 const current=bank.find(c=>c.word===word);if(!current)return;
 const y=pages.scrollTop;
 try{
  const previous=bank;
  save(bank.map(c=>c.word===word?toggleStar(c):c));
  syncQuizStars(previous,bank);
  if($('#reveal')||document.querySelector('[data-grade]'))review();
  else if($('#edit'))showWord(word);
  else render();
  pages.scrollTop=y;
  [...document.querySelectorAll('[data-star]')].find(b=>b.dataset.star===word)?.focus({preventScroll:true});
 }catch(e){notice(e.message);}
}

function bankPage(){
 const {scope:selectedGroup,stars:starredOnly}=selection();
 setPage(`<p class="eyebrow">${bank.length.toLocaleString('en-US')} saved words</p><h1>Word bank</h1>${groupPicker()}${bank.some(needsDetails)?'<button class="primary full" id="complete-bank">Add missing details & memory tips</button><p class="help">Fill saved entries with AI. Your notes, synonyms and review history are preserved.</p>':''}<label class="sr-only" for="search">Find a word or meaning</label><div class="search-field"><input id="search" type="search" placeholder="Find a word or meaning" autocomplete="off" autocapitalize="none" spellcheck="false"><button type="button" id="clear-search" aria-label="Clear search" title="Clear search" hidden><span aria-hidden="true">×</span></button></div><div class="bank-results-bar"><p id="search-count" class="help" role="status" aria-live="polite"></p>
  ${starredOnly?'<button type="button" id="remove-stars" class="danger" hidden>Remove all stars</button>':''}
 </div><div id="results" class="list"></div><button class="secondary full" id="more-results" hidden>Show more words</button>`);
 const input=$('#search'),clear=$('#clear-search'),results=$('#results'),count=$('#search-count'),more=$('#more-results');
 const remove=$('#remove-stars');
 let limit=60,composing=false,matches=[];
 const paint=()=>{if(!input.isConnected)return;const visible=matches.slice(0,limit);results.innerHTML=visible.length?visible.map(row).join(''):bank.length?'<p class="muted">'+(starredOnly?'No starred words match. Turn off the filter and tap ☆ next to a word.':'No matching words.')+'</p>':empty();count.textContent=matches.length?(visible.length===matches.length?matches.length+(matches.length===1?' word':' words'):'Showing '+visible.length+' of '+matches.length+' words'):'';more.hidden=limit>=matches.length;};
 const filter=(pageSize=60)=>{
  if(!input.isConnected)return;
  searchFrame=0;limit=pageSize;clear.hidden=input.value.length===0;
  matches=searchBank(bankIndex(),input.value,selectedGroup,starredOnly);
  if(remove)remove.hidden=!matches.length;
  paint();
 };
 if(remove)remove.onclick=()=>{
  if(busy||composing)return;
  // Include every matching page and honor search text typed just before the tap.
  cancelAnimationFrame(searchFrame);
  filter(limit);
  if(!matches.length)return;
  const n=matches.length,filtered=selectedGroup||input.value.trim();
  const scope=filtered?'matching words':'words in your bank';
  const question=n===1?'Remove the star from “'+matches[0].word+'”?':'Remove stars from all '+n+' '+scope+'?';
  if(!confirm(question+'\n\nYour words, notes and review progress will stay saved.'))return;
  try{
   const before=bank;
   save(removeStars(bank,matches));
   syncQuizStars(before,bank);
   filter();
   notice(n===1?'Removed 1 star.':'Removed '+n+' stars.');
  }catch(e){notice(e.message)}
 };
 const scheduleFilter=()=>{clear.hidden=input.value.length===0;cancelAnimationFrame(searchFrame);if(!composing)searchFrame=requestAnimationFrame(()=>filter());};
 input.oninput=scheduleFilter;input.onsearch=scheduleFilter;
 input.oncompositionstart=()=>{composing=true;cancelAnimationFrame(searchFrame);};
 input.oncompositionend=()=>{composing=false;scheduleFilter();};
 clear.onclick=()=>{cancelAnimationFrame(searchFrame);input.value='';composing=false;filter();input.focus();};
 more.onclick=()=>{limit+=60;paint();};
 results.addEventListener('click',e=>{
  if(e.target.closest('[data-word],[data-star]'))bankReturn={query:input.value,limit,y:pages.scrollTop};
 });
 const previous=bankReturn;bankReturn=null;
 input.value=previous?.query||'';
 filter(previous?.limit);bindGroupPicker();
 if(previous)pages.scrollTop=previous.y;
 if($('#complete-bank'))$('#complete-bank').onclick=async e=>{await task(e.target,()=>enrichWords(bank.filter(needsDetails).map(c=>c.word),e.target));render();};
}
