# Google sign-in CAPTCHA

ECHO uses Managed Turnstile on chatecho.vercel.app only. The site key is public; ECHO_LOGIN_TURNSTILE_SECRET is a sensitive production Vercel environment variable. The same-origin /api/login-captcha function validates the token with Siteverify and checks hostname and action. No secret is sent to the browser. The Google button is enabled only after verification. Existing sessions and guest chat are unaffected. The legacy Pages login remains unchanged during migration. This protects the ECHO login interface, not direct Firebase Auth endpoints.

Verify the real widget and Google popup on production. If the widget fails, check Vercel function logs and allowed hostnames; do not expose the secret. No CAPTCHA is loaded until the login dialog opens.
