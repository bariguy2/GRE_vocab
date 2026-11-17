import {vocabularyWord} from '../public/core.js';
const PORTAL='https://songverbalportal.pages.dev';
const EXPLAINED='https://gre-explained.pages.dev';
const HOSTS=new Set([new URL(PORTAL).hostname,new URL(EXPLAINED).hostname]);
export class PortalError extends Error { constructor(message,status=502){super(message);this.status=status;} }
// A small, host-only session jar. Never forward the browser's cookies upstream.
export class CookieJar {
 constructor(){this.cookies=new Map();}
 absorb(url,headers){const host=new URL(url).hostname;const lines=headers.getSetCookie?.()??(headers.get('set-cookie')||'').split(/,(?=\s*[^;,=\s]+=)/);for(const line of lines){const parts=line.split(';').map(x=>x.trim());const first=parts.shift();if(!first||!first.includes('='))continue;const at=first.indexOf('=');const name=first.slice(0,at),value=first.slice(at+1);const attrs=Object.fromEntries(parts.map(s=>{const i=s.indexOf('=');return i<0?[s.toLowerCase(),true]:[s.slice(0,i).toLowerCase(),s.slice(i+1)];}));const domain=String(attrs.domain||host).replace(/^\./,'');if(domain!==host)continue;const path=typeof attrs.path==='string'?attrs.path:'/';const expires=attrs['max-age']!==undefined?Date.now()+Number(attrs['max-age'])*1000:attrs.expires?Date.parse(String(attrs.expires)):Infinity;this.cookies.set(`${host}|${path}|${name}`,{host,path,name,value,expires,secure:!!attrs.secure});}}
 header(url){const u=new URL(url);return [...this.cookies.values()].filter(c=>c.host===u.hostname&&c.expires>Date.now()&&(!c.secure||u.protocol==='https:')&&(u.pathname===c.path||u.pathname.startsWith(c.path.endsWith('/')?c.path:c.path+'/'))).map(c=>`${c.name}=${c.value}`).join('; ');}
}
function wiki(s){return s.replace(/\[\[([^\]|]+)(?:\\?\|([^\]]+))?\]\]/g,(_,word,label)=>label||word);}
function clean(s){return wiki(s).replace(/<br\s*\/?\s*>/gi,', ').replace(/\[([^\]]+)\]\([^)]*\)/g,'$1').replace(/<[^>]*>/g,'').replace(/\*\*|__|`/g,'').replace(/&amp;/g,'&').replace(/&nbsp;/g,' ').trim();}
export function extractVocabulary(markdown){
 const lines=markdown.split(/\r?\n/);const start=lines.findIndex(l=>/^#{1,6}\s+.*핵심\s*어휘/.test(l));if(start<0)throw new PortalError('This explanation has no 핵심 어휘 table yet.',422);
 let header=null;const words=[];
 for(const line of lines.slice(start+1)){if(/^#{1,6}\s/.test(line))break;if(!line.includes('|'))continue;const cells=wiki(line).trim().replace(/^\||\|$/g,'').split(/(?<!\\)\|/).map(clean);if(cells.every(x=>/^[:\-\s]*$/.test(x)))continue;
 if(!header){if(cells.some(c=>/단어|어휘/.test(c))&&cells.some(c=>/동의어/.test(c)))header=cells;continue;}
 const get=re=>cells[header.findIndex(h=>re.test(h))]||'';const sourceLabel=get(/단어|어휘/).toLowerCase();const word=vocabularyWord(sourceLabel);if(!word)continue;words.push({word,...(word!==sourceLabel?{sourceLabel}:{}),pos:get(/품사/),ko:get(/핵심뜻|의미|뜻/),synonyms:get(/동의어/).split(/[,;，]/).map(s=>s.trim()).filter(Boolean),tableSource:true});
 }
 if(!words.length)throw new PortalError('The vocabulary table format could not be read. Your saved words are unchanged.',422);
 return words;
}
export function createPortalClient(fetcher=fetch){
 let current=null,connecting=null;
 async function request(jar,url,options={}){
  let target=new URL(url);let opts={...options};
  for(let hop=0;hop<8;hop++){
   if(target.protocol!=='https:'||!HOSTS.has(target.hostname)||target.port||target.username||target.password)throw new PortalError('The portal returned an unsupported redirect.');
   const headers=new Headers(opts.headers);const cookie=jar.header(target);if(cookie)headers.set('Cookie',cookie);else headers.delete('Cookie');
   const response=await fetcher(target.href,{...opts,headers,redirect:'manual',signal:AbortSignal.timeout(15000)});jar.absorb(target,response.headers);
   if(![301,302,303,307,308].includes(response.status))return response;
   const location=response.headers.get('location');if(!location)throw new PortalError('The portal did not complete sign-in.');
   const next=new URL(location,target);
   // Login payload is never redirected to another host or replayed on a redirect.
   if(opts.body)throw new PortalError('The portal changed its login flow.');
   target=next;opts={method:'GET'};
  }
  throw new PortalError('The portal redirected too many times.');
 }
 async function connect(password){
  const jar=new CookieJar();const login=await request(jar,PORTAL+'/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({class:'advanced',password})});
  if(login.status===401||login.status===403)throw new PortalError('The class password was rejected or class access has expired. Update the server portal secret.',403);
  if(!login.ok)throw new PortalError('The school portal is temporarily unavailable. Please try again later.');
  const result=await login.json();if(!result.ok)throw new PortalError('The portal did not authorize this class.',403);
  const page=await request(jar,PORTAL+'/advanced/');if(!page.ok)throw new PortalError('Could not open the class page.');
  const html=await page.text();const links=[...html.matchAll(/href=["']([^"']*\/api\/explained\?[^"']*)["']/g)].map(m=>m[1].replace(/&amp;/g,'&'));
  if(!links.length)throw new PortalError('The class page has no explanation-access link. Please check your current course access.',403);
  const link=new URL(links[0],PORTAL);if(link.origin!==PORTAL)throw new PortalError('Unexpected portal access link.');
  const handoff=await request(jar,link.href);if(!handoff.ok)throw new PortalError('The portal could not grant explanation access. Your class access may have expired.',403);
  return {jar,password,until:Date.now()+10*60*1000};
 }
 async function session(password){if(current?.password===password&&current.until>Date.now())return current;if(!connecting)connecting=connect(password).then(s=>{current=s;return s;}).finally(()=>{connecting=null;});return connecting;}
 return {async vocabulary(question,password){
  if(!/^(TCSE|RCCR)-\d{1,6}$/.test(question))throw new PortalError('Enter a question ID such as TCSE-3674.',400);
  if(!password)throw new PortalError('Portal connection is not configured on this server.',503);
  for(let attempt=0;attempt<2;attempt++){const s=await session(password);const r=await request(s.jar,`${EXPLAINED}/content/${question.split('-')[0]}/${question}.md`);
   if([401,403].includes(r.status)){current=null;if(attempt===0)continue;throw new PortalError('Explanation access was denied. Check your current portal class access.',403);}
   if(r.status===404)throw new PortalError('No explanation was found for this question ID.',404);
   if(!r.ok)throw new PortalError('The explanation site is temporarily unavailable. Please try again.');
   return {question,words:extractVocabulary(await r.text())};
  }
 }};
}
