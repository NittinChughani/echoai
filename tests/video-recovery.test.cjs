const {test}=require('node:test');
const assert=require('node:assert/strict');
const R=require('../docs/video-recovery.js'),E=require('../docs/video-engine.js');
const options={ratio:'16:9',style:'editorial',duration:6};
const good='TITLE | Test\nSCENE | Start | A | title | Intro\nSCENE | End | B | wave | End';
function setup(plans,limits={}){
 const ctl=new AbortController(),calls=[],states=[];
 return {ctl,calls,states,go:()=>R.run({engine:E,brief:'test',options,signal:ctl.signal,limits:{delays:[0,1,1],attemptMs:100,idleMs:70,totalMs:500,...limits},sleep:async()=>{},onState:s=>states.push(s),request:async(p,signal,activity)=>{calls.push(p);const fn=plans.shift();return typeof fn==='function'?fn(signal,activity):fn;}})};
}
test('transport recovery and final model fallback',async()=>{const x=setup([()=>{throw new TypeError('Failed to fetch')},()=>{throw new TypeError('Failed to fetch')},good]);const p=await x.go();assert.equal(p.title,'Test');assert.deepEqual(x.calls.map(c=>c.mode),['balanced','balanced','quick']);assert.equal(x.states.filter(s=>s.phase==='retry').length,2);});
test('malformed response switches format without switching model early',async()=>{const x=setup(['broken',good]);await x.go();assert.equal(x.calls.length,2);assert.match(x.calls[1].messages[0].content,/line format ONLY/);});
test('provider limit and permission errors stop immediately',async()=>{for(const status of [429,403]){const x=setup([()=>{throw R.http(status,'Unavailable',null)},good]);await assert.rejects(x.go());assert.equal(x.calls.length,1);}});
test('idle timeout gets fresh attempt',async()=>{const x=setup([(signal)=>new Promise((resolve,reject)=>signal.addEventListener('abort',()=>reject(Error('aborted')),{once:true})),good],{idleMs:5});assert.equal((await x.go()).title,'Test');assert.equal(x.calls.length,2);});
test('user cancellation does not retry',async()=>{const x=setup([(signal)=>new Promise((resolve,reject)=>signal.addEventListener('abort',()=>reject(Error('aborted')),{once:true})),good]);const p=x.go();x.ctl.abort();await assert.rejects(p,/cancelled/);assert.equal(x.calls.length,1);});
test('measured ETA only after enough actual frames',()=>{assert.equal(R.eta(1,2,100),null);assert.equal(R.eta(4,24,120),16);assert.equal(R.eta(10,120,120),0);assert.equal(R.format(65),'1m 05s');});
