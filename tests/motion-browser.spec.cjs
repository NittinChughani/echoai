const {test,expect}=require('@playwright/test');
const base='http://127.0.0.1:8765/';
async function setup(page,handler,titleHandler=null){
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',async route=>{
  const url=new URL(route.request().url());
  if(url.hostname==='127.0.0.1')return route.continue();
  const headers={'access-control-allow-origin':'*','access-control-allow-headers':'content-type','access-control-allow-methods':'GET,POST,OPTIONS'};
  if(url.pathname==='/api/health')return route.fulfill({json:{ready:true,vision:false},headers});
  if(url.pathname==='/api/chat'){
   if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers});
   const payload=route.request().postDataJSON();
   if(payload?.instructions?.startsWith('ECHO_TITLE_TASK_V1:'))return titleHandler?titleHandler(route,headers):route.fulfill({status:429,json:{error:'Title unavailable in this mock'},headers});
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
 await page.locator('#model-trigger').click();
 await page.getByRole('option',{name:/ECHO Quick/}).click();
 await expect(page.locator('#model-trigger')).toContainText('ECHO Quick');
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

test('keyboard model selection and persistence',async({page})=>{
 const errors=await setup(page,reply);
 const trigger=page.locator('#model-trigger');
 await trigger.focus();await trigger.press('ArrowDown');
 await expect(page.getByRole('listbox',{name:'ECHO models'})).toBeVisible();
 await page.keyboard.press('Home');await page.keyboard.press('Enter');
 await expect(trigger).toContainText('ECHO Quick');
 await expect(trigger).toHaveAttribute('aria-expanded','false');
 await trigger.click();await page.keyboard.press('Escape');
 await expect(trigger).toHaveAttribute('aria-expanded','false');
 await page.reload();await expect(trigger).toContainText('ECHO Quick');expect(errors).toEqual([]);
});
test('temporary transport failure recovers with no duplicate user messages',async({page})=>{
 test.setTimeout(40000);let count=0;const modes=[];
 const errors=await setup(page,async(route,headers)=>{count++;modes.push(route.request().postDataJSON().mode);if(count<=2)return route.abort('failed');return reply(route,headers);});
 await page.locator('#model-trigger').click();await page.getByRole('option',{name:/ECHO Quick/}).click();
 await page.locator('#message-input').fill('Recover this message');await page.locator('#send-button').click();
 await expect(page.locator('.recovery-progress')).toContainText('Reconnecting',{timeout:8000});
 await expect(page.locator('.message.assistant .message-content')).toHaveText('Hello ECHO!',{timeout:22000});
 await expect(page.locator('.message.user')).toHaveCount(1);
 await expect(page.locator('.reply-mode')).toContainText('Balanced · fallback');
 expect(modes).toEqual(['quick','quick','balanced']);expect(errors).toEqual([]);
});
test('mobile model popover fits viewport',async({page})=>{
 await page.setViewportSize({width:390,height:844});await setup(page,reply);await page.locator('#model-trigger').click();
 await expect(page.locator('#model-options')).toBeVisible();await page.waitForTimeout(300);
 const b=await page.locator('#model-options').boundingBox();expect(b.x).toBeGreaterThanOrEqual(0);expect(b.x+b.width).toBeLessThanOrEqual(390);
 await page.getByRole('option',{name:/ECHO Quick/}).click();await expect(page.locator('#model-trigger')).toContainText('ECHO Quick');
});

