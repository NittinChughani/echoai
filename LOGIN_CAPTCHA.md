# Google sign-in CAPTCHA

ECHO uses Managed Turnstile on chatecho.vercel.app only. The site key is public; ECHO_LOGIN_TURNSTILE_SECRET is a sensitive production Vercel environment variable. The same-origin /api/login-captcha function validates the token with Siteverify and checks hostname and action. No secret is sent to the browser. The Google button is enabled only after verification. Existing sessions and guest chat are unaffected. The legacy Pages login remains unchanged during migration. This protects the ECHO login interface, not direct Firebase Auth endpoints.

Verify the real widget and Google popup on production. If the widget fails, check Vercel function logs and allowed hostnames; do not expose the secret. No CAPTCHA is loaded until the login dialog opens.

The production Vercel firewall rule `Login CAPTCHA rate limit` limits POST /api/login-captcha to 60 requests per minute per IP. It is configured outside Git in the Vercel dashboard. Do not remove it without replacement. The UI reports HTTP 429 without accepting a token. Firebase itself is not enforcing Turnstile; Identity Platform blocking functions or Authentication App Check require a separate planned upgrade. No billing or Firebase identity-provider changes are part of this rollout.
