/* Motion is presentation-only: no request, storage, text or focus changes. */
'use strict';
(()=>{
 const reduced=matchMedia('(prefers-reduced-motion: reduce)'),printing=matchMedia('print');
 const root=document.documentElement,playing=new Map();
 const allowed=()=>!reduced.matches&&!printing.matches&&!document.hidden;
 const cancel=()=>{for(const a of playing.values())a.cancel();playing.clear();};
 const animate=(node,frames,duration=240)=>{
  if(!allowed()||!node?.isConnected||!node.getClientRects().length||typeof node.animate!=='function')return;
  playing.get(node)?.cancel();
  const a=node.animate(frames,{duration,easing:'cubic-bezier(.22,1,.36,1)',fill:'none'});
  playing.set(node,a);
  const clear=()=>{if(playing.get(node)===a)playing.delete(node);};
  a.addEventListener('finish',clear,{once:true});a.addEventListener('cancel',clear,{once:true});
 };
 const visibility=()=>{root.classList.toggle('echo-motion-paused',document.hidden);if(!allowed())cancel();};
 reduced.addEventListener?.('change',visibility);printing.addEventListener?.('change',visibility);
 document.addEventListener('visibilitychange',visibility);window.addEventListener('beforeprint',cancel);window.addEventListener('pagehide',cancel);
 const lift=[{translate:'0 5px'},{translate:'0 0'}];
 const pop=[{scale:'.96'},{scale:'1.025',offset:.65},{scale:'1'}];
 // Weak keys follow the existing message objects across DOM rebuilds.
 // Restoring history never replays old messages; retries only accent new status.
 const state=new WeakMap();
 let activeChat;
 function messages(chat,container,newTurn=false){
  if(!chat){activeChat=null;return;}
  const same=activeChat===chat;activeChat=chat;
  for(const [i,message] of chat.messages.entries()){
   const node=container.children[i];if(!node)continue;
   const previous=state.get(message);
   const next={status:message.status,firstText:!!message.content,progress:message.progress||''};
   state.set(message,next);
   if(newTurn&&!previous&&i>=chat.messages.length-2){
    animate(node.querySelector('.message-body'),lift,message.role==='user'?220:300);
    animate(node.querySelector('.message-avatar'),pop,280);
   }else if(same&&previous?.status==='loading'&&next.status!=='loading'){
    animate(node.querySelector(next.status==='error'?'.message-content':'.message-actions'),lift,240);
    if(next.firstText&&!previous.firstText&&next.status!=='error')animate(node.querySelector('.message-content'),lift,260);
   }else if(same&&previous&&next.status==='loading'&&next.progress!==previous.progress&&next.progress){
    animate(node.querySelector('.recovery-progress'),lift,180);
   }
  }
 }
 // A single first-content accent; never animate individual tokens or wait for effects.
 function stream(message,node){
  const previous=state.get(message);
  if(!message.content||!previous||previous.firstText)return;
  previous.firstText=true;animate(node,lift,210);
 }
 const composer=document.getElementById('composer');
 function workspace(expanded){
  animate(document.getElementById('workspace-summary')||document.getElementById('workspace-toggle'),pop,200);
 }
 let count='';
 const countNode=document.getElementById('workspace-count');
 if(countNode){
  count=countNode.textContent;
  new MutationObserver(()=>{const next=countNode.textContent;if(next!==count){count=next;animate(countNode,lift,220);}}).observe(countNode,{childList:true,characterData:true,subtree:true});
 }
 const model=document.getElementById('model-select');
 model?.addEventListener('change',()=>animate(document.getElementById('model-trigger'),pop,260));
 let timer;
 document.addEventListener('click',event=>{
  if(!allowed()||!event.target.closest?.('#theme-toggle'))return;
  root.classList.add('echo-theme-motion');clearTimeout(timer);
  timer=setTimeout(()=>root.classList.remove('echo-theme-motion'),270);
 },true);
 // Hero animates on entry; both marks respond only to subsequent interaction.
 for(const id of ['hero-logo','brand-logo']){
  const logo=document.getElementById(id);if(!logo)continue;
  let replayTimer;
  const clear=()=>{clearTimeout(replayTimer);logo.classList.remove('logo-tapped','logo-engaged');};
  logo.addEventListener('pointerenter',event=>{
   if(event.pointerType==='touch'||!allowed())return;
   clear();logo.classList.add('logo-interacted','logo-engaged');
  });
  logo.addEventListener('pointerleave',()=>logo.classList.remove('logo-engaged'));
  logo.addEventListener('pointercancel',clear);
  logo.addEventListener('click',()=>{
   if(!allowed()||logo.classList.contains('logo-engaged'))return;
   clear();logo.classList.add('logo-interacted');
   // Restart a finite replay on touch or keyboard activation.
   void logo.offsetWidth;logo.classList.add('logo-tapped');
   replayTimer=setTimeout(()=>logo.classList.remove('logo-tapped'),3000);
  });
  window.addEventListener('pagehide',clear);
 }
 // Confirmation motion fires only after a confirmed operation, not on click alone.
 function confirmAction(node){animate(node,[{scale:'1',opacity:1},{scale:'1.07',opacity:.85,offset:.45},{scale:'1',opacity:1}],260);}
 window.EchoMotion=Object.freeze({messages,stream,workspace,confirmAction});
})();
