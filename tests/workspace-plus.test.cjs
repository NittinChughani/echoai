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
