const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs'),path=require('node:path');
const handler=new Function(fs.readFileSync(path.join(__dirname,'../cloudflare/worker.js'),'utf8').replace('export { GuestTrial };','').replace('export default {','return {'))();
const origin='https://nittinchughani.github.io';
const messages=[{role:'user',content:'Explain a difficult problem.'}];
async function call(mode,extra={},run,route='/api/advanced-chat'){return handler.fetch(new Request('https://echo.example'+route,{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({mode,messages,...extra})}),{AI:{run}});}
test('Advanced uses documented chat messages and effort budgets',async()=>{for(const [effort,budget] of [['low',3072],['medium',4096],['high',6144]]){const res=await call('advanced',{reasoningEffort:effort},async(model,args)=>{assert.equal(model,'@cf/openai/gpt-oss-120b');assert.equal(args.reasoning_effort,effort);assert.equal(args.max_completion_tokens,budget);assert.equal(args.stream,true);assert.equal(args.messages.at(-1).content,messages[0].content);return {output:[{type:'reasoning',content:[{type:'reasoning_text',text:'not public'}]},{type:'message',role:'assistant',content:[{type:'output_text',text:'Final answer'}]}]};});assert.equal(res.status,200);assert.deepEqual(await res.json(),{response:'Final answer'});}});
test('Developer uses Qwen chat completion and larger context',async()=>{const res=await call('developer',{messages:[{role:'user',content:'x'.repeat(11000)}]},async(model,args)=>{assert.equal(model,'@cf/qwen/qwen3.8-27b');assert.equal(args.max_completion_tokens,4096);assert.equal(args.messages.at(-1).content.length,11000);return {choices:[{message:{content:'Code',reasoning_content:'hidden'}}]};});assert.equal(res.status,200);assert.deepEqual(await res.json(),{response:'Code'});});
test('routes reject unsupported mode and image; invalid effort uses medium',async()=>{let calls=0;const no=async()=>{calls++;};assert.equal((await call('advanced',{},no,'/api/chat')).status,400);assert.equal((await call('quick',{},no)).status,400);assert.equal((await call('advanced',{image:'data:image/jpeg;base64,AAAA'},no)).status,400);assert.equal((await call('developer',{image:'not-an-image'},no)).status,400);assert.equal(calls,0);const res=await call('advanced',{reasoningEffort:'invalid'},async(m,args)=>{assert.equal(args.reasoning_effort,'medium');return {output_text:'OK'};});assert.equal(res.status,200);});
test('advanced streaming is passed through and quotas are respected',async()=>{const body='data: {"type":"response.output_text.delta","delta":"Answer"}\n\n';const res=await call('advanced',{},async()=>new ReadableStream({start(c){c.enqueue(new TextEncoder().encode(body));c.close();}}));assert.equal(await res.text(),body);assert.equal((await call('developer',{},async()=>{throw Error('3036 daily quota');})).status,429);});

test('Developer receives native multimodal content on Qwen, with no alternate model call',async()=>{
 const image='data:image/jpeg;base64,AAAA';let calls=0;
 const res=await call('developer',{image},async(model,args)=>{
   calls++;assert.equal(model,'@cf/qwen/qwen3.8-27b');assert.equal(args.stream,true);
   assert.deepEqual(args.messages.at(-1),{role:'user',content:[{type:'text',text:messages[0].content},{type:'image_url',image_url:{url:image}}]});
   return {choices:[{message:{content:'Visual answer'}}]};
 });
 assert.equal(res.status,200);assert.equal(calls,1);assert.deepEqual(await res.json(),{response:'Visual answer'});
});
test('Balanced image route stays unchanged and oversized Developer images fail before inference',async()=>{
 const image='data:image/jpeg;base64,AAAA';
 const res=await call('balanced',{image},async(model,args)=>{assert.equal(model,'@cf/google/gemma-4-26b-a4b-it');assert.equal(args.messages.at(-1).content[1].image_url.url,image);return {response:'Balanced visual answer'};},'/api/chat');
 assert.equal(res.status,200);
 let calls=0;const bad=await call('developer',{image:'data:image/jpeg;base64,'+'A'.repeat(500004)},async()=>{calls++;});assert.equal(bad.status,400);assert.equal(calls,0);
});
