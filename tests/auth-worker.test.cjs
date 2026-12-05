const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs'),path=require('node:path');
const code=fs.readFileSync(path.join(__dirname,'../cloudflare/worker.js'),'utf8');
const {handler,GuestTrial}=new Function(code.replace('export { GuestTrial };','').replace('export default {','const handler={')+'\nreturn {handler,GuestTrial};')();
const origin='https://nittinchughani.github.io';
const request=(route,data,headers={})=>new Request('https://echo.example'+route,{method:'POST',headers:{origin,'content-type':'application/json',...headers},body:JSON.stringify(data)});
const payload={mode:'quick',messages:[{role:'user',content:'Hello'}]};
test('guest trial atomically consumes ten requests and blocks the eleventh',async()=>{
 let saved;const trial=new GuestTrial({storage:{transaction:async fn=>fn({get:async()=>saved,put:async(_k,v)=>{saved=v;}})}});
 for(let i=0;i<10;i++)assert.equal((await trial.fetch(new Request('https://guest.internal/consume',{method:'POST'}))).status,204);
 assert.equal((await trial.fetch(new Request('https://guest.internal/consume',{method:'POST'}))).status,403);
 saved={start:Date.now()-16*60*1000,count:1};assert.equal((await trial.fetch(new Request('https://guest.internal/consume',{method:'POST'}))).status,403);
});
test('auth-required deployment with missing bindings fails closed',async()=>{
 let calls=0;const res=await handler.fetch(request('/api/chat',payload),{ECHO_AUTH_REQUIRED:'1',AI:{run:async()=>{calls++;}}});assert.equal(res.status,503);assert.equal(calls,0);
});
test('guest creative and advanced requests do not trigger inference',async()=>{
 let calls=0;const env={ECHO_AUTH_REQUIRED:'1',ECHO_IMAGE_ENABLED:'1',FIREBASE_PROJECT_ID:'echo-ai-9ce60',FIREBASE_API_KEY:'AIza'+'A'.repeat(35),GUEST_TRIAL:{},CHAT_LIMITER:{},AI:{run:async()=>{calls++;}}};
 const image=await handler.fetch(request('/api/image',{prompt:'A landscape'}),env);assert.equal(image.status,403);assert.equal((await image.json()).code,'sign_in_required');
 const chat=await handler.fetch(request('/api/chat',{...payload,mode:'balanced'}),env);assert.equal(chat.status,403);assert.equal(calls,0);
});
test('image generation cannot accidentally activate in a legacy deployment',async()=>{let calls=0;const res=await handler.fetch(request('/api/image',{prompt:'A landscape'}),{ECHO_IMAGE_ENABLED:'1',AI:{run:async()=>{calls++;}}});assert.equal(res.status,503);assert.equal(calls,0);});

test('Firebase lookup validates a Google user and rejects forged, revoked and deleted accounts',async()=>{
 const now=Math.floor(Date.now()/1000),encode=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
 const jwt=overrides=>[encode({alg:'RS256',kid:'test'}),encode({aud:'echo-ai-9ce60',iss:'https://securetoken.google.com/echo-ai-9ce60',sub:'test-user',exp:now+3600,iat:now,auth_time:now,firebase:{sign_in_provider:'google.com'},...overrides}), 'signature'].join('.');
 const env={ECHO_AUTH_REQUIRED:'1',FIREBASE_PROJECT_ID:'echo-ai-9ce60',FIREBASE_API_KEY:'AIza'+'A'.repeat(35),GUEST_TRIAL:{},CHAT_LIMITER:{limit:async()=>({success:true})},AI:{run:async()=>({response:'OK'})}};
 const old=global.fetch;let lookups=0;
 try{
  const call=token=>handler.fetch(request('/api/chat',{...payload,mode:'balanced'},{Authorization:'Bearer '+token}),env);
  global.fetch=async(url,opts)=>{lookups++;assert.match(url,/^https:\/\/identitytoolkit\.googleapis\.com\/v1\/accounts:lookup\?key=/);assert.equal(JSON.parse(opts.body).idToken,jwt({}));return Response.json({users:[{localId:'test-user',providerUserInfo:[{providerId:'google.com'}],validSince:String(now)}]});};
  assert.equal((await call(jwt({}))).status,200);
  assert.equal((await call(jwt({aud:'other-project'}))).status,403);
  assert.equal((await call(jwt({exp:now-1}))).status,403);
  assert.equal(lookups,1);
  global.fetch=async()=>Response.json({error:{message:'INVALID_ID_TOKEN'}},{status:400});
  assert.equal((await call(jwt({}))).status,403);
  global.fetch=async()=>Response.json({users:[{localId:'test-user',providerUserInfo:[{providerId:'google.com'}],validSince:String(now+1)}]});
  assert.equal((await call(jwt({}))).status,403);
  global.fetch=async()=>Response.json({users:[]});
  assert.equal((await call(jwt({}))).status,403);
 }finally{global.fetch=old;}
});

