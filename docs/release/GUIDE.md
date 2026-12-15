# LifeOS 1.0.0 · Installation and everyday use

## Windows x64

1. Verify the ZIP against SHA256SUMS.txt with PowerShell, for example `Get-FileHash .\LifeOS-v1.0.0-Windows.zip -Algorithm SHA256`. Choose **Extract All** to a new folder.
2. Double-click **Start-LifeOS.cmd**. The included Node runtime serves only the site folder over loopback. Keep the console open. If the browser does not open, visit http://127.0.0.1:4173/ in the browser profile used previously. The port stays fixed. If occupied, close the existing local preview or resolve the conflict before restarting.
3. Start with **Settings → Offline & installation → Prepare offline / check for updates**. Wait for offline readiness. In a supporting browser use the install option in its address bar or menu. Close all LifeOS tabs after an update and reopen. Keep the local server available for first use, updates and cache repair.
4. Wait for edits to save before closing the app. Stop the local server with Ctrl+C. The planner stays in the browser. Preserve the old application folder during upgrades.

The launcher uses the unmodified Node.js 24.22.3 Windows x64 executable. See NODE-LICENSE.txt. Its server and command file are in the source distribution under scripts. To rebuild, copy dist to site next to both scripts and supply node.exe and the corresponding license.

## Plan a day

Use Today to select a date. Add a task or event from its card. The same dated work appears in Tasks, Calendar and linked projects. Review overdue items in Tasks. Use the Health group for routines, habits, trackers, workouts and supplement stock. Shopping lists and weekly Meals share Home & Money with recipes, goals and Money. Select the correct currency before entering an amount. Unpaid obligations affect available funds. Actual transactions affect cash flow.

Choose Timer under Day. Pick a task if desired. Start, pause or resume your session in the normal view, ring workspace or flip display. Exit fullscreen with Escape. A completed focus session records time separately from completing the task. Automatic transitions depend on the page being active. Browser policies can restrict sound, fullscreen and wake lock.

Use Notes for Notebook, Vision Board and the local assistant. For a board, insert a local photo or sticky note, select layers, group them, then reposition, rotate or resize. Export PNG for a flattened copy. Keep a full backup to preserve editable layers. The assistant uses local rules. Review suggested tasks before saving. Life rules are available in the main navigation.

## Backup, migration and recovery

- Export a complete ZIP in Settings before upgrading. Store it privately outside the browser. A full JSON also carries the images. Standalone Markdown references relative files in the ZIP. CSV and Markdown are reading formats. Ordinary backups, recovery files and browser records are unencrypted. Anyone with access to the profile or files may read them.
- Keep the same scheme, hostname, port and browser profile. Even localhost and 127.0.0.1 have separate storage. Changing addresses requires export from the original origin and import at the destination. Never clear site data to fix a failed upgrade. Browser eviction or private browsing can erase data. Cache readiness covers the program only.
- Use Selective import to preview sections. Include linked records. Resolve conflicting IDs before applying. To bring settings and Trash use a complete replacement after backing up the destination. Existing recovery drafts are cleared on reset and full replacement. Close other tabs first. When a stale write fails, save any unsaved work separately and reload.
- Notebook recovery is best effort. If saving fails, keep the tab open and download unsaved changes. Use **Notebook → Recover from file** to read an emergency JSON as a new note. Missing image references become labeled text only after confirmation. Keep the original emergency file. A failed storage write or forced shutdown can lose pending edits.
- Settings Trash retains supported deletions for 30 days. Restore linked records together when required. Conflicts can prevent restoration. Archived records remain in their module. Individual board layers use editor undo. Permanent deletion, reset and replacement bypass Trash. Avoid relying on cleanup while the app is closed.
