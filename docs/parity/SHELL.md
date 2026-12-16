# Shell, Today, and settings parity

Baseline: LifeOS e070c492ae818fd0c7f83242f31186be4bef6bdf. Reference: user-supplied Pebble Today, Appearance and Data images and signed-in audit handoff. No proprietary assets, no account/deployment setting changes, no browser telemetry, no external search, no AI changes.

| Area | Preserved | Added here | Not implied |
| --- | --- | --- | --- |
| Header | LifeOS branding, all grouped routes and customization, quick add, floating assistant, settings, privacy, phone navigation | Feedback icon and notification badge | No replicated beta, purchase banner, account or cloud sync |
| Today | Local illustration, progress denominators, task/schedule/care/Upcoming order and visibility, Health and Day Notes | Actual completion rings, visible week range, labeled category dots/ratios, selected weekday's existing daily label, compact Work/Self-care links when eligible items exist | No invented progress, no duplicate Mood/Energy records |
| Search | Existing ranking and local index across planner domains | Result groups, icons, dates, keyboard Up/Down, Fitness sessions, privacy/no-match status | Deep links to a filtered day/module where a specific record link is unavailable |
| Notifications | Planner's independently stored reminders, schedules, session history and bills | Local in-app read/clear/mute state; due reminders, timed routines, calendar today/tomorrow, today's completed timer runs, unpaid bills through seven days and supplement stock/timed doses | No OS notification prompts, background-alarm guarantee, quiet hours, or automated history deletion |
| Settings | Theme, accent, day/night schedule, clock/date formats, profile, navigation, offline, Trash, exports | Reset dashboard visibility/order as an edit pending Save | Does not reset unrelated settings or force a new theme |
| Feedback | No feedback backend | Bug/Idea/Question description, optional user-selected PNG/JPEG/WebP, keyboard-operable cover rectangle flattened into screenshot pixels, report preview and local JSON download | No auto-capture, no automatic diagnostics, no contact, no submission success claim |

Notification marks live in versioned local storage separate from planner records and backups. Clear dismisses derived notices only. The panel displays up to 1,500 notices to keep locally persisted markers bounded; records remain available in the corresponding planner views. Screenshot exports include only the re-encoded image shown in preview, not the original file or metadata. Review the image before manually sharing a report.
