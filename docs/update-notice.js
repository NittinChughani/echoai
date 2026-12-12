/* Release notices read only public build metadata. Never refresh automatically. */
(function(){
'use strict';
const script=document.currentScript;if(!script||!window.fetch||document.getElementById('site-release-notice'))return;
const endpoint=new URL('release.json',script.src);
if(endpoint.origin!==location.origin)return;
const name='ECHO',interval=120000;
// A stamped page version represents the code actually loaded, even if the first network check fails.
const validVersion=value=>typeof value==='string'&&/^[a-f0-9]{40,64}$/.test(value);
const loadedVersion=script.dataset?.releaseVersion;
let current=validVersion(loadedVersion)?loadedVersion:null,offered=null,dismissed=null,checking=false,lastCheck=0,dirty=false,timer=null;
const card=document.createElement('section');card.id='site-release-notice';card.className='site-release-notice';card.hidden=true;card.setAttribute('aria-label','Software update');
const label=document.createElement('span');label.className='site-release-label';label.textContent=name.toUpperCase()+' / UPDATE';
const title=document.createElement('strong');title.textContent='A new version is available';
const detail=document.createElement('p');detail.setAttribute('role','status');detail.textContent='Refresh when you are ready to use the latest improvements.';
const actions=document.createElement('div');actions.className='site-release-actions';
const apply=document.createElement('button');apply.type='button';apply.className='site-release-apply';apply.textContent='Update now';
const later=document.createElement('button');later.type='button';later.className='site-release-later';later.textContent='Later';
actions.append(apply,later);card.append(label,title,detail,actions);document.body.append(card);
const visible=node=>Boolean(node.getClientRects().length);
function blocked(){
 if(typeof window.siteUpdateBlocked==='function'&&window.siteUpdateBlocked())return true;
 return Array.from(document.querySelectorAll('dialog[open],.modal-backdrop:not([hidden]),.v26-popup-wrap:not([hidden]),[aria-busy="true"]')).some(node=>node!==card&&visible(node));
}
const markDirty=event=>{if(event.target.matches?.('input,textarea,select,[contenteditable=true]'))dirty=true;};
document.addEventListener('input',markDirty,true);document.addEventListener('change',markDirty,true);
apply.addEventListener('click',()=>{
 if(!offered||!navigator.onLine)return;
 if(blocked()){detail.textContent='Finish the current operation or close the open dialog before updating.';return;}
 if(dirty&&!window.confirm('Updating reloads this page. Unsaved changes may be lost. Continue?'))return;
 window.location.reload();
});
later.addEventListener('click',()=>{dismissed=offered;card.hidden=true;});
async function check(force=false){
 if(checking||document.hidden||!navigator.onLine||(!force&&Date.now()-lastCheck<15000))return;
 checking=true;lastCheck=Date.now();const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),8000);
 try{
  const response=await fetch(endpoint.href,{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:controller.signal});
  if(!response.ok)return;
  const data=await response.json();const version=data?.version;
  if(!validVersion(version))return;
  if(current===null){current=version;return;}
  if(version===current){offered=null;card.hidden=true;return;}
  if(version===dismissed)return;
  if(version!==offered){offered=version;detail.textContent='Refresh when you are ready to use the latest improvements.';}
  card.hidden=false;
 }catch{}finally{clearTimeout(timeout);checking=false;}
}
function start(){if(timer===null)timer=setInterval(()=>void check(),interval);}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)void check();});
window.addEventListener('online',()=>void check(true));window.addEventListener('focus',()=>void check());
window.addEventListener('pagehide',()=>{clearInterval(timer);timer=null;});
window.addEventListener('pageshow',event=>{if(event.persisted){start();void check(true);}});
start();void check(true);
})();
