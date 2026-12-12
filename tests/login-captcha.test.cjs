const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const worker=read('cloudflare/worker.js');
const block=worker.slice(worker.indexOf("    if(pathname==='/api/login-captcha'){"),worker.indexOf('    // Safe preflight: account verification only'));
function run(data,{secret='private-test-secret',token='test-token',rate=true,method='POST'}={}){
 const calls=[];const fn=vm.runInNewContext('(async(request,env,origin,pathname)=>{'+block+'})',{AbortSignal,fetch:async(url,options)=>{calls.push({url,body:JSON.parse(options.body)});return {ok:true,json:async()=>data};},json:(body,status)=>({body,status}),err:(error,status)=>({body:{error},status})});
 const request=new Request('https://example.invalid/api/login-captcha',{method,headers:{'content-type':'application/json'},...(method==='POST'?{body:JSON.stringify({token})}:{})});
 return fn(request,{ECHO_LOGIN_TURNSTILE_SECRET:secret,CHAT_LIMITER:{limit:async()=>({success:rate})}},'https://nittinchughani.github.io','/api/login-captcha').then(result=>({result,calls}));
}
const good={success:true,hostname:'nittinchughani.github.io',action:'echo_google_login'};
test('login CAPTCHA validates server-side and returns only success',async()=>{const x=await run(good);assert.equal(x.result.status,200);assert.equal(x.result.body.verified,true);assert.equal(x.calls[0].url,'https://challenges.cloudflare.com/turnstile/v0/siteverify');assert.equal(x.calls[0].body.secret,'private-test-secret');});
test('rejects failed verification, wrong hostname, wrong action',async()=>{for(const d of [{...good,success:false},{...good,hostname:'wrong.example'},{...good,action:'other'}])assert.equal((await run(d)).result.status,403);});
test('missing secret, invalid token and rate limits fail closed',async()=>{for(const [opts,status] of [[{secret:''},503],[{token:''},400],[{rate:false},429],[{method:'GET'},405]]){const x=await run(good,opts);assert.equal(x.result.status,status);assert.equal(x.calls.length,0);}});
test('staged configuration does not alter existing login or load Turnstile on startup',()=>{assert.match(read('docs/config.js'),/LOGIN_TURNSTILE_ENABLED: false/);assert.doesNotMatch(read('docs/index.html'),/src="https:\/\/challenges.cloudflare.com/);assert.match(read('docs/auth.js'),/EchoLoginCaptcha.consume\(\)/);assert.match(read('docs/sw.js'),/auth.js\?v=login-captcha-1/);});
