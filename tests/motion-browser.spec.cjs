const {test,expect}=require('@playwright/test');
const base='http://127.0.0.1:8765/';
async function setup(page,handler,titleHandler=null,vision=false){
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',async route=>{
  const url=new URL(route.request().url());
  if(url.hostname==='127.0.0.1')return route.continue();
  const headers={'access-control-allow-origin':'*','access-control-allow-headers':'content-type','access-control-allow-methods':'GET,POST,OPTIONS'};
  if(url.pathname==='/api/health')return route.fulfill({json:{ready:true,vision,developerVision:vision},headers});
  if(url.pathname==='/api/chat'||url.pathname==='/api/advanced-chat'){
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
 await page.getByRole('option',{name:/Vazel 1 Flash/}).click();
 await expect(page.locator('#model-trigger')).toContainText('Vazel 1 Flash');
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
 await expect(trigger).toContainText('Vazel 1 Flash');
 await expect(trigger).toHaveAttribute('aria-expanded','false');
 await trigger.click();await page.keyboard.press('Escape');
 await expect(trigger).toHaveAttribute('aria-expanded','false');
 await page.reload();await expect(trigger).toContainText('Vazel 1 Flash');expect(errors).toEqual([]);
});
test('temporary transport failure recovers with no duplicate user messages',async({page})=>{
 test.setTimeout(40000);let count=0;const modes=[];
 const errors=await setup(page,async(route,headers)=>{count++;modes.push(route.request().postDataJSON().mode);if(count<=2)return route.abort('failed');return reply(route,headers);});
 await page.locator('#model-trigger').click();await page.getByRole('option',{name:/Vazel 1 Flash/}).click();
 await page.locator('#message-input').fill('Recover this message');await page.locator('#send-button').click();
 await expect(page.locator('.recovery-progress')).toContainText('Reconnecting',{timeout:8000});
 await expect(page.locator('.message.assistant .message-content')).toHaveText('Hello ECHO!',{timeout:22000});
 await expect(page.locator('.message.user')).toHaveCount(1);
 await expect(page.locator('.reply-mode')).toContainText('Vazel 1 · fallback');
 expect(modes).toEqual(['quick','quick','balanced']);expect(errors).toEqual([]);
});
test('mobile model popover fits viewport',async({page})=>{
 await page.setViewportSize({width:390,height:844});await setup(page,reply);await page.locator('#model-trigger').click();
 await expect(page.locator('#model-options')).toBeVisible();await page.waitForTimeout(300);
 const b=await page.locator('#model-options').boundingBox();expect(b.x).toBeGreaterThanOrEqual(0);expect(b.x+b.width).toBeLessThanOrEqual(390);
 await page.getByRole('option',{name:/Vazel 1 Flash/}).click();await expect(page.locator('#model-trigger')).toContainText('Vazel 1 Flash');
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
 await expect(page.locator('#menu-focus')).toBeEnabled();
 await page.locator('#menu-focus').click();await expect(page.locator('#file-workspace')).toBeVisible();await expect(page.locator('#workspace-empty')).toBeVisible();
 await page.locator('#workspace-minimize').click();await page.locator('#attachment-menu-trigger').click();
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


const filmPlan={title:'Launch Film',scenes:[{headline:'A better workflow',body:'Make it simple.',label:'INTRO',layout:'title',motion:'rise',accent:'#8ed6bb'},{headline:'Start today',body:'Ideas in motion.',label:'END',layout:'wave',motion:'slide',accent:'#8ed6bb'}]};
async function chooseVideo(page){await page.locator('#attachment-menu-trigger').click();await page.locator('#menu-video').click();}
test('video mode lives in chat and outputs playable video',async({page})=>{
 test.setTimeout(90000);let calls=0;
 const errors=await setup(page,async(route,headers)=>{calls++;const data=route.request().postDataJSON();expect(data.task).toBe('video-composition');expect(data.videoOptions).toMatchObject({duration:6,ratio:'16:9',resolution:'720p',fps:24});return route.fulfill({json:{videoPlan:true,response:filmPlan},headers});});
 await chooseVideo(page);await expect(page.locator('#message-input')).toHaveAttribute('placeholder','Describe the video you want to create…');await expect(page.locator('#video-mode-note')).toHaveCount(0);
 await expect(page.locator('#video-studio')).toHaveCount(0);await expect(page.locator('#model-options [data-model="video"]')).toHaveCount(0);
 await page.locator('#message-input').fill('A 6 second animated product introduction, 24 fps');await page.locator('#send-button').click();
 await expect(page.locator('.video-activity')).toBeVisible();await expect(page.locator('.video-activity')).not.toHaveAttribute('open','');
 await page.locator('.video-activity-summary').click();await expect(page.locator('.video-activity-log')).toBeVisible();
 await expect(page.locator('.chat-video-player')).toBeVisible({timeout:65000});
 const meta=await page.locator('.chat-video-player').evaluate(async el=>{if(el.readyState<1)await new Promise((resolve,reject)=>{el.addEventListener('loadedmetadata',resolve,{once:true});el.addEventListener('error',()=>reject(Error('Video decode failed')),{once:true});});return {width:el.videoWidth,height:el.videoHeight,duration:el.duration};});
 expect(meta.width).toBe(1280);expect(meta.height).toBe(720);expect(meta.duration).toBeCloseTo(6,0);expect(calls).toBe(1);
 await expect(page.getByRole('button',{name:'HyperFrames source'})).toBeVisible();expect(errors).toEqual([]);
});
test('video request defaults, network recovery and quota handling',async({page})=>{
 test.setTimeout(90000);let calls=0;const errors=await setup(page,async(route,headers)=>{
   calls++;const data=route.request().postDataJSON();expect(data.videoOptions).toMatchObject({duration:10,ratio:'16:9',resolution:'720p',fps:30});
   if(calls===1)return route.abort('failed');
   return route.fulfill({status:429,json:{error:'Shared daily free AI allowance reached.'},headers});
 });
 await chooseVideo(page);await page.locator('#message-input').fill('Animated introduction');await page.locator('#send-button').click();
 await expect(page.locator('.video-activity-label')).toHaveText('Recovering AI connection',{timeout:8000});
 await expect(page.locator('.message.assistant .message-content')).toContainText('Shared daily free AI allowance',{timeout:10000});
 expect(calls).toBe(2);await expect(page.locator('.message.user .message-content')).toHaveText('Animated introduction');expect(errors).toEqual([]);
});

test('hero replays on hover and sidebar mark only moves on interaction',async({page})=>{
 const errors=await setup(page,reply);
 const hero=page.locator('#hero-logo'),brand=page.locator('#brand-logo');
 await expect(hero.locator('i').first()).toHaveCSS('animation-name','echo-resonate');
 await expect(brand.locator('i').first()).toHaveCSS('animation-name','none');
 await page.waitForTimeout(4200);
 expect(await hero.locator('i').first().evaluate(el=>el.getAnimations().length)).toBe(0);
 await hero.hover();await expect(hero.locator('i').first()).toHaveCSS('animation-name','echo-logo-replay');
 await brand.hover();await expect(brand.locator('i').first()).toHaveCSS('animation-name','echo-logo-replay');
 await expect(hero.locator('i').first()).toHaveCSS('animation-name','none');
 await page.locator('#message-input').hover();await expect(brand.locator('i').first()).toHaveCSS('animation-name','none');
 await brand.focus();await page.keyboard.press('Enter');await expect(brand.locator('i').first()).toHaveCSS('animation-name','echo-logo-tap');
 await page.emulateMedia({reducedMotion:'reduce'});await expect(brand.locator('i').first()).toHaveCSS('animation-name','none');
 expect(errors).toEqual([]);
});
test('motion film renders continuous movement and a connected shot transition',async({page})=>{
 await setup(page,reply);
 const result=await page.evaluate(()=>{
   const E=window.EchoVideo,p=E.validate({title:'Motion',scenes:[{headline:'Your conversations',body:'Make ideas flow',layout:'split',label:'Intro'},{headline:'Organize documents',body:'A clear workspace',layout:'diagram',label:'Next'},{headline:'Create video',body:'Make it move',layout:'outro',label:'End'}]},{ratio:'16:9',duration:10,style:'editorial',resolution:'720p',fps:30});
   const canvas=document.createElement('canvas');canvas.width=1280;canvas.height=720;const ctx=canvas.getContext('2d');
   const shots=E.shotPlan(p);const frames=[1.3,2.2,shots[1].start,shots[1].start+.2,shots[1].start+.8].map(time=>{E.render(ctx,p,time);return canvas.toDataURL();});
   return {unique:new Set(frames).size,kinds:shots.map(s=>s.kind),duration:shots.at(-1).end};
 });
 expect(result.unique).toBe(5);expect(result.kinds).toEqual(['conversation','documents','frames']);expect(result.duration).toBe(10);
});

test('advanced model effort persists and developer uses its own endpoint',async({page})=>{
 const requests=[];const errors=await setup(page,async(route,headers)=>{
   const data=route.request().postDataJSON();requests.push({path:new URL(route.request().url()).pathname,data});
   const body=data.mode==='advanced'?'data: {"type":"response.reasoning_text.delta","delta":"private reasoning"}\n\ndata: {"type":"response.output_text.delta","delta":"Advanced answer"}\n\ndata: {"type":"response.completed"}\n\n':'data: {"choices":[{"delta":{"reasoning_content":"private reasoning"}}]}\n\ndata: {"choices":[{"delta":{"content":"Developer answer"}}]}\n\ndata: [DONE]\n\n';
   return route.fulfill({headers,contentType:'text/event-stream',body});
 });
 await page.locator('#model-trigger').click();await page.getByRole('option',{name:/Vazel 1 Pro/}).click();
 await expect(page.locator('#reasoning-control')).toBeVisible();await page.locator('#reasoning-effort').selectOption('high');
 await page.locator('#message-input').fill('Explain an engineering concept');await page.locator('#send-button').click();
 await expect(page.locator('.message.assistant .message-content')).toHaveText('Advanced answer');
 expect(requests[0].path).toBe('/api/advanced-chat');expect(requests[0].data.reasoningEffort).toBe('high');
 await expect(page.locator('#model-trigger')).toBeEnabled();await page.reload();await expect(page.locator('#reasoning-effort')).toHaveValue('high');
 await page.locator('#model-trigger').click();await page.getByRole('option',{name:/Vazel 1 Code/}).click();
 await expect(page.locator('#reasoning-control')).toBeHidden();
 await page.locator('#message-input').fill('Explain a C++ class');await page.locator('#send-button').click();
 await expect(page.locator('.message.assistant .message-content')).toHaveText('Developer answer');expect(requests.at(-1).data.mode).toBe('developer');expect(requests.at(-1).path).toBe('/api/advanced-chat');expect(errors).toEqual([]);
});

test('Developer analyzes an uploaded image through its own vision route',async({page})=>{
 const requests=[];const errors=await setup(page,async(route,headers)=>{
   requests.push({path:new URL(route.request().url()).pathname,data:route.request().postDataJSON()});
   return route.fulfill({json:{response:'Image analyzed with Developer'},headers});
 },null,true);
 await expect(page.locator('#vision-state')).toContainText('Image vision enabled');
 await page.locator('#model-trigger').click();await page.getByRole('option',{name:/Vazel 1 Code/}).click();
 const png=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=120;c.height=80;const ctx=c.getContext('2d');ctx.fillStyle='#48a080';ctx.fillRect(0,0,120,80);return c.toDataURL('image/png').split(',')[1]});
 await page.locator('#file-input').setInputFiles({name:'sample.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});
 await page.locator('#message-input').fill('Describe this image');
 await expect(page.locator('#send-button')).toBeEnabled({timeout:15000});
 await page.locator('#send-button').click();
 await expect(page.locator('.message.assistant .message-content')).toContainText('Image analyzed with Developer',{timeout:15000});
 expect(requests[0].path).toBe('/api/advanced-chat');expect(requests[0].data.mode).toBe('developer');expect(requests[0].data.image).toMatch(/^data:image\/jpeg;base64,/);expect(errors).toEqual([]);
});

test('Lens and Focus opens empty and accepts attachments directly inside the workspace',async({page})=>{
 const errors=await setup(page,reply);
 await page.locator('#attachment-menu-trigger').click();
 await page.locator('#menu-focus').click();
 await expect(page.locator('#workspace-empty')).toBeVisible();
 await expect(page.locator('#workspace-content')).toBeHidden();
 const chooser=page.waitForEvent('filechooser');
 await page.locator('#workspace-empty-attach').click();
 await (await chooser).setFiles({name:'focus-test.txt',mimeType:'text/plain',buffer:Buffer.from('Read this selected passage.')});
 await expect(page.locator('#workspace-empty')).toBeHidden();
 await expect(page.locator('#workspace-content')).toBeVisible();
 await expect(page.locator('#lens-text')).toHaveValue('Read this selected passage.');
 await page.locator('#lens-text').evaluate(el=>{el.focus();el.setSelectionRange(0,9);});
 await page.locator('#lens-use-text').click();
 await page.locator('#focus-preview').click();
 await expect(page.locator('#source-text')).toContainText('Read this');
 await expect(page.locator('#source-text')).not.toContainText('selected passage');
 await page.getByRole('button',{name:'Close source'}).click();
 await page.locator('#workspace-minimize').click();
 await expect(page.locator('#file-workspace')).toBeHidden();
 await expect(page.locator('#workspace-count')).toHaveText('1 file attached');
 expect(errors).toEqual([]);
});

test('Vazel picker and creative tools are separate, and Home preserves a conversation',async({page})=>{await setup(page,reply);await page.locator('#model-trigger').click();await expect(page.locator('#model-options [data-model]')).toHaveCount(4);await expect(page.locator('#model-options')).not.toContainText(/Qwen|GPT-OSS|Llama|Gemma/i);await page.keyboard.press('Escape');await page.locator('#attachment-menu-trigger').click();await expect(page.locator('#menu-image')).toBeDisabled();await expect(page.locator('#menu-image')).toHaveAttribute('data-unavailable','true');await expect(page.locator('#menu-image')).toHaveAttribute('data-access-locked','true');await page.keyboard.press('Escape');await expect(page.locator('#creative-mode')).toBeHidden();await page.locator('#home-nav').click();await expect(page.locator('#welcome')).toBeVisible();});

test('optional account rollout verifies Google sign-in without restricting guest chat',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 let voiceCalls=0,consentPrompts=0;
 page.on('dialog',async dialog=>{consentPrompts++;await dialog.accept();});
 await page.addInitScript(()=>{Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{getUserMedia:async()=>({getTracks:()=>[{stop(){}}]})}});window.MediaRecorder=class {static isTypeSupported(){return true;}constructor(){this.state='inactive';this.mimeType='audio/webm';}start(){this.state='recording';}stop(){this.state='inactive';this.ondataavailable?.({data:new Blob([new Uint8Array(128)],{type:'audio/webm'})});this.onstop?.();}};});
 const headers={'access-control-allow-origin':'*','access-control-allow-headers':'content-type,authorization','access-control-allow-methods':'GET,POST,OPTIONS'};
 await page.route('**/*',async route=>{
  const url=new URL(route.request().url());if(url.hostname==='127.0.0.1')return route.continue();
  if(url.hostname==='www.gstatic.com'&&url.pathname.endsWith('/firebase-app.js'))return route.fulfill({contentType:'application/javascript',headers,body:'export const initializeApp=cfg=>cfg;'});
  if(url.hostname==='www.gstatic.com'&&url.pathname.endsWith('/firebase-auth.js'))return route.fulfill({contentType:'application/javascript',headers,body:"export const browserSessionPersistence={},browserPopupRedirectResolver={};export const initializeAuth=()=>({currentUser:null,authStateReady:async()=>{}});export const onAuthStateChanged=()=>{};export class GoogleAuthProvider{};export const signInWithPopup=async()=>({user:{uid:'test-user',displayName:'Test Person',email:'test@example.invalid'}});export const getIdToken=async()=>'mock-firebase-token';export const signOut=async()=>{};export const deleteUser=async()=>{};"});
  if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers});
  if(url.pathname==='/api/health')return route.fulfill({json:{ready:true,accountSetupReady:true,visitorsNeedLogin:false,imageGeneration:false},headers});
  if(url.pathname==='/api/account'){expect(route.request().headers().authorization).toBe('Bearer mock-firebase-token');return route.fulfill({json:{verified:true},headers});}
  if(url.pathname==='/api/backup'){expect(route.request().postDataJSON().action).toBe('prepare-delete');return route.fulfill({json:{ok:true},headers});}
  if(url.pathname==='/api/transcribe'){voiceCalls++;if(voiceCalls===1)return route.abort();return route.fulfill({json:{text:'Voice test'},headers});}
  return route.abort();
 });
 await page.goto(base);await expect(page.locator('#echo-account')).toHaveText('Sign in');
 await page.locator('#echo-account').click();await expect(page.locator('#echo-google')).toBeEnabled();await expect(page.locator('#echo-google svg')).toBeVisible();await expect(page.locator('#echo-auth-dialog .source-footer')).toHaveCSS('justify-content','center');await page.locator('#echo-google').click();
 await expect(page.locator('#echo-account')).toBeHidden();await expect(page.locator('#echo-profile-nav')).toBeVisible();await expect(page.locator('#echo-auth-dialog')).toBeHidden();
 await page.locator('#model-trigger').click();await page.keyboard.press('Escape');
 await page.locator('#attachment-menu-trigger').click();await expect(page.locator('#menu-image')).toBeDisabled();await expect(page.locator('#menu-image')).toHaveAttribute('data-unavailable','true');await expect(page.locator('#menu-image')).toHaveAttribute('data-access-locked','true');await expect(page.locator('#menu-image')).toHaveAttribute('title','Image generation is not available yet.');await expect(page.locator('#menu-video')).toBeEnabled();await page.keyboard.press('Escape');
 await page.locator('#model-select').evaluate(el=>{el.value='image';el.dispatchEvent(new Event('change',{bubbles:true}));});await expect(page.locator('#creative-mode')).toBeHidden();
 await page.locator('#voice-input').click();await expect(page.locator('#voice-state')).toHaveText('Listening…');await expect(page.locator('#voice-detail')).toContainText('60 seconds');await page.locator('#voice-input').click();await expect(page.locator('#voice-retry')).toBeVisible();await page.locator('#voice-retry').click();await expect(page.locator('#message-input')).toHaveValue('Voice test');await expect(page.locator('#voice-status')).toBeHidden();
 await page.locator('#voice-input').click();await expect(page.locator('#voice-state')).toHaveText('Listening…');await page.locator('#voice-input').click();await expect(page.locator('#message-input')).toHaveValue('Voice test Voice test');expect(consentPrompts).toBe(1);expect(voiceCalls).toBe(3);
 await page.locator('#open-settings').click();await expect(page.locator('#cloud-voice-consent')).toBeChecked();await page.locator('#cloud-voice-consent').uncheck();await page.locator('#save-settings').click();expect(await page.evaluate(()=>localStorage.getItem('echo.account.voice-consent.v1:test-user'))).toBeNull();
 await page.locator('#echo-profile-nav').click();await expect(page.locator('#echo-auth-status')).toContainText('verified by ECHO');await expect(page.locator('#echo-profile-email')).toHaveValue('test@example.invalid');
 await page.locator('#echo-profile-name').fill('Test display name');await page.locator('#echo-profile-age').fill('20');await page.locator('#echo-profile-save').click();await expect(page.locator('#echo-side-name')).toHaveText('Test display name');
 await page.locator('#echo-delete-account').click();await expect(page.locator('#echo-delete-final')).toBeDisabled();await page.locator('#echo-delete-word').fill('delete');await expect(page.locator('#echo-delete-final')).toBeDisabled();await page.locator('#echo-delete-word').fill('DELETE');await expect(page.locator('#echo-delete-final')).toBeEnabled();await page.locator('#echo-delete-final').click();await expect(page.locator('#echo-auth-status')).toContainText('account deleted');await expect(page.locator('#echo-profile-nav')).toBeHidden();await expect(page.locator('#echo-account')).toBeVisible();expect(await page.evaluate(()=>localStorage.getItem('echo.account.profile.v1:test-user'))).toBeNull();expect(errors).toEqual([]);
});

