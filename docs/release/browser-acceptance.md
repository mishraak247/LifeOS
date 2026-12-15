# Public browser acceptance

The full Chromium regression suite remains mandatory. Run `npm ci`, then
`npx playwright install --with-deps chromium firefox webkit` on a supported
Linux CI runner. Run `npm run check` followed by `npm run test:compat`.

The additional suite reuses public onboarding, isolated profiles, offline
navigation, archived Trash and photo-backed offline editing tests in Firefox
desktop, WebKit desktop and a touch-enabled phone viewport. A simulated
unavailable service worker confirms normal online local saving remains usable.

CI does not establish native Safari, iOS, Android, Windows or macOS
certification. WebKit on Linux and mobile viewport emulation are not real
devices. Manually verify installation, browser data eviction, storage denial,
touch gestures, audio/fullscreen and accessibility on available physical devices.
Never publish a failed candidate merely because its Chromium suite passed.

Production artifacts are uploaded only after both automated suites succeed.
Use the artifact named for the exact commit; do not rebuild it on the host.
