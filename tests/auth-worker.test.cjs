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
 let calls=0;const env={ECHO_AUTH_REQUIRED:'1',ECHO_IMAGE_ENABLED:'1',ECHO_IMAGE_QUEST_ONLY:'1',POLLINATIONS_API_KEY:'sk_test_fixture',FIREBASE_PROJECT_ID:'echo-ai-9ce60',FIREBASE_API_KEY:'AIza'+'A'.repeat(35),GUEST_TRIAL:{},CHAT_LIMITER:{},AI:{run:async()=>{calls++;}}};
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
   assert.equal(ok.status,200);assert.deepEqual(await ok.json(),{verified:true,encryptedBackup:false});
   global.fetch=async()=>Response.json({error:{message:'INVALID_ID_TOKEN'}},{status:400});
   assert.equal((await handler.fetch(request('/api/account',{},{Authorization:'Bearer '+token}),env)).status,403);
 }finally{global.fetch=old;}
});

test('cloud transcription rejects unauthenticated access before inference',async()=>{let calls=0;const env={ECHO_AUTH_REQUIRED:'0',FIREBASE_PROJECT_ID:'echo-ai-9ce60',FIREBASE_API_KEY:'AIza'+'A'.repeat(35),GUEST_TRIAL:{},CHAT_LIMITER:{},AI:{run:async()=>{calls++;}}};assert.equal((await handler.fetch(request('/api/transcribe',{audio:'A'.repeat(100)}),env)).status,403);assert.equal(calls,0);});

test('Firebase transport and service configuration failures have safe diagnostic codes',async()=>{const now=Math.floor(Date.now()/1000),enc=o=>Buffer.from(JSON.stringify(o)).toString('base64url');const jwt=[enc({alg:'RS256',kid:'test'}),enc({aud:'echo-ai-9ce60',iss:'https://securetoken.google.com/echo-ai-9ce60',sub:'test-user',exp:now+600,iat:now,auth_time:now,firebase:{sign_in_provider:'google.com'}}),'signature'].join('.');const env={ECHO_AUTH_REQUIRED:'0',FIREBASE_PROJECT_ID:'echo-ai-9ce60',FIREBASE_API_KEY:'AIza'+'A'.repeat(35),GUEST_TRIAL:{},CHAT_LIMITER:{limit:async()=>({success:true})}};const call=()=>handler.fetch(request('/api/account',{},{Authorization:'Bearer '+jwt}),env);const old=global.fetch;try{global.fetch=async()=>{throw Error('private information');};let res=await call();assert.equal(res.status,503);assert.equal((await res.json()).code,'firebase_lookup_network');global.fetch=async()=>Response.json({error:{message:'Forbidden',details:[{reason:'API_KEY_HTTP_REFERRER_BLOCKED'}]}},{status:403});res=await call();assert.equal((await res.json()).code,'firebase_lookup_configuration');global.fetch=async()=>Response.json({error:{message:'INTERNAL_ERROR'}},{status:500});res=await call();assert.equal((await res.json()).code,'firebase_lookup_http_500');}finally{global.fetch=old;}});

test('Firebase fetch uses Workers-compatible manual redirect and never forwards tokens',async()=>{const now=Math.floor(Date.now()/1000),enc=o=>Buffer.from(JSON.stringify(o)).toString('base64url');const jwt=[enc({alg:'RS256',kid:'test'}),enc({aud:'echo-ai-9ce60',iss:'https://securetoken.google.com/echo-ai-9ce60',sub:'test-user',exp:now+600,iat:now,auth_time:now,firebase:{sign_in_provider:'google.com'}}),'signature'].join('.');const env={ECHO_AUTH_REQUIRED:'0',FIREBASE_PROJECT_ID:'echo-ai-9ce60',FIREBASE_API_KEY:'AIza'+'A'.repeat(35),GUEST_TRIAL:{},CHAT_LIMITER:{limit:async()=>({success:true})}};const old=global.fetch;let calls=0;try{global.fetch=async(url,opts)=>{calls++;assert.equal(opts.redirect,'manual');assert.equal(new URL(url).hostname,'identitytoolkit.googleapis.com');return new Response(null,{status:302,headers:{Location:'https://redirect.example/'}});};const res=await handler.fetch(request('/api/account',{},{Authorization:'Bearer '+jwt}),env);assert.equal(res.status,503);assert.equal((await res.json()).code,'firebase_lookup_redirect');assert.equal(calls,1);}finally{global.fetch=old;}});