test('ECHO Studio retains versions, opens Canvas, and archives/restores conversations',async({page})=>{let turn=0;const errors=await setup(page,(route,headers)=>route.fulfill({json:{response:'Version '+(++turn)},headers}));await page.locator('#message-input').fill('Workspace version test');await page.locator('#send-button').click();await expect(page.locator('.message.assistant .message-content')).toHaveText('Version 1');await page.getByRole('button',{name:'Regenerate',exact:true}).click();await expect(page.locator('.message.assistant .message-content')).toHaveText('Version 2');await expect(page.locator('.plus-version-label')).toHaveText('2 / 2');await page.getByRole('button',{name:'‹',exact:true}).click();await expect(page.locator('.message.assistant .message-content')).toHaveText('Version 1');await page.getByRole('button',{name:'Canvas',exact:true}).click();await expect(page.locator('#plus-canvas-input')).toHaveValue('Version 1');await page.locator('#plus-canvas-mode').selectOption('chart');await page.locator('#plus-canvas-input').fill('A,5\nB,2');await expect(page.locator('.plus-chart-row')).toHaveCount(2);await page.locator('#plus-canvas-close').click();await page.locator('.chat-entry-row .entry-delete').first().click();await page.getByRole('button',{name:'Archive conversation',exact:true}).click();await expect(page.locator('.chat-entry')).toHaveCount(0);await page.locator('#sidebar-workspace-trigger').click();await page.locator('#plus-workspace').click();await page.getByRole('button',{name:'Archive & trash',exact:true}).click();await page.getByRole('button',{name:'Restore',exact:true}).click();await page.getByRole('button',{name:'Close ECHO Studio'}).click();await expect(page.locator('.chat-entry')).toHaveCount(1);expect(errors).toEqual([]);});

