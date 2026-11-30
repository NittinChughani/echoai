/* ECHO Motion Studio interface and browser-local video recording. */
(()=>{
 'use strict';
 const E=window.EchoVideo,R=window.EchoVideoRecovery,$=id=>document.getElementById(id);
 let hooks,project=null,time=0,playing=false,frame=0,start=0,job=null,downloadUrl=null;
 let timing=null,tickTimer=null;
 function beginTiming(){clearInterval(tickTimer);timing={started:performance.now(),phaseStarted:performance.now(),phase:'design',attempt:1,completed:0,total:0};$('video-job').hidden=false;tickTimer=setInterval(updateTiming,500);updateTiming();}
 function phase(name,attempt=1){if(!timing)return;timing.phase=name;timing.attempt=attempt;timing.phaseStarted=performance.now();updateTiming();}
 function endTiming(){clearInterval(tickTimer);tickTimer=null;timing=null;$('video-job').hidden=true;}
 function updateTiming(){
   if(!timing)return;const elapsed=(performance.now()-timing.started)/1000,stageElapsed=(performance.now()-timing.phaseStarted)/1000;
   const {phase:kind,attempt,completed,total}=timing,progress=$('video-progress');
   $('video-elapsed').textContent='Elapsed '+R.format(elapsed);$('video-frame-count').textContent='';
   const label={design:'AI design · attempt '+attempt+' of 3',retry:'Recovering connection',offline:'Waiting for connection',render:'Rendering frames',finalize:'Packaging video'}[kind];$('video-phase').textContent=label;
   if(kind==='render'){progress.value=total?completed/total:0;$('video-frame-count').textContent=completed.toLocaleString()+' / '+total.toLocaleString()+' frames';const remaining=R.eta(stageElapsed,completed,total);$('video-eta').textContent=remaining===null?'Measuring rendering speed…':'Est. '+R.format(remaining)+' remaining';}
   else{progress.removeAttribute('value');$('video-eta').textContent=kind==='design'?(stageElapsed<90?'Design estimate: '+Math.max(5,Math.ceil(30-stageElapsed))+'–'+Math.max(5,Math.ceil(90-stageElapsed))+'s (rough)':'Taking longer than usual…'):kind==='retry'?'Retrying shortly…':kind==='offline'?'Reconnect to continue':'Finalizing · time varies';}
   for(const [id,k] of [['video-stage-design','design'],['video-stage-render','render'],['video-stage-finish','finalize']])$(id).classList.toggle('active',kind===k||(k==='design'&&['retry','offline'].includes(kind)));
 }
 const dialog=()=>$('video-studio'),canvas=()=>$('video-canvas');
 const opts=()=>E.options({ratio:$('video-ratio').value,style:$('video-style').value,duration:Number($('video-duration').value),resolution:$('video-resolution').value,fps:Number($('video-fps').value)});
 const status=s=>{$('video-status').textContent=s;};
 const clock=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
 function stop(){playing=false;cancelAnimationFrame(frame);$('video-play').textContent='Play';}
 function revoke(){if(downloadUrl)URL.revokeObjectURL(downloadUrl);downloadUrl=null;const result=$('video-result');result.pause();result.removeAttribute('src');result.load();result.hidden=true;canvas().hidden=false;$('video-download').hidden=true;$('video-download').removeAttribute('href');}
 function draw(){
   if(!project)return;
   const c=canvas(),[w,h]=E.ratios[project.ratio];const preview={...project,resolution:'720p'};if(c.width!==w||c.height!==h){c.width=w;c.height=h;}
   E.render(c.getContext('2d'),preview,time);
   $('video-seek').value=String(time);$('video-time').textContent=clock(time)+' / '+clock(project.duration);
   const active=Math.min(project.scenes.length-1,Math.floor(time/(project.duration/project.scenes.length)));
   $('video-timeline').querySelectorAll('button').forEach((b,i)=>b.classList.toggle('active',i===active));
 }
 function blank(){const c=canvas(),ctx=c.getContext('2d');ctx.fillStyle='#101714';ctx.fillRect(0,0,c.width,c.height);ctx.fillStyle='#8ed6bb';ctx.font='600 26px Arial';ctx.textAlign='center';ctx.fillText('YOUR FILM STARTS HERE',c.width/2,c.height/2);ctx.textAlign='start';}
 function controls(){
   const busy=!!job,supported=typeof VideoEncoder!=='undefined'&&typeof VideoFrame!=='undefined';
   for(const id of ['video-generate','video-sample','video-ratio','video-style','video-duration','video-resolution','video-fps','video-project-open','video-prompt'])$(id).disabled=busy;
   for(const id of ['video-play','video-seek','video-project-save'])$(id).disabled=busy||!project;
   $('video-export').disabled=busy||!project||!supported;
   $('video-cancel').hidden=!busy;
   $('video-close').disabled=busy;
   $('video-scenes').querySelectorAll('input,textarea,select,button').forEach(el=>el.disabled=busy);
   $('video-timeline').querySelectorAll('button').forEach(el=>el.disabled=busy);
   $('video-support').textContent=supported?'Frame-by-frame WebM export. 4K / 60 FPS requires a compatible encoder and sufficient memory. If unsupported, choose a lower setting.':'This browser lacks WebCodecs video encoding. Use a compatible desktop browser; preview and project editing remain available.';
 }
 function input(label,value,max,onChange,tag='input'){
   const wrap=document.createElement('label');wrap.textContent=label;const field=document.createElement(tag);field.maxLength=max;field.value=value;if(tag==='textarea')field.rows=2;field.addEventListener('input',()=>{onChange(field.value);stop();revoke();draw();});wrap.append(field);return wrap;
 }
 function renderEditor(){
   const list=$('video-scenes'),timeline=$('video-timeline');list.replaceChildren();timeline.replaceChildren();
   if(!project)return;
   project.scenes.forEach((scene,i)=>{
     const row=document.createElement('div');row.className='video-scene';
     const head=document.createElement('div');head.className='video-scene-head';const title=document.createElement('strong');title.textContent='Scene '+(i+1);const meta=document.createElement('small');meta.textContent=(project.duration/project.scenes.length).toFixed(1)+'s';head.append(title,meta);
     const label=document.createElement('label');label.textContent='Composition';const select=document.createElement('select');for(const value of E.layouts){const opt=document.createElement('option');opt.value=value;opt.textContent=value[0].toUpperCase()+value.slice(1);select.append(opt);}select.value=scene.layout;select.addEventListener('change',()=>{scene.layout=select.value;stop();revoke();draw();});label.append(select);
     row.append(head,input('Headline',scene.headline,90,v=>scene.headline=v),input('Supporting copy',scene.body,150,v=>scene.body=v,'textarea'),input('Label',scene.label,28,v=>scene.label=v),label);list.append(row);
     const button=document.createElement('button');button.type='button';button.textContent=String(i+1).padStart(2,'0')+' · '+scene.layout;button.addEventListener('click',()=>{stop();time=i*project.duration/project.scenes.length+.25;draw();});timeline.append(button);
   });
 }
 function load(p){stop();revoke();project=p;time=Math.min(.8,p.duration);$('video-ratio').value=p.ratio;$('video-style').value=p.style;$('video-duration').value=String(p.duration);$('video-resolution').value=p.resolution;$('video-fps').value=String(p.fps);$('video-seek').max=p.duration;$('video-format-label').textContent=E.dimensions(p).join(' × ')+' · '+p.fps+' FPS';renderEditor();draw();controls();}
 function applyOptions(){if(!project)return;try{load(E.validate(project,opts()));status('Project updated.');}catch(e){status(e.message);}}
 function save(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);}
 function filename(){return (project.title.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,50)||'echo-motion');}
 async function generate(){
   if(job)return;const brief=$('video-prompt').value.trim();if(!brief)return status('Enter a creative brief first.');
   if(!hooks.canGenerate())return status('Finish the active chat and check the AI connection first.');
   stop();const controller=new AbortController(),task={kind:'generate',cancel:()=>controller.abort()};job=task;controls();beginTiming();
   let ready=false;
   try{
     const p=await R.run({engine:E,brief,options:opts(),request:hooks.request,signal:controller.signal,onState:state=>{phase(state.phase,state.attempt);status(state.message);}});
     if(controller.signal.aborted)throw Error('Cancelled');
     load(p);ready=true;status('Design complete. Rendering your video…');
   }catch(e){status(controller.signal.aborted?'Video creation cancelled. Your brief and previous project are unchanged.':e.message||'AI design failed. Your brief is retained.');}
   finally{if(job===task)job=null;controls();if(!ready)endTiming();}
   if(ready)await exportVideo();
 }
 function play(){
   if(!project||job)return;if(playing){stop();return;}if(downloadUrl){$('video-result').hidden=true;canvas().hidden=false;}
   if(time>=project.duration-.02)time=0;playing=true;$('video-play').textContent='Pause';start=performance.now()-time*1000;
   const tick=now=>{if(!playing)return;time=Math.min(project.duration,(now-start)/1000);draw();if(time>=project.duration)stop();else frame=requestAnimationFrame(tick);};frame=requestAnimationFrame(tick);
 }
 async function exportVideo(){
   if(job||!project){endTiming();return;}let p;try{p=E.validate(project);}catch(e){endTiming();return status(e.message);}
   stop();revoke();
   const controller=new AbortController(),task={kind:'render',cancel:()=>controller.abort()};
   job=task;controls();if(!timing)beginTiming();timing.total=p.duration*p.fps;timing.completed=0;phase('render');
   status('Rendering '+E.dimensions(p).join(' × ')+' · '+p.fps+' FPS…');
   let stallTimer,reason='';const fail=why=>{reason=why;controller.abort();};
   const armStall=()=>{clearTimeout(stallTimer);stallTimer=setTimeout(()=>fail('The encoder stopped making progress.'),90000);};
   const ceiling=setTimeout(()=>fail('The render reached its 20-minute safety limit.'),1200000);
   armStall();
   try{
     const blob=await window.EchoVideoEncoder.encode(p,E,controller.signal,(value,completed,total)=>{
       armStall();timing.completed=completed??Math.round(value*timing.total);timing.total=total??timing.total;
       if(value>=1)phase('finalize');else updateTiming();
     });
     if(controller.signal.aborted)throw Error('Cancelled');
     if(!blob.size)throw Error('Encoder returned no video.');
     downloadUrl=URL.createObjectURL(blob);const link=$('video-download');link.href=downloadUrl;link.download=filename()+'.webm';link.hidden=false;
     const result=$('video-result');result.src=downloadUrl;result.hidden=false;canvas().hidden=true;
     status('Video ready · '+E.dimensions(p).join(' × ')+' · '+p.fps+' FPS · '+(blob.size/1048576).toFixed(1)+' MB · created in '+R.format((performance.now()-timing.started)/1000)+'.');
   }catch(e){status((reason|| (controller.signal.aborted?'Video rendering cancelled.':e.message||'Video rendering failed.'))+' Your design is preserved. Use Render again (or lower the quality); no new AI request is needed.');}
   finally{clearTimeout(ceiling);clearTimeout(stallTimer);job=null;endTiming();controls();}
 }
 function open(){
   if(dialog().open)return;
   if(!project&&!$('video-prompt').value)$('video-prompt').value=String(hooks.getPrompt()||'').slice(0,1800);
   dialog().showModal();if(project)draw();else blank();controls();
 }
 function bind(h){
   hooks=h;
   $('open-video-studio').addEventListener('click',open);$('create-video').addEventListener('click',open);
   $('video-close').addEventListener('click',()=>dialog().close());dialog().addEventListener('cancel',e=>{if(job)e.preventDefault();});dialog().addEventListener('close',()=>{stop();$('video-result').pause();});
   $('video-generate').addEventListener('click',()=>void generate());
   $('video-sample').addEventListener('click',()=>{load(E.sample(opts()));status('Example loaded. This is a built-in demo, not AI-generated.');});
   for(const id of ['video-ratio','video-duration','video-style','video-resolution','video-fps'])$(id).addEventListener('change',applyOptions);
   $('video-play').addEventListener('click',play);$('video-seek').addEventListener('input',()=>{stop();$('video-result').pause();$('video-result').hidden=true;canvas().hidden=false;time=Number($('video-seek').value);draw();});
   $('video-export').addEventListener('click',()=>void exportVideo());$('video-cancel').addEventListener('click',()=>job?.cancel());
   $('video-project-save').addEventListener('click',()=>{try{save(new Blob([JSON.stringify(E.validate(project),null,2)],{type:'application/json'}),filename()+'.json');}catch(e){status(e.message);}});
   $('video-project-open').addEventListener('click',()=>$('video-project-file').click());
   $('video-project-file').addEventListener('change',async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{if(f.size>50000)throw Error('Project exceeds 50 KB.');const data=JSON.parse(await f.text());if(data.version!==1)throw Error('Unsupported project version.');load(E.validate(data));status('Project loaded.');}catch(err){status(err.message||'Invalid project.');}});
   controls();
 }
 window.EchoVideoStudio={bind,open};
})();
