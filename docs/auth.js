/* ECHO Firebase Authentication: public web configuration only. */
(()=>{
 'use strict';
 const $=id=>document.getElementById(id),cfg=window.ECHO_CONFIG?.FIREBASE;
 let client=null,sdk=null,user=null,required=false,available=false,ready=false,busy=false,verified=false,verificationNote='',initialization=null;
 const configured=!!cfg?.apiKey&&cfg.projectId==='echo-ai-9ce60'&&cfg.authDomain===cfg.projectId+'.firebaseapp.com';
 function paint(){
   $('echo-account').hidden=!required&&!available;
   $('echo-account').textContent=user?'Account':'Sign in';
   $('echo-auth-title').textContent=user?'Your ECHO account':'Continue with Google';
   $('echo-google').hidden=!!user;$('echo-google').disabled=!ready||busy;
   for(const id of ['echo-signout','echo-delete-account']){$(id).hidden=!user;$(id).disabled=busy;}
   $('echo-auth-status').textContent=user?(verified?'Google account verified by ECHO.':(verificationNote||'Signed in to Google; ECHO verification pending.')):ready?(required?'Free access · Google sign-in required after the guest trial.':'Google sign-in is optional during the account rollout.'):'Account sign-in is loading or temporarily unavailable.';
 }
 function changed(){paint();window.dispatchEvent(new Event('echo-auth-change'));}
 async function verify(current){
   try{
     const token=await sdk.getIdToken(current,true);
     const res=await fetch(window.ECHO_CONFIG.API_BASE+'/api/account',{method:'POST',headers:{Authorization:'Bearer '+token,'content-type':'application/json'},body:'{}',cache:'no-store',signal:AbortSignal.timeout(12000)});
     const data=await res.json();
     if(user!==current)return false;
     verified=res.ok&&data.verified===true;verificationNote=verified?'':(typeof data.error==='string'?data.error:'ECHO account verification failed.')+(data.code?' ('+String(data.code).slice(0,60)+')':'');changed();
     return verified;
   }catch{if(user===current){verified=false;verificationNote='ECHO account verification is temporarily unavailable. Check connection and retry.';changed();}return false;}
 }
 function open(message){
   $('echo-auth-note').textContent=message||'Unlock the full ECHO experience. No subscription required.';
   paint();const dialog=$('echo-auth-dialog');if(!dialog.open)dialog.showModal();
 }
 async function init(){
   if(!configured){paint();return;}
   try{
     const [app,auth]=await Promise.all([
       import('https://www.gstatic.com/firebasejs/12.17.1/firebase-app.js'),
       import('https://www.gstatic.com/firebasejs/12.17.1/firebase-auth.js')
     ]);
     sdk=auth;client=sdk.initializeAuth(app.initializeApp(cfg),{persistence:sdk.browserSessionPersistence,popupRedirectResolver:sdk.browserPopupRedirectResolver});
     await client.authStateReady();
     user=client.currentUser;ready=true;
     sdk.onAuthStateChanged(client,next=>{if(user!==next){user=next;verified=false;}changed();if(next&&!busy)void verify(next);});
     if(user)void verify(user);
   }catch{user=null;ready=false;}finally{changed();}
 }
 function start(){if(!initialization)initialization=init();return initialization;}
 $('echo-account').addEventListener('click',()=>{open(user?'Manage your ECHO account.':'Sign in to unlock all ECHO features.');if(user&&!verified&&!busy)void verify(user);});
 $('echo-google').addEventListener('click',async()=>{
   if(!client||!ready||busy)return;
   busy=true;paint();
   try{const result=await sdk.signInWithPopup(client,new sdk.GoogleAuthProvider());user=result.user;verified=false;verificationNote='';changed();if(await verify(user))$('echo-auth-dialog').close();}
   catch(e){$('echo-auth-status').textContent=e?.code==='auth/popup-blocked'?'Allow popups for ECHO, then retry.':'Google sign-in could not complete. Please try again.';}
   finally{busy=false;paint();}
 });
 $('echo-signout').addEventListener('click',async()=>{
   if(!client||busy)return;busy=true;paint();
   try{await sdk.signOut(client);user=null;verified=false;changed();$('echo-auth-dialog').close();}
   catch{$('echo-auth-status').textContent='Sign-out failed. Please try again.';}
   finally{busy=false;for(const id of ['echo-signout','echo-delete-account'])$(id).disabled=false;}
 });
 $('echo-delete-account').addEventListener('click',async()=>{
   if(!client||!user||busy)return;
   if(!window.confirm('Delete your ECHO account permanently? Your browser-local conversations and Google account will not be deleted. You can separately delete local chats.'))return;
   busy=true;paint();
   try{
     const current=user;
     try{await sdk.deleteUser(current);}catch(e){if(e?.code!=='auth/requires-recent-login')throw e;const provider=new sdk.GoogleAuthProvider();provider.setCustomParameters({login_hint:current.email||'',prompt:'select_account'});await sdk.reauthenticateWithPopup(current,provider);await sdk.deleteUser(current);}user=null;verified=false;changed();
     $('echo-auth-status').textContent='ECHO account deleted. Local conversations remain on this browser.';
   }catch(e){const code=String(e?.code||'unknown');$('echo-auth-status').textContent=code==='auth/user-mismatch'?'Choose the same Google account to confirm deletion.':'Account deletion did not complete ('+code+'). Please try again.';}
   finally{busy=false;$('echo-google').hidden=!!user;$('echo-google').disabled=!ready;for(const id of ['echo-signout','echo-delete-account']){$(id).hidden=!user;$(id).disabled=false;}}
 });
 window.EchoAuth=Object.freeze({
   required:()=>required,signedIn:()=>!!user&&verified,guest:()=>required&&(!user||!verified),
   updateRequired:(value,setupReady)=>{const nextRequired=value===true,nextAvailable=setupReady===true||nextRequired;if(required!==nextRequired||available!==nextAvailable){required=nextRequired;available=nextAvailable;changed();if(available)void start();}},
   open,
   async headers(){
     if(required||available)await start();
     const headers={'content-type':'application/json'};
     if(user)headers.Authorization='Bearer '+await sdk.getIdToken(user);
     return headers;
   }
 });
 paint();
})();
