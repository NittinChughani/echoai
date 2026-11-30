/* ECHO Motion Studio interface and browser-local video recording. */
(()=>{
 'use strict';
 const E=window.EchoVideo,$=id=>document.getElementById(id);
 let hooks,project=null,time=0,playing=false,frame=0,start=0,job=null,downloadUrl=null;
 const dialog=()=>$('video-studio'),canvas=()=>$('video-canvas');
 const opts=()=>E.options({ratio:$('video-ratio').value,style:$('video-style').value,duration:Number($('video-duration').value)});
 const status=s=>{$('video-status').textContent=s;};
 const clock=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
 function stop(){playing=false;cancelAnimationFrame(frame);$('video-play').textContent='Play';}
 function revoke(){if(downloadUrl)URL.revokeObjectURL(downloadUrl);downloadUrl=null;$('video-download').hidden=true;$('video-download').removeAttribute('href');}
 function draw(){
   if(!project)return;
   const c=canvas(),[w,h]=E.ratios[project.ratio];if(c.width!==w||c.height!==h){c.width=w;c.height=h;}
   E.render(c.getContext('2d'),project,time);
   $('video-seek').value=String(time);$('video-time').textContent=clock(time)+' / '+clock(project.duration);
   const active=Math.min(project.scenes.length-1,Math.floor(time/(project.duration/project.scenes.length)));
   $('video-timeline').querySelectorAll('button').forEach((b,i)=>b.classList.toggle('active',i===active));
 }
 function blank(){const c=canvas(),ctx=c.getContext('2d');ctx.fillStyle='#101714';ctx.fillRect(0,0,c.width,c.height);ctx.fillStyle='#8ed6bb';ctx.font='600 26px Arial';ctx.textAlign='center';ctx.fillText('YOUR FILM STARTS HERE',c.width/2,c.height/2);ctx.textAlign='start';}
 function controls(){
   const busy=!!job,format=E.mime(window.MediaRecorder),supported=!!format&&typeof canvas().captureStream==='function';
   for(const id of ['video-generate','video-sample','video-ratio','video-style','video-duration','video-project-open','video-prompt'])$(id).disabled=busy;
   for(const id of ['video-play','video-seek','video-project-save'])$(id).disabled=busy||!project;
   $('video-export').disabled=busy||!project||!supported;
   $('video-cancel').hidden=!busy;
   $('video-close').disabled=busy;
   $('video-scenes').querySelectorAll('input,textarea,select,button').forEach(el=>el.disabled=busy);
   $('video-timeline').querySelectorAll('button').forEach(el=>el.disabled=busy);
   $('video-support').textContent=supported?'Exports '+(format.includes('mp4')?'MP4':'WebM')+' at 30 FPS in real time. Keep this tab visible while rendering.':'This browser cannot record canvas video. Preview and project export remain available; use a supported desktop browser for video export.';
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
 function load(p){stop();revoke();project=p;time=Math.min(.8,p.duration);$('video-ratio').value=p.ratio;$('video-style').value=p.style;$('video-duration').value=String(p.duration);$('video-seek').max=p.duration;$('video-format-label').textContent=E.ratios[p.ratio].join(' × ')+' · 30 FPS';renderEditor();draw();controls();}
 function applyOptions(){if(!project)return;try{load(E.validate(project,opts()));status('Project updated.');}catch(e){status(e.message);}}
 function save(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);}
 function filename(){return (project.title.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,50)||'echo-motion');}
 async function generate(){
   if(job)return;const brief=$('video-prompt').value.trim();if(!brief)return status('Enter a creative brief first.');
   if(!hooks.canGenerate())return status('Finish the active chat and check the AI connection first.');
   stop();const controller=new AbortController(),task={kind:'generate',cancel:()=>controller.abort()};job=task;controls();status('Designing the storyboard with ECHO Balanced…');
   const timeout=setTimeout(()=>controller.abort(),60000);
   try{const o=opts(),raw=await hooks.request(E.request(brief,o),controller.signal);if(controller.signal.aborted)return;load(E.parse(raw,o));status('Storyboard ready. Edit each scene or play the preview.');}
   catch(e){status(controller.signal.aborted?'Generation cancelled or timed out. Your previous project is unchanged.':e.message||'Generation failed. Try again.');}
   finally{clearTimeout(timeout);if(job===task)job=null;controls();}
 }
 function play(){
   if(!project||job)return;if(playing){stop();return;}
   if(time>=project.duration-.02)time=0;playing=true;$('video-play').textContent='Pause';start=performance.now()-time*1000;
   const tick=now=>{if(!playing)return;time=Math.min(project.duration,(now-start)/1000);draw();if(time>=project.duration)stop();else frame=requestAnimationFrame(tick);};frame=requestAnimationFrame(tick);
 }
 async function exportVideo(){
   if(job||!project)return;let p;try{p=E.validate(project);}catch(e){return status(e.message);}
   const type=E.mime(window.MediaRecorder);if(!type||!canvas().captureStream)return status('Video export is unavailable in this browser.');
   if(document.hidden)return status('Keep this tab visible to render.');
   stop();revoke();let recorder,stream,raf=0,watchdog,cancelled=false,finished=false;
   const progress=$('video-progress');progress.hidden=false;progress.value=0;
   const task={kind:'render',cancel:()=>{cancelled=true;finish();}};
   function finish(){if(finished)return;finished=true;cancelAnimationFrame(raf);if(recorder&&recorder.state!=='inactive')recorder.stop();}
   const onHidden=()=>{if(document.hidden)task.cancel();};
   job=task;controls();status('Rendering on your device…');
   try{
     time=0;draw();stream=canvas().captureStream(30);recorder=new MediaRecorder(stream,{mimeType:type,videoBitsPerSecond:4000000});
     const chunks=[];
     const done=new Promise((resolve,reject)=>{recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};recorder.onerror=()=>reject(Error('Video encoder stopped unexpectedly.'));recorder.onstop=()=>resolve(new Blob(chunks,{type:recorder.mimeType||type}));});
     document.addEventListener('visibilitychange',onHidden);recorder.start(250);
     const started=performance.now();const tick=now=>{if(finished)return;time=Math.min(p.duration,(now-started)/1000);draw();progress.value=time/p.duration;if(time>=p.duration)finish();else raf=requestAnimationFrame(tick);};raf=requestAnimationFrame(tick);
     watchdog=setTimeout(()=>{cancelled=true;finish();},(p.duration+8)*1000);
     const blob=await done;
     if(cancelled)status('Render cancelled. Keep the tab visible and retry.');
     else if(!blob.size)throw Error('No video was recorded.');
     else{downloadUrl=URL.createObjectURL(blob);const link=$('video-download');link.href=downloadUrl;link.download=filename()+(blob.type.includes('mp4')?'.mp4':'.webm');link.hidden=false;status('Video ready · '+(blob.size/1048576).toFixed(1)+' MB. Download your file.');}
   }catch(e){status(e.message||'Video export failed.');}
   finally{clearTimeout(watchdog);cancelAnimationFrame(raf);document.removeEventListener('visibilitychange',onHidden);if(recorder&&recorder.state!=='inactive')try{recorder.stop();}catch{}stream?.getTracks().forEach(t=>t.stop());job=null;progress.hidden=true;controls();}
 }
 function open(){
   if(dialog().open)return;
   if(!project&&!$('video-prompt').value)$('video-prompt').value=String(hooks.getPrompt()||'').slice(0,1800);
   dialog().showModal();if(project)draw();else blank();controls();
 }
 function bind(h){
   hooks=h;
   $('open-video-studio').addEventListener('click',open);$('create-video').addEventListener('click',open);
   $('video-close').addEventListener('click',()=>dialog().close());dialog().addEventListener('cancel',e=>{if(job)e.preventDefault();});dialog().addEventListener('close',stop);
   $('video-generate').addEventListener('click',()=>void generate());
   $('video-sample').addEventListener('click',()=>{load(E.sample(opts()));status('Example loaded. This is a built-in demo, not AI-generated.');});
   for(const id of ['video-ratio','video-duration','video-style'])$(id).addEventListener('change',applyOptions);
   $('video-play').addEventListener('click',play);$('video-seek').addEventListener('input',()=>{stop();time=Number($('video-seek').value);draw();});
   $('video-export').addEventListener('click',()=>void exportVideo());$('video-cancel').addEventListener('click',()=>job?.cancel());
   $('video-project-save').addEventListener('click',()=>{try{save(new Blob([JSON.stringify(E.validate(project),null,2)],{type:'application/json'}),filename()+'.json');}catch(e){status(e.message);}});
   $('video-project-open').addEventListener('click',()=>$('video-project-file').click());
   $('video-project-file').addEventListener('change',async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{if(f.size>50000)throw Error('Project exceeds 50 KB.');const data=JSON.parse(await f.text());if(data.version!==1)throw Error('Unsupported project version.');load(E.validate(data));status('Project loaded.');}catch(err){status(err.message||'Invalid project.');}});
   controls();
 }
 window.EchoVideoStudio={bind,open};
})();
