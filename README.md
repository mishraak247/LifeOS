# LifeOS

[1.0.0 installation, user guide and migration](docs/release/GUIDE.md) · [Release verification and limitations](docs/release/REPORT.md) · [Cloudflare Pages](docs/deployment/laptop-release.md)

The Windows x64 package includes a local server. Extract it and run Start-LifeOS.cmd. The Production ZIP contains the static site. This source tree includes the locked dependencies manifest, tests and build scripts. Milestone reports and older handoff instructions describe their respective snapshots.

LifeOS is an MIT-licensed personal planner. Your tasks, checklists, preferences and completion history stay in IndexedDB in your browser. There is no account, cloud sync or telemetry.

![Desktop dashboard with a daily plan](docs/release/1440-today.png)

## Run from source

Install Node.js >=24.15.0, then run from the repository root:

```sh
npm ci
npm run dev
```

For production verification, install Chromium for Playwright (`npx playwright install chromium`), then run `npm run check`. See the [static deployment runbook](docs/deployment/laptop-release.md) for deploying the tested `dist/` files. Use the same origin and browser profile to access your existing data. Back up the old planner before upgrading or changing addresses.

Prepare offline use from **Settings → Offline & installation** in a production build served over HTTPS or localhost. Wait for **Offline ready**. Offline installation caches the app; it does not back up or sync your records. The historical milestone documents describe earlier builds, not the latest QA results.

## Day and Health

Choose a group in the header and then a section below it. On a phone open the menu to switch groups or use Search, Quick add and Reminders. The shield explains local storage. Search ranks title matches and shows 40 results at a time with Show more. Settings controls the theme.

- **Calendar** opens a week agenda alongside a clickable month and highlights. Choose Month, Week or Day for another layout. Select + to add a block. Uncheck All day to enter times. Open a block to edit, delete or move it by date. Desktop drag applies to individual events and recurring occurrences. Choose a date in the small month to see its agenda week.
- **Work** holds projects, task lists, deadlines and a Kanban board. Open a project to assign an existing task or create one. The project editor lets you add and reorder columns. Drag a card or use its select menu. Done changes that occurrence everywhere. Unassign in the task editor. Archiving keeps records. Project deletion unlinks its tasks.
- **Health** contains Self-care, Habits, Trackers and Products. Pick a date, rename a weekday, make a routine for one or several weekdays and enter steps in order. Each group can have its own schedule. Select a heatmap date to review history. Timed reminders appear in the planner while open. Trackers are daily checklists. The product library accepts optional JPEG, PNG and WebP images up to 10 MiB and stores a resized local JPEG or PNG for transparency. Mark items To buy and associate them in the routine editor.
- **Streaks** count consecutive scheduled successes through the selected day. Rest and paused days are neutral. An unchecked selected day is still open. Earlier missed dates break a streak. Week and month ratios run through the selected day. No background notifications are sent.

## Plan a day

- Select a day in Today or use the month heading to jump. Choose **Add task** or the round plus on a phone. A time places the task in Schedule. Choose **High** for Daily priorities or type **Care** as the category for the Care card.
- Check the parent task to change daily progress. Checklists track their own progress. A task shown in multiple places counts once. Select its title to edit or delete. **Undo** restores the last deletion until the next change, dismissal or reload.
- In **Tasks**, choose All, Today, Upcoming, Overdue or Date. Upcoming shows each definition’s next occurrence after today. Overdue shows its oldest unfinished past date. Completing it reveals the next missed date. All shows the next occurrence from today or the starting date of an ended definition. Use **Date** for exact history.
- Use the filters, search for text or #tags, or drag a handle in Manual order. The move buttons work with touch and the keyboard. Press **Alt+N** to add a task, **/** in Tasks to search and **Escape** to dismiss a dialog.
- Repeat daily, on weekdays, weekly, monthly or yearly. A weekday series begins on a weekday. Missing dates are skipped. Changes and deletions affect the selected occurrence and later ones in that definition. Changing a series after its first date preserves the earlier segment.
- **Upcoming** in the main navigation shows the following seven days from the selected date. **View sample** opens an isolated fictional week. Exit or reload to return to your data.
- On mobile open the navigation menu. In **Settings** choose preferences and save. The start page applies when opening the base address without a route. Collapse a card from its heading. Hidden cards still count in progress.

## Home & Money and Notes

- **Groceries** holds dated lists. Add an item inline and select its name to edit notes, price or product. Use the list icons to edit, duplicate, archive or delete. A deletion offers undo until you leave the view or delete another record of that kind.
- **Products** can send all flagged items to a chosen active list. Buying whole units prompts you to update inventory. Cancel records the purchase alone. Reopening the row does not reverse inventory.
- **Meals** shows the week in both Groceries and Meals. Open a slot or add a meal under a custom name. Drag to another day or edit the date. To copy specific days, check their headings and select the starting date. Multiple dishes can share a meal slot.
- **Recipes** scales ingredient amounts when the serving count changes on the card. Select a list before adding ingredients. Identical sources are skipped on repeat. Edit the list if you need a second batch.
- **Notebook** includes eight optional templates. Select a folder before creating a child. Expand Tags, folder and links to organize the current note. Use the toolbar or Ctrl / Command with B, I, U or Z. Paste inserts plain text. Use the photo button to embed local images. Wait for Saved before closing. Recover deleted notes from Trash in the view selector.
- **Migration** runs on first open at the existing origin. Export from M2 beforehand when possible. To transfer between origins, export a backup at the original address and import in Settings at the destination. Backups include local photos.

## Keep a backup

Use **Settings → Export JSON**. Backups contain unencrypted personal data. Keep copies somewhere private. **Import JSON** accepts M1 v1, M2 v2 and M3 v3 files, shows counts and asks before replacing your entire planner. Both restore and reset require explicit acknowledgement that you saved a copy or accept proceeding without one. A download request alone cannot establish that a file was saved. Check the file before continuing.

Anyone with access to this profile or site origin may be able to read local data. Clearing storage, private browsing, browser eviction or losing the device can erase it. Dates can appear in URL fragments and local history. Refresh before editing in another tab. Stale writes are rejected.

## Develop and verify

Use Node 24.22.3 from `.nvmrc` and npm. From the source root run the following commands.

```sh
npm ci
npm run dev
```

For a production preview use `npm run build` and `npm run preview`. To verify the project run the following checks.

```sh
npx playwright install chromium
npm run check
npm audit
```

The check runs lint, TypeScript, Vitest, build and Playwright. The browser tests start their own server on port 4173. Local Linux runs can use system Chromium if the pinned browser is absent. Set PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH for another installed binary. Build before running the browser suite separately.

- [Verification, design review, screenshots and known limitations](docs/m3/REPORT.md)
- [Database and backup schema](DATABASE.md) · [Dependency licenses](THIRD_PARTY_NOTICES.md)
- [Changelog](CHANGELOG.md) · [Roadmap](ROADMAP.md) · [M0 verification](docs/m0/REPORT.md)
- [Architecture](ARCHITECTURE.md) · [Security](SECURITY.md) · [Product](PRD.md) · [Research](RESEARCH.md) · [Design](DESIGN_SYSTEM.md)

### M4.1 development checkpoint
Money is available in the source under Home & Money. This is an unverified source checkpoint, not a built release. Use a supported Node version and `npm ci`, then `npm run check`. See `docs/m4.1/REPORT.md` for verification gaps and finance semantics. Exported v4 JSON backups require the updated importer; retain old backups before upgrading. Financial records stay in local IndexedDB and exports are unencrypted.
