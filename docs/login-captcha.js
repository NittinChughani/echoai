/* Google sign-in only. No script or requests until the login dialog opens. */
(()=>{
 'use strict';
 const cfg=window.ECHO_CONFIG||{},enabled=cfg.LOGIN_TURNSTILE_ENABLED===true;
 const $=id=>document.getElementById(id);
 let widget=null,scriptTask=null,epoch=0,active=false,approvedUntil=0,expiry=null,controller=null;
 const emit=()=>window.dispatchEvent(new Event('echo-login-captcha-change'));
 function status(message,retry=false){$('echo-login-captcha-status').textContent=message;$('echo-login-captcha-retry').hidden=!retry;}
 function clearApproval(){approvedUntil=0;clearTimeout(expiry);expiry=null;}
 function close(){
   if(!enabled)return;
   active=false;epoch++;clearApproval();controller?.abort();controller=null;
   if(widget!==null){try{window.turnstile?.remove(widget);}catch{}widget=null;}
   $('echo-login-widget').replaceChildren();
 }
 function load(){
   if(window.turnstile?.render)return Promise.resolve(window.turnstile);
   if(scriptTask)return scriptTask;
   scriptTask=new Promise((resolve,reject)=>{
     const script=document.createElement('script');script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';script.async=true;
     const timer=setTimeout(()=>fail(),20000);
     function fail(){clearTimeout(timer);script.remove();reject(Error('Verification could not load.'));}
     script.onerror=fail;script.onload=()=>{clearTimeout(timer);if(window.turnstile?.render)resolve(window.turnstile);else fail();};
     document.head.append(script);
   }).catch(e=>{scriptTask=null;throw e;});
   return scriptTask;
 }
 async function validate(token,current){
   if(!active||current!==epoch||controller)return;
   clearApproval();emit();status('Checking verification…');
   const ctl=new AbortController();controller=ctl;const timer=setTimeout(()=>ctl.abort(),15000);
   try{
     const response=await fetch('/api/login-captcha',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({token}),cache:'no-store',signal:ctl.signal});
     if(response.status===429){if(active&&current===epoch){clearApproval();emit();status('Too many verification attempts. Wait a minute before retrying.',true);}return;}
     const data=await response.json();
     if(!active||current!==epoch)return;
     if(!response.ok||data.verified!==true)throw Error('Verification was not accepted.');
     approvedUntil=Date.now()+120000;status('');emit();
     expiry=setTimeout(()=>{if(active&&current===epoch){clearApproval();emit();status('Verification expired. Please retry.',true);}},120000);
   }catch{if(active&&current===epoch){clearApproval();emit();status('Could not verify. Please retry.',true);}}
   finally{clearTimeout(timer);if(controller===ctl)controller=null;}
 }
 async function open(){
   if(!enabled||active)return;
   active=true;const current=++epoch;status('Loading security verification…');emit();
   try{
     const api=await load();if(!active||current!==epoch)return;
     status('');
     widget=api.render($('echo-login-widget'),{sitekey:cfg.LOGIN_TURNSTILE_SITEKEY,action:'echo_google_login',theme:'auto',size:'flexible',callback:token=>void validate(token,current),'expired-callback':()=>{if(active&&current===epoch&&!approvedUntil){status('Verification expired. Please retry.',true);emit();}},'error-callback':()=>{if(active&&current===epoch){clearApproval();emit();status('Verification unavailable. Please retry.',true);}},'timeout-callback':()=>{if(active&&current===epoch){clearApproval();emit();status('Verification timed out. Please retry.',true);}}});
   }catch{if(active&&current===epoch)status('Could not load verification. Check your connection and retry.',true);}
 }
 $('echo-login-captcha-retry').addEventListener('click',()=>{close();void open();});
 window.EchoLoginCaptcha=Object.freeze({enabled,open,close,canSignIn:()=>!enabled||approvedUntil>Date.now(),consume:()=>{if(!enabled)return true;if(approvedUntil<=Date.now())return false;close();return true;}});
})();