test('verified voice accepts longer bounded recordings, keeps CORS and rejects malformed audio',async()=>{const now=Math.floor(Date.now()/1000),enc=o=>Buffer.from(JSON.stringify(o)).toString('base64url');const jwt=[enc({alg:'RS256',kid:'test'}),enc({aud:'echo-ai-9ce60',iss:'https://securetoken.google.com/echo-ai-9ce60',sub:'test-user',exp:now+600,iat:now,auth_time:now,firebase:{sign_in_provider:'google.com'}}),'signature'].join('.');let calls=0;const env={ECHO_AUTH_REQUIRED:'0',FIREBASE_PROJECT_ID:'echo-ai-9ce60',FIREBASE_API_KEY:'AIza'+'A'.repeat(35),GUEST_TRIAL:{},CHAT_LIMITER:{limit:async()=>({success:true})},AI:{run:async(model,input)=>{calls++;assert.equal(model,'@cf/openai/whisper-large-v3-turbo');assert.equal(input.audio.length,900000);return {text:'A longer voice prompt'};}}};const old=global.fetch;try{global.fetch=async()=>Response.json({users:[{localId:'test-user',providerUserInfo:[{providerId:'google.com'}],validSince:String(now)}]});const headers={Authorization:'Bearer '+jwt};const res=await handler.fetch(request('/api/transcribe',{audio:'A'.repeat(900000)},headers),env);assert.equal(res.status,200);assert.equal(res.headers.get('access-control-allow-origin'),origin);assert.equal((await res.json()).text,'A longer voice prompt');assert.equal((await handler.fetch(request('/api/transcribe',{audio:'A'.repeat(1000200)},headers),env)).status,413);assert.equal((await handler.fetch(request('/api/transcribe',{audio:'A'.repeat(64)+'=AAA'},headers),env)).status,400);assert.equal(calls,1);}finally{global.fetch=old;}});

test('guest trial route permits bounded basic chat, then rejects before inference',async()=>{let stored,called=0;const obj=new GuestTrial({storage:{transaction:async f=>f({get:async()=>stored,put:async(_k,v)=>{stored=v}})}});const env={ECHO_AUTH_REQUIRED:'1',FIREBASE_PROJECT_ID:'echo-ai-9ce60',FIREBASE_API_KEY:'AIza'+'A'.repeat(35),GUEST_TRIAL:{idFromName:x=>x,get:()=>({fetch:(url,opts)=>obj.fetch(new Request(url,opts))})},CHAT_LIMITER:{limit:async()=>({success:true})},AI:{run:async()=>{called++;return {response:'OK'};}}};for(let i=0;i<10;i++)assert.equal((await handler.fetch(request('/api/chat',payload,{'CF-Connecting-IP':'192.0.2.1'}),env)).status,200);assert.equal((await handler.fetch(request('/api/chat',payload,{'CF-Connecting-IP':'192.0.2.1'}),env)).status,403);assert.equal(called,10);});