test('desktop sidebar collapse, restore and persistence',async({page})=>{
 const errors=await setup(page,reply);
 await page.locator('#close-sidebar').click();
 await expect(page.locator('html')).toHaveClass(/sidebar-collapsed/);
 await expect(page.locator('#open-sidebar')).toBeVisible();
 await page.reload();await expect(page.locator('html')).toHaveClass(/sidebar-collapsed/);
 await page.locator('#open-sidebar').click();await expect(page.locator('html')).not.toHaveClass(/sidebar-collapsed/);
 expect(errors).toEqual([]);
});
test('temporary conversations never enter saved history',async({page})=>{
 const errors=await setup(page,reply);
 await page.locator('#sidebar-workspace-trigger').click();await page.locator('#temporary-chat').click();
 await page.locator('#message-input').fill('private synthetic conversation');
 await page.locator('#send-button').click();
 await expect(page.locator('.message.assistant .message-content')).toHaveText('Hello ECHO!');
 expect(await page.evaluate(()=>localStorage.getItem('echo-chat-v2'))).not.toContain('private synthetic conversation');
 await page.locator('#exit-temporary').click();await expect(page.locator('#hero-title')).toBeVisible();
 await expect(page.locator('.chat-entry')).toHaveCount(0);expect(errors).toEqual([]);
});
test('saved conversations can be highlighted, branched, renamed and pinned',async({page})=>{
 const errors=await setup(page,reply);
 await page.locator('#message-input').fill('Original question');await page.locator('#send-button').click();
 await expect(page.locator('.message.assistant .message-content')).toHaveText('Hello ECHO!');
 await page.locator('.message.assistant').getByRole('button',{name:'Bookmark',exact:true}).click();
 await page.locator('#sidebar-workspace-trigger').click();await page.locator('#open-highlights').click();await expect(page.locator('#highlights-list')).toContainText('Hello ECHO!');
 await page.getByRole('button',{name:'Close highlights'}).click();
 await page.locator('.message.assistant').getByRole('button',{name:'Branch',exact:true}).click();
 await expect(page.locator('#current-title')).toContainText('Branch');
 await expect(page.locator('.chat-entry')).toHaveCount(2);
 await page.getByRole('button',{name:'Manage Branch · Original question'}).click();
 await page.getByRole('button',{name:'Rename conversation'}).click();await page.locator('#studio-edit-value').fill('Alternative');await page.getByRole('button',{name:'Save name'}).click();
 await expect(page.locator('#current-title')).toHaveText('Alternative');
 await page.getByRole('button',{name:'Manage Alternative'}).click();await page.getByRole('button',{name:'Pin conversation'}).click();
 await expect(page.locator('.history-group').first()).toHaveText('Pinned');
 await page.keyboard.press('Control+k');await expect(page.locator('#palette-dialog')).toBeVisible();
 await page.locator('#palette-search').fill('wide reading');await page.getByRole('button',{name:'Toggle wide reading'}).click();
 await expect(page.locator('html')).toHaveClass(/wide-reading/);expect(errors).toEqual([]);
});

test('edit and resend preserves the original; delete confirmation is cancelable',async({page})=>{
 const requests=[];const errors=await setup(page,async(route,headers)=>{requests.push(route.request().postDataJSON());return reply(route,headers);});
 await page.locator('#message-input').fill('Original text');await page.locator('#send-button').click();
 await expect(page.locator('.message.assistant .message-content')).toHaveText('Hello ECHO!');
 await page.locator('.message.user').getByRole('button',{name:'Edit & resend'}).click();
 await page.locator('#studio-edit-value').fill('Edited text');await page.getByRole('button',{name:'Resend in branch'}).click();
 await expect(page.locator('.message.user .message-content')).toHaveText('Edited text');
 await expect(page.locator('.message.assistant .message-content')).toHaveText('Hello ECHO!');
 expect(requests).toHaveLength(2);expect(requests[1].messages.at(-1).content).toBe('Edited text');
 await page.getByRole('button',{name:'Manage Edit · Original text'}).click();await page.getByRole('button',{name:'Delete conversation',exact:true}).click();
 await page.locator('#delete-dialog').getByRole('button',{name:'Cancel'}).click();await expect(page.locator('.chat-entry')).toHaveCount(2);
 await page.getByRole('button',{name:'Manage Edit · Original text'}).click();await page.getByRole('button',{name:'Delete conversation',exact:true}).click();
 await page.locator('#confirm-delete').click();await expect(page.locator('.chat-entry')).toHaveCount(1);
 await page.locator('.chat-entry').click();await expect(page.locator('.message.user .message-content')).toHaveText('Original text');
 expect(errors).toEqual([]);
});
test('file tools menu and status panel expose existing capabilities',async({page})=>{
 const errors=await setup(page,reply);
 await page.locator('#attachment-menu-trigger').click();await expect(page.locator('#attachment-menu')).toBeVisible();
 await expect(page.locator('#attach-button')).toBeVisible();
 await expect(page.locator('#menu-focus')).toBeDisabled();
 await page.locator('#replay-button').click();await expect(page.locator('#replay-dialog')).toBeVisible();
 await page.getByRole('button',{name:'Close Replay'}).click();
 await page.locator('#service-status').click();await expect(page.locator('#status-dialog')).toBeVisible();
 await expect(page.locator('#status-current')).toContainText('Cloud AI');
 expect(errors).toEqual([]);
});

