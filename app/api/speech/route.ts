import { env } from 'cloudflare:workers';
import { getChatGPTUser } from '../../chatgpt-auth';

export async function POST(request:Request){
 const fail=(error:string,status:number)=>Response.json({error},{status});
 if(!await getChatGPTUser())return fail('Sign in to prepare natural audio.',401);
 const origin=request.headers.get('origin');
 if(origin&&origin!==new URL(request.url).origin)return fail('Invalid request origin.',403);
 const key=(env as unknown as Record<string,string>).OPENAI_API_KEY;
 if(!key)return fail('Natural audio is unavailable.',503);
 const body=await request.json().catch(()=>null);
 const {word,meaning}=body||{};
 if(typeof word!=='string'||!word.trim()||word.length>100||typeof meaning!=='string'||!meaning.trim()||meaning.length>500)return fail('Check this word and its English definition.',400);
 try{
  const r=await fetch('https://api.openai.com/v1/audio/speech',{
   method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},
   body:JSON.stringify({model:'gpt-4o-mini-tts',voice:'marin',response_format:'pcm',
    instructions:'Read these two English vocabulary study items verbatim in a warm, conversational American voice. Pronounce the first word once, clearly and distinctly. Pause for one second, then say the meaning slowly and naturally. No introduction, repetition, or additional words.',
    input:word.trim()+'.\n\n'+meaning.trim().replace(/[.!?]+$/,'')+'.'}),
   signal:AbortSignal.timeout(45000)
  });
  if(!r.ok)return fail(r.status===429?'Speech limit reached. Check API credits or try later.':'Voice unavailable. Try again later.',r.status===429?429:502);
  return new Response(r.body,{headers:{'Content-Type':'application/octet-stream','Cache-Control':'no-store'}});
 }catch{return fail('Voice request interrupted. Try again.',502)}
}
