/* In-chat video generation: validated AI composition, local frame encoder, HyperFrames export. */
(()=>{
 'use strict';
 const E=window.EchoVideo,R=window.EchoVideoRecovery,H=window.EchoHyperFrames;
 const media=new Map();const MAX_MEDIA=4;
 const fmt=p=>E.dimensions(p).join(' × ')+' · '+p.fps+' FPS · '+p.duration+'s · '+p.ratio;
 function options(text){return E.fromPrompt(text);}
 function planFrom(value,o){try{return E.validate(value,o);}catch(e){throw new R.Failure('The AI returned an invalid composition.','format',true);}}
 function adapter(){
   return {request(brief,o,repair){return {task:'video-composition',mode:'quick',videoOptions:o,compact:!!repair,messages:[{role:'user',content:brief.slice(0,1800)}]};},parse(raw,o){return planFrom(typeof raw==='string'?JSON.parse(raw):raw,o);}};
 }
 async function run({brief,settings,request,signal,onState,existing}){
   const start=performance.now();let plan=existing||null,phase='requirements',phaseStart=start,completed=0,total=settings.duration*settings.fps,log=['Reading creative brief','Output: '+fmt(settings)],attempt=1;
   function state(next,note){phase=next;phaseStart=performance.now();if(note)log.push(note);publish();}
   function publish(){
     const elapsed=(performance.now()-start)/1000;
     const eta=phase==='render'?R.eta((performance.now()-phaseStart)/1000,completed,total):null;
     onState({phase,elapsed,eta,completed,total,attempt,log:log.slice(-12),plan});
   }
   const timer=setInterval(publish,700);publish();
   try{
     if(!plan){
       state('design','Requesting a structured animation composition');
       plan=await R.run({engine:adapter(),brief,options:settings,request,signal,onState:s=>{attempt=s.attempt;state(s.phase,s.phase==='design'?'AI composition request · attempt '+attempt:s.message);}});
       state('validate','Composition validated · '+plan.scenes.length+' scenes');
     }else state('validate','Reusing the saved composition (no AI request)');
     if(signal.aborted)throw Error('Video creation stopped.');
     state('render','Starting local frame encoder');
     const ctl=new AbortController(),abort=()=>ctl.abort();signal.addEventListener('abort',abort,{once:true});if(signal.aborted)abort();
     let stall,reason='';const arm=()=>{clearTimeout(stall);stall=setTimeout(()=>{reason='The encoder stopped making progress.';ctl.abort();},90000);};const ceiling=setTimeout(()=>{reason='The render reached its safety time limit.';ctl.abort();},1200000);arm();
     try{
       const blob=await window.EchoVideoEncoder.encode(plan,E,ctl.signal,(value,count,max)=>{arm();completed=count??Math.round(value*total);total=max??total;if(value>=1)state('finalize','Packaging WebM container');else publish();});
       if(signal.aborted||ctl.signal.aborted)throw Error(reason||'Video creation stopped.');
       return {blob,plan,elapsed:(performance.now()-start)/1000,log:[...log,'Video file ready']};
     }catch(err){throw new Error(reason||err.message);}
     finally{clearTimeout(stall);clearTimeout(ceiling);signal.removeEventListener('abort',abort);ctl.abort();}
   }finally{clearInterval(timer);}
 }
 function remember(id,blob){
   forget(id);media.set(id,URL.createObjectURL(blob));
   while(media.size>MAX_MEDIA)forget(media.keys().next().value);
 }
 function forget(id){if(media.has(id)){URL.revokeObjectURL(media.get(id));media.delete(id);}}
 function url(id){return media.get(id)||null;}
 function download(data,name,type){const u=URL.createObjectURL(new Blob([data],{type}));const a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),3000);}
 function node(tag,cls,txt){const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n;}
 const labels={requirements:'Reading requirements',design:'Designing animation',retry:'Recovering AI connection',offline:'Waiting for connection',validate:'Validating composition',render:'Rendering video',finalize:'Finalizing video',done:'Video created',error:'Video creation paused',cancel:'Video creation stopped'};
 function paint(card,state){
   if(!state)return;
   const label=card.querySelector('.video-activity-label'),time=card.querySelector('.video-activity-time'),detail=card.querySelector('.video-activity-detail'),progress=card.querySelector('progress'),log=card.querySelector('.video-activity-log');
   label.textContent=labels[state.phase]||state.phase;
   const compact=card.querySelector('.video-activity-compact');
   compact.textContent=state.phase==='render'&&state.total?Math.floor((state.completed||0)/state.total*100)+'% · '+(state.eta==null?'Estimating…':'~'+R.format(state.eta)+' left'):state.phase==='design'?'Attempt '+state.attempt+' / 3':state.phase==='retry'?'Retrying…':'';
   time.textContent=state.elapsed!==undefined?R.format(state.elapsed):'';
   detail.textContent=state.phase==='render'?(state.completed||0)+' / '+state.total+' frames · '+(state.eta==null?'Estimating time…':'~'+R.format(state.eta)+' remaining'):state.phase==='design'?'Attempt '+state.attempt+' · provider timing varies':state.phase==='retry'?'Retrying automatically…':state.phase==='offline'?'Reconnect to continue':state.phase==='done'?'Render completed':state.phase==='error'||state.phase==='cancel'?'Your prompt is retained':'Working…';
   if(state.phase==='render'&&state.total){progress.value=state.completed/state.total;progress.hidden=false;}else if(state.phase==='done'||state.phase==='error'||state.phase==='cancel'){progress.hidden=true;}else{progress.removeAttribute('value');progress.hidden=false;}
   const logKey=JSON.stringify(state.log||[]);if(log.dataset.key!==logKey){log.dataset.key=logKey;log.replaceChildren(...(state.log||[]).map(x=>node('li','',x)));}
   card.dataset.phase=state.phase;
 }
 function card(message,onRender,onEdit){
   const wrap=node('section','chat-video-card');wrap.dataset.videoId=message.videoId;
   const details=node('details','video-activity');details.open=!!message.videoExpanded;
   details.addEventListener('toggle',()=>{message.videoExpanded=details.open;});
   const summary=node('summary','video-activity-summary'),label=node('span','video-activity-label'),compact=node('span','video-activity-compact'),time=node('small','video-activity-time');summary.append(label,compact,time);
   const body=node('div','video-activity-body'),detail=node('div','video-activity-detail'),progress=node('progress','video-frame-progress');progress.max=1;progress.setAttribute('aria-label','Video generation progress');
   const log=node('ol','video-activity-log');body.append(detail,progress,log);details.append(summary,body);wrap.append(details);
   paint(wrap,message.videoState||{phase:message.status==='done'?'done':'error',log:[]});
   const plan=message.videoPlan,src=url(message.videoId);
   if(message.status!=='loading'&&plan){
     wrap.append(node('div','chat-video-meta',fmt(plan)));
     if(src){
       const player=node('video','chat-video-player');player.controls=true;player.playsInline=true;player.preload='metadata';player.src=src;player.setAttribute('aria-label','Generated video');wrap.append(player);
     }else wrap.append(node('p','chat-video-note','The video file is no longer in this page session. Render the saved composition again without an AI request.'));
     const controls=node('div','chat-video-actions');
     if(src){const link=node('a','secondary-btn','Download video');link.href=src;link.download='echo-video.webm';controls.append(link);}
     const render=node('button','secondary-btn',src?'Render again':'Render saved video');render.type='button';render.addEventListener('click',onRender);controls.append(render);
     if(onEdit){const edit=node('button','secondary-btn','Edit scenes');edit.type='button';edit.addEventListener('click',onEdit);controls.append(edit);}
     const hf=node('button','secondary-btn','HyperFrames source');hf.type='button';hf.title='Export an HTML composition for the HyperFrames CLI';hf.addEventListener('click',()=>download(H.html(plan,E),'index.html','text/html'));controls.append(hf);
     wrap.append(controls);
   }
   return wrap;
 }
 window.EchoChatVideo={options,run,remember,forget,card,paint};
})();
