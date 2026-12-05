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
     return {headline,body:text(s.body||'',150),label:text(s.label||'',28),layout:layouts.includes(s.layout)?s.layout:layouts[i%layouts.length],motion:['rise','slide','zoom','fade'].includes(s.motion)?s.motion:['rise','slide','zoom','fade'][i%4],accent:/^#[0-9a-f]{6}$/i.test(s.accent||'')?s.accent:null,...(typeof s.weight==='number'&&Number.isFinite(s.weight)?{weight:Math.max(.5,Math.min(2,s.weight))}:{})};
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
 // Motion-film director: a continuous, deterministic timeline with overlapping shots.
 // All artwork is trusted renderer code. No executable model output, external assets or fabricated data.
 const smooth=v=>{v=clamp(v,0,1);return v*v*(3-2*v);};
 const mix=(a,b,p)=>a+(b-a)*p;
 function visualKind(scene){
   const words=(scene.headline+' '+scene.body+' '+scene.label).toLowerCase();
   if(/\b(document|documents|file|files|pdf|paper|report|upload|scan|ticket|folder|archive)\b/.test(words))return 'documents';
   if(/\b(chat|chats|conversation|conversations|message|messages|assistant|dialogue|reply)\b/.test(words))return 'conversation';
   if(/\b(app|application|website|dashboard|interface|workspace|software|platform|screen|model|models)\b/.test(words))return 'interface';
   if(/\b(waveform|waveforms|resonance|audio|sound|voice|signal)\b/.test(words))return 'wave';
   if(/\b(video|videos|film|frame|frames|render|rendering|motion graphics)\b/.test(words))return 'frames';
   if(scene.layout==='diagram')return 'flow';
   if(scene.layout==='chart')return 'blocks';
   if(scene.layout==='split')return 'panels';
   if(scene.layout==='statement')return 'type';
   if(scene.layout==='wave')return 'wave';
   return 'orbit';
 }
 function shotPlan(project){
   const count=project.scenes.length;
   // Vary visual emphasis while retaining the AI's scene order and duration.
   const weights=project.scenes.map((s,i)=>typeof s.weight==='number'&&Number.isFinite(s.weight)?Math.max(.5,Math.min(2,s.weight)):i===0?.83:i===count-1?.94:1.12);
   const sum=weights.reduce((a,b)=>a+b,0);
   let cursor=0;
   return project.scenes.map((s,i)=>{const start=cursor;cursor+=project.duration*weights[i]/sum;const kind=visualKind(s);return {start,end:i===count-1?project.duration:cursor,kind,composition:kind==='type'?'type':i===0||i===count-1?'center':i%3===1?'object':i%3===2?'left':'right',wipe:i%4};});
 }
 function rr(ctx,x,y,w,h,r,fill,stroke){
   if(w<=0||h<=0)return;
   ctx.beginPath();ctx.roundRect(x,y,w,h,Math.min(r,w/2,h/2));
   if(fill){ctx.fillStyle=fill;ctx.fill();}if(stroke){ctx.strokeStyle=stroke;ctx.stroke();}
 }
 function line(ctx,x1,y1,x2,y2,color,width=2){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();}
 function dot(ctx,x,y,r,color){if(r<=0)return;ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();}
 function textLayout(ctx,s,max,size,maxLines,weight){
   let lines=[];
   for(;size>=12;size-=2){ctx.font=weight+' '+size+'px Arial,sans-serif';lines=wrap(ctx,s,max);if(lines.length<=maxLines)break;}
   // Very long tokens or text remain readable within the measured area.
   return {size:Math.max(12,size),lines:lines.slice(0,maxLines)};
 }
 function kinetic(ctx,s,x,y,max,size,maxLines,color,weight,age,enter,align='left'){
   const layout=textLayout(ctx,s,max,size,maxLines,weight),lineHeight=layout.size*1.12;
   let order=0;
   ctx.font=weight+' '+layout.size+'px Arial,sans-serif';ctx.textAlign='left';ctx.textBaseline='top';ctx.fillStyle=color;
   for(let j=0;j<layout.lines.length;j++){
     const words=layout.lines[j].split(/\s+/),lineWidth=ctx.measureText(layout.lines[j]).width;
     let cursor=align==='center'?x+(max-lineWidth)/2:x;
     for(const word of words){
       const width=ctx.measureText(word).width,reveal=ease((age-order*.025)/Math.max(.08,enter));
       ctx.save();ctx.globalAlpha=reveal;ctx.translate((1-reveal)*-layout.size*.22,(1-reveal)*layout.size*.45);ctx.fillText(word,cursor,y+j*lineHeight);ctx.restore();
       cursor+=width+ctx.measureText(' ').width;order++;
     }
   }
   return layout.lines.length*lineHeight;
 }
 function abstractLines(ctx,x,y,w,count,p,local){
   for(let i=0;i<count;i++){
     const a=ease((local-i*.085)/.45),length=w*(i===count-1?.48:i%3===0?.93:.72)*a;
     rr(ctx,x,y+i*13,length,5,3,i===0?p[2]:p[3]);
   }
 }
 function visual(ctx,kind,x,y,w,h,p,local,span,scene){
   if(w<=0||h<=0)return;
   const u=Math.min(w,h),intro=Math.min(.62,span*.26),appear=ease(local/Math.max(.08,intro)),phase=local/Math.max(.01,span);
   const travel=Math.sin(phase*Math.PI*1.8),accent=p[2],ink=p[0],surface=p[3],paper=p[1];
   ctx.save();ctx.translate(x+w/2,y+h/2);ctx.scale(.88+.12*appear,.88+.12*appear);
   ctx.translate(-w/2,-h/2);
   ctx.lineWidth=Math.max(1.5,u*.006);ctx.lineCap='round';ctx.lineJoin='round';
   if(kind==='conversation'||kind==='interface'){
     const fw=w*.82,fh=h*.84,fx=(w-fw)/2,fy=(h-fh)/2;
     const drift=travel*u*.035;
     ctx.save();ctx.translate(0,drift);ctx.rotate((1-appear)*-.05);
     // Stylized, fictional interface: chrome, rail, animated content, no fake real screenshots.
     rr(ctx,fx,fy,fw,fh,u*.055,surface,accent);
     rr(ctx,fx+2,fy+2,fw-4,fh-4,u*.052,ink);
     const rail=fw*.22,top=fh*.13;
     line(ctx,fx,fy+top,fx+fw,fy+top,surface,1.5);
     for(let i=0;i<3;i++)dot(ctx,fx+u*.04+i*u*.025,fy+top*.5,u*.008,i===0?accent:surface);
     line(ctx,fx+rail,fy+top,fx+rail,fy+fh,surface,1.5);
     for(let j=0;j<4;j++)rr(ctx,fx+rail*.15,fy+top+fh*.08+j*fh*.13,rail*.67,Math.max(3,fh*.025),2,j===1?accent:surface);
     for(let j=0;j<3;j++){
       const show=ease((local-j*span*.12)/Math.max(.08,intro)),cw=(fw-rail)*(.62+j%2*.12),ch=fh*.15;
       const bx=fx+rail+(fw-rail)*.10+(j%2?(fw-rail)*.1:0),by=fy+top+fh*.07+j*fh*.20;
       ctx.save();ctx.globalAlpha=show;ctx.translate((1-show)*u*.12,0);
       rr(ctx,bx,by,cw,ch,u*.025,j===1?accent:surface);
       for(let k=0;k<2;k++)rr(ctx,bx+cw*.10,by+ch*(.30+k*.24),cw*(k===0?.76:.48),Math.max(2,ch*.08),2,j===1?ink:paper);
       ctx.restore();
     }
     rr(ctx,fx+rail+(fw-rail)*.08,fy+fh*.86,(fw-rail)*.84,fh*.065,u*.018,surface);
     const dotx=fx+fw*.88;
     dot(ctx,dotx,fy+fh*.892,u*(.014+.004*Math.sin(local*5)),accent);
     ctx.restore();
     const cursorX=fx+rail+(fw-rail)*(.14+.65*smooth(phase)),cursorY=fy+fh*(.82-.39*smooth(phase));
     ctx.beginPath();ctx.moveTo(cursorX,cursorY);ctx.lineTo(cursorX+u*.022,cursorY+u*.075);ctx.lineTo(cursorX+u*.044,cursorY+u*.044);ctx.lineTo(cursorX+u*.08,cursorY+u*.037);ctx.closePath();ctx.fillStyle=accent;ctx.fill();ctx.strokeStyle=ink;ctx.stroke();
   }else if(kind==='documents'){
     // Pages converge into an organized collection, then a scan sweeps over them.
     for(let j=0;j<3;j++){
       const z=ease((local-j*.10)/Math.max(.08,intro)),pw=u*.47,ph=u*.62;
       ctx.save();ctx.translate(w*.5+(j-1)*u*.20*(1-.5*phase)+(1-z)*u*.4,h*.5+(j-1)*u*.07);ctx.rotate((j-1)*.16*(1-.5*phase));
       ctx.globalAlpha=z;rr(ctx,-pw/2,-ph/2,pw,ph,u*.035,j===2?paper:surface,accent);
       const stroke=j===2?ink:paper;
       for(let k=0;k<5;k++)rr(ctx,-pw*.34,-ph*.26+k*ph*.11,pw*(k%3===2?.40:.67),Math.max(2,u*.012),2,k===0?accent:stroke);
       ctx.restore();
     }
     const sx=w*.5-u*.32+(u*.64)*smooth((phase-.2)/.67);
     line(ctx,sx,h*.14,sx,h*.86,accent,u*.009);dot(ctx,sx,h*.14,u*.018,accent);dot(ctx,sx,h*.86,u*.018,accent);
   }else if(kind==='frames'||kind==='panels'){
     // Filmstrip-style cards slide through a shared viewport, with continuous parallax.
     const cw=w*.42,ch=h*.52;
     for(let j=0;j<3;j++){
       const delay=ease((local-j*.10)/Math.max(.08,intro)),px=w*.5+(j-1)*cw*.65+(1-delay)*w*.35-travel*w*.035,py=h*.5+(j-1)*h*.11;
       ctx.save();ctx.globalAlpha=delay;ctx.translate(px,py);ctx.rotate((j-1)*.10+phase*.025);
       rr(ctx,-cw/2,-ch/2,cw,ch,u*.045,j===1?accent:surface,accent);
       const fg=j===1?ink:paper;
       if(j===1){ctx.beginPath();ctx.moveTo(-u*.065,-u*.09);ctx.lineTo(u*.10,0);ctx.lineTo(-u*.065,u*.09);ctx.closePath();ctx.fillStyle=fg;ctx.fill();}
       else for(let k=0;k<4;k++)rr(ctx,-cw*.32,-ch*.23+k*ch*.14,cw*(k%2?.46:.64),Math.max(2,u*.013),2,fg);
       ctx.restore();
     }
   }else if(kind==='flow'){
     // A moving signal traverses connected nodes; no unlabeled quantitative claims.
     const pts=[[w*.17,h*.65],[w*.49,h*.28],[w*.82,h*.59]];
     for(let j=0;j<pts.length-1;j++){const a=pts[j],b=pts[j+1];line(ctx,...a,...b,surface,u*.018);const q=smooth(clamp(phase*2-j,0,1));line(ctx,...a,mix(a[0],b[0],q),mix(a[1],b[1],q),accent,u*.010);dot(ctx,mix(a[0],b[0],q),mix(a[1],b[1],q),u*.024,accent);}
     for(let j=0;j<3;j++){const [px,py]=pts[j],z=ease((local-j*.12)/Math.max(.08,intro)),r=u*.11*z;rr(ctx,px-r,py-r,2*r,2*r,u*.026,j===1?accent:surface,accent);dot(ctx,px,py,u*.026*z,j===1?ink:paper);}
   }else if(kind==='blocks'){
     // Abstract rhythmic blocks, deliberately not a chart with invented numbers.
     for(let j=0;j<7;j++){const z=ease((local-j*.055)/Math.max(.08,intro)),bh=h*(.20+.27*(1+Math.sin(j*1.1+local*1.9))/2)*z,bw=w*.085;rr(ctx,w*.13+j*w*.105,h*.75-bh,bw,bh,bw*.25,j%3===0?accent:surface);}
     line(ctx,w*.10,h*.77,w*.91,h*.77,accent,2);
   }else if(kind==='wave'){
     for(let j=0;j<17;j++){const wave=(.20+.80*Math.abs(Math.sin(j*.48-local*2.9))),envelope=Math.sin(Math.PI*(j+1)/18),bh=Math.max(3,h*.72*wave*envelope*appear),bw=w*.028;rr(ctx,w*.13+j*w*.045,h*.5-bh/2,bw,bh,bw/2,j%4===0?paper:accent);}
   }else{
     // Orbiting shapes continuously assemble around an expressive focal point.
     const radius=u*.28*(.87+.13*appear);
     ctx.save();ctx.translate(w/2,h/2);ctx.rotate(local*.38);
     for(let j=0;j<3;j++){ctx.strokeStyle=j===1?paper:accent;ctx.lineWidth=u*.012;ctx.beginPath();ctx.arc(0,0,radius*(.56+j*.24),j*1.5,Math.PI*1.50+j*1.5);ctx.stroke();}
     for(let j=0;j<3;j++){const angle=j*Math.PI*2/3-local*.6;dot(ctx,Math.cos(angle)*radius,Math.sin(angle)*radius,u*.035,j===1?paper:accent);}
     ctx.restore();dot(ctx,w/2,h/2,u*(.060+.008*Math.sin(local*3)),accent);
   }
   ctx.restore();
 }
 function drawShot(ctx,project,shot,scene,i,local,w,h){
   const span=shot.end-shot.start,u=Math.min(w,h),pad=u*.075,phase=clamp(local/span,0,1),intro=Math.min(.64,span*.26),p=[...palettes[project.style]];
   if(scene.accent)p[2]=scene.accent;
   // Alternate a rich dark surface and a neutral light surface, with one accent.
   // Monochrome uses its own neutral tones; jade branding retains its accent.
   const light=i%3===1;
   if(light){const old=p[0];p[0]=p[1];p[1]=old;p[3]=project.style==='mono'?'#d7d7d7':project.style==='warm'?'#e9d9c2':project.style==='kinetic'?'#d7e1f3':'#d5e5db';}
   ctx.fillStyle=p[0];ctx.fillRect(0,0,w,h);
   // One understated, moving shape establishes depth and joins successive shots.
   const drift=phase*u*.17;
   ctx.save();ctx.globalAlpha=.45;ctx.translate(w*.76-drift,h*.20+drift*.2);ctx.rotate(phase*.12-.15);
   rr(ctx,-u*.34,-u*.34,u*.95,u*.95,u*.20,p[3]);ctx.restore();
   const portrait=h>w;
   const typeOnly=shot.composition==='type';
   let tx,ty,tw,vx,vy,vw,vh,center=false;
   if(typeOnly){
     tx=pad;tw=w-2*pad;ty=h*.28;center=true;vx=pad;vy=h*.69;vw=w-2*pad;vh=h*.22;
   }else if(shot.composition==='center'){
     center=true;tx=pad;tw=w-2*pad;ty=h*.57;vx=w*.18;vw=w*.64;vy=h*.045;vh=h*.48;
   }else if(shot.composition==='object'||portrait){
     center=true;tx=pad;tw=w-2*pad;ty=h*.66;vx=w*.12;vw=w*.76;vy=h*.035;vh=h*.60;
   }else{
     const reverse=shot.composition==='right';tx=reverse?w*.51:pad;tw=w*.45-pad*.5;ty=h*.30;vx=reverse?pad:w*.48;vw=w*.48-pad*.45;vy=h*.12;vh=h*.76;
   }
   const age=Math.max(0,local),reveal=ease(age/Math.max(.08,intro));
   if(!typeOnly)visual(ctx,shot.kind,vx,vy,vw,vh,p,local,span,scene);
   else{const bw=w*.27*ease(local/Math.max(.08,intro));rr(ctx,w/2-bw/2,h*.74,bw,u*.008,u*.004,p[2]);}
   // Oversized kinetic typography with word-level stagger and space for supporting copy.
   const size=u*(typeOnly?.128:center?.091:.085),maxLines=portrait?3:center?2:3;
   const layout=textLayout(ctx,scene.headline,tw,size,maxLines,'800');
   const bodySize=u*(center?.034:.037),bodyLayout=textLayout(ctx,scene.body,tw,bodySize,3,'400');
   const titleHeight=layout.lines.length*layout.size*1.12,bodyHeight=bodyLayout.lines.length*bodyLayout.size*1.15;
   if(ty+titleHeight+bodyHeight+u*.045>h-pad)ty=Math.max(pad,h-pad-titleHeight-bodyHeight-u*.045);
   ctx.save();
   if(scene.motion==='slide')ctx.translate((1-reveal)*-u*.065,0);
   else if(scene.motion==='zoom'){ctx.translate(tx+tw/2,ty);ctx.scale(.91+.09*reveal,.91+.09*reveal);ctx.translate(-tx-tw/2,-ty);}
   else if(scene.motion==='rise')ctx.translate(0,(1-reveal)*u*.035);
   const titleH=kinetic(ctx,scene.headline,tx,ty,tw,size,maxLines,p[1],'800',age,intro,center?'center':'left');
   if(scene.body){ctx.save();ctx.globalAlpha=1;kinetic(ctx,scene.body,tx,ty+titleH+u*.025,tw,bodySize,3,p[1],'400',Math.max(0,age-intro*.65),intro,center?'center':'left');ctx.restore();}
   ctx.restore();
 }
 function render(ctx,project,time){
   const [w,h]=ratios[project.ratio],scale=resolutions[project.resolution||'720p'];
   const shots=shotPlan(project),t=clamp(time,0,project.duration-.000001);
   const index=Math.max(0,shots.findIndex(s=>t>=s.start&&t<s.end)),shot=shots[index],local=t-shot.start;
   ctx.setTransform(scale,0,0,scale,0,0);ctx.globalAlpha=1;ctx.textAlign='left';ctx.textBaseline='top';
   const span=shot.end-shot.start,transition=Math.min(.52,span*.22,index?((shots[index-1].end-shots[index-1].start)*.22):.52);
   ctx.save();ctx.beginPath();ctx.rect(0,0,w,h);ctx.clip();
   if(index>0&&local<transition){
     const prev=shots[index-1],q=smooth(local/transition);
     // Shared frame: previous shot stays present under an animated directional reveal.
     // Unlike slide fades, this never cuts through a blank frame.
     drawShot(ctx,project,prev,project.scenes[index-1],index-1,prev.end-prev.start-.000001+local*.25,w,h);
     ctx.save();ctx.beginPath();
     if(shot.wipe===0)ctx.rect(0,0,w*q,h);
     else if(shot.wipe===1)ctx.rect(w*(1-q),0,w*q,h);
     else if(shot.wipe===2)ctx.rect(0,h*(1-q),w,h*q);
     else ctx.rect(0,0,w,h*q);
     ctx.clip();drawShot(ctx,project,shot,project.scenes[index],index,local,w,h);ctx.restore();
     const accent=project.scenes[index].accent||palettes[project.style][2];
     if(shot.wipe===0||shot.wipe===1){const x=shot.wipe===0?w*q:w*(1-q);ctx.fillStyle=accent;ctx.fillRect(x-3,0,6,h);}
     else{const y=shot.wipe===2?h*(1-q):h*q;ctx.fillStyle=accent;ctx.fillRect(0,y-3,w,6);}
   }else drawShot(ctx,project,shot,project.scenes[index],index,local,w,h);
   ctx.restore();ctx.globalAlpha=1;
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
 const api={ratios,palettes,lengths,layouts,resolutions,dimensions,bitrate,options,validate,parse,request,sample,render,mime,fromPrompt,shotPlan,visualKind};
 if(typeof module==='object'&&module.exports)module.exports=api;else root.EchoVideo=Object.freeze(api);
})(typeof globalThis!=='undefined'?globalThis:this);
