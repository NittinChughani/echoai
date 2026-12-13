const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../docs/analytics.js'),'utf8');
const token='a'.repeat(32);
function load({siteToken=token,url='https://nittinchughani.github.io/echoai/',gpc=false,dnt=null,existing=false}={}){
 const appended=[];
 const document={getElementById:()=>existing?{}:null,createElement:tag=>({tag,setAttribute(k,v){this[k]=v;}}),head:{appendChild:el=>appended.push(el)}};
 vm.runInNewContext(source,{window:{ECHO_CONFIG:{WEB_ANALYTICS_TOKEN:siteToken,WEB_ANALYTICS_VERCEL_TOKEN:'b'.repeat(32)},location:new URL(url)},navigator:{globalPrivacyControl:gpc,doNotTrack:dnt},document});
 return appended;
}
test('analytics loads only one official beacon, with SPA tracking off',()=>{
 const result=load();assert.equal(result.length,1);assert.equal(result[0].tag,'script');assert.equal(result[0].type,'module');assert.equal(result[0].src,'https://static.cloudflareinsights.com/beacon.min.js');assert.deepEqual(JSON.parse(result[0]['data-cf-beacon']),{token,spa:false});
 assert.equal(load({existing:true}).length,0);
});
test('analytics remains disabled without a valid public site token',()=>{
 for(const siteToken of ['',null,'sk_not_a_public_token','invalid'])assert.equal(load({siteToken}).length,0);
});
test('analytics skips shared links, query URLs, local and unrelated sites, and privacy signals',()=>{
 for(const url of ['https://nittinchughani.github.io/echoai/#share=fixture','https://nittinchughani.github.io/echoai/?chat=fixture','http://localhost:8765/','https://example.com/echoai/','https://nittinchughani.github.io/gearex/'])assert.equal(load({url}).length,0);
 assert.equal(load({gpc:true}).length,0);assert.equal(load({dnt:'1'}).length,0);
});

test('Vercel production uses its own beacon and respects privacy',()=>{const url='https://chatecho.vercel.app/';assert.equal(JSON.parse(load({url})[0]['data-cf-beacon']).token,'b'.repeat(32));for(const u of [url+'#share=fixture',url+'?chat=fixture',url+'api/login-captcha','https://echoai-preview.vercel.app/'])assert.equal(load({url:u}).length,0);assert.equal(load({url,gpc:true}).length,0);});

test('Vercel hosting does not initialize Vercel Web Analytics',()=>{
 assert.doesNotMatch(source,/\/_vercel\/insights|window\.vaq|window\.va\(/);
 const result=load({url:'https://chatecho.vercel.app/'});assert.equal(result.length,1);assert.equal(result[0].src,'https://static.cloudflareinsights.com/beacon.min.js');
});