test('Canvas signed data charts and selected-message sharing are functional',async({page})=>{const errors=await setup(page,reply);await page.locator('#message-input').fill('Share this example');await page.locator('#send-button').click();await expect(page.locator('.message.assistant .message-content')).toHaveText('Hello ECHO!');await page.getByRole('button',{name:'Canvas',exact:true}).click();await page.locator('#plus-canvas-mode').selectOption('line');await page.locator('#plus-canvas-input').fill('A,-4\nB,8');await expect(page.locator('#plus-canvas-preview svg')).toBeVisible();await expect(page.locator('#plus-canvas-svg')).toBeVisible();await page.locator('#plus-canvas-mode').selectOption('diagram');await page.locator('#plus-canvas-input').fill('Start -> Finish');await expect(page.locator('#plus-canvas-preview svg')).toHaveAttribute('aria-label','Directed connection diagram');await page.locator('#plus-canvas-close').click();await page.locator('#open-settings').click();await page.locator('#export-chat').click();await page.getByRole('button',{name:'Create share link',exact:true}).click();const create=page.getByRole('button',{name:'Copy selected share link'});await expect(create).toBeDisabled();await page.locator('#plus-body input[type=checkbox]').first().check();await expect(create).toBeEnabled();expect(errors).toEqual([]);});

