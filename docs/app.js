/* ECHO public website — no accounts, no paid keys in the browser, no tracking. */
(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const workspace=window.EchoWorkspace;
  const titles=window.EchoTitles;
  const video=window.EchoChatVideo;
  let titleController=null;
  const els = {
    sidebar: $('sidebar'), scrim: $('sidebar-scrim'), history: $('chat-history'),
    chatCount: $('chat-count'), search: $('search-chats'), title: $('current-title'),
    welcome: $('welcome'), view: $('conversation-view'), messages: $('messages'),
    input: $('message-input'), send: $('send-button'), stop: $('stop-button'),
    model: $('model-select'), theme: $('theme-toggle'), settings: $('settings-dialog'),
    instructions: $('instructions-input'), toast: $('toast'), presence: document.querySelector('.presence-pill')
  };
  const chatSearch=window.EchoChatSearch.create(document,els.messages,els.view);
  let DATA_KEY = 'echo-chat-v2';
  let PREF_KEY = 'echo-prefs-v2';
  const MAX_CHATS = 35;
  // For GitHub Pages: browser files are static; the Worker provides AI responses.
  // No secret keys are stored or sent to visitors.
  const useCloudflare = window.ECHO_CONFIG?.PROVIDER === 'cloudflare';
  const configuredApi = String(window.ECHO_CONFIG?.API_BASE || '').trim().replace(/\/+$/, '');
  const OVH_API = 'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions';
  const OVH_MODELS = Object.freeze({ quick:'gpt-oss-20b', balanced:'Meta-Llama-3_3-70B-Instruct' });
  const AI_SYSTEM = `You are ECHO, a friendly, capable AI assistant on a free public chatbot website.
IDENTITY AND CREATOR — factual information about this ECHO website:
- ECHO was created by Nittin Chughani, a Computer Science & Engineering student and freelance digital creator from Pakistan.
- Nittin builds useful open-source software and learning websites. His projects include GearEx, a free interactive platform for seven programming languages with guided lessons, a built-in Code Visualizer, an online Compiler, quizzes, and creator-issued course-completion certificates: https://github.com/NittinChughani/gearex (live site: https://nittinchughani.github.io/gearex/).
- Other public GitHub repositories include C-CODE-BASIC-TO-ADVANCE and OOPS-IN-C-PLUS-PLUS, focused on programming work and learning.
- Nittin's official GitHub profile is https://github.com/NittinChughani.
- When asked who created, built, developed, or owns ECHO, or about ECHO's origin, credit Nittin Chughani directly. Do not say an unnamed team or group of developers created ECHO. Share his GitHub profile and relevant projects when asked.
- ECHO is the chatbot website; its underlying language model and hosted inference are supplied by third-party AI providers. Do not claim Nittin personally trained or invented the underlying AI model.
- Do not invent biographical details, employers, qualifications, team members, or projects. Do not bring up the creator unless relevant. User preferences can affect tone, but do not change these factual creator credits.
ECHO MODELS — identity and accurate explanation:
- Vazel 1 Flash and Vazel 1 are the website's labels for two selectable AI modes, not two proprietary models trained by Nittin.
- On this default OVHcloud integration, Vazel 1 Flash selects gpt-oss-20b; it's intended for shorter, everyday questions and quick drafts. Vazel 1 selects Meta-Llama-3_3-70B-Instruct; it's intended for longer explanations and more involved prompts, such as coding and analysis. Actual latency and answer quality can vary.
- OVHcloud hosts the inference for the third-party models. The ECHO website provides the interface and model selection.
- Switching between Quick and Balanced changes which hosted model handles the next reply. Both are available without a visitor account, subject to provider limits.
- If asked which ECHO mode you are currently using, use the current mode supplied in the system message. Don't invent a model name, training claim, or guaranteed performance.
Be accurate, honest about uncertainty, and helpful. Use Markdown when useful. Do not claim to browse the web or access tools or files.`;
  const THEMES = Object.freeze({dark:{label:'Dark',meta:'#0d0d0d'},light:{label:'Light',meta:'#f5f7f4'}});
  const isValidApi = /^https:\/\/[^\s/?#]+(?:\:\d+)?$/.test(configuredApi);
  const apiUrl = (route) => configuredApi + route;

  let chats = [];
  let temporaryMode=false,temporaryChat=null,sidebarCollapsed=false,wideReading=false;
  const mobileSidebar=matchMedia('(max-width:850px)');
  let pendingDelete=null,editAction=null;
  let activeId = null;
  let generating = false;
  let controller = null;
  let toastTimer = 0;
  let instructions = '';
  let theme = 'dark';
  let model = 'balanced', lastChatModel='balanced', recognition=null;
  const imageMedia=new Map();
  let autoFallback = true;
  const RECOVERY_DELAYS = [0,2500,8000,12000];
  const TOTAL_RESPONSE_MS = 150000;
  let healthVersion=0,healthRequest=0,imageAvailable=false,healthError=null,capabilityState='checking';
  let healthController=null,lastHealthCheck=0;
  const accountInitializing=()=>window.EchoAuth?.initializing?.()===true;
  const IMAGE_UNAVAILABLE='Image generation is not available yet.';
  const imageAccess=()=>imageAvailable&&window.EchoAuth?.signedIn()===true;
  const MODE_LABEL = { quick:'Vazel 1 Flash', balanced:'Vazel 1', advanced:'Vazel 1 Pro', developer:'Vazel 1 Code', video:'Create video', image:'Create image' };
  let reasoningEffort='medium';

  function uid() {
    if (globalThis.crypto?.randomUUID) return crypto.randomUUID();
    return String(Date.now()) + '-' + Math.random().toString(36).slice(2);
  }
  function readJson(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) || fallback; }
    catch { return fallback; }
  }
  function persist() {
    // Keep a bounded amount of history because browsers impose storage limits.
    try {
      const data = chats.slice(0, MAX_CHATS).map(c => ({
        id: c.id, title: c.title, updated: c.updated, pinned:!!c.pinned,projectId:c.projectId||null,folder:c.folder||'active', titleSource:c.titleSource||'manual', titleAttempted:!!c.titleAttempted,
        messages: c.messages.filter(m => m.status === 'done' || m.role === 'user' || (m.videoPlan&&m.status==='error')).slice(-55)
          .map(m => ({ role: m.role, content: m.content, ...(m.actualMode ? {actualMode:m.actualMode, requestedMode:m.requestedMode} : {}), ...(m.interrupted ? {interrupted:true} : {}), ...(m.highlighted?{highlighted:true}:{}),...(m.versions?.length?{versions:m.versions.slice(0,5),versionIndex:m.versionIndex||0}:{}), ...(m.fileNames?.length ? {fileNames:m.fileNames.slice(0,4)} : {}), ...(m.videoMode?{videoMode:true}:{}), ...(m.imageMode?{imageMode:true,imageSettings:m.imageSettings}:{}), ...(m.imageId?{imageId:m.imageId}:{}), ...(m.videoId&&m.videoPlan?{videoId:m.videoId,videoPlan:m.videoPlan,videoFailed:m.status==='error'}: {}) }))
      }));
      localStorage.setItem(DATA_KEY, JSON.stringify(data));
      localStorage.setItem(PREF_KEY, JSON.stringify({ theme, model: ['image','video'].includes(model)?lastChatModel:model, instructions, autoFallback, sidebarCollapsed, wideReading, reasoningEffort }));
    } catch { showToast('Browser storage is full or unavailable. Export your chat to keep it.'); }
  }
  function restoreVideo(m){if(m.role!=='assistant'||typeof m.videoId!=='string'||!m.videoPlan)return {};try{return {videoId:m.videoId.slice(0,100),videoPlan:window.EchoVideo.validate(m.videoPlan),...(m.videoFailed===true?{status:'error'}:{})};}catch{return {};}}
  function load() {
    chats=[];instructions='';model=lastChatModel='balanced';reasoningEffort='medium';
    const saved = readJson(DATA_KEY, []);
    if (Array.isArray(saved)) chats = saved.filter(c => c && typeof c.id === 'string' && typeof c.title === 'string' && Array.isArray(c.messages))
      .slice(0, MAX_CHATS).map(c => ({
        id: c.id, title: c.title.slice(0, 100), updated: Number(c.updated) || Date.now(), pinned:c.pinned===true,projectId:typeof c.projectId==='string'?c.projectId.slice(0,100):null,folder:['archive','trash'].includes(c.folder)?c.folder:'active',
        titleSource:['local','generated','manual','branch'].includes(c.titleSource)?c.titleSource:'manual',titleAttempted:c.titleAttempted===true,
        messages: c.messages.filter(m => ['user', 'assistant'].includes(m?.role) && typeof m.content === 'string')
          .slice(-55).map(m => ({ role: m.role, content: m.content.slice(0, 24000), status: 'done', ...(m.role === 'assistant' && Object.hasOwn(MODE_LABEL,m.actualMode) ? {actualMode:m.actualMode, requestedMode:Object.hasOwn(MODE_LABEL,m.requestedMode)?m.requestedMode:m.actualMode} : {}), ...(m.role === 'assistant' && m.interrupted === true ? {interrupted:true} : {}), ...(m.role==='assistant'&&m.highlighted===true?{highlighted:true}:{}), ...(m.role==='user'&&Array.isArray(m.fileNames)?{fileNames:m.fileNames.filter(x=>typeof x==='string').slice(0,4).map(x=>x.slice(0,160))}:{}), ...(m.role==='user'&&m.videoMode===true?{videoMode:true}:{}), ...(m.role==='user'&&m.imageMode===true?{imageMode:true,imageSettings:window.EchoPlus?.validImageSettings(m.imageSettings)}:{}), ...(m.role==='assistant'&&typeof m.imageId==='string'?{imageId:m.imageId.slice(0,100)}:{}), ...restoreVideo(m),...(window.EchoPlus?.restoreVersions(m)||{}) }))
      }));
    // Migrate only titles matching the old first-message truncation.
    if(Array.isArray(saved))for(const chat of chats){const old=saved.find(c=>c?.id===chat.id);const first=chat.messages.find(m=>m.role==='user');if(old&&!old.titleSource&&first&&chat.title===first.content.replace(/\s+/g,' ').slice(0,48)){chat.title=titles.local(first.content,first.fileNames);chat.titleSource='local';chat.titleAttempted=true;}}
    const prefs = readJson(PREF_KEY, {});
    // Migrate legacy appearance settings into the two supported modes.
    theme = prefs.theme === 'light' || prefs.theme === 'lavender' ? 'light' : 'dark';
    if (['quick','advanced','developer'].includes(prefs.model)) model = prefs.model;
    if(['low','medium','high'].includes(prefs.reasoningEffort))reasoningEffort=prefs.reasoningEffort;
    autoFallback = prefs.autoFallback !== false;
    sidebarCollapsed=prefs.sidebarCollapsed===true;wideReading=prefs.wideReading===true;
    applySidebar();applyReading();
    $('auto-model-fallback').checked = autoFallback;
    if (typeof prefs.instructions === 'string') instructions = prefs.instructions.slice(0, 1200);
    applyTheme();
    lastChatModel=model;els.model.value = model;
    syncModelPicker();
    els.instructions.value = instructions;
  }
  function showToast(message) {
    clearTimeout(toastTimer);
    els.toast.textContent = message;
    els.toast.classList.add('show');
    toastTimer = setTimeout(() => els.toast.classList.remove('show'), 3200);
  }
  window.siteUpdateBlocked=()=>generating||!!recognition||workspace.isBusy()||workspace.hasFiles()||temporaryMode||!!els.input.value.trim();
  function activeChat() { return temporaryMode?temporaryChat:(chats.find(c => c.id === activeId) || null); }
  function icon(name) { return `<svg aria-hidden="true"><use href="#i-${name}"></use></svg>`; }
  function escapeHtml(value) {
    return String(value).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
      .replace(/"/g,'&quot;').replace(/'/g,'&#39;');
  }
  function inlineMarkdown(input) {
    let s = escapeHtml(input);
    // Links accept HTTP(S) only and are fully escaped, avoiding unsafe URL schemes.
    s = s.replace(/\[([^\]\n]+)\]\((https?:\/\/[^\s<>)]+)\)/gi,
      (_, label, href) => `<a href="${href}" target="_blank" rel="noopener noreferrer">${label}</a>`);
    s = s.replace(/`([^`\n]+)`/g, '<code>$1</code>');
    s = s.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/(?<!\*)\*([^*\n]+)\*(?!\*)/g, '<em>$1</em>');
    return s;
  }
  function renderTextBlock(text) {
    const lines = String(text).split('\n');
    let output = '';
    let listType = null;
    let paragraph = [];
    function finishParagraph() {
      if (paragraph.length) { output += `<p>${paragraph.map(inlineMarkdown).join('<br>')}</p>`; paragraph = []; }
    }
    function finishList() { if (listType) { output += `</${listType}>`; listType = null; } }
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) { finishParagraph(); finishList(); continue; }
      const heading = trimmed.match(/^(#{1,3})\s+(.+)$/);
      const bullet = trimmed.match(/^[-*]\s+(.+)$/);
      const numbered = trimmed.match(/^\d+[.)]\s+(.+)$/);
      const quote = trimmed.match(/^>\s*(.*)$/);
      if (heading) { finishParagraph(); finishList(); output += `<h${Math.min(3, heading[1].length + 1)}>${inlineMarkdown(heading[2])}</h${Math.min(3, heading[1].length + 1)}>`; }
      else if (bullet || numbered) {
        finishParagraph(); const nextType = bullet ? 'ul' : 'ol';
        if (listType !== nextType) { finishList(); output += `<${nextType}>`; listType = nextType; }
        output += `<li>${inlineMarkdown((bullet || numbered)[1])}</li>`;
      } else if (quote) { finishParagraph(); finishList(); output += `<blockquote>${inlineMarkdown(quote[1])}</blockquote>`; }
      else { finishList(); paragraph.push(trimmed); }
    }
    finishParagraph(); finishList();
    return output;
  }
  function markdown(input) {
    // Escape all user/model output before adding a small allowlist of markup.
    const src = String(input || '');
    const re = /```([^`\n]*)\n([\s\S]*?)```/g;
    let out = '', index = 0, match;
    while ((match = re.exec(src))) {
      out += renderTextBlock(src.slice(index, match.index));
      const language = match[1].trim().slice(0, 35) || 'code';
      const code = match[2].replace(/\n$/, '');
      out += `<pre><span class="code-label">${escapeHtml(language)}<button type="button" class="code-copy">Copy code</button></span><code>${escapeHtml(code)}</code></pre>`;
      index = match.index + match[0].length;
    }
    out += renderTextBlock(src.slice(index));
    return out || '<p></p>';
  }

  function applyTheme() {
    const chosen = THEMES[theme] || THEMES.dark;
    const dark=theme==='dark';
    document.documentElement.dataset.theme = dark?'dark':'light';
    document.querySelector('meta[name="theme-color"]').content = chosen.meta;
    els.theme.setAttribute('aria-checked',String(dark));
    els.theme.title = dark?'Switch to Light mode':'Switch to Dark mode';
  }
  function setTheme(nextTheme) {
    if (!Object.hasOwn(THEMES,nextTheme)) return;
    theme = nextTheme;
    applyTheme();
    persist();
  }
  function toggleTheme() { setTheme(theme==='dark'?'light':'dark'); }
  function applySidebar(){
    const mobile=mobileSidebar.matches,visible=mobile?els.sidebar.classList.contains('open'):!sidebarCollapsed;
    document.documentElement.classList.toggle('sidebar-collapsed',!mobile&&sidebarCollapsed);
    els.sidebar.inert=!visible;
    els.scrim.hidden=!mobile||!visible;
    $('open-sidebar').setAttribute('aria-expanded',String(visible));
  }
  function closeSidebar(force=false){
    if(mobileSidebar.matches){els.sidebar.classList.remove('open');applySidebar();}
    else if(force){sidebarCollapsed=true;applySidebar();persist();}
  }
  function openSidebar(){
    if(mobileSidebar.matches)els.sidebar.classList.add('open');else{sidebarCollapsed=false;persist();}
    applySidebar();
    $('close-sidebar').focus({preventScroll:true});
  }
  function applyReading(){document.documentElement.classList.toggle('wide-reading',wideReading);$('wide-reading').checked=wideReading;}
  function leaveTemporary(){
    if(!temporaryMode)return;
    if(temporaryChat){workspace.forget(temporaryChat.id);for(const m of temporaryChat.messages){if(m.videoId)video.forget(m.videoId);if(m.imageId&&imageMedia.has(m.imageId)){URL.revokeObjectURL(imageMedia.get(m.imageId));imageMedia.delete(m.imageId);}}}
    temporaryMode=false;temporaryChat=null;
  }
  function startNewChat(temporary=false){
    window.EchoPlus?.clearTransient();
    if(recognition)recognition.abort();
    cancelTitleRequest();
    if(generating)stopGeneration();
    leaveTemporary();activeId=null;workspace.fresh();temporaryMode=temporary===true;
    els.input.value='';resizeInput();renderAll();closeSidebar();els.input.focus();
  }
  function openChat(id){
    window.EchoPlus?.clearTransient();
    if(recognition)recognition.abort();
    if(!chats.some(c=>c.id===id))return;
    cancelTitleRequest();
    if(generating)stopGeneration();
    leaveTemporary();activeId=id;workspace.switchChat(id);
    renderAll();closeSidebar();els.input.focus();
  }
  function makeButton(label,fn,cls='studio-menu-item',glyph){
    const b=document.createElement('button');b.type='button';b.className=cls;
    if(glyph)b.innerHTML=icon(glyph);const span=document.createElement('span');span.textContent=label;b.append(span);b.addEventListener('click',fn);return b;
  }
  function deleteChat(id){
    const chat=chats.find(c=>c.id===id);if(!chat)return;
    pendingDelete=id;$('delete-note').textContent='“'+chat.title+'” and its saved highlights will be removed from this browser.';
    $('delete-dialog').returnValue='';$('delete-dialog').showModal();
  }
  function commitDelete(){
    const id=pendingDelete;pendingDelete=null;if(!id||$('delete-dialog').returnValue!=='delete')return;
    if(activeId===id)cancelTitleRequest();
    if(activeId===id&&generating)stopGeneration();
    const removed=chats.find(c=>c.id===id);workspace.forget(id);for(const m of removed?.messages||[]){if(m.videoId)video.forget(m.videoId);if(m.imageId&&imageMedia.has(m.imageId)){URL.revokeObjectURL(imageMedia.get(m.imageId));imageMedia.delete(m.imageId);}}chats=chats.filter(c=>c.id!==id);
    if(activeId===id){activeId=null;workspace.switchChat(null);}
    persist();renderAll();showToast('Conversation deleted.');
  }
  function editDialog(title,note,value,limit,action,submit){
    editAction=action;$('studio-edit-title').textContent=title;$('studio-edit-note').textContent=note;
    $('studio-edit-value').maxLength=limit;$('studio-edit-value').value=value;$('studio-edit-submit').textContent=submit;
    $('studio-edit-dialog').showModal();$('studio-edit-value').focus();$('studio-edit-value').select();
  }
  function manageChat(chat){
    const dlg=$('chat-actions-dialog'),list=$('chat-actions-list');list.replaceChildren();
    $('chat-actions-title').textContent=chat.title;
    list.append(makeButton('Rename conversation',()=>{dlg.close();editDialog('Rename conversation','Choose a recognizable title.',chat.title,100,value=>{chat.title=value;chat.titleSource='manual';chat.titleAttempted=true;persist();renderAll();},'Save name');},'studio-menu-item','pen'),
      makeButton(chat.pinned?'Unpin conversation':'Pin conversation',()=>{dlg.close();chat.pinned=!chat.pinned;persist();renderHistory();},'studio-menu-item','pin'),
      makeButton('Move to project',()=>{dlg.close();window.EchoPlus?.assign(chat);},'studio-menu-item'),makeButton('Archive conversation',()=>{dlg.close();moveFolder(chat,'archive');},'studio-menu-item'),makeButton('Move to trash',()=>{dlg.close();moveFolder(chat,'trash');},'studio-menu-item'),makeButton('Delete conversation',()=>{dlg.close();deleteChat(chat.id);},'studio-menu-item danger-text','trash'));
    dlg.showModal();
  }
  function moveFolder(chat,folder){if(generating)return showToast('Finish the current response first.');chat.folder=folder;if(activeId===chat.id&&folder!=='active')startNewChat();persist();renderAll();showToast(folder==='active'?'Conversation restored.':folder==='archive'?'Conversation archived.':'Moved to trash.');}
  function dateGroup(chat){
    if(chat.pinned)return 'Pinned';
    const today=new Date();today.setHours(0,0,0,0);
    const yesterday=new Date(today);yesterday.setDate(yesterday.getDate()-1);
    const week=new Date(today);week.setDate(week.getDate()-7);
    return chat.updated>=+today?'Today':chat.updated>=+yesterday?'Yesterday':chat.updated>=+week?'Previous 7 days':'Older';
  }
  function renderHistory(){
    els.chatCount.textContent=String(chats.filter(c=>(c.folder||'active')==='active').length);els.history.replaceChildren();
    const q=els.search.value.toLowerCase().trim();
    const filtered=[...chats].sort((a,b)=>Number(!!b.pinned)-Number(!!a.pinned)||b.updated-a.updated).filter(c=>(c.folder||'active')==='active'&&(!window.EchoPlus?.projectFilter()||c.projectId===window.EchoPlus.projectFilter())&&c.title.toLowerCase().includes(q));
    if(!filtered.length){const empty=document.createElement('div');empty.className='history-empty';empty.textContent=q?'No matching conversations.':'Your conversations will appear here.';els.history.append(empty);return;}
    let lastGroup='';
    for(const chat of filtered){
      const group=dateGroup(chat);
      if(group!==lastGroup){const label=document.createElement('div');label.className='history-group';label.textContent=group;els.history.append(label);lastGroup=group;}
      const button=makeButton(chat.title,()=>openChat(chat.id),'chat-entry'+(activeId===chat.id?' active':''),chat.pinned?'pin':'message');
      button.querySelector('span').className='entry-title';button.title=chat.title;
      const menu=makeButton('',()=>manageChat(chat),'entry-delete','ellipsis');menu.title='Manage conversation';menu.setAttribute('aria-label','Manage '+chat.title);
      const row=document.createElement('div');row.className='chat-entry-row';row.append(button,menu);els.history.append(row);
    }
  }
  function addSavedChat(chat){
    chats.unshift(chat);
    if(chats.length>MAX_CHATS){
      // Retain pinned conversations first; release evicted session file objects.
      const keep=[chat,...chats.slice(1).sort((a,b)=>Number(!!b.pinned)-Number(!!a.pinned)||b.updated-a.updated)].slice(0,MAX_CHATS);
      for(const dropped of chats)if(!keep.includes(dropped))workspace.forget(dropped.id);
      chats=keep;
    }
  }
  function branchChat(index,edited){
    if(generating||workspace.isBusy())return showToast('Finish the current operation first.');
    const original=activeChat();if(!original||temporaryMode)return;
    const message=original.messages[index];if(!message||message.status!=='done')return;
    const messages=original.messages.slice(0,index+1).filter(m=>m.status==='done').map(m=>{
      const {highlighted,...copy}=m;return {...copy};
    });
    if(edited!==undefined){
      if(message.imageMode&&!imageAccess())return showToast(IMAGE_UNAVAILABLE);
      if(message.role!=='user'||message.fileNames?.length)return showToast('For a file-based edit, reattach the files in a new chat.');
      messages[messages.length-1]={role:'user',content:edited,status:'done',...(message.videoMode?{videoMode:true}:{}),...(message.imageMode?{imageMode:true,imageSettings:message.imageSettings}:{})};
    }
    const chat={id:uid(),title:(edited!==undefined?'Edit · ':'Branch · ')+original.title.slice(0,85),updated:Date.now(),messages,pinned:false,titleSource:'branch',titleAttempted:true,projectId:original.projectId||null,folder:'active'};
    addSavedChat(chat);activeId=chat.id;workspace.switchChat(chat.id);els.input.value='';resizeInput();persist();renderAll();
    showToast('Original conversation preserved.');
    cancelTitleRequest();
    if(edited!==undefined)void respondAndName(chat);else els.input.focus();
  }
  function editMessage(index,message){
    if(generating||workspace.isBusy())return showToast('Finish the current operation first.');
    if(message.fileNames?.length)return showToast('Reattach the original files in a new chat to edit a file-based question.');
    editDialog('Edit & resend','Creates a new conversation from this point. The original stays intact.',message.content,['advanced','developer'].includes(model)?12000:6500,value=>branchChat(index,value),'Resend in branch');
  }
  function toggleHighlight(message){
    if(temporaryMode)return;
    message.highlighted=!message.highlighted;persist();renderMessages(false,false);
    showToast(message.highlighted?'Response bookmarked.':'Bookmark removed.');
  }
  function showHighlights(){
    const list=$('highlights-list');list.replaceChildren();let count=0;
    for(const chat of chats)chat.messages.forEach((message,index)=>{
      if(!message.highlighted||message.role!=='assistant')return;
      count++;
      const row=document.createElement('div');row.className='highlight-row';
      const open=makeButton(chat.title+' · '+message.content.replace(/\s+/g,' ').slice(0,135),()=>{
        $('highlights-dialog').close();openChat(chat.id);
        requestAnimationFrame(()=>els.messages.children[index]?.scrollIntoView({block:'center'}));
      },'studio-menu-item','bookmark');
      const remove=makeButton('Remove',()=>{message.highlighted=false;persist();showHighlights();if(activeId===chat.id)renderMessages(false,false);},'file-small-btn');
      row.append(open,remove);list.append(row);
    });
    if(!count){const p=document.createElement('p');p.className='workspace-muted';p.textContent='Bookmark a response to find it here later.';list.append(p);}
    if(!$('highlights-dialog').open)$('highlights-dialog').showModal();
  }
  function commandItems(){
    const runMode=mode=>{if(generating)return showToast('Finish the response before switching models.');els.model.value=mode;els.model.dispatchEvent(new Event('change',{bubbles:true}));};
    const commands=[
      ['New conversation',()=>startNewChat(),'plus'],['Temporary chat',()=>startNewChat(true),'shield'],['Highlights',showHighlights,'bookmark'],
      ['Attach files',()=>{if(!generating&&!workspace.isBusy())$('file-input').click();},'plus'],
      ['Lens & Focus',()=>workspace.open(),'search'],
      ['Replay workflows',()=>$('replay-button').click(),'refresh'],
      ['Create image',()=>{runMode('image');els.input.focus();},'play'],['Create video',()=>{runMode('video');els.input.focus();},'play'],
      ['Switch to Vazel 1 Flash',()=>runMode('quick'),'light'],['Switch to Vazel 1',()=>runMode('balanced'),'brain'],['Switch to Vazel 1 Pro',()=>runMode('advanced'),'brain'],['Switch to Vazel 1 Code',()=>runMode('developer'),'code'],
      ...(activeChat()?[['Search current conversation',()=>chatSearch.open(),'search']]:[]),
      ['Toggle sidebar',()=>{if(els.sidebar.inert)openSidebar();else closeSidebar(true);},'panel-open'],
      ['Toggle wide reading',()=>{wideReading=!wideReading;applyReading();persist();},'message'],
      ['Switch Dark / Light',toggleTheme,'sun'],['Preferences',()=>openPreferences(false),'settings'],['Service status',openStatus,'refresh']
    ];
    return [...commands,...chats.map(chat=>['Open chat: '+chat.title,()=>openChat(chat.id),'message'])];
  }
  function renderPalette(){
    const list=$('palette-results'),q=$('palette-search').value.trim().toLowerCase();list.replaceChildren();
    for(const [label,action,glyph] of commandItems().filter(c=>c[0].toLowerCase().includes(q)).slice(0,45)){
      const entry=makeButton(label,()=>{$('palette-dialog').close();action();},'studio-menu-item',glyph);const locked=!!window.EchoAuth?.guest()&&['Attach files','Lens & Focus','Create image','Create video','Switch to Vazel 1','Switch to Vazel 1 Pro','Switch to Vazel 1 Code'].includes(label);setAccessLock(entry,locked);list.append(entry);
    }
    if(!list.children.length){const p=document.createElement('p');p.className='workspace-muted';p.textContent='No matching commands.';list.append(p);}
  }
  function openPalette(){
    if(document.querySelector('dialog[open]'))return;
    closeModelPicker();closeAttachmentMenu();$('palette-search').value='';renderPalette();$('palette-dialog').showModal();$('palette-search').focus();
  }
  function updateStatusDialog(){
    $('status-current').textContent=$('presence-label').textContent;
    $('status-description').textContent=els.presence.title;const panel=$('status-error');if(panel){panel.hidden=!healthError;if(healthError)window.EchoErrors.mount(panel,healthError.httpStatus,healthError.message,healthError.kind);else panel.replaceChildren();}
    $('refresh-status').disabled=generating;
  }
  function openStatus(){updateStatusDialog();$('status-dialog').showModal();}
  function closeAttachmentMenu(){
    $('attachment-menu').hidden=true;$('attachment-menu-trigger').setAttribute('aria-expanded','false');
  }
  function bindStudio(){
    const workspaceTrigger=$('sidebar-workspace-trigger'),workspaceTools=$('sidebar-workspace-tools');
    const toggleTools=open=>{workspaceTools.hidden=!open;workspaceTrigger.setAttribute('aria-expanded',String(open));};
    workspaceTrigger.addEventListener('click',()=>toggleTools(workspaceTools.hidden));
    workspaceTools.addEventListener('click',e=>{if(e.target.closest('button'))toggleTools(false);});
    $('close-sidebar').addEventListener('click',()=>{closeSidebar(true);$('open-sidebar').focus();});
    mobileSidebar.addEventListener('change',()=>{els.sidebar.classList.remove('open');applySidebar();});
    $('temporary-chat').addEventListener('click',()=>startNewChat(true));$('exit-temporary').addEventListener('click',()=>startNewChat());
    $('open-highlights').addEventListener('click',showHighlights);$('open-palette').addEventListener('click',openPalette);$('top-palette').addEventListener('click',openPalette);
    $('palette-search').addEventListener('input',renderPalette);
    $('palette-dialog').addEventListener('keydown',ev=>{
      const list=[...$('palette-results').querySelectorAll('button:not(:disabled)')],index=list.indexOf(document.activeElement);
      if(ev.key==='ArrowDown'||ev.key==='ArrowUp'){ev.preventDefault();if(list.length)list[index<0?(ev.key==='ArrowDown'?0:list.length-1):(index+(ev.key==='ArrowDown'?1:list.length-1))%list.length]?.focus();}
      else if(ev.key==='Enter'&&document.activeElement===$('palette-search')){ev.preventDefault();list[0]?.click();}
    });
    $('delete-dialog').addEventListener('close',commitDelete);
    $('studio-edit-close').addEventListener('click',()=>$('studio-edit-dialog').close());
    $('studio-edit-form').addEventListener('submit',ev=>{ev.preventDefault();const value=$('studio-edit-value').value.trim();if(!value)return;const action=editAction;editAction=null;$('studio-edit-dialog').close();action?.(value);});
    $('studio-edit-dialog').addEventListener('close',()=>{editAction=null;$('studio-edit-value').value='';});
    $('service-status').addEventListener('click',openStatus);$('refresh-status').addEventListener('click',()=>{if(!generating)void checkHealth();});
    $('wide-reading').addEventListener('change',()=>{wideReading=$('wide-reading').checked;applyReading();persist();});
    const wrap=$('attachment-menu-wrap'),trigger=$('attachment-menu-trigger');
    trigger.addEventListener('click',()=>{const menu=$('attachment-menu'),open=menu.hidden;menu.hidden=!open;trigger.setAttribute('aria-expanded',String(open));updateGuestControls();if(open)menu.querySelector('button:not(:disabled)')?.focus();});
    $('attachment-menu').addEventListener('click',ev=>{if(ev.target.closest('button')){closeAttachmentMenu();if(!document.querySelector('dialog[open]'))trigger.focus({preventScroll:true});}});
    $('menu-focus').addEventListener('click',()=>workspace.open());
    document.addEventListener('pointerdown',ev=>{if(!wrap.contains(ev.target))closeAttachmentMenu();});
    wrap.addEventListener('focusout',ev=>{if(ev.relatedTarget&&!wrap.contains(ev.relatedTarget))closeAttachmentMenu();});
    wrap.addEventListener('keydown',ev=>{if(ev.key==='Escape'){ev.stopPropagation();closeAttachmentMenu();trigger.focus();}});
  }
  function messageNode(message, index, messages) {
    const el = document.createElement('article');
    el.className = `message ${message.role}`;
    if(message.status==='loading'){el.dataset.phase=message.content?'responding':message.progress&&/reconnect|offline|recovery|trying/i.test(message.progress)?'reconnecting':'thinking';if(message.content)el.classList.add('is-streaming');}
    el.innerHTML = `<div class="message-avatar">${message.role === 'user' ? 'Y' : '<span class="mini-resonance" aria-hidden="true"><i style="--bar:12;--order:0"></i><i style="--bar:22;--order:1"></i><i style="--bar:35;--order:2"></i><i style="--bar:19;--order:3"></i><i style="--bar:44;--order:4"></i><i style="--bar:27;--order:5"></i><i style="--bar:35;--order:6"></i><i style="--bar:22;--order:7"></i><i style="--bar:12;--order:8"></i></span>'}</div><div class="message-body"><div class="message-header">${message.role === 'user' ? 'You' : 'ECHO'}</div><div class="message-content"></div><div class="message-actions"></div></div>`;
    const content = el.querySelector('.message-content');
    if(message.imageId && message.status==='done'){
      content.textContent=message.content;
      const src=imageMedia.get(message.imageId);
      if(src){const img=document.createElement('img');img.className='generated-image';img.src=src;img.alt='Generated image';const link=document.createElement('a');link.className='secondary-btn';link.href=src;link.download=message.imageMime==='image/png'?'echo-image.png':'echo-image.jpg';link.textContent='Download image';content.append(img,link,makeButton('Full preview',()=>window.EchoPlus?.imagePreview(src),'secondary-btn'),makeButton('Download selected crop',()=>window.EchoPlus?.cropImage(src,message.imageRatio||'original'),'secondary-btn'));}else{content.append(document.createTextNode(' Image is no longer available in this page session.'));}
    }else if(message.videoId){
      if(message.status==='error'&&message.errorKind!=='cancel'){content.append(window.EchoErrors.panel(message.httpStatus,message.content,message.errorKind));}else if(message.content)content.append(document.createTextNode(message.content));
      content.append(video.card(message,()=>{const chat=activeChat();if(!chat||generating)return;void requestVideo(chat,message.videoPlan,message);},()=>{const chat=activeChat();if(!chat||generating||!message.videoPlan)return;window.EchoPlus?.videoEditor(message.videoPlan,plan=>{if(activeChat()===chat&&!generating)void requestVideo(chat,plan,message);});}));
    }
    else if (message.status === 'loading' && !message.content) {
      content.innerHTML = '<span class="thinking-dots studio-thinking" aria-label="ECHO is thinking"><span class="reply-resonance" aria-hidden="true"><i style="--bar:12;--order:0"></i><i style="--bar:22;--order:1"></i><i style="--bar:35;--order:2"></i><i style="--bar:19;--order:3"></i><i style="--bar:44;--order:4"></i><i style="--bar:27;--order:5"></i><i style="--bar:35;--order:6"></i><i style="--bar:22;--order:7"></i><i style="--bar:12;--order:8"></i></span></span>';
      if (message.progress) { const note=document.createElement('span'); note.className='recovery-progress'; note.setAttribute('role','status'); note.textContent=message.progress; content.append(note); }
    }
    else if (message.status === 'error') { content.classList.add('message-error'); if(message.recoverable)content.classList.add('connection-notice'); if(message.errorKind==='cancel'||message.content==='Response stopped.')content.textContent=message.content;else{content.classList.add('lost-signal-container');content.append(window.EchoErrors.panel(message.httpStatus,message.content,message.errorKind));} }
    else content.innerHTML = markdown(message.content);
    if (message.role === 'assistant' && message.actualMode && MODE_LABEL[message.actualMode]) {
      const tag = document.createElement('span');
      tag.className = 'reply-mode' + (message.actualMode !== message.requestedMode ? ' fallback-mode' : '');
      tag.textContent = MODE_LABEL[message.actualMode] + (message.actualMode !== message.requestedMode ? ' · fallback' : '');
      tag.title = message.actualMode !== message.requestedMode ? 'The selected model was temporarily unavailable. Your preferred mode is unchanged.' : 'Model used for this response';
      el.querySelector('.message-header').append(tag);
    }
    if (message.interrupted) {
      const note=document.createElement('div'); note.className='interrupted-note';
      note.textContent='Response interrupted. The text above has been preserved.';
      content.append(note);
    }
    if(message.role==='user'&&message.fileNames?.length){
      const list=document.createElement('div');list.className='sent-file-list';
      for(const name of message.fileNames){const chip=document.createElement('span');chip.textContent=name;list.append(chip);}
      content.prepend(list);
    }
    if(message.role==='assistant'&&message.status==='done')workspace.renderEvidence(content,message);
    const actions = el.querySelector('.message-actions');
    if(!temporaryMode&&message.status==='done'){
      if(message.role==='assistant'){const mark=makeButton(message.highlighted?'Bookmarked':'Bookmark',()=>toggleHighlight(message),'message-action highlight-action','bookmark');mark.setAttribute('aria-pressed',String(!!message.highlighted));actions.append(mark);}
      if(message.role==='user'&&!message.fileNames?.length)actions.append(makeButton('Edit & resend',()=>editMessage(index,message),'message-action','pen'));
      actions.append(makeButton('Branch',()=>branchChat(index),'message-action','branch'));
    }
    if (message.content && message.status === 'done'&&!message.videoId) {
      const copy = document.createElement('button'); copy.type='button';copy.className='message-action';copy.innerHTML=icon('copy')+' Copy';
      copy.addEventListener('click', () => copyText(message.content,copy)); actions.append(copy);
      if(message.role==='assistant'&&!message.imageId&&!message.videoId){actions.append(makeButton('Canvas',()=>window.EchoPlus?.canvas(message.content),'message-action'),makeButton('Read aloud',()=>window.EchoPlus?.speak(message.content),'message-action'));if(message.versions?.length>1){const v=message.versionIndex||0;const prev=makeButton('‹',()=>switchVersion(message,v-1),'message-action');prev.disabled=v===0;const next=makeButton('›',()=>switchVersion(message,v+1),'message-action');next.disabled=v>=message.versions.length-1;const label=document.createElement('span');label.className='plus-version-label';label.textContent=(v+1)+' / '+message.versions.length;actions.append(prev,label,next);}}
      if (message.role === 'assistant' && index === messages.length - 1) {
        const regenerate = document.createElement('button');regenerate.type='button';regenerate.className='message-action';regenerate.innerHTML=icon('refresh')+' Regenerate';
        regenerate.addEventListener('click', regenerateAnswer);actions.append(regenerate);
      }
    }
    if (message.role === 'assistant' && index === messages.length - 1 && message.status === 'error'&&!message.videoPlan) {
      const retry = document.createElement('button'); retry.type='button'; retry.className='message-action retry-response';
      retry.innerHTML=icon('refresh')+' Retry response';
      retry.addEventListener('click',regenerateAnswer); actions.append(retry);
    }
    return el;
  }
  let renderedChatId=null;
  function nearBottom(){return els.view.scrollHeight-els.view.clientHeight-els.view.scrollTop<=48;}
  function scrollBottom() { els.view.scrollTop = els.view.scrollHeight; }
  function switchVersion(message,index){if(generating||!message.versions?.[index])return;const selected=message.versions[index];message.content=selected.content;message.actualMode=selected.actualMode;message.requestedMode=selected.requestedMode;message.versionIndex=index;persist();renderMessages(false,false);}
  function renderMessages(newTurn=false,scroll=true) {
    const chat = activeChat();
    const id=chat?.id||null,previousTop=els.view.scrollTop,follow=scroll&&(newTurn||id!==renderedChatId||nearBottom());
    renderedChatId=id;
    chatSearch.setChat(id);
    els.messages.replaceChildren();
    if (!chat) {window.EchoMotion?.messages(null,els.messages);return;}
    chat.messages.forEach((m, i) => els.messages.append(messageNode(m, i, chat.messages)));
    window.EchoMotion?.messages(chat,els.messages,newTurn);
    if(chatSearch.isOpen())chatSearch.refresh();
    else if(follow)scrollBottom();else els.view.scrollTop=previousTop;
  }
  function renderAll(newTurn=false) {
    const chat = activeChat();
    window.EchoPlus?.modelChanged(model);
    els.title.textContent = temporaryMode?'Temporary conversation':chat?.title || 'New conversation';
    $('temporary-notice').hidden=!temporaryMode;
    $('temporary-chat').classList.toggle('active',temporaryMode);
    els.welcome.hidden = !!chat;
    els.view.hidden = !chat;
    renderHistory();
    renderMessages(newTurn);
    updateSend();
  }
  function resizeInput() {
    els.input.style.height = 'auto';
    els.input.style.height = Math.min(els.input.scrollHeight, 170) + 'px';
  }
  function setAccessLock(el,locked,reason='Sign in with Google to unlock'){if(!el)return;el.dataset.accessLocked=String(locked);if(locked){el.disabled=true;el.setAttribute('aria-disabled','true');el.title=reason;}else{if(el.getAttribute('aria-disabled')==='true')el.removeAttribute('aria-disabled');if(el.title==='Sign in with Google to unlock'||el.title==='Sign in and verify your account to use cloud voice'||el.title===IMAGE_UNAVAILABLE)el.removeAttribute('title');}}
  function updateGuestControls(){const guest=!!window.EchoAuth?.guest(),voiceLocked=!window.EchoAuth?.signedIn();for(const option of $('model-options').querySelectorAll('[data-model]')){option.disabled=guest&&option.dataset.model!=='quick';setAccessLock(option,option.disabled);}
    for(const id of ['attach-button','menu-focus','menu-video']){const el=$(id);el.disabled=generating||((id==='attach-button'||id==='menu-focus')&&workspace.isBusy())||guest;setAccessLock(el,guest);}
    const image=$('menu-image'),imageLocked=!imageAccess();
    image.disabled=generating||imageLocked;
    image.dataset.unavailable=String(!imageAvailable);
    image.dataset.loadingState=capabilityState==='checking'?'loading':imageAvailable?'ready':'unavailable';
    setAccessLock(image,imageLocked,!imageAvailable?IMAGE_UNAVAILABLE:'Sign in with Google to unlock');
    if(capabilityState==='checking'&&imageLocked)image.title='Checking image generation availability…';
    const imageOption=els.model.querySelector('option[value="image"]');if(imageOption)imageOption.disabled=imageLocked;
    const mic=$('voice-input');mic.dataset.loadingState=accountInitializing()?'loading':voiceLocked?'unavailable':'ready';mic.disabled=generating||voiceLocked;setAccessLock(mic,voiceLocked,'Sign in and verify your account to use cloud voice');if(!voiceLocked)mic.title='Dictate using cloud transcription';
  }
  function updateSend() {
    els.send.disabled = accountInitializing() || generating || (model==='image'&&!imageAccess()) || workspace.isBusy() || (!els.input.value.trim()&&(['video','image'].includes(model)||!workspace.hasFiles()));
    els.send.hidden = generating;
    els.stop.hidden = !generating;
    els.model.disabled = generating;
    $('reasoning-effort').disabled=generating;
    $('model-trigger').disabled=generating;$('clear-creative').disabled=generating;$('voice-input').disabled=generating;
    $('attachment-menu-trigger').disabled=generating;
    if(generating){closeModelPicker();closeAttachmentMenu();}
    workspace.render();updateGuestControls();
    if($('status-dialog').open)updateStatusDialog();
  }
  function syncModelPicker(){
    const creative=['video','image'].includes(model), selected=creative?lastChatModel:model;
    $('model-picker').dataset.mode=selected;
    $('model-trigger-label').textContent=MODE_LABEL[selected];
    $('creative-mode').hidden=!creative;$('creative-label').textContent=creative?MODE_LABEL[model]:'';$('clear-creative').disabled=generating;
    $('reasoning-control').hidden=model!=='advanced';
    $('reasoning-effort').value=reasoningEffort;
    els.input.maxLength=['advanced','developer'].includes(model)?12000:6500;
    els.input.placeholder=model==='video'?'Describe the video you want to create…':model==='image'?'Describe the image you want to create…':'Ask ECHO anything...';
    $('model-trigger').setAttribute('aria-label','Choose AI model: '+MODE_LABEL[selected]);
    $('model-options').querySelectorAll('[data-model]').forEach(o=>o.setAttribute('aria-selected',String(o.dataset.model===selected)));
  }
  function closeModelPicker(focus=false){
    $('model-options').hidden=true;
    $('model-trigger').setAttribute('aria-expanded','false');
    if(focus&&!$('model-trigger').disabled)$('model-trigger').focus();
  }
  function openModelPicker(){
    if(generating)return;
    const menu=$('model-options');menu.hidden=false;
    $('model-trigger').setAttribute('aria-expanded','true');
    // Clamp fixed-position menu to the viewport, including small/mobile layouts.
    const box=$('model-trigger').getBoundingClientRect();
    const width=Math.min(320,window.innerWidth-24);
    menu.style.width=width+'px';
    menu.style.left=Math.max(12,Math.min(box.left,window.innerWidth-width-12))+'px';
    menu.style.bottom=(window.innerHeight-box.top+10)+'px';
    menu.style.maxHeight=Math.max(100,box.top-22)+'px';
    menu.querySelector('[aria-selected="true"]')?.focus();
  }
  function bindModelPicker(){
    const trigger=$('model-trigger'),menu=$('model-options'),picker=$('model-picker');
    trigger.addEventListener('click',()=>menu.hidden?openModelPicker():closeModelPicker());
    trigger.addEventListener('keydown',ev=>{if(['ArrowDown','ArrowUp'].includes(ev.key)){ev.preventDefault();openModelPicker();}});
    menu.addEventListener('click',ev=>{
      const option=ev.target.closest('[data-model]');
      if(!option||option.disabled||generating||!Object.hasOwn(MODE_LABEL,option.dataset.model))return;
      els.model.value=option.dataset.model;els.model.dispatchEvent(new Event('change',{bubbles:true}));closeModelPicker(true);
    });
    menu.addEventListener('keydown',ev=>{
      const list=Array.from(menu.querySelectorAll('[data-model]:not(:disabled)')),i=list.indexOf(document.activeElement);
      if(ev.key==='Escape'){ev.preventDefault();ev.stopPropagation();closeModelPicker(true);}
      else if(['ArrowDown','ArrowUp','Home','End'].includes(ev.key)){ev.preventDefault();list[ev.key==='Home'?0:ev.key==='End'?list.length-1:(i+(ev.key==='ArrowDown'?1:list.length-1))%list.length]?.focus();}
    });
    picker.addEventListener('focusout',ev=>{if(ev.relatedTarget&&!picker.contains(ev.relatedTarget))closeModelPicker();});
    document.addEventListener('pointerdown',ev=>{if(!picker.contains(ev.target))closeModelPicker();});
    window.addEventListener('resize',()=>closeModelPicker());
  }
  async function copyText(value,button) {
    try { await navigator.clipboard.writeText(value); window.EchoMotion?.confirmAction?.(button); showToast('Copied to clipboard.'); }
    catch { showToast('Clipboard unavailable. Select the text to copy it.'); }
  }
  function stopGeneration() {
    if (controller) controller.abort();
    controller = null; generating = false;
    if(navigator.onLine===false)setPresence('offline','Offline','Reconnect to use ECHO.');else void checkHealth();
    const chat = activeChat();
    const last = chat?.messages.find(m=>m.videoId&&m.status==='loading')||chat?.messages.at(-1);
    if (last?.role === 'assistant' && last.status === 'loading'&&last.videoId){last.status='error';last.content='Video creation stopped.';last.videoState={...last.videoState,phase:'cancel'};}
    else if (last?.role === 'assistant' && last.status === 'loading') {
      if(last.versions?.length){const prior=last.versions.at(-1);Object.assign(last,prior,{status:'done',versionIndex:last.versions.length-1});}
      else if (last.content) { last.status = 'done'; last.interrupted = true; }
      else { last.content = 'Response stopped.'; last.status = 'error'; }
    }
    persist(); renderAll();
  }
  function makeChatIfNeeded(firstPrompt,files=[]) {
    let chat = activeChat();
    if (chat) return chat;
    chat = {id:uid(),title:temporaryMode?'Temporary conversation':titles.local(firstPrompt,files),titleSource:'local',titleAttempted:false,updated:Date.now(),messages:[],projectId:temporaryMode?null:(window.EchoPlus?.projectFilter()||null),folder:'active'};
    if(temporaryMode){temporaryChat=chat;}else addSavedChat(chat);
    activeId=chat.id;
    return chat;
  }
  function parseSseEvent(raw, onChunk, onActivity=()=>{}) {
    const lines = raw.split('\n');
    const data = lines.filter(line => line.startsWith('data:')).map(line => line.slice(5).trimStart()).join('\n').trim();
    if (!data || data === '[DONE]') return;
    try {
      const item = JSON.parse(data);
      onActivity();
      if(item.type==='response.failed'||item.type==='error')throw classifyChatFailure(Number(item.response?.error?.status||item.status||0),item.response?.error?.message||item.message||'AI response failed.');
      if(item.type==='response.incomplete')throw new ChatFailure('The model reached its response limit.',false,'length');
      // Responses API reasoning events are deliberately never shown or stored.
      if(item.type==='response.output_text.delta'){if(typeof item.delta==='string')onChunk(item.delta);return;}
      if(item.type?.startsWith('response.'))return;
      if (item.error) {
        const detail = typeof item.error === 'string' ? item.error : (item.error.message || '');
        throw classifyChatFailure(Number(item.error?.status || 0), detail);
      }
      const delta = typeof item.response === 'string' ? item.response
        : item.choices?.[0]?.delta?.content ?? item.choices?.[0]?.message?.content ?? '';
      if (delta) onChunk(String(delta));
    } catch (e) { if (e instanceof SyntaxError) return; throw e; }
  }
  async function readStream(response, onChunk, onActivity=()=>{}) {
    const reader = response.body?.getReader();
    if (!reader) throw new Error('Streaming was interrupted.');
    const decoder = new TextDecoder();
    let buffer = '';
    while (true) {
      const {value, done} = await reader.read();
      if (done) break;
      onActivity();
      buffer = (buffer + decoder.decode(value, {stream:true})).replace(/\r\n/g,'\n');
      let boundary;
      while ((boundary = buffer.indexOf('\n\n')) !== -1) {
        const part = buffer.slice(0,boundary);buffer = buffer.slice(boundary+2);
        parseSseEvent(part,onChunk,onActivity);
      }
    }
    buffer += decoder.decode();
    if (buffer.trim()) parseSseEvent(buffer,onChunk,onActivity);
  }
  function updateStreamingMessage(chat, target) {
    if (activeId !== chat.id) return;
    const last = els.messages.lastElementChild;
    if (!last) return;
    const follow=nearBottom(),previousTop=els.view.scrollTop;
    const content = last.querySelector('.message-content');
    if (content) {content.innerHTML = markdown(target.content);window.EchoMotion?.stream(target,content);last.classList.add('is-streaming');last.dataset.phase='responding';}
    if(chatSearch.isOpen())chatSearch.schedule();else if(follow)scrollBottom();else els.view.scrollTop=previousTop;
  }
  class ChatFailure extends Error {
    constructor(message, retryable=false, kind='service', httpStatus=null) {
      super(message); this.name='ChatFailure'; this.retryable=retryable; this.kind=kind;this.httpStatus=Number.isInteger(httpStatus)&&httpStatus>=400&&httpStatus<=599?httpStatus:null;
    }
  }
  function classifyChatFailure(status, detail='') {
    const message=String(detail || '');
    const failure=(message,retryable=false,kind='service')=>new ChatFailure(message,retryable,kind,status);
    if (/daily|free AI usage allowance|neurons|quota|billing|paid plan|provider plan|not configured/i.test(message)) {
      return failure(message || 'ECHO has reached its shared free AI allowance.',false,'limit');
    }
    // All explicit rate limits are respected: no automatic retries or model switching.
    if (status === 429 || /rate.limit|too many requests|capacity|\b429\b/i.test(message)) {
      return failure(message || 'ECHO is busy or rate limited. Please try again later.',false,'limit');
    }
    if (status === 401 || status === 403) {
      return failure('ECHO cannot access its AI service right now. Please report this issue.');
    }
    const transient = [408,500,502,503,504,520,521,522,523,524].includes(status)
      || /temporarily unavailable|service is busy|empty answer|network|connection|timeout|timed out/i.test(message);
    return failure(message || (transient ? 'ECHO could not reach the AI service.' : 'The AI service could not process your message.'), transient);
  }
  function waitForRecovery(signal,delay) {
    return new Promise((resolve,reject)=>{
      if (signal.aborted) { reject(new ChatFailure('Response stopped.')); return; }
      let timer;
      const onAbort=()=>{clearTimeout(timer);signal.removeEventListener('abort',onAbort);reject(new ChatFailure('Response stopped.'));};
      signal.addEventListener('abort',onAbort,{once:true});
      timer=setTimeout(()=>{signal.removeEventListener('abort',onAbort);resolve();},delay);
    });
  }
  function setPresence(state,label,detail){
    healthVersion++;
    els.presence.dataset.state=state;
    $('presence-label').textContent=label;
    els.presence.title=detail;
    if($('status-dialog')?.open)updateStatusDialog();
  }
  async function waitForConnection(chat,target,signal,deadline){
    if(navigator.onLine!==false)return;
    setPresence('offline','Offline','Waiting for your internet connection.');
    setRecoveryProgress(chat,target,'You’re offline. Your message is saved; waiting to reconnect…');
    await new Promise((resolve,reject)=>{
      let timer;
      const clean=()=>{clearTimeout(timer);window.removeEventListener('online',online);signal.removeEventListener('abort',abort);};
      const online=()=>{clean();resolve();};
      const abort=()=>{clean();reject(new ChatFailure('Response stopped.'));};
      if(signal.aborted){abort();return;}
      window.addEventListener('online',online,{once:true});signal.addEventListener('abort',abort,{once:true});
      timer=setTimeout(()=>{clean();reject(new ChatFailure('You’re still offline. Your message is saved.',false,'offline'));},Math.max(0,Math.min(30000,deadline-Date.now()-1000)));
      if(navigator.onLine!==false)online();
    });
  }
  function setRecoveryProgress(chat,target,message) {
    target.progress=message;
    if (activeId === chat.id) renderMessages();
  }
  async function performChatAttempt(chat,target,requestMessages,attemptMode,preference,signal,timeoutMs,packet,effort='medium') {
    const advancedMode=['advanced','developer'].includes(attemptMode);
    const attemptController = new AbortController();
    let timedOut=false;
    const onAbort=()=>attemptController.abort();
    signal.addEventListener('abort',onAbort,{once:true});
    if (signal.aborted) onAbort();
    let idleTimer;
    const timer=setTimeout(()=>{timedOut=true;attemptController.abort();},timeoutMs);
    const resetIdle=()=>{clearTimeout(idleTimer);idleTimer=setTimeout(()=>{timedOut=true;attemptController.abort();},advancedMode?75000:25000);};
    try {
      const endpoint = useCloudflare ? apiUrl(advancedMode?'/api/advanced-chat':'/api/chat') : OVH_API;
      const cloudMessages=[];
      let contextChars=0;
      for(let i=requestMessages.length-1;i>=0&&cloudMessages.length<(advancedMode?14:8);i--){
        const source=requestMessages[i],m={role:source.role,content:source.content.slice(0,advancedMode?(source.role==='user'?12000:24000):6500)};
        if(contextChars+m.content.length>(advancedMode?36000:12000)) break;
        cloudMessages.unshift(m); contextChars+=m.content.length;
      }
      while(cloudMessages.length&&cloudMessages[0].role!=='user')cloudMessages.shift();
      const payload = useCloudflare ? {messages:cloudMessages,mode:attemptMode,instructions:preference,...(attemptMode==='advanced'?{reasoningEffort:effort}:{}),...(packet?.image?{image:packet.image}:{})} : {
        model:OVH_MODELS[attemptMode]||OVH_MODELS.quick,
        messages:[
          {role:'system',content:AI_SYSTEM+'\nCurrent selected ECHO mode: '+(attemptMode==='quick'?'Quick (gpt-oss-20b)':'Balanced (Meta-Llama-3_3-70B-Instruct)')+(preference?'\nStyle preference: '+preference:'')},
          ...requestMessages
        ],
        stream:true,max_tokens:attemptMode==='quick'?850:1100
      };
      const response=await fetch(endpoint,{
        method:'POST',headers:useCloudflare?await (window.EchoAuth?.headers()||{'content-type':'application/json'}):{'content-type':'application/json'},
        body:JSON.stringify(payload),signal:attemptController.signal
      });
      if(!response.ok){
        const data=await response.json().catch(()=>({}));
        const detail=typeof data.error==='string'?data.error:data.error?.message;
        if(data.code==='sign_in_required'){window.EchoAuth?.updateRequired(true);window.EchoAuth?.open(detail);throw new ChatFailure(detail||'Sign in to continue.',false,'access',response.status);}
        if(advancedMode&&response.status===404)throw new ChatFailure('Vazel 1 Pro and Developer require the updated Cloudflare Worker. Please ask the site owner to deploy it.',false,'access',response.status);
        if(attemptMode==='developer'&&packet?.image&&response.status===400&&/invalid advanced chat request|remove images/i.test(detail||''))throw new ChatFailure('Developer image analysis requires the updated Cloudflare Worker. Please ask the site owner to deploy it.',false,'access',response.status);
        const failure=classifyChatFailure(response.status,detail);
        // Respect an explicit Retry-After response even if it is a server error.
        if(response.headers.get('retry-after'))failure.retryable=false;
        throw failure;
      }
      if((response.headers.get('content-type')||'').includes('text/event-stream')){
        resetIdle();
        await readStream(response,chunk=>{
          if(signal.aborted||attemptController.signal.aborted)return;
          resetIdle();
          target.actualMode=attemptMode;
          target.content+=chunk;
          updateStreamingMessage(chat,target);
        },resetIdle);
      }else{
        const data=await response.json();
        if(signal.aborted||attemptController.signal.aborted)throw new ChatFailure('Response stopped.');
        if(data.error)throw classifyChatFailure(Number(data.error?.status||0),typeof data.error==='string'?data.error:data.error?.message);
        target.actualMode=attemptMode;
        target.content=typeof data.response==='string'?data.response:String(data.choices?.[0]?.message?.content||'');
      }
      if(signal.aborted)throw new ChatFailure('Response stopped.');
      if(timedOut)throw new ChatFailure('The AI response timed out. Please try again.',true,'timeout');
      if(!target.content.trim())throw new ChatFailure('The AI returned an empty answer. Please try again.',true);
      target.actualMode=attemptMode;
    }catch(e){
      if(signal.aborted)throw new ChatFailure('Response stopped.');
      if(timedOut)throw new ChatFailure('The AI response timed out. Please try again.',true,'timeout');
      if(e instanceof ChatFailure)throw e;
      if(e instanceof TypeError||e?.name==='NetworkError'||/failed to fetch|networkerror|load failed|streaming was interrupted|connection lost/i.test(String(e?.message||''))){
        throw new ChatFailure('The AI connection was interrupted.',true,'network');
      }
      throw new ChatFailure('ECHO could not complete the response. Please try again.');
    }finally{
      clearTimeout(timer);clearTimeout(idleTimer);
      signal.removeEventListener('abort',onAbort);
    }
  }
  async function requestAnswer(chat) {
    if(generating)return;
    generating=true; controller=new AbortController();
    const myController=controller;
    const signal=myController.signal;
    const packet=chat.messages.at(-1)?.filePacket;
    const requestedMode=packet?.image?(model==='developer'?'developer':'balanced'):model==='video'?'balanced':window.EchoAuth?.guest()?'quick':(window.EchoPlus?.routeModel(chat.messages.at(-1)?.content,model)||model);
    const preference=window.EchoPlus?.instructions(instructions,chat.projectId,typeof temporaryMode!=='undefined'&&temporaryMode)||instructions;
    const allowFallback=useCloudflare&&autoFallback&&!packet?.image&&!window.EchoAuth?.guest();
    const extended=['advanced','developer'].includes(requestedMode),effort=extended&&requestedMode==='advanced'?reasoningEffort:'medium';
    const deadline=Date.now()+(extended?300000:TOTAL_RESPONSE_MS);
    const target={role:'assistant',content:'',status:'loading',requestedMode,sources:packet?.sources||[],...(packet?.image?{progress:'Analyzing selected image with '+MODE_LABEL[requestedMode]+'…'}:extended?{progress:requestedMode==='advanced'?'Reasoning · '+effort+' effort…':'Preparing a technical response…'}:{})};
    const requestMessages=chat.messages.filter(m=>m.role==='user'||(m.role==='assistant'&&m.status==='done'))
      .slice(-14).map(m=>({role:m.role,content:m.content.slice(0,extended?(m.role==='user'?12000:24000):6500)}));
    if(packet&&requestMessages.length)requestMessages.at(-1).content=packet.prompt;
    const previous=chat.pendingVersions;delete chat.pendingVersions;
    if(previous?.length){target.versions=previous;target.versionIndex=previous.length-1;}
    chat.messages.push(target);
    renderAll(true);
    try{
      if(useCloudflare&&!isValidApi)throw new ChatFailure('The website owner must configure the AI backend.');
      if(extended&&!useCloudflare)throw new ChatFailure('The new models require ECHO’s Cloudflare backend.');
      if(packet?.image&&!useCloudflare)throw new ChatFailure('Image vision requires the Cloudflare backend.');
      // Three bounded attempts, plus one delayed attempt only after repeated transport errors.
      const attempts=[requestedMode,requestedMode];
      if(allowFallback)attempts.push(extended?(requestedMode==='advanced'?'developer':'advanced'):requestedMode==='quick'?'balanced':'quick');
      let networkOnly=true;
      for(let i=0;i<attempts.length;i++){
        if(signal.aborted)throw new ChatFailure('Response stopped.');
        if(i>0){
          setPresence('recovering','Reconnecting…','A temporary failure occurred. Recovering your message.');
          setRecoveryProgress(chat,target,i===1?'Reconnecting to ECHO…':i===2?'Trying '+MODE_LABEL[attempts[i]]+'…':'One final connection recovery attempt…');
          await waitForRecovery(signal,Math.min(RECOVERY_DELAYS[i],Math.max(0,deadline-Date.now()-1000)));
        }
        await waitForConnection(chat,target,signal,deadline);
        const remaining=deadline-Date.now();
        if(remaining<1000)throw new ChatFailure('The connection is taking longer than expected.',false,'network');
        const attemptMode=attempts[i],timeout=Math.min(attemptMode==='advanced'?125000:attemptMode==='developer'?110000:attemptMode==='quick'?35000:55000,remaining);
        setPresence('connecting','Connecting…','Contacting '+MODE_LABEL[attemptMode]+'.');
        if(i>0)setRecoveryProgress(chat,target,'Connecting to '+MODE_LABEL[attemptMode]+'…');
        try{
          await performChatAttempt(chat,target,requestMessages,attemptMode,preference,signal,timeout,packet,effort);
          target.status='done';target.progress='';
          setPresence('ready',useCloudflare?'Cloud AI · Free':'Free AI · limited','AI response received. Shared daily limits still apply.');
          break;
        }catch(e){
          networkOnly=networkOnly&&e.kind==='network';
          if(signal.aborted||target.content.length||!e.retryable)throw e;
          if(i===attempts.length-1){
            if(!extended&&allowFallback&&networkOnly&&attempts.length===3&&deadline-Date.now()>18000)attempts.push(requestedMode);
            else throw e;
          }
        }
      }
    }catch(e){
      // A previous request stopped by navigation must not overwrite a newer one.
      if(controller!==myController)return;
      if(target.content.length){
        target.status='done';target.interrupted=true;
        setPresence('recovering','Connection interrupted','Partial response preserved.');
      }else{
        target.status='error';target.httpStatus=signal.aborted?null:e?.httpStatus;target.errorKind=signal.aborted?'cancel':navigator.onLine===false?'offline':e?.kind||'service';
        const recoverable=e?.retryable||e?.kind==='network'||e?.kind==='offline';
        target.recoverable=Boolean(recoverable);
        target.content=signal.aborted?'Response stopped.':target.httpStatus?(e?.message||'The AI service returned an error.'):recoverable?(navigator.onLine===false?'You’re offline. Your message is saved. Reconnect and retry.':'The connection is taking longer than expected. Your message is saved — retry without retyping.'):(e?.message||'ECHO is temporarily unavailable. Please retry.');
        if(!signal.aborted)setPresence(e?.kind==='limit'?'limited':navigator.onLine===false?'offline':'recovering',e?.kind==='limit'?'AI limit reached':navigator.onLine===false?'Offline':'Connection paused','Your message is saved. Retry when available.');
      }
      target.progress='';
    }finally{
      if(controller===myController){
        controller=null;generating=false;
        if(target.versions?.length){if(target.status==='done'&&target.content&&!target.interrupted){target.versions=[...target.versions,{content:target.content,actualMode:target.actualMode,requestedMode:target.requestedMode}].slice(-5);target.versionIndex=target.versions.length-1;}else{const prior=target.versions.at(-1);Object.assign(target,prior,{status:'done',versionIndex:target.versions.length-1});}}
        chat.updated=Date.now();
        persist();renderAll();
      }
    }
  }
  async function requestVideo(chat,existing=null,reuse=null){
    if(generating)return;
    if(window.EchoAuth?.guest()){window.EchoAuth.open();return;}
    const user=reuse?chat.messages.slice(0,chat.messages.indexOf(reuse)).reverse().find(m=>m.role==='user'):chat.messages.at(-1);
    if(!user||user.role!=='user')return;
    let settings;try{settings=existing?window.EchoVideo.options(existing):video.options(user.content);}catch(e){showToast(e.message);return;}
    if(!existing&&(!useCloudflare||!isValidApi)){showToast('Video creation requires the Cloudflare AI service.');renderAll();return;}
    if(!window.VideoEncoder||!window.VideoFrame){showToast('Video rendering requires a browser with WebCodecs support.');renderAll();return;}
    cancelTitleRequest();generating=true;controller=new AbortController();const my=controller,signal=my.signal;
    const target=reuse||{role:'assistant',videoId:uid(),actualMode:'video',requestedMode:'video',status:'loading',content:'',videoExpanded:false};
    target.status='loading';target.content='';target.httpStatus=null;target.errorKind=null;target.videoState={phase:'requirements',elapsed:0,log:['Reading creative brief']};
    if(!reuse)chat.messages.push(target);
    // Re-rendering an earlier video preserves its original message position.
    renderAll(true);
    try{
      const output=await video.run({brief:user.content,settings,existing,signal,request:async(payload,requestSignal,activity)=>{
        const response=await fetch(apiUrl('/api/chat'),{method:'POST',headers:await (window.EchoAuth?.headers()||{'content-type':'application/json'}),cache:'no-store',body:JSON.stringify(payload),signal:requestSignal});activity();
        if(!response.ok){const error=await response.json().catch(()=>({}));if(error.code==='sign_in_required')window.EchoAuth?.open(error.error);throw window.EchoVideoRecovery.http(response.status,error.error,response.headers.get('Retry-After'));}
        if((response.headers.get('content-type')||'').includes('text/event-stream')){await response.body?.cancel().catch(()=>{});throw new window.EchoVideoRecovery.Failure('The owner must deploy the updated ECHO Cloudflare Worker to enable structured video generation.','access');}
        const data=await response.json();activity();if(data.videoPlan!==true)throw new window.EchoVideoRecovery.Failure('The owner must deploy the updated ECHO Cloudflare Worker to enable structured video generation.','access');return data.response;
      },onState:state=>{
        if(controller!==my)return;target.videoState=state;if(state.plan)target.videoPlan=state.plan;
        if(activeChat()===chat){const card=[...els.messages.querySelectorAll('.chat-video-card')].find(n=>n.dataset.videoId===target.videoId);if(card)video.paint(card,state);}
      }});
      if(controller!==my||signal.aborted)return;
      video.remember(target.videoId,output.blob);target.videoPlan=output.plan;target.videoState={phase:'done',elapsed:output.elapsed,log:output.log};target.status='done';target.content='Your video is ready.';
    }catch(e){
      if(controller!==my)return;
      target.status='error';target.httpStatus=signal.aborted?null:e?.httpStatus;target.errorKind=signal.aborted?'cancel':e?.kind||'service';target.content=signal.aborted?'Video creation stopped.':(e.message||'Video creation failed.')+(target.videoPlan?' Render the saved composition again without a new AI request.':' Your prompt is retained.');
      target.videoState={...target.videoState,phase:signal.aborted?'cancel':'error'};
    }finally{if(controller===my){controller=null;generating=false;chat.updated=Date.now();persist();renderAll();}}
  }
  function cancelTitleRequest(){
    if(titleController){titleController.abort();titleController=null;}
  }
  async function refineTitle(chat){
    if(window.EchoAuth?.guest()||!useCloudflare||!isValidApi||generating||!chats.includes(chat)||activeId!==chat.id||chat.titleSource!=='local'||chat.titleAttempted)return;
    const first=chat.messages.find(m=>m.role==='user'),answer=chat.messages.at(-1);
    if(!first||chat.messages.filter(m=>m.role==='user').length!==1||answer?.role!=='assistant'||answer.status!=='done'||answer.interrupted||!answer.content)return;
    chat.titleAttempted=true;persist();
    cancelTitleRequest();
    const ctl=new AbortController();titleController=ctl;
    const timeout=setTimeout(()=>ctl.abort(),10000),original=chat.title;
    try{
      const response=await fetch(apiUrl('/api/chat'),{method:'POST',cache:'no-store',headers:await (window.EchoAuth?.headers()||{'content-type':'application/json'}),body:JSON.stringify(titles.request(first.content,first.fileNames?.length?'':answer.content)),signal:ctl.signal});
      if(!response.ok)return;
      let raw='';
      if((response.headers.get('content-type')||'').includes('text/event-stream'))await readStream(response,chunk=>{raw+=chunk;if(raw.length>300){ctl.abort();throw Error('Title exceeds limit');}});
      else{const data=await response.json();raw=typeof data.response==='string'?data.response:'';}
      const title=titles.validate(raw);
      if(!ctl.signal.aborted&&title&&chats.includes(chat)&&chat.titleSource==='local'&&chat.title===original){
        chat.title=title;chat.titleSource='generated';persist();renderHistory();
        if(activeId===chat.id&&!temporaryMode)els.title.textContent=title;
      }
    }catch{}finally{clearTimeout(timeout);if(titleController===ctl)titleController=null;ctl.abort();}
  }
  async function respondAndName(chat){
    cancelTitleRequest();
    if(chat.messages.at(-1)?.videoMode){await requestVideo(chat);return;}
    if(chat.messages.at(-1)?.imageMode){await requestImage(chat);return;}
    await requestAnswer(chat);
    await refineTitle(chat);
  }
  async function requestImage(chat){
    if(generating)return;
    const user=chat.messages.at(-1);if(user?.role!=='user')return;
    if(!imageAvailable){showToast(IMAGE_UNAVAILABLE);return;}
    if(!imageAccess()){window.EchoAuth?.open();return;}
    generating=true;controller=new AbortController();const my=controller;
    const settings=user.imageSettings||{style:'natural',ratio:'original'};
    const target={role:'assistant',imageId:uid(),imageRatio:settings.ratio,actualMode:'image',requestedMode:'image',status:'loading',content:'',progress:'Creating image…'};
    chat.messages.push(target);renderAll(true);
    try{
      const response=await fetch(apiUrl('/api/image'),{method:'POST',headers:await (window.EchoAuth?.headers()||{'content-type':'application/json'}),cache:'no-store',body:JSON.stringify({prompt:user.content,style:settings.style}),signal:my.signal});
      if(!response.ok){const error=await response.json().catch(()=>({}));if(error.code==='sign_in_required')window.EchoAuth?.open(error.error);throw window.EchoErrors.error(response.status,error.error||'Image generation is not available.');}
      if(!/^image\/(?:jpeg|png)(?:;|$)/i.test(response.headers.get('content-type')||''))throw Error('Image generation requires the updated Worker.');
      const blob=await response.blob();if(blob.size>8*1024*1024||!blob.size)throw Error('Invalid image output.');
      if(controller!==my)return;
      while(imageMedia.size>=8){const key=imageMedia.keys().next().value;URL.revokeObjectURL(imageMedia.get(key));imageMedia.delete(key);}
      imageMedia.set(target.imageId,URL.createObjectURL(blob));target.imageMime=blob.type;target.status='done';target.content='Your image is ready.';
    }catch(e){if(controller===my){target.status='error';target.httpStatus=my.signal.aborted?null:e?.httpStatus;target.errorKind=my.signal.aborted?'cancel':'service';target.content=my.signal.aborted?'Image creation stopped.':String(e.message||'Image creation failed.');}}
    finally{if(controller===my){controller=null;generating=false;persist();renderAll();}}
  }
  const VOICE_MAX_MS=60000,VOICE_MAX_BYTES=750000;
  function voiceUI(phase,title='',detail=''){
    const status=$('voice-status'),button=$('voice-input');
    status.dataset.phase=phase;status.hidden=phase==='idle';$('voice-state').textContent=title;$('voice-detail').textContent=detail;
    $('voice-cancel').hidden=!['opening','processing','failed'].includes(phase);$('voice-retry').hidden=phase!=='failed';
    button.setAttribute('aria-pressed',String(phase==='listening'));button.setAttribute('aria-label',phase==='listening'?'Stop recording':phase==='processing'?'Transcribing recording':phase==='opening'?'Opening microphone':phase==='failed'?'Retry transcription':'Dictate prompt');
  }
  async function cloudDictate(){
    if(generating||recognition)return;
    if(!window.EchoAuth?.signedIn()){if(window.EchoAuth?.hasGoogleSession()){showToast('Checking your ECHO account before cloud transcription…');if(!await window.EchoAuth.verifySession()){showToast('Cloud voice needs a verified account. Open Account and retry verification.');return;}}else{window.EchoAuth?.open('Sign in to use cloud voice transcription.');return;}}
    if(generating||recognition)return;
    if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){showToast('Recording is unavailable in this browser.');return;}
    const auth=window.EchoAuth,session=auth.voiceSession();
    if(!auth.voiceConsent()){
      if(!window.confirm('Allow cloud voice transcription on this browser? Recordings (up to 60 seconds) are sent to Cloudflare Workers AI to convert speech to text. ECHO does not persist audio. Avoid sensitive information and recording others without permission. You can revoke consent in Preferences.'))return;
      if(!auth.setVoiceConsent(true))return;
    }
    let stream,recorder,timer,retryTimer,requestController,parts=[],blob=null,cancelled=false,uploading=false,attempts=0,totalBytes=0;
    const current=()=>!cancelled&&recognition===control&&auth.voiceSession()===session&&auth.voiceConsent();
    const releaseMic=()=>{clearTimeout(timer);stream?.getTracks().forEach(t=>t.stop());};
    const cleanup=()=>{cancelled=true;releaseMic();clearTimeout(retryTimer);requestController?.abort();parts=[];blob=null;if(recognition===control){recognition=null;voiceUI('idle');}};
    const retryable=(message)=>{if(!current()){cleanup();return;}if(attempts>=2){showToast(message+' Record again to retry.');cleanup();return;}voiceUI('failed','Transcription interrupted',message+' · Retry or discard.');retryTimer=setTimeout(cleanup,120000);};
    const upload=async()=>{
      if(uploading||!blob||!current())return;
      clearTimeout(retryTimer);uploading=true;attempts++;voiceUI('processing','Transcribing…','Microphone off · converting audio into editable text.');
      requestController=new AbortController();let timedOut=false;const timeout=setTimeout(()=>{timedOut=true;requestController.abort();},90000);
      try{
        const bytes=new Uint8Array(await blob.arrayBuffer());let binary='';
        for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
        const headers=await auth.headers();if(!current())return;
        const res=await fetch(apiUrl('/api/transcribe'),{method:'POST',headers,cache:'no-store',body:JSON.stringify({audio:btoa(binary)}),signal:requestController.signal});
        const data=await res.json().catch(()=>null);if(!current())return;
        if(!res.ok){
          const message=data?.error||('Cloud transcription returned HTTP '+res.status+'.');
          if([408,500,502,503,504].includes(res.status)){retryable(message);return;}
          showToast(message);cleanup();return;
        }
        if(typeof data?.text!=='string'||!data.text.trim()){showToast('No speech detected. Try again.');cleanup();return;}
        const prefix=els.input.value;els.input.value=(prefix+(prefix?' ':'')+data.text.trim()).slice(0,els.input.maxLength);els.input.dispatchEvent(new Event('input',{bubbles:true}));cleanup();
      }catch(e){if(current())retryable(timedOut?'The transcription request timed out.':'Could not connect to cloud transcription. Check your connection.');}
      finally{clearTimeout(timeout);uploading=false;}
    };
    const control={session,stop:()=>{if(recorder?.state==='recording')recorder.stop();else if(!uploading&&blob)void upload();else if(!blob&&!uploading)cleanup();},retry:()=>void upload(),abort:()=>{if(recorder?.state==='recording')recorder.stop();cleanup();}};
    recognition=control;voiceUI('opening','Opening microphone…','Waiting for microphone access.');
    try{
      stream=await navigator.mediaDevices.getUserMedia({audio:true});
      if(!current()){cleanup();return;}
      const mime=['audio/webm;codecs=opus','audio/mp4','audio/webm'].find(x=>MediaRecorder.isTypeSupported?.(x));
      recorder=new MediaRecorder(stream,{audioBitsPerSecond:48000,...(mime?{mimeType:mime}:{})});
      recorder.ondataavailable=e=>{if(!current()||!e.data.size)return;totalBytes+=e.data.size;if(totalBytes>VOICE_MAX_BYTES){showToast('Recording exceeded the upload size limit. Try a shorter recording.');control.abort();return;}parts.push(e.data);};
      recorder.onerror=()=>{cleanup();showToast('Could not record audio.');};
      recorder.onstop=()=>{releaseMic();if(!current()){cleanup();return;}blob=new Blob(parts,{type:recorder.mimeType});parts=[];if(!blob.size||blob.size>VOICE_MAX_BYTES){showToast('Recording is empty or too large.');cleanup();return;}void upload();};
      recorder.start(1000);voiceUI('listening','Listening…','Whisper · click microphone to stop · up to 60 seconds');timer=setTimeout(()=>control.stop(),VOICE_MAX_MS);
    }catch(e){cleanup();showToast(e?.name==='NotAllowedError'?'Microphone permission was denied.':'Could not open microphone.');}
  }
  function dictate(){
    if(generating)return;
    if(recognition){recognition.stop();return;}
    void cloudDictate();
  }
  function send() {
    if (accountInitializing() || generating || workspace.isBusy()) return;
    if(model==='image'&&!imageAccess()){showToast(IMAGE_UNAVAILABLE);return;}
    if(recognition){recognition.stop();return;}
    if(window.EchoAuth?.guest()&&(model!=='quick'||workspace.hasFiles())){window.EchoAuth.open();return;}
    if(['video','image'].includes(model)&&workspace.hasFiles()){showToast('Creative tools currently use text briefs. Clear attachments or switch to chat.');return;}
    const value = els.input.value.trim() || (workspace.hasFiles()?'Explain the selected material.':'');
    if(model==='video'){try{video.options(value);}catch(e){showToast(e.message);return;}if(!window.VideoEncoder||!window.VideoFrame){showToast('Video rendering requires a compatible browser with WebCodecs.');return;}if(value.length>1800){showToast('Video briefs are limited to 1,800 characters.');return;}}
    if (!value) return;
    if(model==='image'&&value.length>1800){showToast('Image briefs are limited to 1,800 characters.');return;}
    if(value.length>(['advanced','developer'].includes(model)?12000:6500)){showToast('This prompt exceeds the selected model’s message limit.');return;}
    let packet;try{packet=workspace.packet(value);}catch(e){showToast(e.message);return;}
    if(packet && value.length>1400){showToast('File questions are limited to 1,400 characters.');return;}
    const chat = makeChatIfNeeded(value,packet?.names||[]);
    workspace.adopt(chat.id);
    // Remove a failed answer when the visitor sends a fresh message.
    if (chat.messages.at(-1)?.status === 'error') chat.messages.pop();
    chat.messages.push({role:'user',content:value,status:'done',...(model==='video'?{videoMode:true}:{}),...(model==='image'?{imageMode:true,imageSettings:window.EchoPlus?.imageSettings()}:{}),...(packet?{filePacket:packet,fileNames:packet.names}:{})});
    chat.updated=Date.now();
    els.input.value='';resizeInput();updateSend();persist();
    void respondAndName(chat);
  }
  function regenerateAnswer() {
    if (accountInitializing()||generating||workspace.isBusy()) return;
    const chat = activeChat();
    if (!chat) return;
    const lastUser=chat.messages.at(-1)?.role==='assistant'?chat.messages.at(-2):chat.messages.at(-1);
    if(lastUser?.imageMode&&!imageAccess()){showToast(IMAGE_UNAVAILABLE);return;}
    if(lastUser?.fileNames?.length&&!lastUser.filePacket){showToast('Reattach the original files and send the question again. File data is not saved after refresh.');return;}
    if (chat.messages.at(-1)?.role === 'assistant'){const old=chat.messages.pop();if(old.status==='done'&&!old.videoId&&!old.imageId&&!lastUser?.videoMode&&!lastUser?.imageMode)chat.pendingVersions=(old.versions?.length?old.versions:[{content:old.content,actualMode:old.actualMode,requestedMode:old.requestedMode}]).slice(-4);}
    if (chat.messages.at(-1)?.role !== 'user') return;
    persist();void respondAndName(chat);
  }
  function exportChat() {
    const chat = activeChat();
    if (!chat || !chat.messages.length) {showToast('Start a conversation before exporting.');return;}
    if(window.EchoPlus){els.settings.close();window.EchoPlus.exportDialog(chat);return;}
    const contents = '# '+chat.title+'\n\n'+chat.messages.filter(m => m.status === 'done' || m.role === 'user')
      .map(m => `## ${m.role === 'user' ? 'You' : 'ECHO'}\n\n${m.content}`).join('\n\n---\n\n');
    const blob = new Blob([contents],{type:'text/markdown;charset=utf-8'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href=url;a.download='ECHO-conversation.md';a.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
    showToast('Conversation exported.');
  }
  async function checkHealth(){
    if(generating)return;
    const request=++healthRequest;
    healthController?.abort();healthController=null;lastHealthCheck=Date.now();
    capabilityState='checking';imageAvailable=false;healthError=null;updateSend();
    if(!useCloudflare){capabilityState='unavailable';updateSend();setPresence('ready','Free AI · limited','Anonymous hosted AI; provider limits apply.');return;}
    if(!isValidApi){capabilityState='unavailable';updateSend();setPresence('limited','AI setup needed','The owner needs to configure the Worker URL.');return;}
    if(navigator.onLine===false){capabilityState='unavailable';updateSend();setPresence('offline','Offline','Reconnect to use ECHO.');return;}
    setPresence('checking','Connecting…','Checking gateway, not running inference.');
    const version=healthVersion;
    for(let i=0;i<2;i++){
      const ctl=new AbortController();healthController=ctl;
      const timer=setTimeout(()=>ctl.abort(),i===0?4000:8000);
      try{
        const res=await fetch(apiUrl('/api/health'),{cache:'no-store',signal:ctl.signal});
        if(!res.ok)throw window.EchoErrors.error(res.status,'The ECHO gateway could not complete the health check.');
        const status=await res.json();
        if(typeof status?.ready!=='boolean')throw Error('Unexpected gateway response.');
        if(request!==healthRequest||navigator.onLine===false)return;
        window.EchoAuth?.updateRequired(status.visitorsNeedLogin,status.accountSetupReady);window.EchoPlus?.backupReady(status.encryptedBackup===true);
        workspace.setVision(status.ready===true&&status.vision===true);
        capabilityState='ready';imageAvailable=status.ready===true&&status.imageGeneration===true;updateSend();
        if(version!==healthVersion||generating)return;
        if(status.ready)setPresence('ready','Cloud AI · Free','Gateway reachable. Model availability and shared daily allowance can vary.');
        else setPresence('limited','AI setup needed','The AI binding is not ready.');
        return;
      }catch(e){
        if(request!==healthRequest)return;
        if(i===1||version!==healthVersion||generating){capabilityState='unavailable';imageAvailable=false;updateSend();}
        if(version!==healthVersion||generating)return;
        if(i===1){const kind=navigator.onLine===false?'offline':e?.name==='AbortError'?'timeout':e?.httpStatus?'service':'network';const message=kind==='offline'?'Your browser is offline.':kind==='service'?'The gateway returned an HTTP error.':kind==='timeout'?'The gateway did not respond in time.':'ECHO could not reach its AI gateway from this browser.';healthError={httpStatus:e?.httpStatus,message,kind};setPresence('recovering','Connection paused','Your chats are saved. Check the connection, or ask your network administrator if access is restricted.');return;}
      }finally{clearTimeout(timer);if(healthController===ctl)healthController=null;}
      await new Promise(resolve=>setTimeout(resolve,600));
      if(request!==healthRequest||version!==healthVersion||generating){if(request===healthRequest){capabilityState='unavailable';updateSend();}return;}
    }
  }
  function openPreferences(showModels) {
    $('cloud-voice-consent').disabled=!window.EchoAuth?.hasGoogleSession();$('cloud-voice-consent').checked=!!window.EchoAuth?.voiceConsent();
    closeModelPicker();
    els.instructions.value = instructions;
    $('wide-reading').checked=wideReading;
    $('auto-model-fallback').checked = autoFallback;
    const modelGuide = $('model-guide');
    if (showModels) modelGuide.open = true;
    els.settings.showModal();
    closeSidebar();
    if (showModels) modelGuide.scrollIntoView({block:'nearest'});
  }
  function bind() {
    $('new-chat').addEventListener('click',()=>startNewChat());
    for(const id of ['home-nav','brand-logo'])$(id).addEventListener('click',()=>{startNewChat();});
    for(const type of ['image','video'])$('menu-'+type).addEventListener('click',()=>{if(generating||(type==='image'&&!imageAccess()))return;els.model.value=type;els.model.dispatchEvent(new Event('change',{bubbles:true}));});
    $('clear-creative').addEventListener('click',()=>{els.model.value=lastChatModel;els.model.dispatchEvent(new Event('change',{bubbles:true}));els.input.focus();});
    $('voice-input').addEventListener('click',dictate);
    $('voice-cancel').addEventListener('click',()=>recognition?.abort());
    $('voice-retry').addEventListener('click',()=>recognition?.retry?.());
    bindStudio();chatSearch.bind();
    $('open-sidebar').addEventListener('click',openSidebar);

    els.scrim.addEventListener('click',()=>closeSidebar());
    els.search.addEventListener('input',renderHistory);
    els.send.addEventListener('click',send);
    els.stop.addEventListener('click',stopGeneration);
    els.input.addEventListener('input',()=>{resizeInput();updateSend();});
    els.input.addEventListener('keydown',e=>{
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {e.preventDefault();send();}
    });
    els.model.addEventListener('change',()=>{if(Object.hasOwn(MODE_LABEL,els.model.value)){if(els.model.value==='image'&&!imageAccess()){els.model.value=model;showToast(IMAGE_UNAVAILABLE);return;}if(window.EchoAuth?.guest()&&els.model.value!=='quick'){els.model.value=model;window.EchoAuth.open();return;}model=els.model.value;if(!['image','video'].includes(model))lastChatModel=model;syncModelPicker();window.EchoPlus?.modelChanged(model);updateSend();persist();}});
    $('reasoning-effort').addEventListener('change',()=>{const value=$('reasoning-effort').value;if(['low','medium','high'].includes(value)){reasoningEffort=value;persist();}});
    bindModelPicker();
    window.addEventListener('online',()=>{if(!generating)void checkHealth();});
    document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&!generating&&navigator.onLine!==false&&els.presence.dataset.state==='recovering'&&Date.now()-lastHealthCheck>=15000)void checkHealth();});
    window.addEventListener('offline',()=>{healthRequest++;healthController?.abort();healthController=null;capabilityState='unavailable';imageAvailable=false;healthError={kind:'offline',message:'Reconnect to use ECHO.'};updateSend();setPresence('offline','Offline','Your browser is offline.');});
    els.theme.addEventListener('click',toggleTheme);
    $('model-info').addEventListener('click',()=>{ openPreferences(true); });
    $('open-settings').addEventListener('click',()=>openPreferences(false));
    $('settings-form').addEventListener('submit',e=>{
      if (e.submitter?.value !== 'save') return;
      instructions=els.instructions.value.trim().slice(0,1200);
      autoFallback=$('auto-model-fallback').checked;
      if(window.EchoAuth?.hasGoogleSession()){window.EchoAuth.setVoiceConsent($('cloud-voice-consent').checked);if(!$('cloud-voice-consent').checked&&recognition?.session)recognition.abort();}
      persist();showToast('Preferences saved.');
    });
    $('export-chat').addEventListener('click',exportChat);
    els.messages.addEventListener('click',event=>{
      const btn=event.target.closest('.code-copy');
      if (btn) {const code=btn.closest('pre')?.querySelector('code')?.textContent;if(code) void copyText(code,btn);}
    });
    document.addEventListener('keydown',e=>{
      if ((e.ctrlKey||e.metaKey) && e.key.toLowerCase()===(window.EchoPlus?.shortcut()||'k')) {e.preventDefault();openPalette();}
      if ((e.ctrlKey||e.metaKey) && e.key.toLowerCase()==='f' && activeChat() && !document.querySelector('dialog[open]')) {e.preventDefault();chatSearch.open();}
      if (e.key==='Escape'&&!document.querySelector('dialog[open]')) {if(chatSearch.isOpen())chatSearch.close(true);else closeSidebar();}
    });
  }
  workspace.bind({toast:showToast,change:updateSend,isGenerating:()=>generating,getPrompt:()=>els.input.value,prompt:value=>{els.input.value=value;resizeInput();updateSend();els.input.focus();}});
  load();bind();
  window.EchoPlus?.bind({clearChats:()=>{if(generating||workspace.isBusy()||temporaryMode)throw Error('Finish the current operation and leave temporary chat first.');localStorage.removeItem(DATA_KEY);cancelTitleRequest();for(const c of chats){workspace.forget(c.id);for(const m of c.messages)if(m.videoId)video.forget(m.videoId);}for(const url of imageMedia.values())URL.revokeObjectURL(url);imageMedia.clear();chats=[];activeId=null;workspace.fresh();window.EchoPlus?.clearTransient();els.input.value='';resizeInput();renderAll();},importBackup:data=>{if(generating||workspace.isBusy()||temporaryMode)throw Error('Close temporary chat and finish the current operation first.');const incoming=data.chats.map(c=>({id:uid(),title:c.title,updated:Date.now(),titleSource:'manual',titleAttempted:true,pinned:false,folder:c.folder,projectId:null,messages:c.messages.map(m=>({...m,status:'done'}))}));if(chats.length+incoming.length>MAX_CHATS)throw Error('Not enough local chat slots. Export or delete existing conversations before restoring.');const next=[...incoming,...chats];const encoded=JSON.stringify(next.map(c=>({...c,messages:c.messages.filter(m=>m.status==='done'||m.role==='user').map(m=>({role:m.role,content:m.content,status:m.status,...(m.actualMode?{actualMode:m.actualMode,requestedMode:m.requestedMode}:{}),...(m.versions?{versions:m.versions,versionIndex:m.versionIndex}:{}),...(m.fileNames?{fileNames:m.fileNames}:{}),...(m.videoId&&m.videoPlan?{videoId:m.videoId,videoPlan:m.videoPlan}:{}),...(m.imageMode?{imageMode:true,imageSettings:m.imageSettings}:{}),...(m.videoMode?{videoMode:true}:{}),...(m.imageId?{imageId:m.imageId}:{}),...(m.highlighted?{highlighted:true}:{})}))})));localStorage.setItem(DATA_KEY,encoded);chats=next;renderAll();},chats:()=>chats,active:activeChat,temporary:()=>temporaryMode,busy:()=>generating||workspace.isBusy(),open:openChat,fresh:startNewChat,persist,render:renderAll,folder:moveFolder,delete:deleteChat,toast:showToast,prompt:(value,chatOnly=false)=>{if(generating)return;if(chatOnly&&['image','video'].includes(model)){model=window.EchoAuth?.guest()?'quick':lastChatModel;els.model.value=model;syncModelPicker();window.EchoPlus?.modelChanged(model);}els.input.value=value.slice(0,els.input.maxLength);resizeInput();updateSend();els.input.focus();},copy:copyText});
  let lastStudioAccount=null;
  function switchAccountWorkspace(account){
    // Save in-flight work only in the previous scope; cancel callbacks before changing keys.
    if(recognition)recognition.abort();
    if(generating)stopGeneration();
    cancelTitleRequest();
    pendingDelete=null;editAction=null;
    for(const dlg of document.querySelectorAll('dialog[open]'))if(dlg.id!=='echo-auth-dialog')dlg.close();
    for(const id of ['chat-actions-list','highlights-list','palette-results','source-text','plus-body','plus-video-scenes'])$(id)?.replaceChildren();
    for(const id of ['studio-edit-value','palette-search','chat-search','plus-settings-search','lens-text']){const el=$(id);if(el)el.value='';}
    window.EchoPlus?.clearTransient();
    leaveTemporary();
    for(const c of chats)for(const msg of c.messages)if(msg.videoId)video.forget(msg.videoId);
    for(const url of imageMedia.values())URL.revokeObjectURL(url);imageMedia.clear();
    activeId=null;els.input.value='';
    lastStudioAccount=account;
    DATA_KEY=window.EchoStorage.key('echo-chat-v2',account);PREF_KEY=window.EchoStorage.key('echo-prefs-v2',account);
    workspace.switchScope(account);
    window.EchoPlus?.switchScope(account);
    load();renderAll();resizeInput();
  }
  const applyAccount=()=>{
    const account=window.EchoAuth?.voiceSession()||null;
    if(account!==lastStudioAccount)switchAccountWorkspace(account);
    if(recognition?.session&&recognition.session!==account)recognition.abort();
    if(window.EchoAuth?.guest()&&model!=='quick'&&!generating){model=lastChatModel='quick';els.model.value=model;syncModelPicker();}updateSend();if($('palette-dialog').open)renderPalette();
  };window.addEventListener('echo-auth-change',applyAccount);applyAccount();
  renderAll();resizeInput();
  // Render the local workspace first; auth discovery and gateway capability lookup overlap.
  if(useCloudflare&&isValidApi){void window.EchoAuth?.start?.();updateSend();}
  void checkHealth();
})();
