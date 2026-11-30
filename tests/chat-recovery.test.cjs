const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../docs/app.js'),'utf8');
const block=source.slice(source.indexOf('  class ChatFailure'),source.indexOf('  function send() {'));
function runtime(plans,{mode='quick',fallback=true,image=false,offline=false}={}){
 const calls=[],delays=[],events=new Map(),timeouts=new Map();let clock=0,id=0,online=!offline;
 const window={addEventListener:(n,fn)=>events.set(n,fn),removeEventListener:(n,fn)=>{if(events.get(n)===fn)events.delete(n);}};
 const navigator={get onLine(){return online;}};
 class Signal{constructor(){this.aborted=false;this.listeners=new Set()}addEventListener(_,fn){this.listeners.add(fn)}removeEventListener(_,fn){this.listeners.delete(fn)}abort(){if(this.aborted)return;this.aborted=true;for(const f of [...this.listeners])f();}}
 class Controller{constructor(){this.signal=new Signal()}abort(){this.signal.abort()}}
 function setTimeout(fn,ms){const key=++id;timeouts.set(key,{fn,ms});if([2500,8000,12000].includes(ms)){delays.push(ms);Promise.resolve().then(()=>{if(timeouts.delete(key)){clock+=ms;fn();}});}return key;}
 function clearTimeout(key){timeouts.delete(key);}
 const els={presence:{dataset:{}}},label={textContent:''};
 const fetch=async(url,req)=>{
   const payload=JSON.parse(req.body);calls.push(payload.mode);
   const p=plans.shift();if(!p)throw Error('Unexpected request');
   if(p.network)throw new TypeError('Failed to fetch');
   if(p.status)return {ok:false,status:p.status,headers:{get:()=>null},json:async()=>({error:p.message})};
   return {ok:true,headers:{get:k=>k==='content-type'?(p.stream?'text/event-stream':'application/json'):null},json:async()=>({response:p.answer||''}),plan:p};
 };
 const context={window,navigator,AbortController:Controller,setTimeout,clearTimeout,fetch,Date:{now:()=>clock},els,label,options:{mode,fallback,image},calls};
 vm.createContext(context);
 vm.runInContext("const useCloudflare=true,isValidApi=true,apiUrl=x=>x,OVH_API='',OVH_MODELS={},AI_SYSTEM='',RECOVERY_DELAYS=[0,2500,8000,12000],TOTAL_RESPONSE_MS=150000,MODE_LABEL={quick:'ECHO Quick',balanced:'ECHO Balanced',advanced:'ECHO Advanced',developer:'ECHO Developer'};let reasoningEffort='high',healthVersion=0,generating=false,controller=null,model=options.mode,instructions='',autoFallback=options.fallback,activeId='chat';const $=()=>label;function renderAll(){}function renderMessages(){}function persist(){}function updateStreamingMessage(){}async function readStream(response,onChunk){onChunk(response.plan.answer||'');if(response.plan.interrupt)throw new TypeError('Failed to fetch');}const chat={id:'chat',messages:[{role:'user',content:'Hello',status:'done',...(options.image?{filePacket:{prompt:'Analyze image',image:'data:image/jpeg;base64,AAAA',sources:[]}}:{})}]};"+block+";globalThis.instance={run:()=>requestAnswer(chat),chat,stop:()=>controller?.abort()};",context);
 return {...context.instance,calls,delays,label,connect:()=>{online=true;events.get('online')?.();}};
}
test('normal response makes one request',async()=>{const x=runtime([{answer:'OK'}]);await x.run();assert.deepEqual(x.calls,['quick']);assert.equal(x.chat.messages.at(-1).status,'done');});
test('progressive delays recover and label alternate mode',async()=>{const x=runtime([{network:true},{network:true},{answer:'OK'}]);await x.run();assert.deepEqual(x.calls,['quick','quick','balanced']);assert.deepEqual(x.delays,[2500,8000]);assert.equal(x.chat.messages.at(-1).actualMode,'balanced');});
test('fourth attempt reserved for repeated transport errors',async()=>{const x=runtime([{network:true},{network:true},{network:true},{answer:'OK'}]);await x.run();assert.deepEqual(x.calls,['quick','quick','balanced','quick']);assert.deepEqual(x.delays,[2500,8000,12000]);});
test('bounded failure preserves question',async()=>{const x=runtime(Array.from({length:4},()=>({network:true})));await x.run();assert.equal(x.calls.length,4);assert.equal(x.chat.messages.length,2);assert.equal(x.chat.messages.at(-1).recoverable,true);});
test('explicit quota and rate limits are never retried',async()=>{for(const message of ['Synthetic rate limit','shared daily free allowance']){const x=runtime([{status:429,message}]);await x.run();assert.equal(x.calls.length,1);assert.equal(x.chat.messages.at(-1).status,'error');}});
test('partial streamed answer is preserved without retry',async()=>{const x=runtime([{stream:true,answer:'Partial',interrupt:true}]);await x.run();assert.equal(x.calls.length,1);assert.equal(x.chat.messages.at(-1).content,'Partial');assert.equal(x.chat.messages.at(-1).interrupted,true);});
test('image remains on vision-capable mode',async()=>{const x=runtime([{network:true},{answer:'OK'}],{image:true});await x.run();assert.deepEqual(x.calls,['balanced','balanced']);});
test('offline pauses before inference and resumes on reconnect',async()=>{const x=runtime([{answer:'OK'}],{offline:true});const pending=x.run();assert.equal(x.calls.length,0);x.connect();await pending;assert.equal(x.calls.length,1);assert.equal(x.chat.messages.at(-1).status,'done');});
test('cancellation while offline does not start inference',async()=>{const x=runtime([{answer:'OK'}],{offline:true});const pending=x.run();x.stop();await pending;assert.equal(x.calls.length,0);assert.equal(x.chat.messages.at(-1).content,'Response stopped.');});

test('advanced and developer recover using alternate advanced mode, not Quick',async()=>{
 const x=runtime([{network:true},{network:true},{answer:'OK'}],{mode:'advanced'});
 await x.run();assert.deepEqual(x.calls,['advanced','advanced','developer']);assert.equal(x.chat.messages.at(-1).actualMode,'developer');
});
test('old Worker route fails explicitly without falling back',async()=>{const x=runtime([{status:404,message:'Not found'}],{mode:'advanced'});await x.run();assert.deepEqual(x.calls,['advanced']);assert.match(x.chat.messages.at(-1).content,/updated Cloudflare Worker/);});

test('Developer image retries stay on Developer rather than switching to text-only Advanced',async()=>{
 const x=runtime([{network:true},{answer:'Visual answer'}],{mode:'developer',image:true});
 await x.run();assert.deepEqual(x.calls,['developer','developer']);assert.equal(x.chat.messages.at(-1).actualMode,'developer');
});
test('Advanced retains existing Balanced image routing',async()=>{
 const x=runtime([{answer:'Visual answer'}],{mode:'advanced',image:true});
 await x.run();assert.deepEqual(x.calls,['balanced']);assert.equal(x.chat.messages.at(-1).actualMode,'balanced');
});
