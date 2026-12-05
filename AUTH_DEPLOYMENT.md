# ECHO account and creative upgrade — owner setup

ECHO uses Firebase Authentication on Spark, GitHub Pages, and Cloudflare Workers Free. No paid services are required. Do not enable Blaze, paid AI Gateway credits, paid APIs or automatic billing.

## Firebase
The public web config for project `echo-ai-9ce60` is in docs/config.js. In Firebase Console verify Spark, Google sign-in enabled, and Authentication > Settings > Authorized domains includes `nittinchughani.github.io`. No Firestore, Storage, Hosting or service-account private key required. Use popup sign-in and session persistence. GitHub Pages projects under this username share an origin; review same-origin scripts before production use or move to a dedicated trusted origin. The Sign in button is available when the Worker reports accountSetupReady. Google sign-in is optional while ECHO_AUTH_REQUIRED is 0, and the account dialog verifies the Firebase ID token against /api/account even during this rollout. Mandatory guest restrictions start only when ECHO_AUTH_REQUIRED is 1.

## Cloudflare
The repository's wrangler.toml declares the existing AI binding, the new SQLite Durable Object export GuestTrial and GUEST_TRIAL binding, and CHAT_LIMITER. The branch-scoped GitHub Actions bootstrap validates source and performs a dry run before deploying the existing Worker with both activation flags off. The owner stores CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID in Actions secrets; never paste them into code. A successful health check verifies accountSetupReady and both disabled flags. Keep the Workers plan Free. Add these variables:
- FIREBASE_PROJECT_ID: echo-ai-9ce60
- FIREBASE_API_KEY: the Firebase public Web API key in docs/config.js (restrict to required Firebase APIs; if using HTTP-referrer restrictions, use a separately restricted server key for account lookup)
- ECHO_AUTH_REQUIRED: 0 until the frontend and authentication checks are ready; then change to 1 in the dashboard with the deployment configuration kept in sync
- ECHO_IMAGE_ENABLED: 0 initially

The Worker rejects missing required bindings and validates each authenticated request with Google Identity Toolkit accounts:lookup, checks project, issuer, token times, Google provider, live account and revocation timestamp. It never accepts a UID asserted by the browser. Guest limit: ten basic requests or 15 minutes from the first request, keyed to trusted ingress IP; shared networks may reach the same cap. Provider quotas and abuse limits still apply to authenticated users.

## Before publishing
Test real Google sign-in and backend verification on the optional-sign-in frontend before enabling mandatory sign-in. Test popup blocking, sign-out, reauthenticated account deletion, token expiry/revocation, guest expiry, and cross-origin requests. The existing scoped token cannot create a separate staging Worker. Account deletion deletes Firebase identity, not local chats or Google account. Set ECHO_IMAGE_ENABLED=1 only after testing FLUX output, moderation and free-tier configuration. Prompt screening is not a guarantee of safe outputs. Generated images currently use a bounded in-memory cache; download before refresh. Browser dictation offers explicit opt-in Cloudflare Whisper fallback for verified users, with bounded recordings; verify real microphone transcription before marking it complete. No cloud conversation sync, image aspect controls or persistent image storage included.

Do not publish until CI passes and the updated Worker has been verified. The Worker rollout keeps both feature flags disabled; no billing changes are required.

### Account verification troubleshooting
The public Firebase Web API key is expected to appear in the SDK popup. Never publish OAuth client secrets, service-account keys or Cloudflare deployment tokens. If `firebase_lookup_configuration` appears, verify the server-side key belongs to the same project and is allowed to call Identity Toolkit API from the Worker (a browser-referrer-only key cannot be used for a server request). Use a dedicated API-restricted server key if needed. If `firebase_lookup_network`, `firebase_lookup_timeout`, `account_rate_limiter` or `firebase_lookup_http_*` appears, inspect the deployment connectivity check. The check uses a deliberately invalid token and logs only a status and safe error code, never any credential. A successful rejection verifies Firebase reachability, not real-user login.

The Firebase account lookup uses `redirect: 'manual'` and rejects every 3xx response without following it. This avoids a Workers runtime incompatibility on the current compatibility date (`redirect: 'error'` requires a compatibility flag before 2026-12-22). Tokens are never forwarded to a redirect destination. The existing live invalid-token probe must still return HTTP 403 with `sign_in_required` before connectivity can be considered verified.
