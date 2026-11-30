const {test}=require('node:test');
const W=require('../docs/video-encoder.js');
const assert=require('node:assert/strict');
const E=require('../docs/video-engine.js');
const o={ratio:'16:9',style:'editorial',duration:12};
test('bounded valid storyboard and request',()=>{const p=E.sample(o);assert.equal(p.scenes.length,3);assert.equal(E.parse(JSON.stringify(p),o).title,p.title);assert.equal(E.request('test',o).mode,'balanced');});
test('reject invalid schema and unsupported formats',()=>{assert.throws(()=>E.validate({scenes:[]},o));assert.throws(()=>E.sample({...o,duration:200}));assert.throws(()=>E.parse('not JSON',o));});
test('frame renderer works with finite geometry in all formats',()=>{for(const ratio of Object.keys(E.ratios)){const p=E.sample({...o,ratio});const ctx=new Proxy({measureText:s=>({width:s.length*10})},{get:(target,key)=>target[key]||((...args)=>{for(const a of args)if(typeof a==='number')assert.ok(Number.isFinite(a));})});for(const time of [0,.5,4,11.9,12])E.render(ctx,p,time);}});
test('codec selection reports actual support',()=>{assert.equal(E.mime({isTypeSupported:x=>x==='video/webm;codecs=vp8'}),'video/webm;codecs=vp8');assert.equal(E.mime(null),'');});

test('robust video plan parsing, including code fences, prose and repair lines',()=>{
 const p=E.sample(o);
 assert.equal(E.parse('Here is the JSON:\n'+JSON.stringify(p)+'\nThanks',o).title,p.title);
 assert.equal(E.parse('TITLE | Test\nSCENE | One | First | diagram | Intro\nSCENE | Two | Second | wave | End',o).scenes[1].layout,'wave');
 assert.equal(E.parse(JSON.stringify({title:'Array',scenes:[['First','Body','chart','A'],['Last','Body','outro','B']]}),o).scenes[0].headline,'First');
 assert.throws(()=>E.parse('{"title":"broken"',o));
});
test('4K, QHD, 60 FPS and 30 second projects are validated',()=>{
 const p=E.sample({...o,resolution:'2160p',fps:60,duration:30});
 assert.deepEqual(E.dimensions(p),[3840,2160]);assert.equal(p.duration*p.fps,1800);
 assert.deepEqual(E.dimensions({...p,ratio:'9:16'}),[2160,3840]);assert.deepEqual(E.dimensions({...p,resolution:'1440p'}),[2560,1440]);
 assert.throws(()=>E.sample({...o,fps:120}));assert.throws(()=>E.sample({...o,duration:31}));
});
test('WebM writer validates exact frame count and creates container',async()=>{
 const chunks=[{timestamp:0,key:true,data:Uint8Array.of(0,1,2)},{timestamp:500000,key:false,data:Uint8Array.of(3,4,5)}];
 const args={width:1280,height:720,fps:2,duration:1,codec:'vp8',chunks};
 const blob=W.mux(args);assert.equal(blob.type,'video/webm');const b=new Uint8Array(await blob.arrayBuffer());assert.deepEqual([...b.slice(0,4)],[0x1a,0x45,0xdf,0xa3]);assert.throws(()=>W.mux({...args,chunks:chunks.slice(0,1)}));
});

test('film direction is content-aware with varied shot lengths and exact end',()=>{
 const p=E.validate({title:'Test',scenes:[{headline:'Chat with ECHO',body:'A conversation',layout:'title'},{headline:'Upload documents',body:'Organize your files',layout:'diagram'},{headline:'Create video',body:'Motion graphics',layout:'outro'}]},o);
 const shots=E.shotPlan(p);
 assert.deepEqual(shots.map(x=>x.kind),['conversation','documents','frames']);
 assert.equal(shots[0].start,0);assert.equal(shots[1].start,shots[0].end);assert.equal(shots.at(-1).end,p.duration);assert.notEqual(shots[0].end,shots[1].end-shots[1].start);
});
test('motion film renders overlap and moving objects across all layouts',()=>{
 const ctx=new Proxy({measureText:s=>({width:s.length*10})},{get:(target,key)=>target[key]||((...args)=>{for(const a of args)if(typeof a==='number')assert.ok(Number.isFinite(a));})});
 for(const ratio of Object.keys(E.ratios))for(const layout of E.layouts){
   const p=E.validate({title:'Film',scenes:[{headline:'First shot',body:'Moving forms',layout},{headline:'Second shot',body:'Next moment',layout}]},{...o,ratio});
   const boundary=E.shotPlan(p)[1].start;for(const time of [0,1,2,boundary,boundary+.15,boundary+.7,12])E.render(ctx,p,time);
 }
});