test('optional account preflight requires a genuine Google account even before guest enforcement',async()=>{
 const now=Math.floor(Date.now()/1000),encode=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
 const token=[encode({alg:'RS256',kid:'test'}),encode({aud:'echo-ai-9ce60',iss:'https://securetoken.google.com/echo-ai-9ce60',sub:'test-user',exp:now+3600,iat:now,auth_time:now,firebase:{sign_in_provider:'google.com'}}),'signature'].join('.');
 const env={ECHO_AUTH_REQUIRED:'0',FIREBASE_PROJECT_ID:'echo-ai-9ce60',FIREBASE_API_KEY:'AIza'+'A'.repeat(35),GUEST_TRIAL:{},CHAT_LIMITER:{limit:async()=>({success:true})},AI:{run:async()=>{throw Error('Unexpected inference');}}};
 const old=global.fetch;
 try{
   assert.equal((await handler.fetch(request('/api/account',{}),env)).status,403);
   global.fetch=async()=>Response.json({users:[{localId:'test-user',providerUserInfo:[{providerId:'google.com'}],validSince:String(now)}]});
   const ok=await handler.fetch(request('/api/account',{},{Authorization:'Bearer '+token}),env);
   assert.equal(ok.status,200);assert.deepEqual(await ok.json(),{verified:true});
   global.fetch=async()=>Response.json({error:{message:'INVALID_ID_TOKEN'}},{status:400});
   assert.equal((await handler.fetch(request('/api/account',{},{Authorization:'Bearer '+token}),env)).status,403);
 }finally{global.fetch=old;}
});

test('cloud transcription rejects unauthenticated access before inference',async()=>{let calls=0;const env={ECHO_AUTH_REQUIRED:'0',FIREBASE_PROJECT_ID:'echo-ai-9ce60',FIREBASE_API_KEY:'AIza'+'A'.repeat(35),GUEST_TRIAL:{},CHAT_LIMITER:{},AI:{run:async()=>{calls++;}}};assert.equal((await handler.fetch(request('/api/transcribe',{audio:'A'.repeat(100)}),env)).status,403);assert.equal(calls,0);});

test('Firebase transport and service configuration failures have safe diagnostic codes',async()=>{const now=Math.floor(Date.now()/1000),enc=o=>Buffer.from(JSON.stringify(o)).toString('base64url');const jwt=[enc({alg:'RS256',kid:'test'}),enc({aud:'echo-ai-9ce60',iss:'https://securetoken.google.com/echo-ai-9ce60',sub:'test-user',exp:now+600,iat:now,auth_time:now,firebase:{sign_in_provider:'google.com'}}),'signature'].join('.');const env={ECHO_AUTH_REQUIRED:'0',FIREBASE_PROJECT_ID:'echo-ai-9ce60',FIREBASE_API_KEY:'AIza'+'A'.repeat(35),GUEST_TRIAL:{},CHAT_LIMITER:{limit:async()=>({success:true})}};const call=()=>handler.fetch(request('/api/account',{},{Authorization:'Bearer '+jwt}),env);const old=global.fetch;try{global.fetch=async()=>{throw Error('private information');};let res=await call();assert.equal(res.status,503);assert.equal((await res.json()).code,'firebase_lookup_network');global.fetch=async()=>Response.json({error:{message:'Forbidden',details:[{reason:'API_KEY_HTTP_REFERRER_BLOCKED'}]}},{status:403});res=await call();assert.equal((await res.json()).code,'firebase_lookup_configuration');global.fetch=async()=>Response.json({error:{message:'INTERNAL_ERROR'}},{status:500});res=await call();assert.equal((await res.json()).code,'firebase_lookup_http_500');}finally{global.fetch=old;}});

test('Firebase fetch uses Workers-compatible manual redirect and never forwards tokens',async()=>{const now=Math.floor(Date.now()/1000),enc=o=>Buffer.from(JSON.stringify(o)).toString('base64url');const jwt=[enc({alg:'RS256',kid:'test'}),enc({aud:'echo-ai-9ce60',iss:'https://securetoken.google.com/echo-ai-9ce60',sub:'test-user',exp:now+600,iat:now,auth_time:now,firebase:{sign_in_provider:'google.com'}}),'signature'].join('.');const env={ECHO_AUTH_REQUIRED:'0',FIREBASE_PROJECT_ID:'echo-ai-9ce60',FIREBASE_API_KEY:'AIza'+'A'.repeat(35),GUEST_TRIAL:{},CHAT_LIMITER:{limit:async()=>({success:true})}};const old=global.fetch;let calls=0;try{global.fetch=async(url,opts)=>{calls++;assert.equal(opts.redirect,'manual');assert.equal(new URL(url).hostname,'identitytoolkit.googleapis.com');return new Response(null,{status:302,headers:{Location:'https://redirect.example/'}});};const res=await handler.fetch(request('/api/account',{},{Authorization:'Bearer '+jwt}),env);assert.equal(res.status,503);assert.equal((await res.json()).code,'firebase_lookup_redirect');assert.equal(calls,1);}finally{global.fetch=old;}});

