const {test,expect}=require('@playwright/test');
const base='http://127.0.0.1:8765/';
async function setup(page,handler){
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',async route=>{
  const url=new URL(route.request().url());
  if(url.hostname==='127.0.0.1')return route.continue();
  const headers={'access-control-allow-origin':'*','access-control-allow-headers':'content-type','access-control-allow-methods':'GET,POST,OPTIONS'};
  if(url.pathname==='/api/health')return route.fulfill({json:{ready:true,vision:false},headers});
  if(url.pathname==='/api/chat'){
   if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers});
   return handler(route,headers);
  }
  return route.abort();
 });
 await page.goto(base);
 await expect(page.locator('#hero-title')).toBeVisible();
 return errors;
}
const reply=(route,headers)=>route.fulfill({status:200,headers,contentType:'text/event-stream',body:'data: {"response":"Hello"}\n\ndata: {"response":" ECHO!"}\n\ndata: [DONE]\n\n'});
test('welcome, streamed conversation, model controls, history and theme',async({page})=>{
 await page.addInitScript(()=>{
  window.__motionCalls=[];
  const animate=Element.prototype.animate;
  Element.prototype.animate=function(frames,options){window.__motionCalls.push(this.className?.baseVal||String(this.className));return animate.call(this,frames,options);};
 });
 const requests=[];
 const errors=await setup(page,async(route,headers)=>{requests.push(route.request().postDataJSON());return reply(route,headers);});
 await expect(page.locator('.hero-orbit')).toHaveCSS('animation-name','echo-orbit-in');
 await page.locator('#model-select').selectOption('quick');
 await page.locator('#message-input').fill('Synthetic motion test');
 await page.locator('#send-button').click();
 await expect(page.locator('.message.assistant .message-content')).toHaveText('Hello ECHO!');
 await expect(page.locator('.message.assistant .message-action').first()).toBeVisible();
 expect(requests).toHaveLength(1);expect(requests[0].mode).toBe('quick');
 expect(await page.evaluate(()=>window.__motionCalls.filter(x=>x==='message-body').length)).toBe(2);
 expect(await page.evaluate(()=>window.__motionCalls.filter(x=>x==='message-content').length)).toBe(1);
 await page.locator('#new-chat').click();
 await expect(page.locator('#hero-title')).toBeVisible();
 await page.locator('.chat-entry').first().click();
 await expect(page.locator('.message.assistant .message-content')).toHaveText('Hello ECHO!');
 expect(await page.evaluate(()=>window.__motionCalls.filter(x=>x==='message-body').length)).toBe(2);
 await page.locator('#theme-toggle').click();
 await expect(page.locator('html')).toHaveAttribute('data-theme','light');
 await page.reload();
 await expect(page.locator('html')).toHaveAttribute('data-theme','light');
 expect(errors).toEqual([]);
});
test('real local attachment remains compact, expands, minimizes and keeps selection',async({page})=>{
 const errors=await setup(page,reply);
 await page.locator('#file-input').setInputFiles({name:'notes.txt',mimeType:'text/plain',buffer:Buffer.from('Synthetic note: voltage is 12 V.')});
 await expect(page.locator('#workspace-count')).toHaveText('1 file attached');
 await expect(page.locator('#workspace-toggle')).toHaveAttribute('aria-expanded','false');
 await expect(page.locator('#attachment-details')).toBeHidden();
 await page.locator('#workspace-toggle').click();
 await expect(page.locator('#attachment-details')).toBeVisible();
 await expect(page.locator('.attachment-name')).toHaveText('notes.txt');
 await page.locator('#file-workspace-button').click();
 await expect(page.locator('#file-workspace')).toBeVisible();
 await expect(page.locator('#lens-text')).toHaveValue('Synthetic note: voltage is 12 V.');
 await page.locator('#workspace-minimize').click();
 await expect(page.locator('#file-workspace')).toBeHidden();
 await expect(page.locator('#attachment-details')).toBeHidden();
 await expect(page.locator('#workspace-count')).toHaveText('1 file attached');
 await page.locator('#workspace-toggle').click();
 await expect(page.locator('.attachment-name')).toHaveText('notes.txt');
 await page.locator('#clear-files').click();
 await expect(page.locator('#attachment-panel')).toBeHidden();
 expect(errors).toEqual([]);
});
test('response errors and stopping remain real and never trigger fake success',async({page})=>{
 let requestCount=0,release;
 const pending=new Promise(r=>{release=r;});
 const errors=await setup(page,async(route,headers)=>{
  requestCount++;
  if(requestCount===1)return route.fulfill({status:429,json:{error:'Synthetic rate limit'},headers});
  await pending;
  try{await reply(route,headers);}catch{}
 });
 await page.locator('#message-input').fill('first');
 await page.locator('#send-button').click();
 await expect(page.locator('.message-error')).toContainText('Synthetic rate limit');
 expect(requestCount).toBe(1);
 await page.locator('#message-input').fill('second');
 await page.locator('#send-button').click();
 await expect(page.locator('#stop-button')).toBeVisible();
 await expect.poll(()=>requestCount).toBe(2);
 await page.locator('#stop-button').click();
 release();
 await expect(page.locator('.message-error')).toHaveText('Response stopped.');
 await expect(page.locator('#stop-button')).toBeHidden();
 expect(errors).toEqual([]);
});
test('mobile sidebar, preferences and reduced motion',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.emulateMedia({reducedMotion:'reduce'});
 const errors=await setup(page,reply);
 await expect(page.locator('.hero-orbit')).toHaveCSS('animation-name','none');
 await page.locator('#open-sidebar').click();
 await expect(page.locator('#sidebar')).toHaveClass(/open/);
 await page.locator('#open-settings').click();
 await expect(page.locator('#settings-dialog')).toBeVisible();
 await expect(page.locator('#settings-dialog')).toHaveCSS('animation-name','none');
 await page.getByRole('button',{name:'Close preferences'}).click();
 await expect(page.locator('#settings-dialog')).toBeHidden();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
 expect(errors).toEqual([]);
});