test('dedicated mind map and UML previews render, and local history deletion requires DELETE',async({page})=>{const errors=await setup(page,reply);await page.locator('#message-input').fill('Creative data test');await page.locator('#send-button').click();await expect(page.locator('.message.assistant .message-content')).toHaveText('Hello ECHO!');await page.getByRole('button',{name:'Canvas',exact:true}).click();await page.locator('#plus-canvas-mode').selectOption('mindmap');await page.locator('#plus-canvas-input').fill('Topic\n  Idea\n    Detail\n  Another');await expect(page.locator('#plus-canvas-preview svg')).toHaveAttribute('aria-label','Mind map');await page.locator('#plus-canvas-mode').selectOption('uml');await page.locator('#plus-canvas-input').fill(JSON.stringify({classes:[{name:'Book',attributes:['- title: string'],methods:['+ getTitle()']}],relations:[]}));await expect(page.locator('#plus-canvas-preview svg')).toHaveAttribute('aria-label','UML class diagram');await page.locator('#plus-canvas-close').click();await page.locator('#sidebar-workspace-trigger').click();await page.locator('#plus-workspace').click();await page.getByRole('button',{name:'Export & privacy',exact:true}).click();const erase=page.getByRole('button',{name:'Delete all local conversations',exact:true});await expect(erase).toBeDisabled();await page.getByText('Type DELETE to remove all local conversations',{exact:true}).locator('..').locator('input').fill('DELETE');await expect(erase).toBeEnabled();await erase.click();await page.getByRole('button',{name:'Close ECHO Studio'}).click();await expect(page.locator('.chat-entry')).toHaveCount(0);expect(await page.evaluate(()=>localStorage.getItem('echo-chat-v2'))).toBeNull();expect(errors).toEqual([]);});

