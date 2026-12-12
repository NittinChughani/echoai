const {test}=require('node:test'),assert=require('node:assert/strict');
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const origin='https://chatecho.vercel.app';
const flush=()=>new Promise(setImmediate);
const read=name=>fs.readFileSync(path.join(__dirname,'../docs',name),'utf8');
async function authHarness(fetch){
 const elements=new Map(),listeners=new Map(),refreshes=[];
 const el=id=>{if(!elements.has(id))elements.set(id,{value:'',hidden:false,disabled:false,open:false,addEventListener(){},replaceChildren(){},append(){},close(){this.open=false;},showModal(){this.open=true;}});return elements.get(id);};
 const user={uid:'alice'};
 const sdk={initializeAuth:()=>({currentUser:user,authStateReady:async()=>{}}),onAuthStateChanged:()=>{},getIdToken:async(_user,force)=>{refreshes.push(force===true);return force?'refreshed-token':'initial-token';}};
 const window={location:{origin},ECHO_CONFIG:{API_BASE:'https://worker.example',LOGIN_TURNSTILE_ENABLED:false,FIREBASE:{apiKey:'test',projectId:'echo-ai-9ce60',authDomain:'echo-ai-9ce60.firebaseapp.com'}},addEventListener:(type,fn)=>listeners.set(type,fn),dispatchEvent:e=>listeners.get(e.type)?.(e)};
 const context=vm.createContext({window,document:{getElementById:el,createElement:()=>el('img')},localStorage:{getItem:()=>null},sdkMock:sdk,fetch,AbortController,AbortSignal,Event,setTimeout,clearTimeout});
 vm.runInContext(read('login-captcha.js'),context);
 vm.runInContext(read('auth.js').replace("import('https://www.gstatic.com/firebasejs/12.17.1/firebase-app.js')","Promise.resolve({initializeApp:cfg=>cfg})").replace("import('https://www.gstatic.com/firebasejs/12.17.1/firebase-auth.js')","Promise.resolve(sdkMock)"),context);
 window.EchoAuth.updateRequired(true,true);
 await window.EchoAuth.start();await flush();
 return {auth:window.EchoAuth,refreshes};
}
test('signed-in user recovers from cross-origin verification failure and guest locks clear only on verified response',async()=>{
 const calls=[];const {auth}=await authHarness(async url=>{calls.push(url);if(calls.length===1)throw Error('Failed to fetch');return Response.json({verified:true,encryptedBackup:true});});
 assert.deepEqual(calls,['https://worker.example/api/account','/api/account']);assert.equal(auth.signedIn(),true);assert.equal(auth.guest(),false);assert.equal(auth.backupAccess(),true);
});
test('expired token refreshes once; rejected users stay locked',async()=>{
 let calls=0;const denied=()=>Response.json({code:'sign_in_required'},{status:403});
 const ok=await authHarness(async(_url,opts)=>{calls++;return opts.headers.Authorization==='Bearer refreshed-token'?Response.json({verified:true}):denied();});
 assert.equal(ok.auth.signedIn(),true);assert.deepEqual(ok.refreshes,[false,true]);assert.equal(calls,2);
 const bad=await authHarness(async()=>denied());assert.equal(bad.auth.signedIn(),false);assert.equal(bad.auth.guest(),true);assert.deepEqual(bad.refreshes,[false,true]);
});
test('production fallback forwards only a valid bearer to fixed Worker endpoint and never grants access itself',async()=>{
 const {POST}=await import('../api/account.mjs');const old=global.fetch;let calls=0;
 const req=(from=origin,token='Bearer '+ 'x'.repeat(40))=>new Request(origin+'/api/account',{method:'POST',headers:{origin:from,authorization:token}});
 try{global.fetch=async(url,opts)=>{calls++;assert.equal(url,'https://echo-ai.kingnkc18.workers.dev/api/account');assert.equal(opts.headers.origin,origin);assert.equal(opts.redirect,'error');return Response.json({verified:true,encryptedBackup:true,unexpected:'discarded'});};
 assert.equal((await POST(req('https://other.example'))).status,403);assert.equal((await POST(req(origin,'bad'))).status,403);assert.equal(calls,0);
 assert.deepEqual(await (await POST(req())).json(),{verified:true,encryptedBackup:true});
 global.fetch=async()=>Response.json({error:'Denied',code:'sign_in_required'},{status:403});assert.equal((await POST(req())).status,403);
 }finally{global.fetch=old;}
});

test('account rate limit does not trigger a retry storm or unlock guest features',async()=>{
 let calls=0;
 const {auth}=await authHarness(async()=>{calls++;return Response.json({error:'Too many requests',code:'account_rate_limited',retryAfter:60},{status:429});});
 assert.equal(calls,1);assert.equal(auth.signedIn(),false);assert.equal(auth.guest(),true);
 assert.equal(await auth.verifySession(),false);assert.equal(calls,1);
});
test('already verified sessions avoid redundant account lookups',async()=>{
 let calls=0;
 const {auth}=await authHarness(async()=>{calls++;return Response.json({verified:true,encryptedBackup:true});});
 assert.equal(await auth.verifySession(),true);assert.equal(calls,1);
});
