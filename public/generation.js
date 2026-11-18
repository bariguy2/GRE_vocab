// Bounded parallel work. On failure, stop starting requests and keep completed results.
export async function runGenerationPool(items,worker,limit=3){
 let cursor=0;const failures=[];
 async function run(){while(!failures.length&&cursor<items.length){const index=cursor++;try{await worker(items[index],index);}catch(error){failures.push({item:items[index],error});}}}
 await Promise.all(Array.from({length:Math.min(limit,items.length)},run));return failures;
}
// Session-only cache: no storage writes, no cross-device or cross-user sharing.
export function createGenerationCache(ttl=30*60*1000,max=64){
 const entries=new Map();
 return async function cached(key,generate){const old=entries.get(key);if(old&&old.expires>Date.now())return structuredClone(await old.value);entries.delete(key);while(entries.size>=max)entries.delete(entries.keys().next().value);const entry={expires:Date.now()+ttl,value:Promise.resolve().then(generate)};entries.set(key,entry);try{return structuredClone(await entry.value);}catch(error){if(entries.get(key)===entry)entries.delete(key);throw error;}};
}
