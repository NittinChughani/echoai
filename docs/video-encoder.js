/* Minimal bounded WebM writer for constant-rate VP8/VP9 WebCodecs output.
   No executable model code, external libraries or video uploads. */
(function(root){
 'use strict';
 const bytes=(...a)=>Uint8Array.from(a);
 const cat=parts=>{const out=new Uint8Array(parts.reduce((n,p)=>n+p.length,0));let at=0;for(const p of parts){out.set(p,at);at+=p.length;}return out;};
 function id(n){const a=[];do{a.unshift(n%256);n=Math.floor(n/256);}while(n);return bytes(...a);}
 function uint(n){return id(n);}
 function size(n){for(let k=1;k<=7;k++){if(n<2**(7*k)-1){const a=new Uint8Array(k);for(let j=k-1;j>=0;j--){a[j]=n%256;n=Math.floor(n/256);}a[0]|=1<<(8-k);return a;}}throw Error('WebM element too large.');}
 function elem(i,p){return cat([id(i),size(p.length),p]);}
 const integer=(i,n)=>elem(i,uint(n)),str=(i,s)=>elem(i,Uint8Array.from([...s].map(c=>c.charCodeAt(0))));
 function f64(n){const a=new Uint8Array(8);new DataView(a.buffer).setFloat64(0,n,false);return a;}
 const master=(i,parts)=>elem(i,cat(parts));
 function mux({width,height,fps,duration,codec,chunks}){
   if(!chunks.length||chunks.length!==Math.round(duration*fps))throw Error('Encoder did not produce every requested frame.');
   const header=master(0x1a45dfa3,[integer(0x4286,1),integer(0x42f7,1),integer(0x42f2,4),integer(0x42f3,8),str(0x4282,'webm'),integer(0x4287,4),integer(0x4285,2)]);
   const info=master(0x1549a966,[integer(0x2ad7b1,1000000),elem(0x4489,f64(duration*1000)),str(0x4d80,'ECHO'),str(0x5741,'ECHO')]);
   const tracks=master(0x1654ae6b,[master(0xae,[integer(0xd7,1),integer(0x73c5,1),integer(0x83,1),integer(0x9c,0),str(0x86,codec==='vp8'?'V_VP8':'V_VP9'),integer(0x23e383,Math.round(1e9/fps)),master(0xe0,[integer(0xb0,width),integer(0xba,height)])])]);
   const clusters=[];let base=0,parts=[],last=-1;
   function flush(){if(parts.length){clusters.push(master(0x1f43b675,[integer(0xe7,base),...parts]));parts=[];}}
   for(const ch of chunks){
     const ms=Math.round(ch.timestamp/1000);
     if(ms<last)throw Error('Unsupported reordered video frames.');last=ms;
     if(!parts.length||ms-base>=1000&&ch.key){flush();base=ms;}
     const rel=ms-base;if(rel>32767)throw Error('Invalid cluster timestamp.');
     parts.push(elem(0xa3,cat([bytes(0x81,(rel>>8)&255,rel&255,ch.key?0x80:0),ch.data])));
   }
   flush();
   // Seekable finite segment with declared duration; cluster scanning is supported by browsers.
   const segmentParts=[info,tracks,...clusters],total=segmentParts.reduce((n,p)=>n+p.length,0);
   return new Blob([header,id(0x18538067),size(total),...segmentParts],{type:'video/webm'});
 }
 async function encode(project,engine,signal,onProgress){
   if(typeof VideoEncoder==='undefined'||typeof VideoFrame==='undefined')throw Error('Frame-accurate encoding is not supported in this browser.');
   const [width,height]=engine.dimensions(project),fps=project.fps,frames=project.duration*fps;
   let config,codec;
   for(const candidate of ['vp09.00.51.08','vp09.00.41.08','vp8']){
     const opt={codec:candidate,width,height,framerate:fps,bitrate:Math.min(65000000,Math.floor(130*1024*1024*8/project.duration),engine.bitrate(project)),latencyMode:'realtime'};
     try{const result=await VideoEncoder.isConfigSupported(opt);if(result.supported){config=result.config;codec=candidate==='vp8'?'vp8':'vp9';break;}}catch{}
   }
   if(!config)throw Error('This device cannot encode the selected resolution and frame rate. Choose a lower quality.');
   const c=document.createElement('canvas');c.width=width;c.height=height;const ctx=c.getContext('2d',{alpha:false});
   const chunks=[];let total=0,failure=null;
   const check=()=>{if(signal.aborted)throw Error('Video generation cancelled.');if(failure)throw failure;};
   const encoder=new VideoEncoder({output(chunk){try{total+=chunk.byteLength;if(total>170*1024*1024)throw Error('Video exceeds the local 170 MB encoding limit.');const data=new Uint8Array(chunk.byteLength);chunk.copyTo(data);chunks.push({data,timestamp:chunk.timestamp,key:chunk.type==='key'});}catch(e){failure=e;}},error(e){failure=e;}});
   const abort=()=>{try{if(encoder.state!=='closed')encoder.close();}catch{}};
   signal.addEventListener('abort',abort,{once:true});
   try{
     check();encoder.configure(config);
     for(let i=0;i<frames;i++){
       check();engine.render(ctx,project,i/fps);
       const timestamp=Math.round(i*1e6/fps),duration=Math.round((i+1)*1e6/fps)-timestamp;
       const frame=new VideoFrame(c,{timestamp,duration});try{encoder.encode(frame,{keyFrame:i%fps===0});}finally{frame.close();}
       if(encoder.encodeQueueSize>=8||i%12===11){await encoder.flush();check();onProgress(Math.min(chunks.length,frames-1)/frames,Math.min(chunks.length,frames-1),frames);await new Promise(r=>setTimeout(r,0));}
     }
     await encoder.flush();check();if(chunks.length!==frames)throw Error('Encoder did not produce every requested frame.');onProgress(1,frames,frames);
     return mux({width,height,fps,duration:project.duration,codec,chunks});
   }finally{signal.removeEventListener('abort',abort);abort();c.width=c.height=1;}
 }
 const api={mux,encode};if(typeof module==='object'&&module.exports)module.exports=api;else root.EchoVideoEncoder=Object.freeze(api);
})(typeof globalThis!=='undefined'?globalThis:this);
