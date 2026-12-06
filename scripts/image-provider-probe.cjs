/* Run after starting the localhost-only Wrangler development fixture. */
const assert=require('node:assert/strict');
(async()=>{
 const url='http://127.0.0.1:8799';
 let ready=false;
 for(let i=0;i<45;i++){
  try{const res=await fetch(url+'/ready',{signal:AbortSignal.timeout(1500)});if(res.ok&&(await res.json()).ready===true){ready=true;break;}}catch{}
  await new Promise(resolve=>setTimeout(resolve,1000));
 }
 if(!ready){console.error('Remote binding development session could not start.');process.exitCode=1;return;}
 const res=await fetch(url+'/probe',{method:'POST',signal:AbortSignal.timeout(180000)});
 const result=await res.json();
 // The fixture returns a bounded status only, never a prompt, image, or provider token.
 console.log(JSON.stringify(result));
 if(!res.ok||result.ok!==true){process.exitCode=1;return;}
 assert.deepEqual(result.stages,['prompt classification','image generation','generated-image review']);
 console.log('Live benign provider pipeline verified through remote AI binding.');
})().catch(()=>{console.error('Local binding probe failed or timed out.');process.exitCode=1;});
