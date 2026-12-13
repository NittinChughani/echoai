# ECHO website analytics

Production: https://chatecho.vercel.app/. The legacy GitHub Pages site retains its separate public beacon while the migration is tested. Both tokens are public configuration in docs/config.js. The loader tracks only exact production landing URLs, skips query strings and fragments, honors GPC/DNT, and disables SPA tracking. No chat or account data is sent by ECHO to analytics.

View metrics in Cloudflare > Web Analytics > chatecho.vercel.app. Verify live traffic after deployment. Clear the corresponding public token to disable collection.

Vercel is used for hosting and deployment, not Web Analytics. The Vercel analytics integration has been removed from application code; disable Web Analytics separately in the Vercel project dashboard. Cloudflare tracking remains independent from Cloudflare Workers, Firebase authentication, and CAPTCHA.