test('verified voice accepts longer bounded recordings, keeps CORS and rejects malformed audio',async()=>{const now=Math.floor(Date.now()/1000),enc=o=>Buffer.from(JSON.stringify(o)).toString('base64url');const jwt=[enc({alg:'RS256',kid:'test'}),enc({aud:'echo-ai-9ce60',iss:'https://securetoken.google.com/echo-ai-9ce60',sub:'test-user',exp:now+600,iat:now,auth_time:now,firebase:{sign_in_provider:'google.com'}}),'signature'].join('.');let calls=0;const env={ECHO_AUTH_REQUIRED:'0',FIREBASE_PROJECT_ID:'echo-ai-9ce60',FIREBASE_API_KEY:'AIza'+'A'.repeat(35),GUEST_TRIAL:{},CHAT_LIMITER:{limit:async()=>({success:true})},AI:{run:async(model,input)=>{calls++;assert.equal(model,'@cf/openai/whisper-large-v3-turbo');assert.equal(input.audio.length,900000);return {text:'A longer voice prompt'};}}};const old=global.fetch;try{global.fetch=async()=>Response.json({users:[{localId:'test-user',providerUserInfo:[{providerId:'google.com'}],validSince:String(now)}]});const headers={Authorization:'Bearer '+jwt};const res=await handler.fetch(request('/api/transcribe',{audio:'A'.repeat(900000)},headers),env);assert.equal(res.status,200);assert.equal(res.headers.get('access-control-allow-origin'),origin);assert.equal((await res.json()).text,'A longer voice prompt');assert.equal((await handler.fetch(request('/api/transcribe',{audio:'A'.repeat(1000200)},headers),env)).status,413);assert.equal((await handler.fetch(request('/api/transcribe',{audio:'A'.repeat(64)+'=AAA'},headers),env)).status,400);assert.equal(calls,1);}finally{global.fetch=old;}});

test('guest trial route permits bounded basic chat, then rejects before inference',async()=>{let stored,called=0;const obj=new GuestTrial({storage:{transaction:async f=>f({get:async()=>stored,put:async(_k,v)=>{stored=v}})}});const env={ECHO_AUTH_REQUIRED:'1',FIREBASE_PROJECT_ID:'echo-ai-9ce60',FIREBASE_API_KEY:'AIza'+'A'.repeat(35),GUEST_TRIAL:{idFromName:x=>x,get:()=>({fetch:(url,opts)=>obj.fetch(new Request(url,opts))})},CHAT_LIMITER:{limit:async()=>({success:true})},AI:{run:async()=>{called++;return {response:'OK'};}}};for(let i=0;i<10;i++)assert.equal((await handler.fetch(request('/api/chat',payload,{'CF-Connecting-IP':'192.0.2.1'}),env)).status,200);assert.equal((await handler.fetch(request('/api/chat',payload,{'CF-Connecting-IP':'192.0.2.1'}),env)).status,403);assert.equal(called,10);});

test('image output review is fail-closed and occurs before bytes are released',async()=>{const now=Math.floor(Date.now()/1000),enc=x=>Buffer.from(JSON.stringify(x)).toString('base64url'),token=[enc({alg:'RS256',kid:'test'}),enc({aud:'echo-ai-9ce60',iss:'https://securetoken.google.com/echo-ai-9ce60',sub:'test-user',exp:now+600,iat:now,auth_time:now,firebase:{sign_in_provider:'google.com'}}),'signature'].join('.');const calls=[];let allowed=false;const env={ECHO_AUTH_REQUIRED:'1',ECHO_IMAGE_ENABLED:'1',FIREBASE_PROJECT_ID:'echo-ai-9ce60',FIREBASE_API_KEY:'AIza'+'A'.repeat(35),GUEST_TRIAL:{},CHAT_LIMITER:{limit:async()=>({success:true})},AI:{run:async(model,input)=>{calls.push(model);if(model.includes('llama'))return {response:'{"allowed":true}'};if(model.includes('flux'))return {image:Buffer.from([255,216,255,0,255,217]).toString('base64')};return {response:JSON.stringify({allowed})};}}};const old=global.fetch;try{global.fetch=async()=>Response.json({users:[{localId:'test-user',providerUserInfo:[{providerId:'google.com'}],validSince:String(now)}]});const call=()=>handler.fetch(request('/api/image',{prompt:'A landscape',style:'natural'},{Authorization:'Bearer '+token}),env);assert.equal((await call()).status,422);assert.equal(calls.length,3);allowed=true;const res=await call();assert.equal(res.status,200);assert.equal(res.headers.get('content-type'),'image/jpeg');}finally{global.fetch=old;}});
