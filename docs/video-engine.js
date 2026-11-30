/* ECHO Motion Studio: declarative scene data, deterministic frame rendering. */
(function(root){
 'use strict';
 const ratios={'16:9':[1280,720],'9:16':[720,1280],'1:1':[720,720]};
 const palettes={editorial:['#101714','#eff5ee','#8ed6bb','#23392e'],kinetic:['#101522','#f3f6ff','#82abff','#253b68'],warm:['#211a15','#fff1db','#f4b86c','#58402b'],mono:['#111111','#f3f3f3','#d9d9d9','#303030']};
 const lengths=Array.from({length:30},(_,i)=>i+1),layouts=['title','split','statement','outro','diagram','chart','wave','orbit'];
 const resolutions={'720p':1,'1080p':1.5,'1440p':2,'2160p':3};
 function dimensions(o){return ratios[o.ratio].map(v=>Math.round(v*resolutions[o.resolution||'720p']));}
 function bitrate(o){return Math.round(dimensions(o).reduce((a,b)=>a*b,1)*(o.fps||30)*.13);}
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),ease=v=>1-Math.pow(1-clamp(v,0,1),3);
 function text(v,max){if(typeof v!=='string')throw Error('Scene text must be plain text.');const s=v.replace(/[\u0000-\u001f\u007f]/g,' ').replace(/\s+/g,' ').trim();return Array.from(s).slice(0,max).join('');}
 function options(o){if(!o||!Object.hasOwn(ratios,o.ratio)||!Object.hasOwn(palettes,o.style)||!lengths.includes(Number(o.duration)))throw Error('Unsupported video format, length or style.');const resolution=o.resolution||'720p',fps=Number(o.fps||30);if(!Object.hasOwn(resolutions,resolution)||![24,30,60].includes(fps))throw Error('Unsupported resolution or frame rate.');return {ratio:o.ratio,style:o.style,duration:Number(o.duration),resolution,fps};}
 function validate(raw,o){
   const settings=options(o||raw);
   if(!raw||typeof raw!=='object'||!Array.isArray(raw.scenes)||raw.scenes.length<2||raw.scenes.length>6)throw Error('Video plan must contain two to six scenes.');
   const scenes=raw.scenes.map((s,i)=>{
     if(Array.isArray(s))s={headline:s[0],body:s[1],layout:s[2],label:s[3]};
     if(!s||typeof s!=='object')throw Error('Invalid scene.');
     const headline=text(s.headline,90);if(!headline)throw Error('Every scene needs a headline.');
     return {headline,body:text(s.body||'',150),label:text(s.label||'',28),layout:layouts.includes(s.layout)?s.layout:layouts[i%layouts.length],motion:['rise','slide','zoom','fade'].includes(s.motion)?s.motion:['rise','slide','zoom','fade'][i%4],accent:/^#[0-9a-f]{6}$/i.test(s.accent||'')?s.accent:null};
   });
   return {version:1,title:text(raw.title||'Untitled motion project',60)||'Untitled motion project',...settings,scenes};
 }
 function parse(raw,o){
   if(typeof raw!=='string'||raw.length>16000)throw Error('Invalid video plan response.');
   const source=raw.trim().replace(/^\x60\x60\x60(?:json)?\s*/i,'').replace(/\s*\x60\x60\x60$/,'');
   const candidates=[source];
   // Accept an intact JSON object embedded in prose; never execute model output.
   for(let i=0;i<source.length;i++){
     if(source[i]!=='{')continue;
     let depth=0,quoted=false,escaped=false;
     for(let j=i;j<source.length;j++){
       const ch=source[j];
       if(quoted){if(escaped)escaped=false;else if(ch==='\\')escaped=true;else if(ch==='"')quoted=false;continue;}
       if(ch==='"'){quoted=true;continue;}if(ch==='{')depth++;else if(ch==='}'&&--depth===0){candidates.push(source.slice(i,j+1));break;}
     }
     if(candidates.length>=12)break;
   }
   for(const candidate of candidates){try{return validate(JSON.parse(candidate),o);}catch{}}
   // Compact line protocol is resilient to token limits and malformed JSON.
   const lines=source.split(/\r?\n/).map(x=>x.trim());
   const scenes=lines.filter(x=>/^SCENE\s*\|/i.test(x)).map(x=>x.split('|').slice(1).map(v=>v.trim())).filter(x=>x[0]);
   const title=lines.find(x=>/^TITLE\s*\|/i.test(x))?.split('|').slice(1).join('|').trim();
   if(scenes.length>=2&&scenes.length<=6){try{return validate({title:title||'Motion video',scenes},o);}catch{}}
   throw Error('The AI returned an incomplete video plan. Please regenerate; no sample was substituted.');
 }
 function request(prompt,o,repair=false){
   const p=options(o);
   return {mode:'balanced',instructions:'ECHO_VIDEO_TASK_V1: Output only the requested compact video plan. No Markdown, code, URLs or external assets. Keep it age-appropriate; do not provide harmful instructions or fabricate numerical claims.',messages:[{role:'user',content:'Design an animated '+p.duration+' second '+p.ratio+' video in '+p.style+' style. '+(repair?'Use this simple line format ONLY:\nTITLE | short title\nSCENE | headline | short supporting copy | layout | label\nRepeat SCENE on separate lines, 2 to 4 scenes.':'Return only compact JSON: {"title":"short title","scenes":[["headline","short supporting copy","layout","label"],["headline","short supporting copy","layout","label"]]}. Use 2 to 5 scenes. No extra prose.')+' Layouts: title, split, statement, outro, diagram, chart, wave, orbit. Headline max 8 words, copy max 14 words. Visual storytelling, no unsupported numerical claims. Brief: '+JSON.stringify(String(prompt).slice(0,1800))}]};
 }
 function sample(o){return validate({title:'Ideas in motion',scenes:[{headline:'Make space for ideas.',body:'A quieter way to think, create and explore.',label:'01 / THE IDEA',layout:'title'},{headline:'From thought to action.',body:'One idea. A clear direction. A new perspective.',label:'02 / THE PROCESS',layout:'split'},{headline:'Keep moving forward.',body:'Create something worth sharing.',label:'03 / WHAT’S NEXT',layout:'outro'}]},o);}
 function wrap(ctx,s,max){
   const out=[];let line='';
   for(const word of s.split(/\s+/)){
     if(!word)continue;let piece='';
     for(const ch of word){if(piece&&ctx.measureText(piece+ch).width>max){if(line){out.push(line);line='';}out.push(piece);piece=ch;}else piece+=ch;}
     if(line&&ctx.measureText(line+' '+piece).width>max){out.push(line);line=piece;}else line+=(line?' ':'')+piece;
   }
   if(line)out.push(line);return out;
 }
 function block(ctx,s,x,y,max,widthSize,maxLines,color,weight){
   let size=widthSize,lines=[];for(;size>=14;size-=2){ctx.font=weight+' '+size+'px Arial, sans-serif';lines=wrap(ctx,s,max);if(lines.length<=maxLines)break;}
   ctx.fillStyle=color;ctx.textBaseline='top';for(let i=0;i<Math.min(maxLines,lines.length);i++)ctx.fillText(lines[i],x,y+i*size*1.14,max);
   return Math.min(maxLines,lines.length)*size*1.14;
 }
 function render(ctx,project,time){
   const [w,h]=ratios[project.ratio],scale=resolutions[project.resolution||'720p'],p=[...palettes[project.style]],unit=Math.min(w,h),pad=unit*.09;
   const duration=project.duration/project.scenes.length,t=clamp(time,0,project.duration-.0001),i=Math.floor(t/duration),s=project.scenes[i],local=t-i*duration;
   if(s.accent)p[2]=s.accent;
   const intro=Math.min(.65,duration*.28),enter=ease(local/intro),reveal=ease((local-Math.min(.12,duration*.06))/intro),out=clamp((duration-local)/Math.min(.25,duration*.18),0,1);
   ctx.setTransform(scale,0,0,scale,0,0);ctx.globalAlpha=1;ctx.fillStyle=p[0];ctx.fillRect(0,0,w,h);
   ctx.save();ctx.beginPath();ctx.rect(0,0,w,h);ctx.clip();
   const portrait=h>w;const sx=portrait?pad:w*.66,sy=portrait?h*.69:h*.22,sw=portrait?w-pad*2:w*.29,sh=portrait?h*.22:h*.56;
   ctx.strokeStyle=p[3];ctx.lineWidth=1.5;for(let j=1;j<7;j++){ctx.beginPath();ctx.moveTo(pad,j*h/7);ctx.lineTo(w-pad,j*h/7);ctx.stroke();}
   // A small, deliberate geometric motif rather than a generic particle field.
   ctx.save();ctx.translate(sx+sw/2,sy+sh/2);ctx.rotate((local/duration-.5)*.16);
   ctx.strokeStyle=p[2];ctx.lineWidth=Math.max(2,unit*.006);ctx.globalAlpha=.7*enter;
   if(s.layout==='split'){for(let j=0;j<7;j++){const bw=sw*.075,bh=sh*(.25+.65*Math.sin((j+1)*Math.PI/8))*ease((local-j*.065)/.65);ctx.fillStyle=j===3?p[2]:p[3];ctx.fillRect((j-3)*sw*.13-bw/2,-bh/2,bw,bh);}}
   else if(s.layout==='diagram'){const r=Math.min(sw,sh)*.13;for(let j=0;j<3;j++){const x=(j-1)*sw*.31;ctx.fillStyle=p[3];ctx.fillRect(x-r,-r,2*r,2*r);ctx.strokeRect(x-r,-r,2*r,2*r);if(j<2){ctx.beginPath();ctx.moveTo(x+r,0);ctx.lineTo(x+sw*.31-r,0);ctx.stroke();}}}
   else if(s.layout==='chart'){for(let j=0;j<5;j++){const bh=sh*(.24+j*.13)*ease((local-j*.1)/.75);ctx.fillStyle=j===4?p[2]:p[3];ctx.fillRect((j-2)*sw*.17-sw*.055,sh*.32-bh,sw*.11,bh);}}
   else if(s.layout==='wave'){ctx.beginPath();for(let j=0;j<=100;j++){const x=(j/100-.5)*sw,y=Math.sin(j*.18-local*3)*Math.sin(j*Math.PI/100)*sh*.28*enter;if(j===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);}ctx.stroke();}
   else if(s.layout==='statement'){for(let j=0;j<3;j++){const r=unit*(.07+j*.04)*enter;ctx.strokeRect(-r,-r,2*r,2*r);}}
   else{for(let j=0;j<3;j++){ctx.beginPath();ctx.arc(0,0,Math.min(sw,sh)*(.19+j*.115)*enter,local*.5+j,local*.5+j+Math.PI*1.55);ctx.stroke();}}
   ctx.restore();
   ctx.globalAlpha=enter*out;if(s.motion==='slide')ctx.translate((1-enter)*-unit*.08,0);else if(s.motion==='zoom'){ctx.translate(pad,h*.3);ctx.scale(.92+.08*enter,.92+.08*enter);ctx.translate(-pad,-h*.3);}else if(s.motion!=='fade')ctx.translate(0,(1-enter)*unit*.04);
   const textWidth=portrait?w-pad*2:w*.58;
   block(ctx,s.label||('SCENE '+String(i+1).padStart(2,'0')),pad,pad,textWidth,unit*.027,1,p[2],'700');
   const y=portrait?h*.23:h*.30;
   const titleH=block(ctx,s.headline,pad,y,textWidth,unit*(portrait?.095:.087),portrait?4:3,p[1],'800');
   ctx.globalAlpha=reveal*out;block(ctx,s.body,pad,y+titleH+unit*.035,textWidth,unit*.037,portrait?4:3,p[1],'400');
   ctx.restore();ctx.globalAlpha=1;
   ctx.fillStyle=p[3];ctx.fillRect(pad,h-pad*.55,w-pad*2,Math.max(3,unit*.004));ctx.fillStyle=p[2];ctx.fillRect(pad,h-pad*.55,(w-pad*2)*clamp(time/project.duration,0,1),Math.max(3,unit*.004));
   ctx.font='600 '+Math.round(unit*.018)+'px Arial';ctx.textBaseline='bottom';ctx.fillStyle=p[2];ctx.fillText(String(i+1).padStart(2,'0')+' / '+String(project.scenes.length).padStart(2,'0'),pad,h-pad*.76);
 }
 function mime(MediaRecorder){if(!MediaRecorder)return '';return ['video/mp4;codecs=avc1.42001E','video/mp4','video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm'].find(v=>MediaRecorder.isTypeSupported(v))||'';}

 // Prompt options are resolved locally, independently of AI output.
 function fromPrompt(input){
   const s=String(input||'');
   let duration=10,resolution='720p',ratio='16:9',fps=30,style='editorial';
   const length=s.match(/\b(\d+(?:\.\d+)?)\s*(?:-\s*)?(?:seconds?|secs?|s)\b/i);
   const minutes=s.match(/\b(\d+(?:\.\d+)?)\s*(?:minutes?|mins?)\b/i);
   if(length||minutes){const n=length?Number(length[1]):Number(minutes[1])*60;if(!Number.isFinite(n)||n<1||n>30)throw Error('Specify a video duration from 1 to 30 seconds.');duration=Math.round(n);}
   const quality=s.match(/\b(4k|2160p|2k|1440p|1080p|720p|full\s*hd|uhd|qhd)\b/i);
   if(quality){const q=quality[1].toLowerCase();resolution=/4k|2160|uhd/.test(q)?'2160p':/2k|1440|qhd/.test(q)?'1440p':/1080|full/.test(q)?'1080p':'720p';}
   const aspect=s.match(/\b(16\s*:\s*9|9\s*:\s*16|1\s*:\s*1)\b/);
   if(aspect)ratio=aspect[1].replace(/\s/g,'');else if(/\b(portrait|vertical)\b/i.test(s))ratio='9:16';else if(/\bsquare\b/i.test(s))ratio='1:1';
   const rate=s.match(/\b(\d+)\s*(?:fps|frames per second)\b/i);
   if(rate){fps=Number(rate[1]);if(![24,30,60].includes(fps))throw Error('Choose 24, 30 or 60 FPS.');}
   if(/\b(monochrome|black and white|grayscale)\b/i.test(s))style='mono';else if(/\b(cobalt|kinetic|electric blue)\b/i.test(s))style='kinetic';else if(/\b(amber|warm|copper)\b/i.test(s))style='warm';
   return options({ratio,style,duration,resolution,fps});
 }
 const api={ratios,palettes,lengths,layouts,resolutions,dimensions,bitrate,options,validate,parse,request,sample,render,mime,fromPrompt};
 if(typeof module==='object'&&module.exports)module.exports=api;else root.EchoVideo=Object.freeze(api);
})(typeof globalThis!=='undefined'?globalThis:this);