test('image output review is fail-closed and occurs before bytes are released',async()=>{const now=Math.floor(Date.now()/1000),enc=x=>Buffer.from(JSON.stringify(x)).toString('base64url'),token=[enc({alg:'RS256',kid:'test'}),enc({aud:'echo-ai-9ce60',iss:'https://securetoken.google.com/echo-ai-9ce60',sub:'test-user',exp:now+600,iat:now,auth_time:now,firebase:{sign_in_provider:'google.com'}}),'signature'].join('.');const calls=[];let allowed=false,screenValue='{"allowed":true}',imageBytes=[255,216,255,0,255,217],reviewOverride=null;const env={ECHO_AUTH_REQUIRED:'1',ECHO_IMAGE_ENABLED:'1',ECHO_IMAGE_QUEST_ONLY:'1',POLLINATIONS_API_KEY:'sk_test_fixture',FIREBASE_PROJECT_ID:'echo-ai-9ce60',FIREBASE_API_KEY:'AIza'+'A'.repeat(35),GUEST_TRIAL:{},CHAT_LIMITER:{limit:async()=>({success:true})},AI:{run:async(model,input)=>{calls.push(model);if(model.includes('llama'))return {response:screenValue};return reviewOverride??{response:JSON.stringify({allowed})};}}};const old=global.fetch;try{global.fetch=async(url,opts)=>{if(url==='https://gen.pollinations.ai/v1/images/generations'){calls.push('external-image');assert.equal(opts.method,'POST');assert.equal(opts.redirect,'manual');assert.equal(opts.headers.Authorization,'Bearer sk_test_fixture');assert.equal(JSON.parse(opts.body).model,'tongyi-mai/z-image-turbo');return Response.json({data:[{b64_json:Buffer.from(imageBytes).toString('base64')}]});}assert.equal(new URL(url).hostname,'identitytoolkit.googleapis.com');return Response.json({users:[{localId:'test-user',providerUserInfo:[{providerId:'google.com'}],validSince:String(now)}]});};const call=()=>handler.fetch(request('/api/image',{prompt:'A landscape',style:'natural'},{Authorization:'Bearer '+token}),env);env.ECHO_IMAGE_ENABLED='0';assert.equal((await call()).status,503);assert.equal(calls.length,0);env.ECHO_IMAGE_ENABLED='1';delete env.POLLINATIONS_API_KEY;assert.equal((await call()).status,503);assert.equal(calls.length,0);env.POLLINATIONS_API_KEY='sk_test_fixture';env.ECHO_IMAGE_QUEST_ONLY='0';assert.equal((await call()).status,503);assert.equal(calls.length,0);env.ECHO_IMAGE_QUEST_ONLY='1';for(const invalid of ['{"allowed":"true"}','{"allowed":true,"extra":1}','[true]','not json','{"allowed":false}']){screenValue=invalid;const before=calls.length;assert.equal((await call()).status,422);assert.equal(calls.length-before,1);}screenValue='{"allowed":true}';const beforeBlocked=calls.length;assert.equal((await call()).status,422);assert.equal(calls.length-beforeBlocked,3);allowed=true;for(const invalid of [{response:{allowed:true,extra:'unexpected'}},{response:'{"allowed":1}'},{response:'not json'},{response:null}]){reviewOverride=invalid;assert.equal((await call()).status,422);}reviewOverride=null;imageBytes=[255,216,255,0];const beforeBadImage=calls.length;assert.equal((await call()).status,502);assert.equal(calls.length-beforeBadImage,2);imageBytes=[255,216,255,0,255,217];const res=await call();assert.equal(res.status,200);assert.equal(res.headers.get('content-type'),'image/jpeg');}finally{global.fetch=old;}});