test('account-scoped local workspace separates guest and two Google accounts',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{const seed=(id,title)=>JSON.stringify([{id,title,updated:123, messages:[{role:'user',content:title+' private text'}]}]);localStorage.setItem('echo-chat-v2',seed('guest','Legacy guest'));localStorage.setItem('echo-chat-v2:account:alice',seed('a','Alice conversation'));localStorage.setItem('echo-chat-v2:account:bob',seed('b','Bob conversation'));localStorage.setItem('echo-prefs-v2:account:alice',JSON.stringify({instructions:'Alice preference'}));localStorage.setItem('echo-prefs-v2:account:bob',JSON.stringify({instructions:'Bob preference'}));});
 const headers={'access-control-allow-origin':'*','access-control-allow-headers':'content-type,authorization','access-control-allow-methods':'GET,POST,OPTIONS'};
 await page.route('**/*',async route=>{const url=new URL(route.request().url());if(url.hostname==='127.0.0.1')return route.continue();if(url.hostname==='www.gstatic.com'&&url.pathname.endsWith('/firebase-app.js'))return route.fulfill({contentType:'application/javascript',headers,body:'export const initializeApp=cfg=>cfg;'});if(url.hostname==='www.gstatic.com'&&url.pathname.endsWith('/firebase-auth.js'))return route.fulfill({contentType:'application/javascript',headers,body:"let count=0;export const browserSessionPersistence={},browserPopupRedirectResolver={};export const initializeAuth=()=>({currentUser:null,authStateReady:async()=>{}});export const onAuthStateChanged=()=>{};export class GoogleAuthProvider{};export const signInWithPopup=async()=>({user:{uid:++count===1?'alice':'bob',displayName:'Test Person',email:'test@example.invalid'}});export const getIdToken=async()=>'mock-firebase-token';export const signOut=async()=>{};export const deleteUser=async()=>{};"});if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers});if(url.pathname==='/api/health')return route.fulfill({json:{ready:true,accountSetupReady:true,visitorsNeedLogin:false,imageGeneration:false},headers});if(url.pathname==='/api/account')return route.fulfill({json:{verified:true},headers});if(url.pathname==='/api/backup'){expect(route.request().postDataJSON().action).toBe('prepare-delete');return route.fulfill({json:{ok:true},headers});}return route.abort();});
 await page.goto(base);await expect(page.locator('.chat-entry')).toContainText('Legacy guest');
 const login=async()=>{await page.locator('#echo-account').click();await expect(page.locator('#echo-google')).toBeEnabled();await page.locator('#echo-google').click();await expect(page.locator('#echo-auth-dialog')).toBeHidden();};
 await login();await expect(page.locator('.chat-entry')).toHaveCount(1);await expect(page.locator('.chat-entry')).toContainText('Alice conversation');await page.locator('.chat-entry').click();await expect(page.locator('.message.user .message-content')).toContainText('Alice conversation private text');await page.locator('#echo-profile-nav').click();await page.locator('#echo-signout').click();await expect(page.locator('.chat-entry')).toContainText('Legacy guest');await expect(page.locator('.message.user')).toHaveCount(0);
 await login();await expect(page.locator('.chat-entry')).toHaveCount(1);await expect(page.locator('.chat-entry')).toContainText('Bob conversation');await page.locator('#echo-profile-nav').click();await page.locator('#echo-delete-account').click();await page.locator('#echo-delete-word').fill('DELETE');await page.locator('#echo-delete-final').click();await expect(page.locator('#echo-auth-status')).toContainText('account deleted');expect(await page.evaluate(()=>localStorage.getItem('echo-chat-v2:account:bob'))).toBeNull();expect(await page.evaluate(()=>localStorage.getItem('echo-chat-v2:account:alice'))).not.toBeNull();await expect(page.locator('.chat-entry')).toContainText('Legacy guest');expect(errors).toEqual([]);
});

