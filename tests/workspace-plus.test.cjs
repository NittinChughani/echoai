const {test}=require('node:test'),assert=require('node:assert/strict');const P=require('../docs/workspace-plus.js');
test('bounded response versions and model routing',()=>{assert.equal(P.restoreVersions({role:'assistant',versions:Array.from({length:8},(_,i)=>({content:String(i)})),versionIndex:999}).versions.length,5);assert.equal(P.selectMode('debug this Python function','balanced'),'developer');assert.equal(P.selectMode('prove this theorem','balanced'),'advanced');});
test('share contains text, no account or file metadata',()=>{const chat={title:'Example',email:'private@example.invalid',messages:[{role:'user',status:'done',content:'Hello',filePacket:{secret:'private'}}]};assert.deepEqual(P.decodeShare(P.encodeShare(chat)),{v:1,title:'Example',messages:[{role:'user',content:'Hello'}]});assert.throws(()=>P.decodeShare('<script>'));});
test('chart and diagram reject malformed data',()=>{assert.deepEqual(P.parseChart('A,3\nB,-2'),[{label:'A',value:3},{label:'B',value:-2}]);assert.throws(()=>P.parseChart('A,Infinity'));assert.deepEqual(P.parseDiagram('A -> B'),[['A','B']]);assert.throws(()=>P.parseDiagram('A -> B -> C'));});
test('Word export has ZIP signatures and escaped XML',()=>{const b=Buffer.from(P.docx('A & B < C'));assert.equal(b.readUInt32LE(0),0x04034b50);assert.equal(b.readUInt32LE(b.length-22),0x06054b50);assert.ok(b.includes(Buffer.from('A &amp; B &lt; C')));});

const defer=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};};
const flush=()=>new Promise(setImmediate);
test('reference providers overlap, retain stable ordering and respect Crossref spacing',async()=>{
 const wiki=defer(),cross=defer(),news=defer(),calls=[],updates=[],delays=[];
 const task=P.collectReferences(['a','b'],{
  wikipedia:q=>{calls.push('wiki:'+q);return q==='a'?wiki.promise:[{title:'wiki b'}];},
  crossref:q=>{calls.push('cross:'+q);return q==='a'?cross.promise:[{title:'cross b'}];},
  news:q=>{calls.push('news:'+q);return news.promise;}
 },{onUpdate:s=>updates.push(s),sleep:async ms=>{delays.push(ms);}});
 await flush();assert.deepEqual(calls,['wiki:a','cross:a','news:a']);
 cross.resolve([{title:'cross a'}]);await flush();
 assert.ok(calls.includes('cross:b'));assert.deepEqual(delays,[1100]);assert.ok(updates.some(s=>s.states.Crossref.done===2&&s.states.Wikipedia.done===0));
 news.resolve([{title:'news a'}]);wiki.resolve([{title:'wiki a'}]);
 const result=await task;assert.deepEqual(result.records.map(r=>r.title),['wiki a','cross a','wiki b','cross b','news a']);assert.equal(result.failed,0);
});
test('reference provider failure does not discard successful providers',async()=>{
 const r=await P.collectReferences(['a'],{wikipedia:async()=>[{title:'good'}],crossref:async()=>{throw Error('offline');},news:async()=>[{title:'headline'}]},{newsFirst:true});
 assert.deepEqual(r.records.map(x=>x.title),['headline','good']);assert.equal(r.failed,1);assert.equal(r.states.Crossref.failed,1);
});
test('reference cancellation stops queued searches and suppresses stale progress',async()=>{
 const ctl=new AbortController(),gate=defer(),calls=[],updates=[];
 const task=P.collectReferences(['a','b'],{wikipedia:q=>{calls.push(q);return gate.promise;},crossref:q=>{calls.push(q);return gate.promise;}},{signal:ctl.signal,onUpdate:s=>updates.push(s),sleep:async()=>{}});
 const rejection=assert.rejects(task,/cancelled/);await flush();ctl.abort();gate.resolve([{title:'stale'}]);await rejection;
 assert.deepEqual(calls,['a','a']);assert.equal(updates.length,1);
});
test('a timed-out provider does not block another successful provider',async()=>{
 const keepAlive=setTimeout(()=>{},100);
 try{
  const r=await P.collectReferences(['a'],{wikipedia:async()=>[{title:'good'}],crossref:(_q,signal)=>new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(signal.reason),{once:true}))},{timeoutMs:10});
  assert.equal(r.failed,1);assert.deepEqual(r.records,[{title:'good'}]);
 }finally{clearTimeout(keepAlive);}
});

