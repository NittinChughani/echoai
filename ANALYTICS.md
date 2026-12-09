# ECHO website analytics

ECHO uses GitHub Pages, so analytics requires manual site registration. Cloudflare Web Analytics is free and does not require moving the website or enabling Cloudflare proxying.

## Activation

1. Sign in to the existing Cloudflare account at https://dash.cloudflare.com/ and open Web Analytics.
2. Add the hostname `nittinchughani.github.io` (not the `/echoai/` path). Choose manual snippet setup.
3. In Manage site, copy only the public site token from the beacon snippet's `data-cf-beacon` attribute. It is not an account API token, password or Worker secret.
4. Set `WEB_ANALYTICS_TOKEN` in `docs/config.js` to that 32-character token, then commit and deploy through GitHub Pages. Do not add a second beacon snippet.
5. Visit https://nittinchughani.github.io/echoai/ without a query or fragment. Check that the beacon loads and the dashboard receives data.

The production site token is configured. Removing it disables analytics network requests. The loader is production-only and skips URLs containing fragments or query strings, as well as Global Privacy Control and Do Not Track signals. It disables automatic SPA navigation measurement. No chat messages, files, microphone recordings, account identifiers, or custom events are passed by ECHO to the analytics script. Cloudflare processes browser and performance metadata according to its own privacy documentation. Shared-link visits and opted-out users are not counted. Website analytics is approximate, not a unique account count.

## View metrics

Cloudflare dashboard → Web Analytics → `nittinchughani.github.io` → View analytics. Filter by `/echoai/` if needed. The dashboard provides page views, visits, referrers, device/browser and country breakdowns, and page performance, subject to Cloudflare's reporting and retention limits.

Disable collection by clearing the public token and redeploying; disable the site in Cloudflare as well. The analytics script is not cached by the service worker (only the local loader is allowlisted).

Official instructions: https://developers.cloudflare.com/web-analytics/get-started/
