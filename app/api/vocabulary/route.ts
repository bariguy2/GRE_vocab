// Compatibility response for older app tabs; no upstream request is made.
export async function POST(){
 return Response.json({error:'Question lookup has been retired. Reopen GRE Pocket and use Add words to enter any English word.'},{status:410,headers:{'Cache-Control':'no-store'}});
}
