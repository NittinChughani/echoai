const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const origin='https://chatecho.vercel.app';
test('server-side CAPTCHA checks origin, hostname, action and success',async()=>{
 const {POST}=await import('../api/login-captcha.mjs');
 const previous=process.env.ECHO_LOGIN_TURNSTILE_SECRET,oldFetch=global.fetch;
 process.env.ECHO_LOGIN_TURNSTILE_SECRET='test-only-secret';
 let result={success:true,hostname:'chatecho.vercel.app',action:'echo_google_login'},calls=0;
 global.fetch=async(url,options)=>{calls++;assert.equal(url,'https://challenges.cloudflare.com/turnstile/v0/siteverify');assert.equal(JSON.parse(options.body).secret,'test-only-secret');return Response.json(result);};
 const req=(token='token',from=origin)=>new Request(origin+'/api/login-captcha',{method:'POST',headers:{origin:from,'content-type':'application/json'},body:JSON.stringify({token})});
 try{
  assert.equal((await POST(req('token','https://example.com'))).status,403);
  assert.equal((await POST(req(''))).status,400);assert.equal(calls,0);
  assert.deepEqual(await (await POST(req())).json(),{verified:true});
  for(const change of [{success:false},{hostname:'wrong.example'},{action:'wrong'}]){result={success:true,hostname:'chatecho.vercel.app',action:'echo_google_login',...change};assert.equal((await POST(req())).status,403);}
  delete process.env.ECHO_LOGIN_TURNSTILE_SECRET;assert.equal((await POST(req())).status,503);
 }finally{global.fetch=oldFetch;if(previous===undefined)delete process.env.ECHO_LOGIN_TURNSTILE_SECRET;else process.env.ECHO_LOGIN_TURNSTILE_SECRET=previous;}
});
test('CAPTCHA is production login only and lazy loaded',()=>{assert.match(read('docs/config.js'),/LOGIN_TURNSTILE_ENABLED: window.location\?\.origin === 'https:\/\/chatecho\.vercel\.app'/);assert.match(read('docs/login-captcha.js'),/fetch\('\/api\/login-captcha'/);assert.doesNotMatch(read('docs/index.html'),/src="https:\/\/challenges.cloudflare.com/);assert.match(read('docs/auth.js'),/EchoLoginCaptcha.consume\(\)/);});
