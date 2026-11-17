import { getChatGPTUser } from '../../chatgpt-auth';
export async function POST(request:Request){
 if(!await getChatGPTUser())return Response.json({error:'Sign in to use question lookup.'},{status:401});
 const body=await request.json().catch(()=>null) as {question?:string}|null;
 if(!body||typeof body.question!=='string'||!/^((TCSE)|(RCCR))-\d{1,6}$/.test(body.question))return Response.json({error:'Enter a valid question ID.'},{status:400});
 // The source denies unauthenticated access. Do not mint, borrow or bypass student credentials.
 return Response.json({error:'The explanation site requires student access. Open your school explanation, then paste its 핵심 어휘 table below. No words have been saved.'},{status:403});
}