test('backup fails closed by default and requires verified account when enabled',async()=>{const env={ECHO_AUTH_REQUIRED:'1',FIREBASE_PROJECT_ID:'echo-ai-9ce60',FIREBASE_API_KEY:'AIza'+'A'.repeat(35),GUEST_TRIAL:{},CHAT_LIMITER:{}};assert.equal((await handler.fetch(request('/api/backup',{action:'get'}),env)).status,403);env.ECHO_BACKUP_ENABLED='1';assert.equal((await handler.fetch(request('/api/backup',{action:'get'}),env)).status,403);});
test('backup storage isolates accounts and protects explicit deletion, including while uploads are paused',async()=>{const now=Math.floor(Date.now()/1000),enc=x=>Buffer.from(JSON.stringify(x)).toString('base64url'),token=uid=>[enc({alg:'RS256',kid:'test'}),enc({aud:'echo-ai-9ce60',iss:'https://securetoken.google.com/echo-ai-9ce60',sub:uid,exp:now+600,iat:now,auth_time:now,firebase:{sign_in_provider:'google.com'}}),'signature'].join('.');const stores=new Map(),env={ECHO_BACKUP_ENABLED:'1',FIREBASE_PROJECT_ID:'echo-ai-9ce60',FIREBASE_API_KEY:'AIza'+'A'.repeat(35),GUEST_TRIAL:{idFromName:x=>x,get:id=>{if(!stores.has(id)){const data=new Map();stores.set(id,new GuestTrial({storage:{setAlarm:async v=>data.set('testAlarm',v),deleteAlarm:async()=>data.delete('testAlarm'),transaction:async f=>f({get:async k=>data.get(k),put:async(k,v)=>data.set(k,v),delete:async k=>data.delete(k)})}}));}return {fetch:(url,opts)=>stores.get(id).fetch(new Request(url,opts))};}},CHAT_LIMITER:{limit:async()=>({success:true})}};const old=global.fetch;try{global.fetch=async(url,opts)=>{const uid=JSON.parse(Buffer.from(JSON.parse(opts.body).idToken.split('.')[1],'base64url').toString()).sub;return Response.json({users:[{localId:uid,providerUserInfo:[{providerId:'google.com'}],validSince:String(now)}]});};const call=(uid,data)=>handler.fetch(request('/api/backup',{...(data.action==='put'?{retentionVersion:1}:{}),...data},{Authorization:'Bearer '+token(uid)}),env);const envelope={v:1,salt:'A'.repeat(22)+'==',iv:'A'.repeat(16),cipher:'A'.repeat(32)};assert.equal((await call('a',{action:'put',envelope,revision:0,retentionVersion:0})).status,409);const uploaded=await call('a',{action:'put',envelope,revision:0});assert.equal(uploaded.status,200);assert.ok((await uploaded.json()).expiresAt>Date.now()+29*86400000);assert.equal((await call('a',{action:'put',envelope,revision:0})).status,409);assert.equal((await call('a',{action:'delete',revision:0})).status,409);assert.deepEqual((await (await call('b',{action:'get'})).json()).envelope,null);assert.deepEqual((await (await call('a',{action:'get'})).json()).envelope,envelope);assert.equal((await call('a',{action:'prepare-delete'})).status,409);assert.deepEqual((await (await call('a',{action:'get'})).json()).envelope,envelope);
env.ECHO_BACKUP_ENABLED='0';env.ECHO_BACKUP_PILOT_UIDS='a';
assert.equal((await call('b',{action:'put',envelope,revision:0})).status,503);
assert.equal((await call('a',{action:'put',envelope,revision:1})).status,200);
env.ECHO_BACKUP_PILOT_UIDS='';
assert.equal((await call('a',{action:'put',envelope,revision:2})).status,503);
assert.deepEqual((await (await call('a',{action:'get'})).json()).envelope,envelope);
assert.equal((await call('a',{action:'delete',revision:2})).status,200);
assert.equal((await call('a',{action:'prepare-delete'})).status,200);
assert.equal((await call('a',{action:'prepare-delete'})).status,200);
assert.equal((await (await call('a',{action:'get'})).json()).closed,true);
env.ECHO_BACKUP_PILOT_UIDS='a';
assert.equal((await call('a',{action:'put',envelope,revision:4})).status,409);
assert.equal((await call('a',{action:'reopen'})).status,409);
assert.equal((await (await call('a',{action:'get'})).json()).envelope,null);
assert.equal((await (await call('b',{action:'get'})).json()).closed,false);}finally{global.fetch=old;}});