test('encrypted file backup restores a guest conversation without cloud service',async({page})=>{const errors=await setup(page,reply);page.on('dialog',async dialog=>dialog.accept());const text=await page.evaluate(async()=>window.EchoBackup.exportFile({v:1,profile:null,chats:[{title:'Restored offline conversation',folder:'active',messages:[{role:'user',content:'Portable conversation test'}]}]},'test-only-long-passphrase',null));expect(text).not.toContain('Portable conversation test');await page.locator('#sidebar-workspace-trigger').click();await page.locator('#plus-workspace').click();await page.getByRole('button',{name:'Cloud backup',exact:true}).click();await page.getByLabel('Encrypted ECHO backup file').setInputFiles({name:'test.echo',mimeType:'application/json',buffer:Buffer.from(text)});await page.getByLabel('File backup passphrase').fill('test-only-long-passphrase');await page.getByRole('button',{name:'Restore encrypted file',exact:true}).click();await expect(page.getByText('Encrypted file restored.',{exact:true})).toBeVisible();await page.getByRole('button',{name:'Close ECHO Studio'}).click();await expect(page.locator('.chat-entry')).toContainText('Restored offline conversation');await page.locator('.chat-entry').click();await expect(page.locator('.message.user .message-content')).toContainText('Portable conversation test');expect(errors).toEqual([]);});

