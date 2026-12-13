/* Public AI backend configuration. Never put credentials here. */
window.ECHO_CONFIG = Object.freeze({
  // Public Web Analytics site token (not a Cloudflare account/API credential).
  WEB_ANALYTICS_TOKEN: '80b8909d0c114e4c95716bc8c7ecf951',
  WEB_ANALYTICS_VERCEL_TOKEN: 'b627630b90b7464e8fbd7388f5aeae0d',
  // Production Vercel login only; legacy Pages remains unchanged during migration.
  LOGIN_TURNSTILE_ENABLED: window.location?.origin === 'https://chatecho.vercel.app',
  LOGIN_TURNSTILE_SITEKEY: '0x4AAAAAAGsEvjmvuB3LbkJ-',
  PROVIDER: 'cloudflare',
  API_BASE: 'https://echo-ai.kingnkc18.workers.dev',
  // Firebase web configuration is public by design; never include service-account keys.
  FIREBASE: Object.freeze({
    apiKey: "AIzaSyA8n4v0_aElJMhi8BzfAF69dNFtUmui9Pw",
    authDomain: "echo-ai-9ce60.firebaseapp.com",
    projectId: "echo-ai-9ce60",
    storageBucket: "echo-ai-9ce60.firebasestorage.app",
    messagingSenderId: "784334164846",
    appId: "1:784334164846:web:5be356c343aa57a1bea77f"
  })
});
