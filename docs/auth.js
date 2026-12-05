/* ECHO Firebase Authentication: public web configuration only. */
(()=>{
 'use strict';
 const $=id=>document.getElementById(id),cfg=window.ECHO_CONFIG?.FIREBASE;
 let client=null,sdk=null,user=null,required=false,ready=false,busy=false,initialization=null;
 const configured=!!cfg?.apiKey&&cfg.projectId==='echo-ai-9ce60'&&cfg.authDomain===cfg.projectId+'.firebaseapp.com';
 function paint(){
   $('echo-account').hidden=!required;
   $('echo-account').textContent=user?'Account':'Sign in';
   $('echo-auth-title').textContent=user?'Your ECHO account':'Continue with Google';
   $('echo-google').hidden=!!user;$('echo-google').disabled=!ready||busy;
   for(const id of ['echo-signout','echo-delete-account']){$(id).hidden=!user;$(id).disabled=busy;}
   $('echo-auth-status').textContent=user?'Signed in with Google.':ready?'Free access · Google sign-in required after the guest trial.':'Account sign-in is loading or temporarily unavailable.';
 }
 function changed(){paint();window.dispatchEvent(new Event('echo-auth-change'));}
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
     sdk.onAuthStateChanged(client,next=>{user=next;changed();});
   }catch{user=null;ready=false;}finally{changed();}
 }
 function start(){if(!initialization)initialization=init();return initialization;}
 $('echo-account').addEventListener('click',()=>open(user?'Manage your ECHO account.':'Sign in to unlock all ECHO features.'));
 $('echo-google').addEventListener('click',async()=>{
   if(!client||!ready||busy)return;
   busy=true;paint();
   try{const result=await sdk.signInWithPopup(client,new sdk.GoogleAuthProvider());user=result.user;changed();$('echo-auth-dialog').close();}
   catch(e){$('echo-auth-status').textContent=e?.code==='auth/popup-blocked'?'Allow popups for ECHO, then retry.':'Google sign-in could not complete. Please try again.';}
   finally{busy=false;$('echo-google').disabled=!ready;}
 });
 $('echo-signout').addEventListener('click',async()=>{
   if(!client||busy)return;busy=true;paint();
   try{await sdk.signOut(client);user=null;changed();$('echo-auth-dialog').close();}
   catch{$('echo-auth-status').textContent='Sign-out failed. Please try again.';}
   finally{busy=false;for(const id of ['echo-signout','echo-delete-account'])$(id).disabled=false;}
 });
 $('echo-delete-account').addEventListener('click',async()=>{
   if(!client||!user||busy)return;
   if(!window.confirm('Delete your ECHO account permanently? Your browser-local conversations and Google account will not be deleted. You can separately delete local chats.'))return;
   busy=true;paint();
   try{
     const current=user;
     await sdk.reauthenticateWithPopup(current,new sdk.GoogleAuthProvider());
     await sdk.deleteUser(current);user=null;changed();
     $('echo-auth-status').textContent='ECHO account deleted. Local conversations remain on this browser.';
   }catch{$('echo-auth-status').textContent='Account deletion did not complete. Please try again.';}
   finally{busy=false;for(const id of ['echo-signout','echo-delete-account'])$(id).disabled=false;$('echo-google').disabled=!ready;}
 });
 window.EchoAuth=Object.freeze({
   required:()=>required,signedIn:()=>!!user,guest:()=>required&&!user,
   updateRequired:value=>{if(value===true&&!required){required=true;changed();void start();}},
   open,
   async headers(){
     if(required)await start();
     const headers={'content-type':'application/json'};
     if(user)headers.Authorization='Bearer '+await sdk.getIdToken(user);
     return headers;
   }
 });
 paint();
})();
