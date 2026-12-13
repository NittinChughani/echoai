/* Production-only, privacy-conscious page-view analytics. No chat or account events. */
(function () {
  'use strict';
  const vercelOrigin='https://chatecho.vercel.app',pagesOrigin='https://nittinchughani.github.io';
  const eligible=(url,origin,paths)=>url.origin===origin&&paths.includes(url.pathname)&&!url.search&&!url.hash;
  const privacyBlocked=()=>navigator.globalPrivacyControl===true||navigator.doNotTrack==='1'||window.doNotTrack==='1';
  const url=window.location;
  if(privacyBlocked()||document.getElementById('echo-analytics-beacon'))return;
  const script=document.createElement('script');
  script.id='echo-analytics-beacon';
  script.defer=true;
  if(eligible(url,vercelOrigin,['/','/index.html'])){
    // Register the official beforeSend hook before the Vercel script starts.
    window.va=window.va||function(){(window.vaq=window.vaq||[]).push(arguments);};
    window.va('beforeSend',event=>{
      if(privacyBlocked()||!eligible(window.location,vercelOrigin,['/','/index.html'])||event?.type!=='pageview')return null;
      try{
        const target=new URL(event.url,vercelOrigin);
        if(!eligible(target,vercelOrigin,['/','/index.html']))return null;
        return {...event,url:target.origin+target.pathname};
      }catch{return null;}
    });
    script.src='/_vercel/insights/script.js';
  }else if(eligible(url,pagesOrigin,['/echoai/','/echoai/index.html'])){
    const token=window.ECHO_CONFIG?.WEB_ANALYTICS_TOKEN;
    if(typeof token!=='string'||!/^[a-f0-9]{32}$/i.test(token))return;
    script.src='https://static.cloudflareinsights.com/beacon.min.js';
    script.type='module';
    script.setAttribute('data-cf-beacon',JSON.stringify({token,spa:false}));
  }else return;
  document.head.appendChild(script);
})();
