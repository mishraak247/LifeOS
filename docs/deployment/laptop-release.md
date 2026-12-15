# Deploy LifeOS as a static site

LifeOS has no server API, accounts, database service or required secrets. It keeps planner records in the current browser profile. Changing scheme, hostname, or port gives it a different browser-storage origin; switching hosts does not move data. Before changing addresses, export a complete JSON backup and separately download any Notebook recovery drafts. Full exports do not carry unsaved drafts.

## Release gate

- Use a named, reviewed commit; do not deploy a moving branch head.
- Run `npm ci`, then `npx playwright install chromium` and `npm run check` with the repository's Node version.
- Use only the built files under `dist/`. Do not upload source archives, private references, reports, or local test data.
- Before general use, run the smoke check below in a fresh browser profile. Once the address is chosen, keep it stable.

## Cloudflare Pages

For a controlled first release, choose a dedicated Pages project and Direct Upload. Upload the verified contents of `dist/` (as a folder or ZIP with `index.html` at its root). This uses the files already tested and doesn't grant repository access or enable automatic releases. Do not overwrite an unrelated site. If you decide to use Git integration instead, select the intended repository and an authorized production branch. Use build command `npm run build` and output directory `dist`; check the Node version. A project set up for Direct Upload cannot be switched to Git integration in place.

Official guidance: [Direct Upload](https://developers.cloudflare.com/pages/get-started/direct-upload/) and [build configuration](https://developers.cloudflare.com/pages/configuration/build-configuration/).

## Post-deploy smoke check

1. Open the HTTPS root in a fresh profile. Reload the Calendar, Money and Notebook hash routes and confirm the app has no missing assets.
2. Create a synthetic task and a Notebook note with a local image. Reload and confirm both persist. Import an exported test backup in an isolated profile.
3. Verify Vision Board photo upload, PNG download, and 30-day Trash restoration with its photo. In Focus, start and pause a short timer, then verify a completed session appears once.
4. Use **Settings → Offline & installation → Prepare offline / check for updates**. Wait for **Offline ready**, disconnect, and reload the same address. This caches the app; use backups for your data.
5. Keep the previous successful release available. If a deploy fails, do not clear browser data; restore the previous Pages deployment where available. An older app may not open a backup created with a newer schema, so keep a backup taken before the upgrade.