test('Deep Research plans, fetches references and renders only supplied citation links',async({page})=>{const errors=[];page.on('pageerror',e=>errors.push(e.message));let tasks=[],releaseReport,referenceOnly=false,failReport=false;const reportGate=new Promise(resolve=>{releaseReport=resolve;});const headers={'access-control-allow-origin':'*','access-control-allow-headers':'content-type,authorization','access-control-allow-methods':'GET,POST,OPTIONS'};await page.route('**/*',async route=>{const url=new URL(route.request().url());if(url.hostname==='127.0.0.1')return route.continue();if(url.hostname==='www.gstatic.com'&&url.pathname.endsWith('/firebase-app.js'))return route.fulfill({contentType:'application/javascript',headers,body:'export const initializeApp=cfg=>cfg;'});if(url.hostname==='www.gstatic.com'&&url.pathname.endsWith('/firebase-auth.js'))return route.fulfill({contentType:'application/javascript',headers,body:"export const browserSessionPersistence={},browserPopupRedirectResolver={};export const initializeAuth=()=>({currentUser:null,authStateReady:async()=>{}});export const onAuthStateChanged=()=>{};export class GoogleAuthProvider{};export const signInWithPopup=async()=>({user:{uid:'research-user',displayName:'Test Person',email:'test@example.invalid'}});export const getIdToken=async()=>'mock-firebase-token';export const signOut=async()=>{};export const deleteUser=async()=>{};"});if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers});if(url.pathname==='/api/health')return route.fulfill({json:{ready:true,accountSetupReady:true,visitorsNeedLogin:true,imageGeneration:false},headers});if(url.pathname==='/api/account')return route.fulfill({json:{verified:true},headers});if(url.hostname==='en.wikipedia.org')return route.fulfill({json:{query:{pages:[{pageid:123,title:'Solar energy',extract:'Solar energy is energy from sunlight.'}]}},headers});if(url.hostname==='api.crossref.org')return route.fulfill({json:{message:{items:[]}},headers});if(url.pathname==='/api/chat'){const payload=route.request().postDataJSON();tasks.push(payload.task);if(payload.task==='research-plan')return route.fulfill({json:{queries:['solar energy']},headers});if(payload.task==='research-report'){expect(JSON.parse(payload.messages[0].content).sources[0].id).toBe(1);await reportGate;if(failReport)return route.fulfill({status:503,json:{error:'Report temporarily unavailable'},headers});return route.fulfill({json:referenceOnly?{title:'Reference-only result',sections:[{heading:'Retrieved references',text:'No synthesized findings are included.',sources:[1]}],limitations:'The report could not be validated.',referenceOnly:true}:{title:'Solar report',sections:[{heading:'Overview',text:'Energy from sunlight.',sources:[1]}],limitations:'One reference.'},headers});}}return route.abort();});await page.goto(base);await page.locator('#echo-account').click();await expect(page.locator('#echo-google')).toBeEnabled();await expect(page.locator('#echo-auth-dialog')).not.toContainText('Free AI provider limits still apply.');await page.locator('#echo-google').click();await expect(page.locator('#echo-auth-dialog')).toBeHidden();await page.locator('#sidebar-workspace-trigger').click();await page.locator('#plus-workspace').click();await page.getByRole('button',{name:'Research',exact:true}).click();await page.getByText('Research topic',{exact:true}).locator('..').locator('textarea').fill('Solar energy');await page.getByRole('button',{name:'Run Deep Research',exact:true}).click();try{await expect(page.locator('.plus-research-progress')).toHaveAttribute('data-stage','3');await expect(page.getByRole('button',{name:'Researching…',exact:true})).toBeDisabled();await expect(page.locator('.plus-research-placeholder')).toBeVisible();await expect(page.locator('.plus-research-status')).toContainText('Writing your report');await expect(page.locator('.plus-research-result')).toHaveAttribute('aria-busy','true');await expect(page.getByRole('heading',{name:'Solar report'})).toHaveCount(0);await expect(page.getByRole('heading',{name:'References collected'})).toBeVisible();await expect(page.locator('.plus-research-result')).toContainText('Wikipedia: 1/1');}finally{releaseReport();}await expect(page.getByRole('heading',{name:'Solar report'})).toBeVisible();await expect(page.locator('.plus-research-progress')).toHaveAttribute('data-state','done');await expect(page.locator('.plus-research-placeholder')).toHaveCount(0);await expect(page.locator('.plus-research-result')).toHaveAttribute('aria-busy','false');await expect(page.locator('.plus-citations a')).toHaveAttribute('href','https://en.wikipedia.org/?curid=123');expect(tasks).toEqual(['research-plan','research-report']);referenceOnly=true;await page.getByRole('button',{name:'Run Deep Research',exact:true}).click();await expect(page.getByRole('heading',{name:'Reference-only result'})).toBeVisible();await expect(page.locator('.plus-research-status')).toContainText('References ready · report could not be validated');await expect(page.locator('.plus-citations a')).toHaveAttribute('href','https://en.wikipedia.org/?curid=123');failReport=true;await page.getByRole('button',{name:'Run Deep Research',exact:true}).click();await expect(page.locator('.plus-research-progress')).toHaveAttribute('data-state','error');await expect(page.getByRole('heading',{name:'References collected'})).toBeVisible();await expect(page.locator('.plus-research-result a[href="https://en.wikipedia.org/?curid=123"]')).toBeVisible();expect(errors).toEqual([]);});

test('guest restricted controls are disabled and home suggestion cards are absent',async({page})=>{
 const errors=await setup(page,reply);
 await page.evaluate(()=>window.EchoAuth.updateRequired(true,true));
 await expect(page.locator('#hero-title')).toBeVisible();await expect(page.locator('#suggestions')).toHaveCount(0);
 await page.locator('#model-trigger').click();await expect(page.locator('[data-model=quick]')).toBeEnabled();for(const mode of ['balanced','advanced','developer']){await expect(page.locator('[data-model='+mode+']')).toBeDisabled();await expect(page.locator('[data-model='+mode+']')).toHaveAttribute('data-access-locked','true');}
 await page.keyboard.press('Escape');await expect(page.locator('#voice-input')).toBeDisabled();await page.locator('#attachment-menu-trigger').click();for(const id of ['attach-button','menu-focus','menu-image','menu-video'])await expect(page.locator('#'+id)).toBeDisabled();await expect(page.locator('#menu-image')).toHaveAttribute('data-unavailable','true');
 expect(errors).toEqual([]);
});
test('streaming preserves user scroll position through new chunks and final render',async({page})=>{
 const errors=await setup(page,reply);
 await page.evaluate(()=>{const original=window.fetch;window.fetch=(input,opts)=>{const url=String(input);let data;try{data=JSON.parse(opts?.body||'{}');}catch{}if(url.endsWith('/api/chat')&&!data?.instructions?.startsWith('ECHO_TITLE_TASK_V1:')){const stream=new ReadableStream({start(controller){window.__stream=controller;}});window.__sendChunk=text=>window.__stream.enqueue(new TextEncoder().encode('data: '+JSON.stringify({response:text})+'\n\n'));window.__finishStream=()=>{window.__stream.enqueue(new TextEncoder().encode('data: [DONE]\n\n'));window.__stream.close();};return Promise.resolve(new Response(stream,{headers:{'content-type':'text/event-stream'}}));}return original(input,opts);};});
 await page.locator('#message-input').fill('Streaming scroll test');await page.locator('#send-button').click();
 await expect.poll(()=>page.evaluate(()=>typeof window.__sendChunk)).toBe('function');
 await page.evaluate(()=>window.__sendChunk(Array.from({length:60},(_,i)=>'Paragraph '+i+' — long response text.\n\n').join('')));
 await expect.poll(()=>page.locator('#conversation-view').evaluate(e=>e.scrollHeight-e.clientHeight)).toBeGreaterThan(200);
 await page.locator('#conversation-view').evaluate(e=>e.scrollTop=0);
 await page.evaluate(()=>window.__sendChunk('Another streamed paragraph.\n\n'.repeat(20)));
 await expect(page.locator('.message.assistant .message-content')).toContainText('Another streamed paragraph.');
 await expect.poll(()=>page.locator('#conversation-view').evaluate(e=>e.scrollTop)).toBeLessThan(50);
 await page.evaluate(()=>window.__finishStream());await expect(page.getByRole('button',{name:'Regenerate',exact:true})).toBeVisible();await expect.poll(()=>page.locator('#conversation-view').evaluate(e=>e.scrollTop)).toBeLessThan(50);expect(errors).toEqual([]);
});

