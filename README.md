# Baks

**Version 0.9.0** | [Open the app](https://baks.maxxfrio123.workers.dev) | [Release notes](CHANGELOG.md) | [Deployment guide](docs/deployment.md)

Baks is a local-first home inventory app for finding the things you put away. Photograph a storage box, mark its hiding place, and attach a printable QR label. Scan the label to see what is inside, or search for an item to find the box that holds it.

The public app starts empty and requires no account. Inventory stays in the current browser profile. **Download a backup before changing devices or clearing site data.**

## First use

1. Open [Baks](https://baks.maxxfrio123.workers.dev) and choose **Add box** on mobile or **New Box** on desktop.
2. Give the box a recognizable name, such as *Travel gear*. Choose its type, color and size. Set a capacity if you want a fill meter.
3. Create an area such as *Bedroom*, then enter a location such as *Top shelf behind the luggage*. Optionally add a photo and tap to mark the exact spot.
4. Save the box and select **Add item**. Enter the item name and quantity. Swipe through cards or switch to **List** for a checklist.
5. Select **Print label**. Test one label with **Find by code** before printing a full sheet.

Reopen the walkthrough under **Settings > Getting started & help**. Check **Settings > About Baks** for the installed version and project link.

<p align="center">
  <img src="docs/welcome.png" width="260" alt="First-run guide to creating a box">
  <img src="docs/album.png" width="260" alt="Mobile box album with a marked storage location">
  <img src="docs/item.png" width="260" alt="Swipeable item card with quantity controls">
</p>

*Screenshots use an isolated test inventory. New installations contain no sample records.*

## Features

| Task | How it works |
| --- | --- |
| Find a box | Search by item, notes, borrower, box code or location. Filter by area, category, color, type and size. |
| Organize contents | Tap a card to edit, move, lend or remove an item. Use the quantity controls to adjust stock. Star items and boxes for quick access. |
| Track loans | Record a borrower, quantity and optional return date. Edit a partial return or choose **Mark returned** for a full return. |
| Check availability | The capacity meter counts stored units, excluding units on loan. Return and expiration reminders appear in the app seven days before the date and remain visible when overdue. |
| Print labels | Download a PNG or print eight labels per A4 or Letter sheet at 100% scale. Hide the printed location when appropriate. |
| Recover records | Restore a box and its contents under **Settings > Recently removed**. Restore the parent box before restoring an individual item. |

## Storage, sharing and recovery

- **Local storage.** Each site address and browser profile has its own IndexedDB inventory. People sharing a profile can see the same records. Avoid private browsing for long-term use.
- **Offline use.** Open the production app online once and let it finish loading. Reopen it in the same browser. If available, use **Install app** or **Add to Home Screen** for quick access.
- **Sharing.** **Settings > Share app** shares only the app address. A box QR contains a code or a link. The scanning browser needs the corresponding inventory to display the box.
- **Backups.** Choose **Settings > Download backup**. The JSON file includes active inventory, photos, custom colors, locations and loan details. Store it privately. Recently removed records and browser settings are excluded.
- **Transfer.** Choose **Import backup** on the destination device. Review the counts before restoring. By default, Baks adds missing records. Replacement updates matching IDs and color names. Conflicting QR codes cancel the import. Check the result before clearing the original device. The two copies remain independent.

## Development

Baks uses Next.js, React, TypeScript, Tailwind CSS and Dexie. A service worker caches the production app shell. The public deployment runs on Cloudflare Workers through OpenNext. A separate, optional configuration supports a single shared household using Neon PostgreSQL.

### Run locally

Use Node.js 22.19+ or 24 and npm. Run these commands in the repository root. On Windows, use `npm.cmd` if PowerShell blocks npm scripts.

```sh
npm ci
npm run dev -- --hostname 127.0.0.1
```

Open [the local app](http://127.0.0.1:3000). Local-only mode needs no environment file. Development mode disables service worker caching. For offline testing run `npm run build` followed by `npm start -- --hostname 127.0.0.1`.

### Verify a release

```sh
npm run typecheck
npm run lint
npm test
npm run build
node tests/session-smoke.mjs
npx playwright install chromium
npm run test:e2e
```

See the [deployment guide](docs/deployment.md) for Cloudflare configuration, optional household sync and browser test settings. Keep database credentials, access keys and personal backup files out of source control.

## Reporting issues

Include the version from **About Baks**, browser, device, steps to reproduce and expected result. Remove personal photos, storage locations, QR labels and borrower details from screenshots. Never attach your inventory backup to a public issue.
