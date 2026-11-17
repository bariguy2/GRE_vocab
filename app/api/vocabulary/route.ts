import { env } from 'cloudflare:workers';
import { getChatGPTUser } from '../../chatgpt-auth';
import { createPortalClient, PortalError } from '../../../lib/portal.mjs';
const portal=createPortalClient();
export async function POST(request:Request){
 const headers={'Cache-Control':'private, no-store'};
 if(!await getChatGPTUser())return Response.json({error:'Sign in to look up question vocabulary.'},{status:401,headers});
 if(request.headers.get('origin')&&request.headers.get('origin')!==new URL(request.url).origin)return Response.json({error:'Invalid request origin.'},{status:403,headers});
 const raw=await request.text();if(raw.length>256)return Response.json({error:'Enter only a question ID.'},{status:400,headers});
 try{const body=JSON.parse(raw);const match=typeof body.question==='string'&&body.question.trim().match(/^(TCSE|RCCR)[\s-]*(\d{1,6})$/i);if(!match)return Response.json({error:'Enter a question ID such as TCSE-3674.'},{status:400,headers});
 const question=match[1].toUpperCase()+'-'+Number(match[2]);const result=await portal.vocabulary(question,(env as unknown as Record<string,string>).PORTAL_PASSWORD);return Response.json(result,{headers});
 }catch(e){if(e instanceof PortalError)return Response.json({error:e.message},{status:e.status,headers});return Response.json({error:'Question lookup could not finish. Please try again.'},{status:502,headers});}
}