test('Deep Research requires verified authentication and validates report citation IDs',async()=>{const now=Math.floor(Date.now()/1000),enc=x=>Buffer.from(JSON.stringify(x)).toString('base64url'),token=[enc({alg:'RS256',kid:'test'}),enc({aud:'echo-ai-9ce60',iss:'https://securetoken.google.com/echo-ai-9ce60',sub:'research-user',exp:now+600,iat:now,auth_time:now,firebase:{sign_in_provider:'google.com'}}),'signature'].join('.');let calls=0,result={decision:'allow',queries:['solar energy overview','solar energy research']},sequence=[];const env={ECHO_AUTH_REQUIRED:'0',FIREBASE_PROJECT_ID:'echo-ai-9ce60',FIREBASE_API_KEY:'AIza'+'A'.repeat(35),GUEST_TRIAL:{},CHAT_LIMITER:{limit:async()=>({success:true})},AI:{run:async(_model,options)=>{calls++;if(options.response_format.json_schema.properties.sections)assert.deepEqual(options.response_format.json_schema.properties.sections.items.properties.sources.items.enum,[1]);return {response:sequence.length?sequence.shift():result};}}};const old=global.fetch;try{global.fetch=async()=>Response.json({users:[{localId:'research-user',providerUserInfo:[{providerId:'google.com'}],validSince:String(now)}]});const call=(task,input,headers={Authorization:'Bearer '+token})=>handler.fetch(request('/api/chat',{task,mode:'quick',messages:[{role:'user',content:JSON.stringify(input)}]},headers),env);assert.equal((await call('research-plan',{topic:'Solar energy'},{})).status,403);assert.equal(calls,0);const plan=await call('research-plan',{topic:'Solar energy'});assert.equal(plan.status,200);assert.equal((await plan.json()).queries.length,2);const evidence={topic:'Solar energy',sources:[{id:1,title:'Solar energy',text:'Public reference excerpt',kind:'Encyclopedia excerpt'}]};result={decision:'allow',title:'Report',sections:[{heading:'Overview',text:'Summary',sources:[2]}],limitations:'Limited sources.'};const beforeInvalid=calls;const invalid=await call('research-report',evidence);assert.equal(invalid.status,200);const fallback=await invalid.json();assert.equal(calls-beforeInvalid,2);assert.equal(fallback.referenceOnly,true);assert.deepEqual(fallback.sections[0].sources,[1]);assert.notEqual(fallback.sections[0].text,'Summary');for(const id of [1,'1','[1]']){result.sections[0].sources=[id];const report=await call('research-report',evidence);assert.equal(report.status,200);const body=await report.json();assert.deepEqual(body.sections[0].sources,[1]);assert.equal(body.referenceOnly,undefined);}for(const id of [0,2,'[2]','1,2','1.5','01',null]){result.sections[0].sources=[id];const report=await call('research-report',evidence);assert.equal((await report.json()).referenceOnly,true);}sequence=[{decision:'allow',title:'Bad',sections:[{heading:'Overview',text:'Unsupported',sources:[9]}],limitations:'Limited.'},{decision:'allow',title:'Repaired',sections:[{heading:'Overview',text:'Supported',sources:['[1]']}],limitations:'Limited.'}];const beforeRepair=calls;const repaired=await (await call('research-report',evidence)).json();assert.equal(calls-beforeRepair,2);assert.equal(repaired.title,'Repaired');assert.deepEqual(repaired.sections[0].sources,[1]);sequence=[{decision:'allow',title:'Bad',sections:[{heading:'Overview',text:'Unsupported',sources:[9]}],limitations:'Limited.'},{decision:'refuse',sections:[]}];const beforeRefusal=calls;assert.equal((await call('research-report',evidence)).status,422);assert.equal(calls-beforeRefusal,2);result={decision:'refuse',queries:[]};const rejected=await call('research-plan',{topic:'Example'});assert.equal(rejected.status,422);assert.equal((await rejected.json()).stage,'plan');result={decision:'unknown',queries:['solar energy']};assert.equal((await call('research-plan',{topic:'Solar energy'})).status,502);result={decision:'allow',queries:['applications of renewable energy']};assert.equal((await call('research-plan',{topic:'Applications of renewable energy'})).status,200);}finally{global.fetch=old;}});

test('snapshot expiry is fixed at upload and alarms remove expired ciphertext without a read',async()=>{
 const data=new Map(),storage={get:async k=>data.get(k),put:async(k,v)=>data.set(k,v),delete:async k=>data.delete(k),setAlarm:async time=>data.set('testAlarm',time),deleteAlarm:async()=>data.delete('testAlarm'),transaction:async fn=>fn(storage)};
 const object=new GuestTrial({storage}),call=async body=>{const response=await object.fetch(new Request('https://guest.internal/backup',{method:'POST',body:JSON.stringify(body)}));return {status:response.status,...await response.json()};};
 const envelope={cipher:'test ciphertext'},put=await call({action:'put',revision:0,envelope});
 assert.equal(put.status,200);assert.ok(put.expiresAt>Date.now()+29*86400000);assert.equal(data.get('testAlarm'),put.expiresAt);
 assert.equal((await call({action:'get'})).expiresAt,put.expiresAt);
 await object.alarm();assert.deepEqual(data.get('backup'),envelope);assert.equal(data.get('testAlarm'),put.expiresAt);
 data.set('backupExpiresAt',Date.now()-1);await object.alarm();assert.equal(data.has('backup'),false);assert.equal(data.has('testAlarm'),false);assert.equal((await call({action:'get'})).revision,2);
 assert.equal((await call({action:'put',revision:1,envelope})).status,409);
 const next=await call({action:'put',revision:2,envelope});assert.equal(next.status,200);assert.equal((await call({action:'delete',revision:3})).status,200);assert.equal(data.has('backupExpiresAt'),false);assert.equal(data.has('testAlarm'),false);
 // Older pilot snapshot receives an expiry on access without losing its data.
 data.set('backup',envelope);const legacy=await call({action:'get'});assert.deepEqual(legacy.envelope,envelope);assert.equal(data.get('testAlarm'),legacy.expiresAt);
});

