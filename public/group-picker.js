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
 return '<button class="group-choice full" id="choose-groups" aria-haspopup="dialog"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h5m4 0h9M3 17h9m4 0h5"/><circle cx="10" cy="7" r="2.5"/><circle cx="14" cy="17" r="2.5"/></svg><span><small>'+label+'</small>'+groupLabel(scope,stars)+'</span><span>Choose</span></button>';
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
  dialog.innerHTML=`<div class="sheet-head"><h2>Choose groups</h2><button id="close-groups" aria-label="Close without applying" autofocus>×</button></div>
   <div class="group-body">
   <div class="scope-tools"><button id="all-groups">All words</button>
   <label class="star-filter"><input type="checkbox" id="only-stars" ${stars?'checked':''}>Starred only</label></div>
   <div class="range-tools"><label>From<select id="range-from">${options}</select></label><label>To<select id="range-to">${options}</select></label><button class="secondary" id="add-range">Add range</button></div>
   <p class="help">Tap groups to select or remove them.</p>
   <div class="pick-grid">${gregmatGroups.map(({id})=>'<button data-group-id="'+id+'" aria-label="Group '+id+', '+(counts.get(id)||0)+' saved">'+id+'<small>'+(counts.get(id)||0)+' saved</small></button>').join('')}</div></div>
   <div class="group-footer"><p id="group-summary" role="status"></p><div><button class="secondary" id="cancel-groups">Cancel</button><button id="apply-groups" class="primary">Apply</button></div></div>`;
  document.body.append(dialog);
  const get=id=>dialog.querySelector('#'+id);
  const buttons=dialog.querySelectorAll('[data-group-id]');
  const star=get('only-stars');
  // Show the first contiguous interval without filling gaps in a multi-range selection.
  if(selected.size){
   const first=Math.min(...selected);
   let last=first;
   while(selected.has(last+1))last++;
   get('range-from').value=String(first);
   get('range-to').value=String(last);
  }
  const value=()=>[...selected].sort((a,b)=>a-b).join(',');
  const update=()=>{
   for(const b of buttons)b.setAttribute('aria-pressed',selected.has(+b.dataset.groupId));
   const n=entries.filter(e=>(!star.checked||e.star)&&(!selected.size||e.ids.some(id=>selected.has(id)))).length;
   get('all-groups').setAttribute('aria-pressed',!selected.size&&!star.checked);
   get('group-summary').textContent=groupLabel(value(),star.checked);
   get('apply-groups').textContent='Apply · '+n.toLocaleString('en-US')+(n===1?' word':' words');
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
  get('close-groups').onclick=()=>dialog.close();
  dialog.onclick=e=>{
   if(e.target!==dialog)return;
   const r=dialog.getBoundingClientRect();
   if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
  };
  get('cancel-groups').onclick=()=>dialog.close();
  get('apply-groups').onclick=()=>{
   dialog.close();
   if(value()!==scope||star.checked!==stars)apply(value(),star.checked);
  };
  update();dialog.showModal();
 };
}
