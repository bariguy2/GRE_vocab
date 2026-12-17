import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source=fs.readFileSync(new URL('../public/theme.js',import.meta.url),'utf8');
const key='gre-pocket-appearance-v1';

function openTheme(saved,dark=false,blocked=false){
 const data=new Map([[key,saved]]);
 const system={matches:dark,addEventListener(type,cb){this.refresh=cb}};
 const root={dataset:{}},meta={},note={};
 const window={matchMedia:()=>system,addEventListener(type,cb){this[type]=cb}};
 const document={documentElement:root,querySelector:()=>meta,getElementById:()=>note,
  addEventListener(type,cb){this[type]=cb}};
 const localStorage={
  getItem(k){if(blocked)throw Error();return data.get(k)},
  setItem(k,v){if(blocked)throw Error();data.set(k,v)}
 };
 vm.runInNewContext(source,{window,document,localStorage});
 return {root:root.dataset,system,window,meta,note,data,
  choose:(value,name='pocket-appearance')=>document.change({target:{name,value}})};
}

test('System is the default, tracks changes and refreshes after returning to the app',()=>{
 const {root,system,window,meta}=openTheme(undefined,true);
 assert.equal(root.appearance,'system');
 assert.equal(root.theme,'dark');
 const darkColor=meta.content;
 system.matches=false;system.refresh();
 assert.equal(root.theme,'light');
 assert.notEqual(meta.content,darkColor);
 system.matches=true;window.pageshow();
 assert.equal(root.theme,'dark');
});

test('manual appearance survives reload and ignores system changes until reset',()=>{
 const {root,choose,system,data}=openTheme('light',true);
 assert.equal(root.theme,'light');
 choose('dark','other');
 assert.equal(root.theme,'light');
 choose('dark');
 system.matches=false;system.refresh();
 assert.equal(root.theme,'dark');
 assert.equal(openTheme(data.get(key)).root.theme,'dark');
 choose('system');
 assert.equal(root.theme,'light');
 assert.equal(data.get(key),'system');
});

test('invalid preferences and denied storage do not block theme switching',()=>{
 assert.equal(openTheme('broken').root.appearance,'system');
 const {root,choose,note}=openTheme(undefined,false,true);
 choose('dark');
 assert.equal(root.theme,'dark');
 assert.match(note.textContent,/close the app/);
});