test('account initialization is independent and verification is scoped to the active session',async()=>{
 const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
 const elements=new Map(),events=new Map(),requests=[],ready=defer(),alice={uid:'alice'},bob={uid:'bob'};
 const el=id=>{if(!elements.has(id))elements.set(id,{value:'',hidden:false,disabled:false,open:false,children:[],addEventListener(){},replaceChildren(){},append(){},close(){this.open=false;},showModal(){this.open=true;}});return elements.get(id);};
 let authChange;
 const sdk={browserSessionPersistence:{},browserPopupRedirectResolver:{},initializeAuth:()=>({currentUser:alice,authStateReady:()=>ready.promise}),onAuthStateChanged:(_client,fn)=>{authChange=fn;},getIdToken:async user=>'token-'+user.uid};
 const listeners=new Map();
 const window={ECHO_CONFIG:{API_BASE:'https://example.test',LOGIN_TURNSTILE_ENABLED:false,FIREBASE:{apiKey:'test',projectId:'echo-ai-9ce60',authDomain:'echo-ai-9ce60.firebaseapp.com'}},addEventListener:(type,fn)=>{listeners.set(type,fn);},dispatchEvent:e=>{events.set(e.type,true);listeners.get(e.type)?.(e);}};
 const fetch=(_url,opts)=>{const gate=defer();requests.push({token:opts.headers.Authorization,signal:opts.signal,gate});return gate.promise;};
 const source=fs.readFileSync(path.join(__dirname,'../docs/auth.js'),'utf8')
  .replace("import('https://www.gstatic.com/firebasejs/12.17.1/firebase-app.js')","Promise.resolve({initializeApp:cfg=>cfg})")
  .replace("import('https://www.gstatic.com/firebasejs/12.17.1/firebase-auth.js')","Promise.resolve(sdkMock)");
 const context=vm.createContext({window,document:{getElementById:el,createElement:()=>el('img')},localStorage:{getItem:()=>null},sdkMock:sdk,fetch,AbortController,AbortSignal,Event,setTimeout,clearTimeout});
 vm.runInContext(fs.readFileSync(path.join(__dirname,'../docs/login-captcha.js'),'utf8'),context);
 assert.equal(window.EchoLoginCaptcha.enabled,false);assert.equal(window.EchoLoginCaptcha.canSignIn(),true);
 vm.runInContext(source,context);
 const auth=window.EchoAuth,init=auth.start();assert.equal(auth.initializing(),true);
 ready.resolve();await init;await flush();
 assert.equal(auth.initializing(),false);assert.equal(auth.voiceSession(),'alice');assert.equal(requests.length,1);
 const aliceResult=auth.verifySession();assert.equal(requests.length,1);
 authChange(bob);await flush();assert.equal(requests.length,2);assert.equal(requests[0].signal.aborted,true);
 const bobResult=auth.verifySession();
 requests[1].gate.resolve({ok:true,json:async()=>({verified:true,encryptedBackup:true})});
 assert.equal(await bobResult,true);assert.equal(auth.backupAccess(),true);
 requests[0].gate.resolve({ok:true,json:async()=>({verified:true,encryptedBackup:false})});
 assert.equal(await aliceResult,false);assert.equal(auth.voiceSession(),'bob');assert.equal(auth.signedIn(),true);assert.equal(auth.backupAccess(),true);
 authChange(null);assert.equal(auth.signedIn(),false);assert.equal(auth.backupAccess(),false);
});
