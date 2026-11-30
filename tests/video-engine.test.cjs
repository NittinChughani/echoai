const {test}=require('node:test');
const assert=require('node:assert/strict');
const E=require('../docs/video-engine.js');
const o={ratio:'16:9',style:'editorial',duration:12};
test('bounded valid storyboard and request',()=>{const p=E.sample(o);assert.equal(p.scenes.length,3);assert.equal(E.parse(JSON.stringify(p),o).title,p.title);assert.equal(E.request('test',o).mode,'balanced');});
test('reject invalid schema and unsupported formats',()=>{assert.throws(()=>E.validate({scenes:[]},o));assert.throws(()=>E.sample({...o,duration:200}));assert.throws(()=>E.parse('not JSON',o));});
test('frame renderer works with finite geometry in all formats',()=>{for(const ratio of Object.keys(E.ratios)){const p=E.sample({...o,ratio});const ctx=new Proxy({measureText:s=>({width:s.length*10})},{get:(target,key)=>target[key]||((...args)=>{for(const a of args)if(typeof a==='number')assert.ok(Number.isFinite(a));})});for(const time of [0,.5,4,11.9,12])E.render(ctx,p,time);}});
test('codec selection reports actual support',()=>{assert.equal(E.mime({isTypeSupported:x=>x==='video/webm;codecs=vp8'}),'video/webm;codecs=vp8');assert.equal(E.mime(null),'');});
