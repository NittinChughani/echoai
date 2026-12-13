/* Optional Cloudflare Web Analytics, restricted to the production landing page.
   Do not instrument chat interactions, shared links or account events. */
(function () {
  'use strict';
  const url = window.location;
  const isVercel = url.origin === 'https://chatecho.vercel.app';
  const isPages = url.origin === 'https://nittinchughani.github.io';
  const token = isVercel ? window.ECHO_CONFIG?.WEB_ANALYTICS_VERCEL_TOKEN : window.ECHO_CONFIG?.WEB_ANALYTICS_TOKEN;
  if (typeof token !== 'string' || !/^[a-f0-9]{32}$/i.test(token)) return;
  if (!(isVercel && ['/','/index.html'].includes(url.pathname) || isPages && ['/echoai/','/echoai/index.html'].includes(url.pathname)) ||
      url.search || url.hash) return;
  if (navigator.globalPrivacyControl === true ||
      navigator.doNotTrack === '1' || window.doNotTrack === '1') return;
  if (document.getElementById('echo-analytics-beacon')) return;
  const script = document.createElement('script');
  script.id = 'echo-analytics-beacon';
  script.src = 'https://static.cloudflareinsights.com/beacon.min.js';
  script.type = 'module';
  script.defer = true;
  script.setAttribute('data-cf-beacon', JSON.stringify({token, spa: false}));
  document.head.appendChild(script);
})();