test('desktop sidebar drag, width persistence, keyboard limits and mobile drawer',async({page})=>{
 await page.setViewportSize({width:1280,height:800});
 const errors=await setup(page,reply),handle=page.locator('#sidebar-resizer'),sidebar=page.locator('#sidebar');
 await expect(sidebar).toHaveCSS('width','284px');
 const box=await handle.boundingBox();
 await page.mouse.move(box.x+box.width/2,box.y+box.height/2);
 await expect(handle).toHaveCSS('cursor','col-resize');
 await page.mouse.down();await page.mouse.move(box.x+box.width/2+76,box.y+box.height/2,{steps:8});await page.mouse.up();
 await expect(sidebar).toHaveCSS('width','360px');await expect(handle).toHaveAttribute('aria-valuenow','360');
 await page.reload();await expect(sidebar).toHaveCSS('width','360px');
 await handle.focus();await page.keyboard.press('End');await expect(sidebar).toHaveCSS('width','420px');
 await page.keyboard.press('Home');await expect(sidebar).toHaveCSS('width','240px');
 await page.keyboard.press('ArrowRight');await expect(sidebar).toHaveCSS('width','256px');
 await page.locator('#close-sidebar').click();await expect(handle).toBeHidden();
 await page.locator('#open-sidebar').click();await expect(sidebar).toHaveCSS('width','256px');
 await page.setViewportSize({width:390,height:844});await expect(handle).toBeHidden();
 await page.locator('#open-sidebar').click();await expect(sidebar).toHaveCSS('width','315px');await expect(handle).toBeHidden();
 await page.setViewportSize({width:1280,height:800});await expect(sidebar).toHaveCSS('width','256px');
 await handle.dblclick();await expect(sidebar).toHaveCSS('width','284px');
 expect(await page.evaluate(()=>localStorage.getItem('echo-sidebar-width-v1'))).toBeNull();expect(errors).toEqual([]);
});

test('Lost Signal preserves actual HTTP codes, and chat remains available',async({page})=>{
 let status=401;const errors=await setup(page,(route,headers)=>route.fulfill({status,json:{error:'Synthetic HTTP failure'},headers}));
 for(const code of [401,403,404,429,418]){
  status=code;
  await page.locator('#message-input').fill('Sample request '+code);
  await page.locator('#send-button').click();
  const panel=page.locator('.message-error .lost-signal').last();
  await expect(panel).toHaveAttribute('data-error-code',String(code));
  await expect(panel.locator('.lost-signal-code')).toContainText(String(code));
  await expect(page.locator('.message.user').last()).toContainText('Sample request '+code);
 }
 expect(errors).toEqual([]);
});
test('Lost Signal standalone page uses fixed 404 and validated generic code',async({page})=>{
 await page.route('**/echoai/**',route=>{const url=new URL(route.request().url());if(url.hostname==='127.0.0.1')return route.fulfill({path:require('path').join(__dirname,'../docs',url.pathname.slice('/echoai/'.length)),contentType:url.pathname.endsWith('.js')?'application/javascript':'text/css'});return route.abort();});
 await page.goto(base+'404.html?code=401');
 await expect(page.locator('.lost-signal-code')).toContainText('404 — PAGE NOT FOUND');
 await expect(page.getByRole('link',{name:'Back to ECHO'})).toHaveAttribute('href','/echoai/');
 await page.goto(base+'error.html?code=503');
 await expect(page.locator('.lost-signal-code')).toContainText('503 — SERVICE UNAVAILABLE');
 await page.goto(base+'error.html?code=200');
 await expect(page.locator('.lost-signal-code')).toContainText('ERROR — SIGNAL LOST');
 await page.goto(base+'error.html?code=%3Cscript%3E');
 await expect(page.locator('.lost-signal-code')).toContainText('ERROR — SIGNAL LOST');
});