test('external image provider uses a fixed model and rejects redirects, quotas and malformed responses',async()=>{
 const {externalImage}=new Function(code.replace('export { GuestTrial };','').replace('export default {','const handler={')+'\nreturn {externalImage};')();
 const env={POLLINATIONS_API_KEY:'sk_test_fixture'},signal=new AbortController().signal;
 const jpeg=Buffer.from([255,216,255,0,255,217]).toString('base64');
 const png='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR1sAAAAASUVORK5CYII=';
 let reply,calls=0;
 const old=global.fetch;
 try{
  global.fetch=async(url,opts)=>{
   calls++;
   assert.equal(url,'https://gen.pollinations.ai/v1/images/generations');
   assert.equal(opts.method,'POST');
   assert.equal(opts.redirect,'manual');
   assert.equal(opts.headers.Authorization,'Bearer sk_test_fixture');
   assert.deepEqual(JSON.parse(opts.body),{model:'tongyi-mai/z-image-turbo',prompt:'A watercolor landscape',n:1,size:'1024x1024',response_format:'b64_json'});
   return reply();
  };
  const run=()=>externalImage('A watercolor landscape',env,signal);
  const rejected=async(make,pattern)=>{reply=make;const before=calls;await assert.rejects(run(),pattern);assert.equal(calls,before+1);};
  await rejected(()=>new Response(null,{status:302,headers:{Location:'https://redirect.example/'}}),/provider unavailable/);
  for(const status of [402,429])await rejected(()=>new Response(null,{status}),/quota exhausted/);
  await rejected(()=>Response.json({data:[{b64_json:jpeg}]},{headers:{'x-model-used':'unexpected-model'}}),/unexpected image model/);
  await rejected(()=>new Response('not an image',{headers:{'content-type':'text/plain'}}),/invalid image format/);
  await rejected(()=>Response.json({data:[{b64_json:jpeg}]},{headers:{'content-length':'11300001'}}),/invalid image size/);
  for(const data of [[],[{url:'https://example.com/image'}],[{b64_json:'not valid'}],[{b64_json:jpeg},{b64_json:jpeg}]])await rejected(()=>Response.json({data}),/invalid image output/);
  reply=()=>Response.json({data:[{b64_json:jpeg}]});
  assert.equal((await run()).mime,'image/jpeg');
  reply=()=>Response.json({data:[{b64_json:png}]});
  const output=await run();assert.equal(output.mime,'image/png');assert.deepEqual(Buffer.from(output.bytes),Buffer.from(png,'base64'));
 }finally{global.fetch=old;}
});

test('account verification uses independent limiter and returns bounded retry guidance',async()=>{
 let accountCalls=0,chatCalls=0;
 const env={ECHO_AUTH_REQUIRED:'1',FIREBASE_PROJECT_ID:'echo-ai-9ce60',FIREBASE_API_KEY:'AIza'+'A'.repeat(35),GUEST_TRIAL:{},CHAT_LIMITER:{limit:async()=>{chatCalls++;return {success:true};}},ACCOUNT_LIMITER:{limit:async()=>{accountCalls++;return {success:false};}}};
 const res=await handler.fetch(request('/api/account',{},{}),env);
 assert.equal(res.status,429);assert.equal((await res.json()).retryAfter,60);assert.equal(accountCalls,1);assert.equal(chatCalls,0);
});
