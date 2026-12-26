# Deployment and configuration

## Optional household sync

One deployment serves a single shared household. All key holders can edit the same inventory. Use HTTPS and trusted devices. Signing out stops cloud access but retains the offline inventory and pending edits. Use separate browser profiles on shared devices.

Generate a high-entropy key with `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`. Store it as `BAKS_ACCESS_KEY` on the server. Both the key and database URL must be configured. Rotate the key to invalidate all seven-day sessions. Do not expose either secret through client variables.

1. Export a local backup. Copy `.env.example` to `.env.local`, fill in `DATABASE_URL` for your Neon database, and keep it out of version control.
2. Run `npm run db:push` against the intended database, including existing installations to add the item tracking column. Optionally run `npm run db:seed` to populate an empty database with sample data.
3. Restart the server. Open Settings and sign in with the household key. An unedited demo is replaced by the server inventory. When a local demo has pending edits, review it first and use **Settings > Advanced settings > Push local snapshot** to merge the current inventory. This can overwrite matching server records.
4. Edits are queued in IndexedDB. Check the sync badge for failures. Correct a duplicate box code and sync again if a label conflicts.

The app name, default code prefix, and public URL are configurable via `NEXT_PUBLIC_APP_NAME`, `NEXT_PUBLIC_BOX_CODE_PREFIX`, and `NEXT_PUBLIC_APP_URL`. Settings can override these for the current browser.

## Cloudflare Workers

Live app — [Baks on Cloudflare Workers](https://baks.maxxfrio123.workers.dev)

The [OpenNext adapter](https://opennext.js.org/cloudflare/get-started) packages the Next.js routes and public assets for the Worker configured in `wrangler.jsonc`. The public deployment uses browser storage. It starts empty and has no connection to the inventory on localhost.

Use a clean checkout without private `.env*` files for deployment. OpenNext reads environment files at build time. For cloud sync, set Worker secrets with `npx wrangler secret put BAKS_ACCESS_KEY` and `npx wrangler secret put DATABASE_URL` after applying the database schema. Leave both unset for a local-only preview. Web URL labels use the current site origin automatically when the public URL setting is blank.

```sh
npm ci
npx wrangler whoami
npm run preview:cloudflare
```

For your own deployment, change both the Worker name and the self-reference service in `wrangler.jsonc` to your Worker name. Sign in with `npx wrangler login` if needed. After checking the preview, stop it and run `npm run deploy` to build and publish. The CLI prints the HTTPS URL. Check `/api/health` for `"mode":"local-only"` and create a box and open its QR link in the same browser profile.

## Verification

```sh
npm run typecheck
npm run lint
npm test
npm run build
node tests/session-smoke.mjs
npx playwright install chromium
npm run test:e2e
```

The session smoke test uses an isolated server on port 3197 and an ephemeral household key. It checks sign-in, sign-out and protected API routes without connecting to Neon.

Alternatively, with Edge installed, set `$env:PLAYWRIGHT_CHANNEL = "msedge"` in PowerShell and skip the Chromium installation. Browser tests use a production build on 127.0.0.1 port 3187, isolated browser storage, and a check that the database is disabled. To test the live Worker instead, set `$env:BAKS_TEST_URL = "https://baks.maxxfrio123.workers.dev"` before running `npm run test:e2e`.

See [room artwork](room-art.md) for asset provenance.
