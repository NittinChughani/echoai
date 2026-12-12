// Server-side Turnstile verification for the production login dialog.
const ORIGIN='https://chatecho.vercel.app';
const reply=(status,data)=>Response.json(data,{status,headers:{'cache-control':'no-store','x-content-type-options':'nosniff'}});
export async function POST(request){
 if(request.headers.get('origin')!==ORIGIN||new URL(request.url).origin!==ORIGIN)return reply(403,{error:'Origin not allowed.'});
 if(!request.headers.get('content-type')?.toLowerCase().startsWith('application/json'))return reply(415,{error:'Expected JSON.'});
 const secret=process.env.ECHO_LOGIN_TURNSTILE_SECRET;
 if(!secret)return reply(503,{error:'Verification unavailable.'});
 if(Number(request.headers.get('content-length')||0)>4096)return reply(413,{error:'Request too large.'});
 let token;
 try{const reader=request.body?.getReader();if(!reader)return reply(400,{error:'Verification token required.'});let length=0,parts=[];for(;;){const {value,done}=await reader.read();if(done)break;length+=value.byteLength;if(length>4096){await reader.cancel();return reply(413,{error:'Request too large.'});}parts.push(value);}token=JSON.parse(Buffer.concat(parts).toString('utf8')).token;}catch{return reply(400,{error:'Invalid request.'});}
 if(typeof token!=='string'||!token.trim()||token.length>2048)return reply(400,{error:'Verification token required.'});
 try{
  const response=await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({secret,response:token}),signal:AbortSignal.timeout(10000),redirect:'error'});
  if(!response.ok)return reply(503,{error:'Verification unavailable.'});
  const data=await response.json();
  if(data.success!==true||data.hostname!=='chatecho.vercel.app'||data.action!=='echo_google_login')return reply(403,{error:'Verification rejected.'});
  return reply(200,{verified:true});
 }catch{return reply(503,{error:'Verification unavailable.'});}
}
