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
 let calls=0;const env={ECHO_AUTH_REQUIRED:'1',ECHO_IMAGE_ENABLED:'1',SUPABASE_URL:'https://example.supabase.co',SUPABASE_PUBLISHABLE_KEY:'sb_publishable_test',GUEST_TRIAL:{},CHAT_LIMITER:{},AI:{run:async()=>{calls++;}}};
 const image=await handler.fetch(request('/api/image',{prompt:'A landscape'}),env);assert.equal(image.status,403);assert.equal((await image.json()).code,'sign_in_required');
 const chat=await handler.fetch(request('/api/chat',{...payload,mode:'balanced'}),env);assert.equal(chat.status,403);assert.equal(calls,0);
});
test('image generation cannot accidentally activate in a legacy deployment',async()=>{let calls=0;const res=await handler.fetch(request('/api/image',{prompt:'A landscape'}),{ECHO_IMAGE_ENABLED:'1',AI:{run:async()=>{calls++;}}});assert.equal(res.status,503);assert.equal(calls,0);});
