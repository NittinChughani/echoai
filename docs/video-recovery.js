/* Bounded video-design retries and honest, stage-specific timing. */
(function(root){
 'use strict';
 const ATTEMPT_MS=100000,IDLE_MS=70000,TOTAL_MS=330000,DELAYS=[0,2500,7000];
 const RETRY_HTTP=new Set([408,425,500,502,503,504,520,521,522,523,524]);
 class Failure extends Error{constructor(message,kind='service',retryable=false){super(message);this.kind=kind;this.retryable=retryable;}}
 function http(status,detail,retryAfter){
   const message=String(detail||'').trim();const failure=(...args)=>Object.assign(new Failure(...args),{httpStatus:Number.isInteger(status)&&status>=400&&status<=599?status:null});
   if(status===429||retryAfter||/quota|neurons|daily free|daily.*allowance|rate.limit|capacity|too many requests|billing|paid plan|provider plan|not configured/i.test(message))
     return failure(message||'The shared AI service is busy or its usage limit has been reached. Please retry later.','limit');
   if(status===401||status===403)return failure('ECHO cannot access the AI service. Please report this issue.','access');
   if(status===502&&/composition schema|invalid composition|json mode/i.test(message))return failure(message,'format',true);
   return failure(message||'The AI service could not complete the video design.','service',RETRY_HTTP.has(status));
 }
 function delay(ms,signal){return new Promise((resolve,reject)=>{
   if(signal.aborted)return reject(new Failure('Video creation cancelled.','cancel'));
   let timer;const clean=()=>{clearTimeout(timer);signal.removeEventListener('abort',abort);};
   const abort=()=>{clean();reject(new Failure('Video creation cancelled.','cancel'));};
   signal.addEventListener('abort',abort,{once:true});timer=setTimeout(()=>{clean();resolve();},ms);
 });}
 function waitOnline(signal,ms){
   if(root.navigator?.onLine!==false)return Promise.resolve();
   return new Promise((resolve,reject)=>{
     if(signal.aborted)return reject(new Failure('Video creation cancelled.','cancel'));
     let timer;const clean=()=>{clearTimeout(timer);root.removeEventListener('online',online);signal.removeEventListener('abort',abort);};
     const online=()=>{clean();resolve();},abort=()=>{clean();reject(new Failure('Video creation cancelled.','cancel'));};
     root.addEventListener('online',online,{once:true});signal.addEventListener('abort',abort,{once:true});
     timer=setTimeout(()=>{clean();reject(new Failure('You are still offline. Reconnect and choose Create video; your brief is retained.','offline'));},ms);
     if(root.navigator?.onLine!==false)online();
   });
 }
 async function run({engine,brief,options,request,signal,onState=()=>{},limits={},now=()=>Date.now(),sleep=delay,online=waitOnline}){
   const attemptMs=limits.attemptMs||ATTEMPT_MS,idleMs=limits.idleMs||IDLE_MS,totalMs=limits.totalMs||TOTAL_MS,delays=limits.delays||DELAYS;
   const deadline=now()+totalMs;let repair=false,last;
   for(let i=0;i<3;i++){
     if(signal.aborted)throw new Failure('Video creation cancelled.','cancel');
     if(i){onState({phase:'retry',attempt:i+1,delay:delays[i],message:repair?'Retrying with a simpler video format…':'Restoring the AI connection…'});await sleep(Math.min(delays[i],Math.max(0,deadline-now())),signal);}
     if(root.navigator?.onLine===false){onState({phase:'offline',attempt:i+1,message:'Offline · waiting for your internet connection…'});await online(signal,Math.min(45000,Math.max(0,deadline-now())));}
     const budget=Math.min(attemptMs,deadline-now());
     if(budget<=0)throw new Failure('AI design reached its recovery time limit. Your brief is retained.','timeout');
     const ctl=new AbortController();let idle,hard,timedOut=false;
     const abort=()=>ctl.abort(),timeout=()=>{timedOut=true;ctl.abort();};
     const activity=()=>{clearTimeout(idle);idle=setTimeout(timeout,Math.min(idleMs,budget));};
     signal.addEventListener('abort',abort,{once:true});if(signal.aborted)abort();
     hard=setTimeout(timeout,budget);activity();
     // Only the last attempt uses the smaller model; no parallel requests.
     const mode=i===2?'quick':'balanced';
     onState({phase:'design',attempt:i+1,mode,message:'Designing your video with ECHO '+(mode==='quick'?'Quick':'Balanced')+'…'});
     try{
       const payload=engine.request(brief,options,repair||i===2);if(!payload.task)payload.mode=mode;
       const raw=await request(payload,ctl.signal,activity);
       if(signal.aborted)throw new Failure('Video creation cancelled.','cancel');
       if(timedOut)throw new Failure('AI response timed out.','timeout',true);
       try{return engine.parse(raw,options);}catch(err){repair=true;throw new Failure(err.message,'format',true);}
     }catch(err){
       if(signal.aborted)throw new Failure('Video creation cancelled.','cancel');
       if(timedOut)last=new Failure('AI response timed out.','timeout',true);
       else if(err instanceof Failure){last=err;if(err.kind==='format')repair=true;}
       else if(err?.kind==='limit'||err?.retryable===false)last=new Failure(err.message,'service');
       else if(err?.retryable||err instanceof TypeError||/failed to fetch|network|connection|stream|empty answer|timeout|timed out|load failed/i.test(err?.message||''))last=new Failure('The AI connection was interrupted.','network',true);
       else last=new Failure(err?.message||'AI video design failed.');
       if(!last.retryable)throw last;
     }finally{clearTimeout(hard);clearTimeout(idle);signal.removeEventListener('abort',abort);ctl.abort();}
   }
   throw new Failure((last?.message||'AI design could not finish.')+' Automatic recovery is exhausted; your brief is retained. Try again when the service is available.',last?.kind||'service');
 }
 function eta(elapsed,completed,total){
   if(!Number.isFinite(elapsed)||elapsed<0||!Number.isFinite(completed)||!Number.isFinite(total)||total<=0||completed<=0)return null;
   if(completed>=total)return 0;
   if(completed<Math.min(12,total)||elapsed<.25)return null;
   return Math.max(0,Math.ceil(elapsed/completed*(total-completed)));
 }
 function format(seconds){if(!Number.isFinite(seconds))return 'Estimating…';seconds=Math.max(0,Math.ceil(seconds));return seconds<60?seconds+'s':Math.floor(seconds/60)+'m '+String(seconds%60).padStart(2,'0')+'s';}
 const api={run,http,Failure,eta,format,delay,waitOnline};
 if(typeof module==='object'&&module.exports)module.exports=api;else root.EchoVideoRecovery=Object.freeze(api);
})(typeof globalThis!=='undefined'?globalThis:this);
