const {test}=require('node:test');
const assert=require('node:assert/strict');
const E=require('../docs/video-engine.js'),H=require('../docs/hyperframes-export.js');
test('prompt defaults and explicit requirements',()=>{
 assert.deepEqual(E.fromPrompt('Create an introduction'),{ratio:'16:9',style:'editorial',duration:10,resolution:'720p',fps:30});
 assert.deepEqual(E.fromPrompt('30-second vertical 4K video, 60 fps'),{ratio:'9:16',style:'editorial',duration:30,resolution:'2160p',fps:60});
 assert.equal(E.fromPrompt('2K square video').ratio,'1:1');assert.throws(()=>E.fromPrompt('45 seconds'));assert.throws(()=>E.fromPrompt('120 fps'));
});
test('HyperFrames composition uses timed clips and escapes untrusted text',()=>{
 const p=E.sample(E.fromPrompt('10 seconds'));p.scenes[0].headline='<script>alert(1)</script>';
 const html=H.html(p,E);assert.match(html,/data-composition-id="echo-film"/);assert.match(html,/data-duration="10"/);assert.match(html,/data-fps="30"/);assert.equal((html.match(/class="clip scene/g)||[]).length,3);assert.ok(!html.includes('<script>'));assert.ok(html.includes('&lt;script&gt;'));
});
