/* Fixed, non-interactive compatibility test. Runs no deployed endpoint and
   never exposes image bytes. The real Worker route is exercised locally;
   only its identity lookup is mocked for this isolated synthetic fixture.
   Production authentication, feature flags, and provider access are unchanged. */
const fs=require('node:fs');
const assert=require('node:assert/strict');
const account=process.env.CLOUDFLARE_ACCOUNT_ID||'',token=process.env.CLOUDFLARE_API_TOKEN||'';
if(!/^[a-f0-9]{32}$/i.test(account)||!token){console.error('Image provider probe: existing deployment credentials unavailable.');process.exit(1);}
const code=fs.readFileSync('cloudflare/worker.js','utf8');
const realFetch=global.fetch;
const now=Math.floor(Date.now()/1000);
const fixtureUid='image-readiness-fixture';
const enc=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
const fixtureToken=[enc({alg:'RS256',kid:'fixture'}),enc({aud:'echo-ai-9ce60',iss:'https://securetoken.google.com/echo-ai-9ce60',sub:fixtureUid,iat:now,exp:now+120,auth_time:now,firebase:{sign_in_provider:'google.com'}}),'fixture-signature'].join('.');
const expectedModels=['@cf/meta/llama-3.1-8b-instruct-fast','@cf/black-forest-labs/flux-1-schnell','@cf/google/gemma-4-26b-a4b-it'];
let calls=0;
const stages=['prompt classification','image generation','generated-image review'];
const env={
 ECHO_AUTH_REQUIRED:'1',ECHO_IMAGE_ENABLED:'1',FIREBASE_PROJECT_ID:'echo-ai-9ce60',
 FIREBASE_API_KEY:'AIza'+'A'.repeat(35),GUEST_TRIAL:{},CHAT_LIMITER:{limit:async()=>({success:true})},
 AI:{run:async(model,input)=>{
   const stage=stages[calls];
   assert.equal(model,expectedModels[calls]);
   calls++;
   let response;
   try{
     response=await realFetch('https://api.cloudflare.com/client/v4/accounts/'+account+'/ai/run/'+model,{
       method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
       body:JSON.stringify(input),redirect:'error',signal:AbortSignal.timeout(60000)
     });
   }catch{console.error('Image provider probe: '+stage+' transport failed.');throw Error('Provider transport failed');}
   if(!response.ok){console.error('Image provider probe: '+stage+' HTTP '+response.status+' (the deployment token may not have AI inference permission).');throw Error('Provider HTTP failure');}
   const result=await response.json().catch(()=>null);
   if(result?.success!==true||!result.result){console.error('Image provider probe: '+stage+' returned an unexpected response envelope.');throw Error('Invalid provider response');}
   console.log('Image provider probe: '+stage+' response received.');
   return result.result;
 }}
};
(async()=>{
 try{
   global.fetch=async(url,opts)=>{
     // Never send the synthetic identity token to Google or any other network service.
     assert.equal(String(url).split('?')[0],'https://identitytoolkit.googleapis.com/v1/accounts:lookup');
     assert.equal(JSON.parse(opts.body).idToken,fixtureToken);
     return Response.json({users:[{localId:fixtureUid,providerUserInfo:[{providerId:'google.com'}],validSince:String(now)}]});
   };
   const {handler}=new Function(code.replace('export { GuestTrial };','').replace('export default {','const handler={')+'\nreturn {handler};')();
   const response=await handler.fetch(new Request('https://fixture.invalid/api/image',{
     method:'POST',headers:{Origin:'https://nittinchughani.github.io','Content-Type':'application/json',Authorization:'Bearer '+fixtureToken},
     body:JSON.stringify({prompt:'A quiet watercolor landscape with green mountains, a blue lake, pine trees and clouds, no people or text.',style:'illustration'})
   }),env);
   if(response.status!==200){console.error('Image provider probe: Worker returned HTTP '+response.status+' after '+calls+' provider stages.');process.exitCode=1;return;}
   assert.equal(calls,3);assert.equal(response.headers.get('content-type'),'image/jpeg');
   const bytes=new Uint8Array(await response.arrayBuffer());
   assert.ok(bytes.length>100);assert.equal(bytes[0],255);assert.equal(bytes[1],216);assert.equal(bytes[bytes.length-2],255);assert.equal(bytes[bytes.length-1],217);
   console.log('Benign image pipeline compatibility passed. No image saved or published. This is NOT a comprehensive output safety evaluation or release approval.');
 }catch{console.error('Image provider probe did not complete successfully. No image was published.');process.exitCode=1;}
 finally{global.fetch=realFetch;}
})();
