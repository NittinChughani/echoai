# Google login CAPTCHA rollout

A dedicated Cloudflare Managed Turnstile widget named ECHO Google login is registered for nittinchughani.github.io. The integration is intentionally inactive until the correct ECHO Worker account has the corresponding secret installed.

1. In the Cloudflare account containing the ECHO Google login widget, retrieve its secret from Turnstile. Never commit it or paste it in chat.
2. In the account containing the existing echo-ai Worker, add the encrypted secret `ECHO_LOGIN_TURNSTILE_SECRET` in Settings > Variables and Secrets.
3. Deploy the Worker code and confirm the login-captcha route rejects missing and invalid tokens. The existing health and guest endpoints are unchanged.
4. Only after verifying backend readiness, set `LOGIN_TURNSTILE_ENABLED: true` in docs/config.js and bump the config/service-worker versions, then publish Pages. Verify Google login on desktop and mobile, including expired tokens and network errors.
5. If needed, disable the frontend flag and deploy it again to restore the existing Google login flow.

The widget loads only when the login dialog opens. Siteverify checks the expected hostname and action, and the browser enables the Google popup only after successful server validation. This protects the normal ECHO sign-in UI, not direct calls to Firebase Auth; Firebase remains the identity authority. Strong enforcement on all Firebase authentication paths would require a different server-controlled authentication architecture. No CAPTCHA is added to guest chat or existing sessions.
