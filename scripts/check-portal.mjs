// Interactive developer check; password stays in memory and is never logged.
import {createPortalClient} from '../lib/portal.mjs';
process.stdin.setRawMode?.(true);process.stdin.resume();process.stdout.write('Portal test input ready (hidden).\n');
let input='';process.stdin.on('data',async chunk=>{input+=chunk.toString();if(!/[\r\n]/.test(input))return;process.stdin.removeAllListeners('data');process.stdin.setRawMode?.(false);process.stdin.pause();const password=input.trim();input='';try{const c=createPortalClient();for(const q of ['TCSE-3674','TCSE-3514']){const r=await c.vocabulary(q,password);console.log(JSON.stringify({question:q,count:r.words.length,words:r.words.map(w=>w.word)}));}}catch(e){console.error(e.message);process.exitCode=1;}});
