// Resolve the device preference before the first paint, including on offline launches.
(()=>{
 const key='gre-pocket-appearance-v1';
 const root=document.documentElement;
 const chromeColor=document.querySelector('meta[name="theme-color"]');
 const system=window.matchMedia('(prefers-color-scheme: dark)');
 function apply(value){
  const choice=['light','dark'].includes(value)?value:'system';
  const dark=choice==='system'?system.matches:choice==='dark';
  root.dataset.appearance=choice;
  root.dataset.theme=dark?'dark':'light';
  chromeColor.content=dark?'#101917':'#f6f8f4';
 }
 let initial;
 try{initial=localStorage.getItem(key)}catch{}
 apply(initial);
 const refresh=()=>apply(root.dataset.appearance);
 system.addEventListener('change',refresh);
 window.addEventListener('pageshow',refresh);
 document.addEventListener('change',event=>{
  if(event.target.name!=='pocket-appearance')return;
  apply(event.target.value);
  try{localStorage.setItem(key,root.dataset.appearance)}
  catch{
   document.getElementById('appearance-note').textContent='This choice will last until you close the app.';
  }
 });
})();
