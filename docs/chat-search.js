/* Local, literal conversation search. Never sends text or search terms to the AI. */
(function(root){
 'use strict';
 // Regex escaped for literal, Unicode-aware, case-insensitive matching.
 function matches(text,query){
   query=String(query||'').trim();
   if(!query)return [];
   const escaped=query.replace(/[.*+?^$\x7b\x7d()|[\]\\]/g,'\\$&');
   return Array.from(String(text).matchAll(new RegExp(escaped,'giu')),m=>({start:m.index,end:m.index+m[0].length}));
 }
 function create(doc,container,view){
   const $=id=>doc.getElementById(id);
   const bar=$('chat-search-bar'),trigger=$('chat-search-trigger'),input=$('chat-search-input'),count=$('chat-search-count'),prev=$('chat-search-prev'),next=$('chat-search-next');
   let chatId=null,results=[],index=-1,timer=null,opened=false;
   const excluded='.code-label,.trace-box,.sent-file-list,.interrupted-note,.recovery-progress,.thinking-dots,button,svg,[hidden]';
   const block='P,DIV,H1,H2,H3,H4,H5,H6,LI,PRE,BLOCKQUOTE,UL,OL,TABLE,TR,TD,TH';
   const blockTags=new Set(block.split(','));
   function clearMarks(){
     for(const mark of container.querySelectorAll('mark.echo-search-mark')){
       const parent=mark.parentNode;mark.replaceWith(doc.createTextNode(mark.textContent));parent?.normalize();
     }
     container.querySelectorAll('.search-active-message').forEach(el=>el.classList.remove('search-active-message'));
   }
   function collect(element){
     // Adjacent inline nodes are joined, while block elements/line breaks keep a word boundary.
     let text='';const nodes=[];
     const boundary=()=>{if(text&&!/\s$/.test(text))text+=' ';};
     function walk(node){
       if(node.nodeType===3){if(node.data){const start=text.length;text+=node.data;nodes.push({node,start,end:text.length});}return;}
       if(node.nodeType!==1||node.matches(excluded))return;
       if(node.tagName==='BR'){boundary();return;}
       const isBlock=blockTags.has(node.tagName);if(isBlock)boundary();
       for(const child of node.childNodes)walk(child);
       if(isBlock)boundary();
     }
     walk(element);return {text,nodes};
   }
   function position(animate){
     const result=results[index];if(!result?.marks.length)return;
     const mark=result.marks[0],box=mark.getBoundingClientRect(),viewport=view.getBoundingClientRect();
     if(box.top<viewport.top+36||box.bottom>viewport.bottom-36){
       const y=view.scrollTop+box.top-viewport.top-(view.clientHeight-box.height)/2;
       const reduced=root.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
       view.scrollTo({top:Math.max(0,y),behavior:animate&&!reduced?'smooth':'auto'});
     }
   }
   function select(i,move=true,animate=true){
     results.forEach(r=>r.marks.forEach(m=>m.classList.remove('is-current')));
     container.querySelectorAll('.search-active-message').forEach(el=>el.classList.remove('search-active-message'));
     index=results.length?(i+results.length)%results.length:-1;
     if(index>=0){const r=results[index];r.marks.forEach(m=>m.classList.add('is-current'));r.message.classList.add('search-active-message');}
     count.textContent=!input.value.trim()?'':results.length?(index+1)+' / '+results.length:'No matches';
     prev.disabled=next.disabled=!results.length;
     if(move&&index>=0)position(animate);
   }
   function refresh({reset=false,move=false}={}){
     if(!opened)return;
     clearTimeout(timer);timer=null;
     const oldIndex=index;
     const oldResult=results[index];const oldKey=oldResult?oldResult.key:null;
     clearMarks();results=[];
     const query=input.value.trim();
     if(query){
       [...container.querySelectorAll('.message')].forEach((message,mi)=>{
         const content=message.querySelector('.message-content');
         if(!content||message.querySelector('.message-error'))return;
         const {text,nodes}=collect(content);
         const found=matches(text,query);
         // Each match may span several inline text nodes. Group its mark segments.
         const pieces=new Map();
         for(const hit of found){
           const result={message,marks:[],key:mi+':'+hit.start};results.push(result);
           for(const part of nodes){
             if(part.end<=hit.start)continue;if(part.start>=hit.end)break;
             const start=Math.max(hit.start,part.start)-part.start,end=Math.min(hit.end,part.end)-part.start;
             if(end<=start)continue;
             if(!pieces.has(part.node))pieces.set(part.node,[]);
             pieces.get(part.node).push({start,end,result});
           }
         }
         for(const [node,segments] of pieces){
           const fragment=doc.createDocumentFragment();let cursor=0;
           for(const s of segments){
             if(s.start>cursor)fragment.append(doc.createTextNode(node.data.slice(cursor,s.start)));
             const mark=doc.createElement('mark');mark.className='echo-search-mark';mark.textContent=node.data.slice(s.start,s.end);
             fragment.append(mark);s.result.marks.push(mark);cursor=s.end;
           }
           if(cursor<node.data.length)fragment.append(doc.createTextNode(node.data.slice(cursor)));
           node.replaceWith(fragment);
         }
       });
       results=results.filter(r=>r.marks.length);
     }
     const retained=reset?-1:results.findIndex(r=>r.key===oldKey);
     select(retained>=0?retained:reset?Math.max(0,results.length-1):Math.max(0,Math.min(oldIndex,results.length-1)),move,false);
   }
   function schedule(){
     if(opened&&!timer)timer=setTimeout(()=>refresh(),120);
   }
   function close(focus=false){
     clearTimeout(timer);timer=null;opened=false;bar.hidden=true;trigger.setAttribute('aria-expanded','false');
     clearMarks();results=[];index=-1;input.value='';count.textContent='';prev.disabled=next.disabled=true;
     if(focus&&!trigger.hidden)trigger.focus();
   }
   function open(){
     if(!chatId)return;
     opened=true;bar.hidden=false;trigger.setAttribute('aria-expanded','true');input.focus();input.select();refresh({move:true});
   }
   function setChat(id){
     if(id!==chatId){close();chatId=id;}
     trigger.hidden=!id;
   }
   function bind(){
     trigger.addEventListener('click',()=>opened?close(true):open());
     $('chat-search-close').addEventListener('click',()=>close(true));
     input.addEventListener('input',()=>refresh({reset:true,move:true}));
     prev.addEventListener('click',()=>select(index-1));
     next.addEventListener('click',()=>select(index+1));
     bar.addEventListener('keydown',e=>{
       if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close(true);}
       if(e.key==='Enter'&&e.target===input&&!e.isComposing){e.preventDefault();select(index+(e.shiftKey?-1:1));}
     });
   }
   return {bind,setChat,open,close,refresh,schedule,isOpen:()=>opened};
 }
 const api={matches,create};
 if(typeof module==='object'&&module.exports)module.exports=api;else root.EchoChatSearch=Object.freeze(api);
})(typeof globalThis!=='undefined'?globalThis:this);
