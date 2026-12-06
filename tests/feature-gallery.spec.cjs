/* Documentation capture suite: real UI, isolated example data, no live inference. */
const {test,expect}=require('@playwright/test');
const fs=require('node:fs');
const base='http://127.0.0.1:8765/';
test.use({viewport:{width:1600,height:1800},deviceScaleFactor:2,reducedMotion:'reduce',colorScheme:'dark'});
const headers={'access-control-allow-origin':'*','access-control-allow-headers':'content-type,authorization','access-control-allow-methods':'GET,POST,OPTIONS'};
async function setup(page){
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',async route=>{
  const url=new URL(route.request().url());
  if(url.hostname==='127.0.0.1')return route.continue();
  if(url.hostname==='www.gstatic.com'&&url.pathname.endsWith('/firebase-app.js'))return route.fulfill({contentType:'application/javascript',headers,body:'export const initializeApp=cfg=>cfg;'});
  if(url.hostname==='www.gstatic.com'&&url.pathname.endsWith('/firebase-auth.js'))return route.fulfill({contentType:'application/javascript',headers,body:"export const browserSessionPersistence={},browserPopupRedirectResolver={};export const initializeAuth=()=>({currentUser:null,authStateReady:async()=>{}});export const onAuthStateChanged=()=>{};export class GoogleAuthProvider{};export const signInWithPopup=async()=>({user:{uid:'gallery-fixture',displayName:'Demo account',email:'demo@example.invalid'}});export const getIdToken=async()=>'synthetic-fixture-token';export const signOut=async()=>{};export const deleteUser=async()=>{};"});
  if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers});
  if(url.pathname==='/api/health')return route.fulfill({json:{ready:true,accountSetupReady:true,visitorsNeedLogin:true,imageGeneration:false,encryptedBackup:true,vision:true},headers});
  if(url.pathname==='/api/account')return route.fulfill({json:{verified:true,encryptedBackup:true},headers});
  if(url.hostname==='en.wikipedia.org')return route.fulfill({json:{query:{pages:[{pageid:123,title:'Solar energy',extract:'Sample reference: solar energy is the light and heat received from the Sun.'},{pageid:456,title:'Photovoltaics',extract:'Sample reference: photovoltaic cells convert sunlight into electricity.'}]}},headers});
  if(url.hostname==='api.crossref.org')return route.fulfill({json:{message:{items:[]}},headers});
  if(url.pathname==='/api/chat'){
   const payload=route.request().postDataJSON();
   if(payload.task==='research-plan')return route.fulfill({json:{queries:['solar energy applications']},headers});
   if(payload.task==='research-report')return route.fulfill({json:{title:'Solar energy: a practical overview',sections:[{heading:'How it works',text:'Solar technologies capture energy from sunlight. Photovoltaic systems convert light into electricity, while solar thermal systems use heat.',sources:[1,2]},{heading:'Where it is used',text:'Rooftop panels, utility-scale installations and small standalone devices illustrate different ways solar energy can support everyday electricity needs.',sources:[1]}],limitations:'Illustrative report from synthetic reference fixtures. Actual research results vary.'},headers});
   return route.fulfill({json:{response:'Monthly energy output — sample data for an editable Canvas chart.'},headers});
  }
  return route.abort();
 });
 await page.goto(base);
 await expect(page.locator('#hero-title')).toBeVisible();
 await page.locator('#echo-account').click();
 await expect(page.locator('#echo-google')).toBeEnabled();
 await page.locator('#echo-google').click();
 await expect(page.locator('#echo-auth-dialog')).toBeHidden();
 await expect(page.locator('#echo-profile-nav')).toBeVisible();
 return errors;
}
async function capture(page,selector,name,extra,required,scrollable=[]){
 const root=page.locator(selector);
 await expect(root).toBeVisible();
 // Presentation-only adjustments remove scroll clipping; they do not redraw,
 // replace, hide, or change content within the feature being documented.
 const style=await page.addStyleTag({content:'*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important;scroll-behavior:auto!important}'+extra});
 try{
  await page.evaluate(async()=>{if(document.fonts)await document.fonts.ready;document.activeElement?.blur();});
  await root.scrollIntoViewIfNeeded();
  const bounds=await root.boundingBox();expect(bounds).not.toBeNull();
  expect(bounds.x).toBeGreaterThanOrEqual(0);expect(bounds.y).toBeGreaterThanOrEqual(0);
  expect(bounds.x+bounds.width).toBeLessThanOrEqual(1601);expect(bounds.y+bounds.height).toBeLessThanOrEqual(1801);
  expect(bounds.width).toBeGreaterThan(250);expect(bounds.height).toBeGreaterThan(100);
  for(const sel of required){
   const nodes=root.locator(sel);expect(await nodes.count(),'Missing '+sel).toBeGreaterThan(0);
   for(let i=0;i<await nodes.count();i++){
    const n=nodes.nth(i);await expect(n).toBeVisible();const b=await n.boundingBox();
    expect(b.x,'Left clipping '+sel).toBeGreaterThanOrEqual(bounds.x-1);
    expect(b.y,'Top clipping '+sel).toBeGreaterThanOrEqual(bounds.y-1);
    expect(b.x+b.width,'Right clipping '+sel).toBeLessThanOrEqual(bounds.x+bounds.width+1);
    expect(b.y+b.height,'Bottom clipping '+sel).toBeLessThanOrEqual(bounds.y+bounds.height+1);
   }
  }
  for(const sel of scrollable){
   const el=sel===':scope'?root:root.locator(sel);
   const dims=await el.evaluate(e=>({h:e.scrollHeight,ch:e.clientHeight,w:e.scrollWidth,cw:e.clientWidth}));
   expect(dims.h,'Vertical overflow '+sel).toBeLessThanOrEqual(dims.ch+3);
   expect(dims.w,'Horizontal overflow '+sel).toBeLessThanOrEqual(dims.cw+3);
  }
  fs.mkdirSync('raw-feature-screenshots',{recursive:true});
  await root.screenshot({path:'raw-feature-screenshots/'+name+'.png',animations:'disabled',caret:'hide',scale:'device'});
  console.log(name+': complete component '+Math.round(bounds.width)+' x '+Math.round(bounds.height)+' CSS pixels (2x capture)');
 }finally{await style.evaluate(el=>el.remove());}
}
test('gallery: complete four-mode selector',async({page})=>{
 const errors=await setup(page);
 await page.locator('#model-trigger').click();
 await expect(page.locator('#model-options .model-option')).toHaveCount(4);
 for(const option of await page.locator('#model-options .model-option').all())await expect(option).toBeEnabled();
 await capture(page,'#model-options','models','#model-options{top:80px!important;left:100px!important;bottom:auto!important;max-height:none!important;height:auto!important;overflow:visible!important}', ['.model-popover-head','.model-option','.model-popover-foot'],[':scope']);
 expect(errors).toEqual([]);
});
test('gallery: complete file intelligence workspace',async({page})=>{
 const errors=await setup(page);
 const sample='SOLAR ENERGY — FIELD NOTES\n\nObjective: compare monthly electricity output.\nMethod: record daily generation from the inverter.\nObservation: clear days produce more electricity.\nNext step: chart the monthly totals.';
 await page.locator('#file-input').setInputFiles({name:'Solar energy notes.txt',mimeType:'text/plain',buffer:Buffer.from(sample)});
 await expect(page.locator('#workspace-count')).toHaveText('1 file attached');
 await page.locator('#workspace-toggle').click();
 await page.locator('#file-workspace-button').click();
 await expect(page.locator('#lens-text')).not.toHaveValue('');
 await capture(page,'#file-workspace','file-intelligence','#file-workspace{width:920px!important;max-height:none!important;height:auto!important;overflow:visible!important}#file-workspace #workspace-files,#file-workspace #unit-list{max-height:none!important;overflow:visible!important}#file-workspace #lens-text{height:200px!important;max-height:none!important}', ['.file-dialog-head','.workspace-layout','.workspace-nav','.workspace-preview','#lens-text','#workspace-footer'],[':scope','#workspace-files','#unit-list','#lens-text']);
 expect(errors).toEqual([]);
});
test('gallery: Canvas editor and complete chart with sample data',async({page})=>{
 const errors=await setup(page);
 await page.locator('#message-input').fill('Prepare an example monthly energy chart');
 await page.locator('#send-button').click();
 await expect(page.locator('.message.assistant .message-content')).toContainText('Monthly energy output');
 await page.getByRole('button',{name:'Canvas',exact:true}).click();
 await page.locator('#plus-canvas-mode').selectOption('chart');
 await page.locator('#plus-canvas-input').fill('Jan,120\nFeb,155\nMar,190\nApr,235\nMay,280');
 await expect(page.locator('.plus-chart-row')).toHaveCount(5);
 await capture(page,'#plus-canvas','canvas-chart','#plus-canvas{top:80px!important;right:80px!important;width:720px!important;height:auto!important;max-height:none!important;overflow:visible!important}#plus-canvas textarea{flex:none!important;height:132px!important;min-height:132px!important}#plus-canvas .plus-preview{flex:none!important;height:auto!important;overflow:visible!important}#plus-canvas #plus-canvas-hint{max-height:none!important;overflow:visible!important}', ['header','.plus-tools','#plus-canvas-input','#plus-canvas-hint','#plus-canvas-preview svg','.plus-data-table','.plus-chart-row'],[':scope','#plus-canvas-input','#plus-canvas-preview']);
 expect(errors).toEqual([]);
});
test('gallery: Deep Research controls, report and citations together',async({page})=>{
 const errors=await setup(page);
 await page.locator('#sidebar-workspace-trigger').click();
 await page.locator('#plus-workspace').click();
 await page.getByRole('button',{name:'Research',exact:true}).click();
 await page.getByText('Research topic',{exact:true}).locator('..').locator('textarea').fill('Solar energy applications');
 await page.getByRole('button',{name:'Run Deep Research',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Solar energy: a practical overview'})).toBeVisible();
 await expect(page.locator('.plus-research-progress')).toHaveAttribute('data-state','done');
 await expect(page.locator('.plus-research-result')).toHaveAttribute('aria-busy','false');
 await expect(page.locator('.plus-citations a')).toHaveCount(3);
 // Exclude only the unrelated manual-reference-search tool after Deep Research.
 await capture(page,'#plus-dialog','deep-research','#plus-dialog{width:820px!important;max-height:none!important;height:auto!important;overflow:visible!important}#plus-body > .plus-research-result ~ *{display:none!important}', ['.file-dialog-head','.plus-research-progress','.plus-research-result','.plus-research-result .plus-panel','.plus-research-result .plus-citations','.plus-research-result ol','.plus-research-result button'],[':scope','.plus-research-result']);
 expect(errors).toEqual([]);
});