test('headline punctuation and neutral dark appearance',async({page})=>{
 const errors=await setup(page,reply);
 const period=page.locator('#hero-title .hero-period');
 await expect(period).toHaveText('.');
 await expect(period).toHaveCSS('background-image','none');
 await expect(page.locator('.brand-word')).toHaveText('echo.');
 await expect(page.locator('.brand-ai')).toHaveCount(0);
 await expect(page.locator('body')).toHaveCSS('background-color','rgb(13, 13, 13)');
 await expect(page.locator('.sidebar')).toHaveCSS('background-color','rgb(18, 18, 18)');
 await page.locator('#theme-toggle').click();
 await expect(period).toHaveCSS('background-image','none');
 await expect(period).toHaveCSS('color','rgb(32, 99, 75)');
 await page.locator('#theme-toggle').click();
 await expect(period).toHaveCSS('background-image','none');
 expect(errors).toEqual([]);
});
test('new chats get concise generated titles without changing messages',async({page})=>{
 const requests=[];let titles=0;
 const errors=await setup(page,async(route,headers)=>{requests.push(route.request().postDataJSON());return reply(route,headers);},async(route,headers)=>{titles++;return route.fulfill({json:{response:'Python Loop Basics'},headers});});
 const question='Can you explain how for loops work in Python with examples please?';
 await page.locator('#message-input').fill(question);await page.locator('#send-button').click();
 await expect(page.locator('.message.assistant .message-content')).toHaveText('Hello ECHO!');
 await expect(page.locator('#current-title')).toHaveText('Python Loop Basics');
 await expect(page.locator('.chat-entry')).toContainText('Python Loop Basics');
 await expect(page.locator('.message.user .message-content')).toHaveText(question);
 expect(requests).toHaveLength(1);expect(titles).toBe(1);
 await page.reload();await page.locator('.chat-entry').click();
 await expect(page.locator('#current-title')).toHaveText('Python Loop Basics');expect(errors).toEqual([]);
});
test('manual rename wins over late title; temporary chat does not request naming',async({page})=>{
 let release,started=0;const pending=new Promise(r=>{release=r;});
 const errors=await setup(page,reply,async(route,headers)=>{started++;await pending;try{await route.fulfill({json:{response:'Late Generated Title'},headers});}catch{}});
 await page.locator('#message-input').fill('Can you explain recursion?');await page.locator('#send-button').click();
 await expect(page.locator('.message.assistant .message-content')).toHaveText('Hello ECHO!');await expect.poll(()=>started).toBe(1);
 await page.getByRole('button',{name:'Manage Recursion'}).click();await page.getByRole('button',{name:'Rename conversation'}).click();
 await page.locator('#studio-edit-value').fill('My own title');await page.getByRole('button',{name:'Save name'}).click();release();
 await expect(page.locator('#current-title')).toHaveText('My own title');
 await page.locator('#sidebar-workspace-trigger').click();await page.locator('#temporary-chat').click();await page.locator('#message-input').fill('A temporary conversation');await page.locator('#send-button').click();
 await expect(page.locator('.message.assistant .message-content')).toHaveText('Hello ECHO!');
 expect(started).toBe(1);expect(errors).toEqual([]);
});

test('recent chats come before footer tools; workspace disclosure is compact',async({page})=>{
 const errors=await setup(page,reply);
 const order=await page.evaluate(()=>['new-chat','search-chats','chat-history','open-settings','sidebar-workspace-trigger'].map(id=>document.getElementById(id).getBoundingClientRect().top));
 expect(order).toEqual([...order].sort((a,b)=>a-b));
 await expect(page.locator('#sidebar-workspace-tools')).toBeHidden();
 await page.locator('#sidebar-workspace-trigger').click();await expect(page.locator('#sidebar-workspace-tools')).toBeVisible();
 await expect(page.locator('#temporary-chat')).toBeVisible();
 await page.locator('#sidebar-workspace-trigger').click();await expect(page.locator('#sidebar-workspace-tools')).toBeHidden();
 expect(errors).toEqual([]);
});
test('conversation search finds words, highlights and navigates without changing chat content',async({page})=>{
 const errors=await setup(page,async(route,headers)=>route.fulfill({json:{response:'First **Echo** match. Another echo match.\n\n'+'Filler paragraph. '.repeat(160)+'\n\nLast ECHO match.'},headers}));
 await expect(page.locator('#chat-search-trigger')).toBeHidden();
 await page.locator('#message-input').fill('Explain Echo please');await page.locator('#send-button').click();
 await expect(page.locator('.message.assistant .message-content')).toContainText('Last ECHO match.');
 await page.locator('#chat-search-trigger').click();
 await page.locator('#chat-search-input').fill('echo');
 await expect(page.locator('#chat-search-count')).toHaveText('4 / 4');
 await expect(page.locator('mark.echo-search-mark')).toHaveCount(4);
 await expect(page.locator('mark.is-current')).toHaveText('ECHO');
 await page.locator('#chat-search-prev').click();
 await expect(page.locator('#chat-search-count')).toHaveText('3 / 4');
 await expect(page.locator('mark.is-current')).toHaveText('echo');
 await page.locator('#chat-search-input').fill('first echo match');
 await expect(page.locator('#chat-search-count')).toHaveText('1 / 1');
 await expect(page.locator('strong mark')).toHaveText('Echo');
 await page.locator('#chat-search-input').fill('not-present');
 await expect(page.locator('#chat-search-count')).toHaveText('No matches');
 await expect(page.locator('#chat-search-next')).toBeDisabled();
 await page.locator('#chat-search-input').fill('echo');
 await page.locator('#chat-search-close').click();
 await expect(page.locator('mark.echo-search-mark')).toHaveCount(0);
 await expect(page.locator('.message.user .message-content')).toHaveText('Explain Echo please');
 await page.keyboard.press('Control+f');await expect(page.locator('#chat-search-bar')).toBeVisible();
 await page.locator('#chat-search-input').fill('echo');await page.locator('#new-chat').click();
 await expect(page.locator('#chat-search-bar')).toBeHidden();
 await expect(page.locator('#chat-search-trigger')).toBeHidden();expect(errors).toEqual([]);
});

