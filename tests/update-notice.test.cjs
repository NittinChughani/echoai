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
