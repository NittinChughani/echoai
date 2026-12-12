/* ECHO Firebase Authentication: public web configuration only. */
(()=>{
 'use strict';
 const $=id=>document.getElementById(id),cfg=window.ECHO_CONFIG?.FIREBASE;
 let client=null,sdk=null,user=null,required=false,available=false,ready=false,busy=false,verified=false,verificationNote='',initialization=null,verificationTask=null;
 let backupAccessUid=null,verificationEpoch=0,initializing=false,retryNotBefore=0;
 let profileUid=null,profile={name:'',age:'',photo:''},draftPhoto='',profileGeneration=0;
 const key=uid=>'echo.account.profile.v1:'+uid;
 const voiceKey=uid=>'echo.account.voice-consent.v1:'+uid;
 let sessionVoiceConsent=null;
 function voiceConsent(){if(!user)return false;if(sessionVoiceConsent?.uid===user.uid)return sessionVoiceConsent.allowed;try{return localStorage.getItem(voiceKey(user.uid))==='yes';}catch{return false;}}
 function setVoiceConsent(allowed){if(!user)return false;sessionVoiceConsent={uid:user.uid,allowed:!!allowed};try{if(allowed)localStorage.setItem(voiceKey(user.uid),'yes');else localStorage.removeItem(voiceKey(user.uid));}catch{}return true;}
 function resetConfirm(){ $('echo-delete-confirm').hidden=true;$('echo-delete-word').value='';$('echo-delete-final').disabled=true; }
 function readProfile(uid){try{const x=JSON.parse(localStorage.getItem(key(uid))||'{}');return {name:typeof x.name==='string'?x.name.slice(0,80):'',age:Number.isInteger(x.age)&&x.age>=1&&x.age<=120?String(x.age):'',photo:typeof x.photo==='string'&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(x.photo)&&x.photo.length<400000?x.photo:''};}catch{return {name:'',age:'',photo:''};}}
 function avatar(el,photo,name){el.replaceChildren();if(photo){const img=document.createElement('img');img.src=photo;img.alt='';el.append(img);}else{el.textContent=(name.trim()[0]||'E').toUpperCase();}}
 function syncProfile(){const id=user?.uid||null;if(id!==profileUid){sessionVoiceConsent=null;profileGeneration++;profileUid=id;profile=id?readProfile(id):{name:'',age:'',photo:''};draftPhoto=profile.photo;$('echo-profile-name').value=profile.name||user?.displayName||'';$('echo-profile-age').value=profile.age;$('echo-profile-email').value=user?.email||'';$('echo-profile-status').textContent='';$('echo-photo-file').value='';resetConfirm();}
   const name=profile.name||user?.displayName||'Your account';$('echo-side-name').textContent=name;avatar($('echo-side-avatar'),profile.photo,name);avatar($('echo-profile-avatar'),draftPhoto,$('echo-profile-name').value||name);
 }
 function saveProfile(){if(!user||busy)return;const name=$('echo-profile-name').value.trim().slice(0,80),value=$('echo-profile-age').value.trim(),age=value?Number(value):null;if(value&&(!Number.isInteger(age)||age<1||age>120)){$('echo-profile-status').textContent='Enter a valid age or leave it blank.';return;}const next={name,age,photo:draftPhoto};try{localStorage.setItem(key(user.uid),JSON.stringify(next));profile={name,age:value,photo:draftPhoto};syncProfile();$('echo-profile-status').textContent='Profile saved on this browser.';}catch{$('echo-profile-status').textContent='Could not save the local profile. Browser storage may be full.';}}
 $('echo-profile-save').addEventListener('click',saveProfile);
 $('echo-photo-upload').addEventListener('click',()=>{if(user&&!busy)$('echo-photo-file').click();});
 $('echo-photo-remove').addEventListener('click',()=>{if(!user||busy)return;draftPhoto='';avatar($('echo-profile-avatar'),'',$('echo-profile-name').value);$('echo-profile-status').textContent='Picture removed. Save profile to apply.';});
 $('echo-photo-file').addEventListener('change',async()=>{const f=$('echo-photo-file').files?.[0],generation=profileGeneration;$('echo-photo-file').value='';if(!f||!user||busy)return;if(!['image/jpeg','image/png','image/webp'].includes(f.type)||f.size>5*1024*1024){$('echo-profile-status').textContent='Choose a JPG, PNG or WebP image under 5 MB.';return;}let url;try{url=URL.createObjectURL(f);const img=new Image();img.src=url;await img.decode();if(generation!==profileGeneration||!user)return;const canvas=document.createElement('canvas');canvas.width=canvas.height=256;const ctx=canvas.getContext('2d'),size=Math.min(img.naturalWidth,img.naturalHeight);if(!size||!ctx)throw Error('Invalid image');ctx.fillStyle='#ffffff';ctx.fillRect(0,0,256,256);ctx.drawImage(img,(img.naturalWidth-size)/2,(img.naturalHeight-size)/2,size,size,0,0,256,256);draftPhoto=canvas.toDataURL('image/jpeg',.82);avatar($('echo-profile-avatar'),draftPhoto,$('echo-profile-name').value);$('echo-profile-status').textContent='Picture ready. Save profile to apply.';}catch{if(generation===profileGeneration)$('echo-profile-status').textContent='Could not read this image.';}finally{if(url)URL.revokeObjectURL(url);}});
 const configured=!!cfg?.apiKey&&cfg.projectId==='echo-ai-9ce60'&&cfg.authDomain===cfg.projectId+'.firebaseapp.com';
 function paint(){
   $('echo-account').hidden=!!user||(!required&&!available);
   $('echo-account').textContent='Sign in';
   $('echo-profile-nav').hidden=!user;$('echo-profile').hidden=!user;syncProfile();
   $('echo-auth-title').textContent=user?'Your ECHO account':'Continue with Google';
   $('echo-google').hidden=!!user;$('echo-google').disabled=!ready||busy||!window.EchoLoginCaptcha.canSignIn();
   $('echo-login-captcha').hidden=!!user||!window.EchoLoginCaptcha.enabled;
   if(user)window.EchoLoginCaptcha.close();
   for(const id of ['echo-signout','echo-delete-account']){$(id).hidden=!user;$(id).disabled=busy;}
   $('echo-retry-verification').hidden=!user||verified;$('echo-retry-verification').disabled=busy||verificationTask?.current===user;
   for(const id of ['echo-profile-name','echo-profile-age','echo-photo-upload','echo-photo-remove','echo-profile-save'])$(id).disabled=busy;
   $('echo-delete-final').disabled=busy||$('echo-delete-word').value!=='DELETE';
   $('echo-auth-status').textContent=user?(verified?'Google account verified by ECHO.':(verificationNote||'Signed in to Google; ECHO verification pending.')):ready?(required?'Free access · Google sign-in required after the guest trial.':'Google sign-in is optional during the account rollout.'):'Account sign-in is loading or temporarily unavailable.';
 }
 function changed(){paint();window.dispatchEvent(new Event('echo-auth-change'));}
 // Account verification is separate from Firebase sign-in. Never grant access on a failed check.
 async function verifyRequest(current,epoch,signal){
   const still=()=>user===current&&verificationEpoch===epoch&&!signal.aborted;
   const direct=window.ECHO_CONFIG.API_BASE+'/api/account';
   const production=window.location?.origin==='https://chatecho.vercel.app';
   let error='Could not reach the account service. Check your connection and retry. (account_network)';
   let refresh=false;
   for(let attempt=0;attempt<3&&still();attempt++){
     try{
       const token=await sdk.getIdToken(current,refresh);
       if(!still())return false;
       // On the production site, a same-origin fallback can recover blocked cross-origin preflights.
       const endpoint=production&&attempt===1?'/api/account':direct;
       const res=await fetch(endpoint,{method:'POST',headers:{Authorization:'Bearer '+token,'content-type':'application/json'},body:'{}',cache:'no-store',signal:AbortSignal.any([signal,AbortSignal.timeout(25000)])});
       const data=await res.json().catch(()=>({error:'ECHO account service returned an unexpected response.',code:'account_response'}));
       if(!still())return false;
       if(res.ok&&data.verified===true){
         verified=true;backupAccessUid=data.encryptedBackup===true?current.uid:null;verificationNote='';changed();return true;
       }
       error=(typeof data.error==='string'?data.error:'ECHO account verification failed.')+(data.code?' ('+String(data.code).slice(0,60)+')':'');
       if(res.status===429){
         const seconds=Number(data.retryAfter);
         retryNotBefore=Date.now()+(Number.isFinite(seconds)&&seconds>0?Math.min(300,Math.max(60,seconds)):60)*1000;
         error='Too many account checks. Please retry in a minute. (account_rate_limited)';
         break;
       }
       if((res.status===401||res.status===403)&&data.code==='sign_in_required'){
         if(refresh)break;
         refresh=true;
       }else if(!(res.status>=500||data.code==='account_response'))break;
     }catch{if(!still())return false;error='Could not reach the account service. Check your connection and retry. (account_network)';}
     if(attempt<2&&still()){verificationNote='Retrying ECHO account verification…';paint();}
   }
   if(still()){verified=false;backupAccessUid=null;verificationNote=error;changed();}
   return false;
 }
 function clearVerification(){
   verificationEpoch++;verificationTask?.controller.abort();verificationTask=null;
   verified=false;backupAccessUid=null;verificationNote='';
 }
 function setUser(next){if(user!==next){clearVerification();retryNotBefore=0;user=next;}}
 function verify(current){
   if(!current||current!==user)return Promise.resolve(false);
   if(verificationTask?.current===current)return verificationTask.promise;
   if(verified)return Promise.resolve(true);
   if(Date.now()<retryNotBefore){verificationNote='Too many account checks. Please wait '+Math.ceil((retryNotBefore-Date.now())/1000)+' seconds before retrying.';paint();return Promise.resolve(false);}
   clearVerification();verificationNote='Checking your ECHO account…';
   const epoch=verificationEpoch,controller=new AbortController(),task={current,controller,promise:null};
   verificationTask=task;
   task.promise=verifyRequest(current,epoch,controller.signal).finally(()=>{if(verificationTask===task){verificationTask=null;paint();}});
   paint();return task.promise;
 }
 $('echo-retry-verification').addEventListener('click',()=>{if(user&&!busy)void verify(user);});
 function open(message){
   $('echo-auth-note').textContent=message||'Unlock the full ECHO experience. No subscription required.';
   paint();const dialog=$('echo-auth-dialog');if(!dialog.open)dialog.showModal();if(!user)void window.EchoLoginCaptcha.open();
 }
 function startupDeadline(promise){
   let timer;return Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Account initialization timed out.')),8000);})]).finally(()=>clearTimeout(timer));
 }
 async function init(){
   if(!configured){paint();return;}
   try{
     const [app,auth]=await startupDeadline(Promise.all([
       import('https://www.gstatic.com/firebasejs/12.17.1/firebase-app.js'),
       import('https://www.gstatic.com/firebasejs/12.17.1/firebase-auth.js')
     ]));
     sdk=auth;client=sdk.initializeAuth(app.initializeApp(cfg),{persistence:sdk.browserSessionPersistence,popupRedirectResolver:sdk.browserPopupRedirectResolver});
     await startupDeadline(client.authStateReady());
     setUser(client.currentUser);ready=true;
     sdk.onAuthStateChanged(client,next=>{setUser(next);changed();if(next&&!busy)void verify(next);});
     if(user)void verify(user);
   }catch{setUser(null);ready=false;}finally{initializing=false;changed();}
 }
 function start(){if(!initialization&&configured){initializing=true;initialization=init();}return initialization||Promise.resolve();}
 $('echo-account').addEventListener('click',()=>open('Sign in to unlock all ECHO features.'));
 $('echo-profile-nav').addEventListener('click',()=>{open('Manage your ECHO account and local profile.');if(user&&!verified&&!busy)void verify(user);});
 $('echo-auth-dialog').addEventListener('close',()=>{resetConfirm();window.EchoLoginCaptcha.close();});
 window.addEventListener('echo-login-captcha-change',paint);
 // Reconnect a signed-in but unverified session when connectivity returns.
 window.addEventListener('online',()=>{if(user&&!verified&&!verificationTask&&!busy)void verify(user);});
 $('echo-google').addEventListener('click',async()=>{
   if(!client||!ready||busy||!window.EchoLoginCaptcha.consume())return;
   busy=true;paint();
   try{const result=await sdk.signInWithPopup(client,new sdk.GoogleAuthProvider());setUser(result.user);changed();if(await verify(result.user)&&user===result.user)$('echo-auth-dialog').close();}
   catch(e){verificationNote='Google sign-in could not complete ('+String(e?.code||'unknown')+').';if(e?.code==='auth/popup-blocked')verificationNote='Allow popups for ECHO, then retry.';}
   finally{busy=false;paint();if(!user){if(verificationNote)$('echo-auth-status').textContent=verificationNote;if($('echo-auth-dialog').open)void window.EchoLoginCaptcha.open();}}
 });
 $('echo-signout').addEventListener('click',async()=>{
   if(!client||busy)return;busy=true;paint();
   try{await sdk.signOut(client);setUser(null);changed();$('echo-auth-dialog').close();}
   catch{$('echo-auth-status').textContent='Sign-out failed. Please try again.';}
   finally{busy=false;for(const id of ['echo-signout','echo-delete-account'])$(id).disabled=false;}
 });
 $('echo-delete-account').addEventListener('click',()=>{if(!user||busy)return;$('echo-delete-confirm').hidden=false;$('echo-delete-word').value='';$('echo-delete-final').disabled=true;$('echo-delete-word').focus();});
 $('echo-delete-word').addEventListener('input',()=>{$('echo-delete-final').disabled=busy||$('echo-delete-word').value!=='DELETE';});
 $('echo-delete-cancel').addEventListener('click',resetConfirm);
 $('echo-delete-final').addEventListener('click',async()=>{
   if(!client||!user||busy||$('echo-delete-word').value!=='DELETE')return;
   busy=true;paint();let message='';
   try{const current=user,uid=current.uid;await window.EchoBackup.call('prepare-delete');if(user!==current)throw Error('Account changed.');await sdk.deleteUser(current);setUser(null);resetConfirm();changed();let cleared=window.EchoStorage?.removeAccount(localStorage,uid)===true;try{localStorage.removeItem(key(uid));localStorage.removeItem(voiceKey(uid));}catch{cleared=false;}message=cleared?'ECHO account deleted. Its local workspace was cleared; other workspaces remain.':'ECHO account deleted, but some local data could not be cleared. Clear site storage if needed (this affects all accounts on this browser).';}
   catch(e){const code=String(e?.code||'unknown');message=code==='backup_exists'?String(e.message).slice(0,240):code==='recent_login_required'||code==='auth/requires-recent-login'?'For security, sign out and sign in again, then repeat the DELETE confirmation. No account was deleted.':(e?.message&&code==='unknown'?String(e.message).slice(0,240):'Account deletion did not complete ('+code+'). Please try again.');}
   finally{busy=false;paint();$('echo-auth-status').textContent=message;}
 });
 window.EchoAuth=Object.freeze({
   profileSnapshot:()=>user?{name:profile.name||user.displayName||'',age:profile.age?Number(profile.age):null,photo:profile.photo}:null,restoreProfile:value=>{if(!user)throw Error('Sign in first.');localStorage.setItem(key(user.uid),JSON.stringify(value));profile={name:value.name,age:value.age===null?'':String(value.age),photo:value.photo};draftPhoto=profile.photo;$('echo-profile-name').value=profile.name;$('echo-profile-age').value=profile.age;syncProfile();},start,initializing:()=>initializing,required:()=>required,signedIn:()=>!!user&&verified,backupAccess:()=>!!user&&verified&&backupAccessUid===user.uid,voiceConsent,setVoiceConsent,voiceSession:()=>user?.uid||null,hasGoogleSession:()=>!!user,verifySession:()=>user?verify(user):Promise.resolve(false),guest:()=>required&&(!user||!verified),
   updateRequired:(value,setupReady)=>{const nextRequired=value===true,nextAvailable=setupReady===true||nextRequired;if(required!==nextRequired||available!==nextAvailable){required=nextRequired;available=nextAvailable;changed();if(available)void start();}},
   open,
   async headers(){
     if(required||available||initialization)await start();
     const headers={'content-type':'application/json'};
     const current=user;
     if(current){const token=await sdk.getIdToken(current);if(user!==current)throw Error('Account changed. Try again.');headers.Authorization='Bearer '+token;}
     return headers;
   }
 });
 paint();
})();
