import {gregmatGroups,groupsForWord} from './gregmat-groups.js';

export function groupLabel(scope,stars=false){
 const ids=String(scope).split(',').map(Number).filter(Boolean);
 if(!ids.length)return stars?'★ Starred words':'All saved words';
 const ranges=[];
 for(let i=0;i<ids.length;i++){
  const start=ids[i];
  while(ids[i+1]===ids[i]+1)i++;
  ranges.push(start===ids[i]?start:start+'–'+ids[i]);
 }
 return (stars?'★ ':'')+(ids.length===1?'Group ':'Groups ')+ranges.join(', ');
}
export function picker(label,scope,stars){
 return '<label for="choose-groups">'+label+'</label><button class="group-choice full" id="choose-groups" aria-haspopup="dialog"><span>'+groupLabel(scope,stars)+'</span><span>Choose</span></button>';
}
export function bindPicker(bank,scope,stars,apply){
 document.getElementById('choose-groups').onclick=()=>{
  const selected=new Set(String(scope).split(',').map(Number).filter(Boolean));
  const counts=new Map();
  const entries=bank.map(card=>{
   const ids=groupsForWord(card.word);
   for(const id of ids)counts.set(id,(counts.get(id)||0)+1);
   return {ids,star:card.starred};
  });
  const options=gregmatGroups.map(g=>'<option>'+g.id+'</option>').join('');
  const dialog=document.createElement('dialog');
  dialog.className='groups-modal';
  dialog.setAttribute('aria-label','Choose groups');
  dialog.innerHTML=`<div class="group-body"><h2>Choose groups</h2>
   <button class="secondary full" id="all-groups">All saved words</button>
   <label class="star-filter"><input type="checkbox" id="only-stars" ${stars?'checked':''}>Starred words only</label>
   <div class="range-tools"><label>From<select id="range-from">${options}</select></label><label>To<select id="range-to">${options}</select></label><button class="secondary" id="add-range">Add range</button></div>
   <p class="help">Tap individual groups or add a range. With no groups selected, all saved words are included.</p>
   <div class="group-grid">${gregmatGroups.map(({id})=>'<button data-group-id="'+id+'" aria-label="Group '+id+', '+(counts.get(id)||0)+' saved">'+id+'<small>'+(counts.get(id)||0)+' saved</small></button>').join('')}</div></div>
   <div class="group-footer"><p id="group-summary" role="status"></p><div><button class="secondary" id="cancel-groups">Cancel</button><button id="apply-groups" class="primary">Apply</button></div></div>`;
  document.body.append(dialog);
  const get=id=>dialog.querySelector('#'+id);
  const buttons=dialog.querySelectorAll('[data-group-id]');
  const star=get('only-stars');
  const value=()=>[...selected].sort((a,b)=>a-b).join(',');
  const update=()=>{
   for(const b of buttons)b.setAttribute('aria-pressed',selected.has(+b.dataset.groupId));
   const n=entries.filter(e=>(!star.checked||e.star)&&(!selected.size||e.ids.some(id=>selected.has(id)))).length;
   get('group-summary').textContent=groupLabel(value(),star.checked)+' · '+n+' words';
  };
  get('all-groups').onclick=()=>{selected.clear();star.checked=false;update()};
  star.onchange=update;
  for(const b of buttons)b.onclick=()=>{
   const id=+b.dataset.groupId;
   if(!selected.delete(id))selected.add(id);
   update();
  };
  get('range-from').onchange=()=>{if(+get('range-to').value<+get('range-from').value)get('range-to').value=get('range-from').value};
  get('add-range').onclick=()=>{
   const a=+get('range-from').value,b=+get('range-to').value;
   for(let i=Math.min(a,b);i<=Math.max(a,b);i++)selected.add(i);
   update();
  };
  dialog.onclose=()=>dialog.remove();
  get('cancel-groups').onclick=()=>dialog.close();
  get('apply-groups').onclick=()=>{
   dialog.close();
   if(value()!==scope||star.checked!==stars)apply(value(),star.checked);
  };
  update();dialog.showModal();
 };
}
