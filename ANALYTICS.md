# ECHO website analytics

Production: https://chatecho.vercel.app/. Enable Web Analytics in the Vercel project Analytics tab before deploying the tracking change. The production loader uses Vercel's same-origin analytics script and does not load the Cloudflare beacon. The legacy GitHub Pages site retains its existing Cloudflare beacon.

Only clean landing page views are collected by the production loader. Shared links and query URLs are excluded, GPC and DNT are honored, and the beforeSend filter rejects custom events and subsequent private navigation. ECHO does not instrument chats, prompts, account actions or files. No new dependencies, secrets or paid add-ons are required.

After deployment, verify the Vercel analytics script returns HTTP 200, check a clean page view in browser network tools, then confirm receipt in the Vercel dashboard. Historical Cloudflare data is not migrated. Retain the old Cloudflare site configuration until production receipt is confirmed; the legacy Pages analytics remains independent.
