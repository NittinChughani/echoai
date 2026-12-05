/* Google OAuth via a dedicated ECHO Supabase project. No service keys in browser. */
(()=>{
 'use strict';
 const $=id=>document.getElementById(id),cfg=window.ECHO_CONFIG||{};
 const configured=/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(cfg.SUPABASE_URL||'')&&/^sb_publishable_[A-Za-z0-9_-]+$/.test(cfg.SUPABASE_PUBLISHABLE_KEY||'');
 let client=null,session=null,required=configured,ready=false;
 let initialization=Promise.resolve();
 function paint(){
   $('echo-account').hidden=!required;
   $('echo-account').textContent=session?'Account':'Sign in';
   $('echo-google').hidden=!!session;$('echo-google').disabled=!ready;
   $('echo-signout').hidden=!session;
   $('echo-auth-status').textContent=session?'Signed in with Google.':ready?'Free access · Google sign-in required after the guest trial.':'Account sign-in is not configured or temporarily unavailable.';
 }
 function changed(){paint();window.dispatchEvent(new Event('echo-auth-change'));}
 function open(message){
   $('echo-auth-note').textContent=message||'Unlock the full ECHO experience. No subscription required.';
   paint();const dialog=$('echo-auth-dialog');if(!dialog.open)dialog.showModal();
 }
 async function init(){
   if(!configured){paint();return;}
   try{
     // Pin the reviewed SDK release; load only when the owner configures ECHO Auth.
     await new Promise((resolve,reject)=>{const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0';s.onload=resolve;s.onerror=reject;document.head.append(s);});
     client=window.supabase.createClient(cfg.SUPABASE_URL,cfg.SUPABASE_PUBLISHABLE_KEY,{auth:{flowType:'pkce',storageKey:'echo-auth-v1',storage:sessionStorage,autoRefreshToken:true,persistSession:true,detectSessionInUrl:true}});
     const result=await client.auth.getSession();session=result.data?.session||null;ready=true;
     client.auth.onAuthStateChange((_event,next)=>{session=next;changed();});
   }catch{session=null;ready=false;}finally{changed();}
 }
 $('echo-account').addEventListener('click',()=>open(session?'Manage your ECHO account.':'Sign in to unlock all ECHO features.'));
 $('echo-google').addEventListener('click',async()=>{
   if(!client||!ready)return;
   $('echo-google').disabled=true;
   try{const {error}=await client.auth.signInWithOAuth({provider:'google',options:{redirectTo:location.origin+location.pathname}});if(error)throw error;}
   catch{$('echo-auth-status').textContent='Google sign-in could not start. Please try again.';$('echo-google').disabled=false;}
 });
 $('echo-signout').addEventListener('click',async()=>{
   if(!client)return;
   const {error}=await client.auth.signOut({scope:'local'});
   if(error){$('echo-auth-status').textContent='Sign-out failed. Please try again.';return;}
   session=null;changed();$('echo-auth-dialog').close();
 });
 initialization=init();
 window.EchoAuth=Object.freeze({
   required:()=>required, signedIn:()=>!!session, guest:()=>required&&!session,
   updateRequired:value=>{if(value===true&&!required){required=true;changed();}},
   open,
   async headers(){await initialization;const headers={'content-type':'application/json'};
     if(client){const {data}=await client.auth.getSession();if(data?.session?.access_token)headers.Authorization='Bearer '+data.session.access_token;}
     return headers;}
 });
})();
