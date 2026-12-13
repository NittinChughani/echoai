const {test}=require('node:test'),assert=require('node:assert/strict');
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../docs/analytics.js'),'utf8');
const token='a'.repeat(32),production='https://chatecho.vercel.app/';
function load({siteToken=token,url='https://nittinchughani.github.io/echoai/',gpc=false,dnt=null,existing=false}={}){
 const appended=[],window={ECHO_CONFIG:{WEB_ANALYTICS_TOKEN:siteToken},location:new URL(url)},navigator={globalPrivacyControl:gpc,doNotTrack:dnt};
 const document={getElementById:()=>existing||appended.length?{}:null,createElement:tag=>({tag,setAttribute(k,v){this[k]=v;}}),head:{appendChild:el=>appended.push(el)}};
 const run=()=>vm.runInNewContext(source,{window,navigator,document,URL});
 run();run();return {appended,window,navigator};
}
test('legacy Pages loads exactly one Cloudflare beacon with SPA tracking off',()=>{
 const {appended}=load();assert.equal(appended.length,1);assert.equal(appended[0].type,'module');
 assert.equal(appended[0].src,'https://static.cloudflareinsights.com/beacon.min.js');
 assert.deepEqual(JSON.parse(appended[0]['data-cf-beacon']),{token,spa:false});
 assert.equal(load({existing:true}).appended.length,0);
 for(const siteToken of ['',null,'invalid'])assert.equal(load({siteToken}).appended.length,0);
});
test('production loads only Vercel Analytics without Cloudflare beacon',()=>{
 const {appended,window}=load({url:production,siteToken:null});
 assert.equal(appended.length,1);assert.equal(appended[0].src,'/_vercel/insights/script.js');
 assert.equal(appended[0]['data-cf-beacon'],undefined);
 assert.equal(window.vaq.length,1);assert.equal(window.vaq[0][0],'beforeSend');
});
test('analytics skips shared links, query URLs, local and preview sites and privacy signals',()=>{
 for(const url of ['https://nittinchughani.github.io/echoai/#share=fixture','https://nittinchughani.github.io/echoai/?chat=fixture','http://localhost:8765/','https://example.com/echoai/','https://nittinchughani.github.io/gearex/',production+'#share=fixture',production+'?chat=fixture',production+'api/login-captcha','https://echoai-preview.vercel.app/'])assert.equal(load({url}).appended.length,0);
 for(const url of [production,'https://nittinchughani.github.io/echoai/']){
  assert.equal(load({url,gpc:true}).appended.length,0);assert.equal(load({url,dnt:'1'}).appended.length,0);
 }
});
test('Vercel beforeSend permits only clean page views and blocks later private navigation',()=>{
 const {window,navigator}=load({url:production});const filter=window.vaq[0][1];
 const event={type:'pageview',url:production};
 assert.equal(filter(event).url,production);
 for(const bad of [{type:'event',url:production},{type:'pageview',url:production+'#share=fixture'},{type:'pageview',url:production+'?chat=fixture'},{type:'pageview',url:'https://example.com/'},{type:'pageview',url:production+'api/account'}])assert.equal(filter(bad),null);
 window.location=new URL(production+'#share=fixture');assert.equal(filter(event),null);
 window.location=new URL(production);navigator.globalPrivacyControl=true;assert.equal(filter(event),null);
});
