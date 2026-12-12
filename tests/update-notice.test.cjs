const test=require('node:test'),assert=require('node:assert/strict'),{readFileSync}=require('node:fs'),{runInNewContext}=require('node:vm');
const source=readFileSync(require('node:path').join(__dirname,'../docs/update-notice.js'),'utf8');
test('release detection is explicit, same-origin, dismissible and guarded',async()=>{
 const events={},docEvents={},versions=['a'.repeat(64),'a'.repeat(64),'b'.repeat(64),'b'.repeat(64),'c'.repeat(64)];let reloads=0,calls=0,blocked=false,confirm=false;
 function node(){return {children:[],hidden:false,events:{},append(...x){this.children.push(...x)},setAttribute(){},addEventListener(n,f){this.events[n]=f},getClientRects(){return []}};}
 const body=node(),location={origin:'https://example.test',reload(){reloads++}},document={currentScript:{src:location.origin+'/echoai/update-notice.js'},getElementById:()=>null,createElement:node,body,hidden:false,querySelectorAll:()=>[],addEventListener(n,f){docEvents[n]=f}};
 const window={fetch:true,location,confirm:()=>confirm,siteUpdateBlocked:()=>blocked,addEventListener(n,f){events[n]=f}};
 const flush=()=>new Promise(r=>setImmediate(r));
 runInNewContext(source,{window,document,location,navigator:{onLine:true},URL,AbortController,Date,setTimeout,clearTimeout,setInterval:()=>1,clearInterval(){},fetch:async(url,opts)=>{assert.equal(url,location.origin+'/echoai/release.json');assert.equal(opts.credentials,'omit');assert.equal(opts.cache,'no-store');assert.equal(opts.referrerPolicy,'no-referrer');return {ok:true,json:async()=>({version:versions[calls++]})};}});
 await flush();const card=body.children[0],apply=card.children[3].children[0],later=card.children[3].children[1];
 assert.equal(card.hidden,true);events.online();await flush();assert.equal(card.hidden,true);
 events.online();await flush();assert.equal(card.hidden,false);assert.equal(reloads,0);
 blocked=true;apply.events.click();assert.equal(reloads,0);blocked=false;later.events.click();assert.equal(card.hidden,true);
 events.online();await flush();assert.equal(card.hidden,true);events.online();await flush();assert.equal(card.hidden,false);
 docEvents.input({target:{matches:()=>true}});apply.events.click();assert.equal(reloads,0);confirm=true;
 apply.events.click();assert.equal(reloads,1);
});

test('Vercel stamped page detects first newer release even after invalid metadata or failed fetch',async()=>{
 const old='a'.repeat(40),next='b'.repeat(40);const events={};let calls=0,reloads=0;
 function node(){return {children:[],hidden:false,events:{},append(...x){this.children.push(...x)},setAttribute(){},addEventListener(n,f){this.events[n]=f},getClientRects(){return []}};}
 const body=node(),location={origin:'https://chatecho.vercel.app',reload(){reloads++}},document={currentScript:{src:location.origin+'/update-notice.js?v=2',dataset:{releaseVersion:old}},getElementById:()=>null,createElement:node,body,hidden:false,querySelectorAll:()=>[],addEventListener(){}};
 const window={fetch:true,location,confirm:()=>true,addEventListener(n,f){events[n]=f}};
 const flush=()=>new Promise(r=>setImmediate(r));
 runInNewContext(source,{window,document,location,navigator:{onLine:true},URL,AbortController,Date,setTimeout,clearTimeout,setInterval:()=>1,clearInterval(){},fetch:async(url,opts)=>{assert.equal(url,location.origin+'/release.json');assert.equal(opts.cache,'no-store');calls++;if(calls===1)throw Error('temporary failure');return {ok:true,json:async()=>({version:calls===2?'invalid':next})};}});
 await flush();const card=body.children[0];assert.equal(card.hidden,true);
 events.online();await flush();assert.equal(card.hidden,true);
 events.online();await flush();assert.equal(card.hidden,false);assert.equal(reloads,0);
 card.children[3].children[0].events.click();assert.equal(reloads,1);
});
test('Vercel freshly loaded matching revision does not display an update card',async()=>{
 const version='a'.repeat(40),events={};function node(){return {children:[],hidden:false,append(...x){this.children.push(...x)},setAttribute(){},addEventListener(){},getClientRects(){return []}};}
 const body=node(),location={origin:'https://chatecho.vercel.app'},document={currentScript:{src:location.origin+'/update-notice.js?v=2',dataset:{releaseVersion:version}},getElementById:()=>null,createElement:node,body,hidden:false,querySelectorAll:()=>[],addEventListener(){}};
 const window={fetch:true,location,addEventListener(n,f){events[n]=f}};
 runInNewContext(source,{window,document,location,navigator:{onLine:true},URL,AbortController,Date,setTimeout,clearTimeout,setInterval:()=>1,clearInterval(){},fetch:async()=>({ok:true,json:async()=>({version})})});
 await new Promise(r=>setImmediate(r));assert.equal(body.children[0].hidden,true);
});