test('Motion Studio creates actual video automatically and repairs malformed output',async({page})=>{
 test.setTimeout(90000);
 let calls=0;const errors=await setup(page,async(route,headers)=>{
   calls++;const data=route.request().postDataJSON();
   expect(data.instructions).toContain('ECHO_VIDEO_TASK_V1');expect(data.mode).toBe('balanced');
   return route.fulfill({json:{response:calls===1?'Incomplete JSON: {':'TITLE | Launch Film\nSCENE | A better workflow | Make it simple. | title | INTRO\nSCENE | Start today | Ideas in motion. | outro | FINISH'},headers});
 });
 await page.locator('#attachment-menu-trigger').click();await page.locator('#create-video').click();
 await expect(page.locator('#video-studio')).toBeVisible();
 await page.locator('#video-prompt').fill('A short animated product introduction');
 await page.locator('#video-duration').selectOption('6');await page.locator('#video-resolution').selectOption('720p');
 await page.locator('#video-fps').selectOption('24');
 await page.locator('#video-generate').click();
 await expect(page.locator('#video-download')).toBeVisible({timeout:65000});
 await expect(page.locator('#video-result')).toBeVisible();
 const meta=await page.locator('#video-result').evaluate(async el=>{if(el.readyState<1)await new Promise((resolve,reject)=>{el.addEventListener('loadedmetadata',resolve,{once:true});el.addEventListener('error',()=>reject(Error('Video decode failed')),{once:true});});return {width:el.videoWidth,height:el.videoHeight,duration:el.duration};});
 expect(meta.width).toBe(1280);expect(meta.height).toBe(720);expect(meta.duration).toBeCloseTo(6,0);
 expect(calls).toBe(2);
 await page.locator('.video-edit-details summary').click();await expect(page.locator('.video-scene')).toHaveCount(2);
 await page.locator('.video-scene input').first().fill('A clearer workflow');
 await expect(page.locator('#video-download')).toBeHidden();
 await page.locator('#video-close').click();await expect(page.locator('#video-studio')).toBeHidden();expect(errors).toEqual([]);
});

test('video network failure recovers automatically and shows elapsed and estimate',async({page})=>{
 test.setTimeout(90000);let calls=0;
 const errors=await setup(page,async(route,headers)=>{
   calls++;
   if(calls===1)return route.abort('failed');
   await new Promise(r=>setTimeout(r,700));
   return route.fulfill({json:{response:'TITLE | Recovered Film\nSCENE | Begin | A fresh start | title | INTRO\nSCENE | Finish | Keep moving | wave | END'},headers});
 });
 await page.locator('#attachment-menu-trigger').click();await page.locator('#create-video').click();
 await page.locator('#video-prompt').fill('Animated introduction');await page.locator('#video-duration').selectOption('6');
 await page.locator('#video-resolution').selectOption('720p');await page.locator('#video-fps').selectOption('24');
 await page.locator('#video-generate').click();
 await expect(page.locator('#video-job')).toBeVisible();
 await expect(page.locator('#video-elapsed')).toContainText('Elapsed');
 await expect(page.locator('#video-eta')).not.toBeEmpty();
 await expect(page.locator('#video-phase')).toHaveText('Recovering connection',{timeout:8000});
 await expect(page.locator('#video-download')).toBeVisible({timeout:65000});
 expect(calls).toBe(2);await expect(page.locator('#video-job')).toBeHidden();
 await expect(page.locator('#video-status')).toContainText('created in');expect(errors).toEqual([]);
});
test('video quota errors are not retried and brief stays editable',async({page})=>{
 let calls=0;const errors=await setup(page,async(route,headers)=>{calls++;return route.fulfill({status:429,json:{error:'Shared daily free AI allowance reached.'},headers});});
 await page.locator('#attachment-menu-trigger').click();await page.locator('#create-video').click();
 await page.locator('#video-prompt').fill('Retain this brief');await page.locator('#video-generate').click();
 await expect(page.locator('#video-status')).toContainText('Shared daily free AI allowance');
 await expect(page.locator('#video-generate')).toBeEnabled();await expect(page.locator('#video-prompt')).toHaveValue('Retain this brief');
 expect(calls).toBe(1);expect(errors).toEqual([]);
});
