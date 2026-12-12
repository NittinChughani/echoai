const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../docs/app.js'),'utf8');
const block=source.slice(source.indexOf('  async function checkHealth(){'),source.indexOf('  function openPreferences('));
function runtime(plans,{online=true}={}){
 const calls=[],timers=[],presence=[],updates=[];
 const ctx={AbortController,navigator:{onLine:online},Date:{now:()=>100000},fetch:async()=>{calls.push(1);const next=plans.shift();if(next instanceof Error)throw next;return {ok:true,json:async()=>next};},setTimeout:(fn,ms)=>{timers.push(ms);if(ms===600)queueMicrotask(fn);return timers.length;},clearTimeout:()=>{},window:{EchoAuth:{updateRequired:()=>{}},EchoPlus:{backupReady:()=>{}}},workspace:{setVision:()=>{}},calls,presence,updates};
 vm.createContext(ctx);
 vm.runInContext("let generating=false,healthRequest=0,healthVersion=0,healthController=null,lastHealthCheck=0,capabilityState='checking',imageAvailable=false,healthError=null;const useCloudflare=true,isValidApi=true,apiUrl=x=>x;function updateSend(){updates.push(capabilityState);}function setPresence(state,label,detail){healthVersion++;presence.push({state,label,detail});}"+block+";globalThis.run=checkHealth;globalThis.state=()=>({capabilityState,imageAvailable,healthError});",ctx);
 return {run:ctx.run,state:ctx.state,calls,timers,presence};
}
test('gateway success does not retry',async()=>{const x=runtime([{ready:true,imageGeneration:false}]);await x.run();assert.equal(x.calls.length,1);assert.deepEqual(x.timers,[4000]);assert.equal(x.presence.at(-1).state,'ready');});
test('gateway retries promptly and recovers',async()=>{const x=runtime([new TypeError('Failed to fetch'),{ready:true}]);await x.run();assert.deepEqual(x.timers,[4000,600,8000]);assert.equal(x.calls.length,2);assert.equal(x.presence.at(-1).state,'ready');});
test('malformed gateway replies cannot mark the service connected',async()=>{const x=runtime([{},{}]);await x.run();assert.equal(x.state().capabilityState,'unavailable');assert.equal(x.state().healthError.kind,'network');assert.equal(x.calls.length,2);assert.equal(x.presence.at(-1).state,'recovering');});
test('offline checks do not send requests',async()=>{const x=runtime([],{online:false});await x.run();assert.equal(x.calls.length,0);assert.equal(x.presence.at(-1).state,'offline');});
test('service worker caches the current app script',()=>{const html=fs.readFileSync(path.join(__dirname,'../docs/index.html'),'utf8');const sw=fs.readFileSync(path.join(__dirname,'../docs/sw.js'),'utf8');assert.match(html,/app\.js\?v=connection-1/);assert.ok(sw.includes('./app.js?v=connection-1'));});
