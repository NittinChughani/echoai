/* Desktop-only sidebar resizing; stores only a browser layout preference. */
(()=>{
 'use strict';
 const root=document.documentElement,sidebar=document.getElementById('sidebar'),handle=document.getElementById('sidebar-resizer');
 if(!sidebar||!handle)return;
 const KEY='echo-sidebar-width-v1',MIN=240,MAX=420,STEP=16;
 const mobile=matchMedia('(max-width:850px)');
 let desired=null,drag=null;
 try{const raw=localStorage.getItem(KEY);if(raw!==null&&/^\d+$/.test(raw)){const value=Number(raw);if(value>=MIN&&value<=MAX)desired=value;}}catch{}
 const maximum=()=>Math.max(MIN,Math.min(MAX,Math.floor(window.innerWidth-560)));
 const defaultWidth=()=>window.innerWidth<=1150?255:284;
 const clamp=n=>Math.round(Math.max(MIN,Math.min(maximum(),n)));
 const visible=()=>!mobile.matches&&!sidebar.inert;
 const paint=()=>{
   const width=clamp(desired===null?defaultWidth():desired);
   if(mobile.matches)root.style.removeProperty('--sidebar-size');else root.style.setProperty('--sidebar-size',width+'px');
   handle.setAttribute('aria-valuemax',String(maximum()));
   handle.setAttribute('aria-valuenow',String(width));
   handle.setAttribute('aria-valuetext',width+' pixels');
   return width;
 };
 const save=()=>{try{if(desired===null)localStorage.removeItem(KEY);else localStorage.setItem(KEY,String(desired));}catch{}};
 const set=value=>{desired=clamp(value);paint();};
 const end=(cancel=false)=>{
   if(!drag)return;
   const prior=drag;drag=null;
   if(cancel){desired=prior.desired;paint();}else save();
   delete handle.dataset.dragging;root.classList.remove('sidebar-resizing');
   if(handle.hasPointerCapture(prior.id))handle.releasePointerCapture(prior.id);
 };
 handle.addEventListener('pointerdown',event=>{
   if(!visible()||event.button!==0||!event.isPrimary||drag)return;
   event.preventDefault();handle.focus({preventScroll:true});
   drag={id:event.pointerId,x:event.clientX,width:sidebar.getBoundingClientRect().width,desired};
   handle.setPointerCapture(event.pointerId);handle.dataset.dragging='';root.classList.add('sidebar-resizing');
 });
 handle.addEventListener('pointermove',event=>{
   if(!drag||event.pointerId!==drag.id)return;
   if(!visible()){end(true);return;}
   set(drag.width+event.clientX-drag.x);
 });
 handle.addEventListener('pointerup',event=>{if(drag&&event.pointerId===drag.id)end();});
 handle.addEventListener('pointercancel',event=>{if(drag&&event.pointerId===drag.id)end(true);});
 handle.addEventListener('lostpointercapture',()=>end(true));
 handle.addEventListener('dblclick',()=>{if(!visible())return;desired=null;paint();save();});
 handle.addEventListener('keydown',event=>{
   if(event.key==='Escape'&&drag){event.preventDefault();end(true);return;}
   if(!visible()||drag)return;
   const width=paint(),next={ArrowLeft:width-STEP,ArrowRight:width+STEP,Home:MIN,End:maximum()}[event.key];
   if(typeof next!=='number')return;
   event.preventDefault();set(next);save();
 });
 window.addEventListener('resize',()=>{if(drag)end(true);paint();});
 window.addEventListener('blur',()=>end(true));
 new MutationObserver(()=>{if(!visible())end(true);}).observe(sidebar,{attributes:true,attributeFilter:['inert']});
 paint();
})();
