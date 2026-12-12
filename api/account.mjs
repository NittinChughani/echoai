// Same-origin fallback for the production account preflight only. No user data is persisted.
const ORIGIN='https://chatecho.vercel.app';
const UPSTREAM='https://echo-ai.kingnkc18.workers.dev/api/account';
const reply=(status,data)=>Response.json(data,{status,headers:{'cache-control':'no-store','x-content-type-options':'nosniff'}});
export async function POST(request){
 if(new URL(request.url).origin!==ORIGIN||request.headers.get('origin')!==ORIGIN)return reply(403,{error:'Origin not allowed.'});
 const authorization=request.headers.get('authorization')||'';
 if(!/^Bearer [A-Za-z0-9._-]{20,8192}$/.test(authorization))return reply(403,{error:'Sign in with Google.',code:'sign_in_required'});
 try{
   const upstream=await fetch(UPSTREAM,{method:'POST',headers:{origin:ORIGIN,authorization,'content-type':'application/json'},body:'{}',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(20000)});
   const data=await upstream.json();
   if(upstream.ok&&data.verified===true)return reply(200,{verified:true,encryptedBackup:data.encryptedBackup===true});
   const status=upstream.status>=400&&upstream.status<=599?upstream.status:502;
   return reply(status,{error:typeof data.error==='string'?data.error.slice(0,240):'Account verification unavailable.',code:typeof data.code==='string'?data.code.slice(0,60):'account_response',...(status===429?{retryAfter:60}:{})});
 }catch{return reply(503,{error:'Account verification temporarily unavailable.',code:'account_network'});}
}
