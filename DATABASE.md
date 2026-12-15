# Proposed schema v1

## 1.0.0 compatibility

Dexie 11 and full backup envelope 16 continue from the reviewed candidate. Readers accept envelopes 1–16. The separate emergency note format is version 1. Recover from file creates new note and image IDs in one ordinary revision-checked save. Original note IDs never select a write target. Verify any partial images before discarding the source. Recovery drafts remain local to this browser. See the final entries below for current Trash semantics.

All entities: id UUID, createdAt, updatedAt. Index dates, foreign keys and normalized search fields as needed. Version Dexie migrations and test upgrades.

| Store | Fields beyond common fields |
|---|---|
| settings | displayName, locale, timezone, currency, weekStart, theme |
| tasks | title, description, dateKey?, dueAt?, status, priority, projectId?, parentId?, order, recurrenceId? |
| projects | name, color, status |
| events | title, startAt, endAt, timezone, allDay, dateKey?, taskId? |
| routines | title, schedule, active, category |
| routineLogs | routineId, dateKey, completed; unique routineId+dateKey |
| recurrence | frequency, interval, weekdays, startDate, endDate? |
| groceryItems | name, quantity, unit, category, checked, mealPlanId? |
| recipes | title, ingredients[], instructions |
| mealPlans | dateKey, slot, recipeId?, title |
| notes | title, folderId?, contentJSON |
| folders | name, parentId? |
| transactions | dateKey, type, amountMinor, currency, category, note |
| budgets | monthKey, category, amountMinor, currency |
| boards | title |
| boardItems | boardId, kind, assetId?, text?, x,y,width,height,rotation,z |
| assets | mime, blob, size |

Validate foreign keys in services. Project deletion unlinks tasks after confirmation; board deletion removes orphan assets; routine deletion preserves historical logs or archives routine. Recurrence generation idempotent by template/date; completed history immutable unless user edits. Export versioned JSON with encoded assets; validate entire import, preview counts, backup then atomic replace; reject unsupported versions and oversized input. Never silently merge or overwrite. Progress = completed eligible tasks and scheduled routines / total eligible, each counted once; zero denominator displays no items, not 100%. Finance totals separated by currency; no implicit conversion.

## M1 implemented subset

Dexie database LifeOS uses a v1 tasks store keyed by UUID with a date index. Version 2 backfills the task shape, adds a singleton settings record with a revision and completion records keyed by [taskId+date]. A task owns its checklist, category, tags, ordering, optional wall time and recurrence definition. Each checklist item has a stable UUID. Occurrences are computed by local date without inserting copies. A daily record tracks completion time and completed checklist IDs. Progress counts each due parent once, including Care tasks. Scheduled and priority views are projections only.

Writes compare the revision and commit together. Schema validation precedes replacement. Read failures never trigger deletion. Versioned JSON backups exclude the local revision and all samples.

### Database and file contracts

The initial table above is a proposal for the full product. M0 had no database. The tested v1 migration fixture holds a UUID, title and date. The live database is Dexie version 2. See [schema and validation](src/db/schema.ts) and [repository](src/db/repository.ts).

| Store | Key and indexes | Content |
| --- | --- | --- |
| tasks | id UUID. Indexed by date, order, category | title, date, time, order, category, tags, priority, description, notes, createdAt, updatedAt, subs with id and title, repeat, until, optional seriesId |
| logs | compound taskId and date. Separate taskId and date indexes | completedAt or null and checked subtask IDs. An absent record means open and unchecked. |
| settings | id equal to local | revision and value. Name, theme, accent, weekStart, clock, format, start, reduced, hidden and collapsed. |

Task dates and optional inclusive end dates use Gregorian YYYY-MM-DD. Empty strings mean no time or no end. Scheduled times are floating local HH:mm. Completion and audit timestamps are UTC ISO strings. Week calculations use calendar days. Monthly and yearly recurrences skip absent dates. A split gives the new segment a fresh task ID and links it to its original series. Earlier logs remain keyed to their segment. Overlapping segments and orphaned or duplicate daily records fail validation.

Startup checks existing storage where enumeration is available. Reads validate the whole planner. Writes are queued in order. A failed commit rolls the UI back to its last successful state and invalidates dependent drafts. Each read-write transaction checks the tab revision, updates settings, and deletes or puts only changed task and log keys. Conflicting tabs must reload. Reset commits empty collections and default preferences with a new revision.

Backup v1 is UTF-8 JSON. Its only top-level keys are version (integer 1) and planner (tasks array, logs array, settings value). Runtime schema validation enforces field types, allowed properties, references and limits before opening a replace dialog. The file limit is 100 MiB, with up to 20,000 definitions, 200,000 daily records, 100 subtasks and 30 tags per task. Those are validation ceilings, not performance targets. Import rejects unsupported versions and dangerous property names. The file version is independent from the Dexie version.

## M2 and future relationships

Dexie v3 adds events with inclusive dates, optional local times, recurrence and excluded starts, projects with ordered column names and persistent IDs, habits with dated weekday rules, and checks keyed by habit ID and date. Tasks have an optional project foreign key and an open column. Done is derived from the daily log. Removing a project unlinks tasks. Archiving retains records. Event exceptions suppress the original date and moved occurrences become independent blocks. Routine history survives pauses. Backup v2 includes these records and accepts legacy v1 via validation and empty collection defaults.

Future stores include product inventory with optional local raster asset IDs and routine links, dated shopping lists with a unique list/product relationship, meal slots with multiple entries, posting and bill-instance IDs with currency and signed integer minor units, tracker logs, reminders and versioned board items with geometry, ordering and asset references. Validate and migrate each before exposing a route. Duplicate boards must retain assets until the final reference is removed.

### M2 implementation details

| Collection | Primary key | Other indexes and relationships |
| --- | --- | --- |
| tasks | id | projectId added to v2 indexes. Open column must exist on the referenced project. |
| projects | id | deadline. Embedded ordered names include the four required columns. Notes, icon, color, dates and status belong to the project. |
| events | id | date and end. Optional time and finish are both present or both absent. Inclusive date ranges, recurrence through date and excluded dates belong to the event. |
| habits | id | A typed definition covers morning, evening, skincare, haircare, custom, habit and checklist tracker groups. Each owns chronological schedule rules with weekdays and a pause flag. Product IDs are validated. |
| checks | habitId plus date | date index. Parent flag, ordered step snapshot and checked labels. Clearing the final check removes the record. |
| products | id | Name, category, notes, quantity, purchase flag and optional locally re-encoded JPEG. Product deletion removes its links. |
| settings | local | Optional seven weekday names use Sunday index zero. Revision remains local. |

The v3 upgrade validates existing records within the upgrade transaction. M1 exports receive empty new collections, while v2 backup validation requires every collection. Saves that exceed the 100 MiB export ceiling are refused. The previous 20,000 task and 200,000 log limits remain. Additional ceilings include 20,000 events, 5,000 projects, 5,000 routines, 200,000 checks and 1,000 products. Limits are independent of available device storage.

A scheduled routine contributes one unit regardless of step count. A parent toggle is explicit. Controls for tasks and routines all address the same dated log keys. Calendar events, project deadlines, reminders and repeated display in priority or timeline cards never add progress units. Schedule in the progress breakdown counts ordinary tasks, including untimed tasks. Self-care includes legacy Care-category tasks and eligible routine groups. Trackers and habits each have their own subtotal.

Kanban uses the task's current open column until a dated completion exists. Moving to Done writes that occurrence's completion. Moving out reopens it and sets the preferred open column. Completing a recurring item leaves tomorrow's status independent. A project counts one displayed date per assigned task definition using the Tasks All policy, including ended segments. No independent copy of a task is created.

A pause or archive takes effect today or, if there are recorded checks on or after that date, after the latest one. Resuming creates an active rule. Changing the schedule cannot invalidate an existing check. Recorded days retain a checklist snapshot. Names, notes and product links use the latest definition. Deleting one event occurrence records an excluded start. Deleting a series removes that definition and its exclusions. A moved recurrence becomes an independent event and survives deletion of the original series.

## M3 · Dexie 4 and backup 3

The active contract is [schema.ts](src/db/schema.ts) with [living.ts](src/db/living.ts). Version 4 adds the following stores and leaves existing tasks, logs, checks, calendar entries and preferences in place. The upgrade converts each legacy product JPEG into a Blob, replaces the inline photo with its UUID, then validates references in the upgrade transaction. A failed upgrade rolls back. Back up before opening a new version. Do not open an older application against an upgraded database.

| Store | Key and indexes | Ownership and removal |
| --- | --- | --- |
| lists | UUID, date | Dated named trips with descriptions. Archive retains rows and removes the trip from the calendar. Confirmed deletion removes owned items together. A duplicate owns new item IDs, all open. |
| items | UUID, listId | Positive decimal quantities, user unit and category, notes, optional decimal price string, purchased flag, inventory receipt flag, optional product and ingredient source IDs. Product and ingredient IDs are unique within a list. Deleting a product unlinks its item and step references. Purchases and stock adjustments are separate decisions. Reopening a purchased line leaves stock unchanged. |
| recipes | UUID | Owns ordered ingredient records with globally unique UUIDs, units and quantities. Removing ingredients strips their source IDs. Deleting a recipe detaches meals and grocery sources, preserving their displayed names and amounts. Duplicating a recipe generates new ingredient IDs and shares its photo. |
| meals | UUID, date | One planned entry per named daily slot through the editor. Custom names live on the meal. A recipe is optional. Drag and keyboard form edits update the same ID. Copies get fresh IDs. Conflicting destinations require confirmation. Clearing a week leaves recipes intact. |
| folders | UUID, parent | Up to 32 ancestors. Reject cycles and missing parents. Removal puts direct children and notes at the top level. |
| notes | UUID, folder, updated | Structured Tiptap document, title, tags, pin, favorite, trash flag, optional task and project IDs. Deleting linked records clears references. A split task link follows the original segment. Trashed notes retain their assets. Permanent deletion requires confirmation. |
| assets | UUID | Local JPEG Blob referenced by products, recipes and image nodes, including notes in Trash. Derived reference sets remove unused assets in the same write. All images receive new IDs on replacement. Shared references survive until the last owner is removed. |

The eight original templates are immutable definitions in [templates.ts](src/features/living/templates.ts). Creating a note materializes independent editable content. No template store or external service is needed. Future board assets can use the same identifiers after extending the reference collector.

Backup 3 includes all stores except the local revision, with each asset encoded once in the export. Import accepts versions 1, 2 and 3. V1 receives empty M2 and M3 stores. V2 converts product photos and adds empty M3 collections. Restore checks the full graph, rejects malformed documents, unsafe links, missing images and oversized data, and decodes images before confirmation. The limit remains 100 MiB including encoded media. Backups omit drafts, editor undo history, sample data and transient deletion undo. Validation limits include 5,000 lists, 50,000 items, 5,000 recipes with up to 500 ingredients each, 50,000 meal entries, 5,000 folders, 20,000 notes and 5,000 assets. Device quotas can be smaller.

## M4.1 additions (schema 5 / backup envelope 4)
Three empty tables are added on upgrade from database v4: `moneyEntries` (id,date,currency,billId), `moneyBills` (id,start,currency), `moneyBudgets` (id,month,currency). Amounts are positive integer minor units <=100000000000. Transactions have kind, title, date, category, member label and currency; linked bill settlements carry billId and billMonth and are unique per bill occurrence. Bills have start, optional end and monthly flag; short months clamp to last day. Budgets are unique by month, currency and case-insensitive category. Foreign links and valid occurrence dates are checked centrally. Revision guard, atomic reconcile and existing records retained. Backups v1–v3 remain accepted; v4 requires the new tables. Paid transactions are actual dated ledger records, never an additional duplicate expense. See docs/m4.1/REPORT.md for period semantics.


## M4.2 increment (unverified)
Dexie v6 adds `visionBoards` (`id` primary key). Board has title, background hex color, paper pattern, and an ordered array of layers with stable IDs, kind, x/y, width/height, rotation, color, text and optional local asset UUID (required for photo, forbidden otherwise). Order is back to front. All references validated against the shared assets table; shared photos survive until no active record refers to them. JSON backup v5 adds `visionBoards` and imports v1–v4 with empty boards by default. Same atomic transaction/revision safeguards as earlier modules.

### M5.1 addition (source checkpoint)
Dexie v7 adds `goals: id,deadline,status`; backup version 6. Goals contain title, description, category, start/deadline, lifecycle status, milestones (unique stable IDs, title, optional date, done) and optional task/habit ID lists. Links are soft references, not owners; unavailable links are shown explicitly. Existing version 1–5 backups are accepted. Rollover mutates only eligible one-off task dates and matching partial completion rows in the existing transaction; IDs are retained. See docs/m5.1/REPORT.md.

### M5.2 additions (Dexie 8 / JSON 7)
- advancedTrackers: id; daily logs with date/value/target/unit snapshots.
- supplements: id; stock, schedule and dated consumption logs (original quantity retained for reversal).
- workoutPlans: id; nested exercise prescriptions.
- workoutSessions: id,date,planId; independent title and exercise/set snapshots. Plan ID is historical association, not ownership.
- All are included in canonical snapshot validation, transactional load/save, backup, and selective import. Existing older backups default these tables to empty. The v4 upgrade explicitly excludes later tables.

## M5.3 additions (Dexie v9 / JSON backup v8)
- `focusRuns: id,status,started`: mode, name, duration and remaining seconds, started/deadline/ended epoch milliseconds, state. At most one Running or Paused record. Finished runs retain history; user records elapsed sessions. No auto-start breaks.
- `reminders: id,date`: original local date/time, notes, nullable absolute snoozedUntil and completedAt. One-off reminders; due time is max(original local wall time, snoozedUntil).
- `principles: id`: title, category, description, archived, unique local reflection dates. Independent of task progress.
- Existing notes add optional `day` and validated `drawing` (paper and bounded stroke arrays of hex colors, widths and in-bounds coordinate pairs). Existing notes need no rewrite. All new fields included in canonical validation, transactions, backups and selected imports. JSON v1–v7 readers fill missing collections; full backup retains drawings. Markdown is text-only with drawing marker.

## M6 asset compatibility
The existing LifeOS IndexedDB database remains schema v9; assets can now contain bounded JPEG or PNG Blobs. JSON backup v9 includes the actual image MIME type in the data URL; import accepts legacy v1–v8 as well. Portable ZIP names and Markdown references use .jpg or .png as appropriate. Do not downgrade to old releases after creating PNG assets. Offline Cache Storage is strictly separate from IndexedDB.

## Notebook recovery storage (Dexie 10)

New Notebook text and image drafts use a local staging record keyed by note and editor owner. Each record commits the document and its unsaved JPEG/PNG blobs together. Recovery is confirmed in the editor only after that write succeeds. Notebook recovery is not part of the canonical JSON/ZIP backup: download a missing or unsaved draft separately.

Permanent note deletion and full reset/replacement remove affected staged rows in the canonical transaction. Changing a note's trash state advances its local recovery token in the same transaction. Soft-trash preserves already committed staging, but editors from before the transition cannot stage new text or image drafts. Legacy localStorage drafts remain readable, never auto-applied, and are removed only by explicit discard, successful recovery, or existing destructive-data flows. Live assets are still pruned from saved records separately. Recovery never silently writes over a newer saved note. File backup version and legacy readers are unchanged. Back up before upgrading; pre-v10 builds are not supported against an already upgraded browser database.

## Task and grocery Trash (Dexie 11 / portable JSON v10)

Tasks with their owned completion rows, grocery lists with their active items, and individual grocery items go to a typed local Trash store. The canonical change and Trash entry commit together under the planner revision check. Each entry keeps its own deletion and fixed expiration timestamps (30 elapsed days). Expired entries are hidden and omitted from backup at the boundary, and their database rows are purged with the next successful planner write. Closing the app is not a background purge. There is no date reset on backup/export/import.

A full task restore uses the original identity; linked notes are reattached only when safe, and Focus history is untouched. Restoring a recurring suffix never rewinds surviving history or an edited series. A grocery item requires the original list and valid source references, and restoring a bought item never changes inventory. Conflicts leave the entry and live data unchanged. Full JSON and ZIP retain unexpired Trash; CSV and selective import do not transfer it. Older backups retain their prior format and begin with empty typed Trash. Notebook's existing separate Trash continues without automatic expiry in this slice. No other modules have been migrated to typed Trash yet.

## Project and Notebook Trash (portable JSON v11)

Projects are removed from active views while their tasks and notes remain. Restore reattaches saved links and columns unless a surviving record is now linked elsewhere, or an owned dependency must be restored first. Non-link edits and history stay unchanged. Deleted Notebook notes remain flagged and keep their image references; folder records own a subtree and its flagged notes. Legacy independently deleted notes remain in the older Notebook Trash. Recent entries expire after 30 elapsed days. Logical expiry hides their owned notes and exports exclude them. The next successful database write removes expired entries and owned notes, their IndexedDB recovery records, and image data that no surviving record refers to, as one transaction. Do not reopen a profile containing these records with an older build. Portable JSON v11 adds project and Notebook Trash kinds; legacy JSON backups starting at v1 remain readable. The Dexie version stays at 11.

## Meal slots

Multiple meal records may share a date and normalized slot. Each dish retains its own ID, edit, move, and removal controls. Weekly copying copies every dish in a slot; occupied destination slots are replaced only after confirmation. Existing meal data needs no migration.

## Reminder, event and Vision Board Trash (portable JSON v12)

Reminders and complete Calendar events or series may be restored without altering their dates, original IDs, snooze/check history or existing occurrence exclusions. Single-date removals are still exclusions, not recoverable Trash entries. Whole Vision Boards retain their original layers and image references while in Trash. An image stays in storage while any active or trashed board or other live record still uses it. Expiry does not remove shared images. Older backups remain readable; v12 supports these new record types.


## Laptop release integration (portable JSON v16)

The schema still uses Dexie 11. Version 15 introduces Pomodoro presets and a timestamp-backed stopwatch, opt-in daily choice records, refill history, Calendar occurrence ownership markers, and Money Trash. Version 16 introduces Trash records for goals, workout sessions, meals, recipes, and products. Older versions remain readable; do not open updated browser data in an older build.

A removed Calendar occurrence carries the precise series ID, origin date, ownership marker and schedule fingerprint. Restoring it never removes exclusions made by a move or an earlier import. Expiry forgets the recovery marker but retains the date exclusion. Full restore preserves markers and their entries; selective import retains the exclusions without transferring Trash and never overwrites local ownership.

Reinstating a recorded payment preserves its exact amount and actual payment date, and only succeeds if the original bill occurrence still matches and is unpaid. Restore preserves surviving product and recipe relationships only when safe. Photo references on live and recoverable records keep their blobs until the last owning reference is removed. Embedded edits such as trimming individual Vision Board layers use their editor's undo rather than item Trash.

## Archived health and rules Trash (portable JSON v17)
Archive remains non-expiring. An explicit confirmed second action moves archived habits/routines (with daily checks), numeric and choice trackers (with logs), supplements (with inventory, dose and refill history), workout plans and Life Rules (with reflection dates) to the same transactional 30-day Trash. Restoration returns them to their archived state; the ordinary Restore/Resume action reactivates them. Existing workout sessions and goal links are not rewritten. Restore linked products first when restoring a routine. A record ID collision is rejected, never overwritten. Full backups containing these new kinds use envelope 17; otherwise the writer continues using 16. Readers accept versions 1–17. Dexie stays at 11. Older builds must not open a profile containing the new Trash records. Back up before updating. Historical independent workout sessions remain available even when a plan expires. Focus history and embedded record edits are outside this milestone.

## Binary image persistence compatibility
New photo writes and Notebook recovery journals encode image bytes as ArrayBuffer with MIME type before the IndexedDB transaction. Reads accept the earlier Blob rows and new binary rows, returning validated Blob assets to the application. IDs, backup envelope, store keys, schema version and revision fencing remain unchanged. Unchanged saved photo bytes are not rewritten when other records change. Blob conversion failure occurs before the canonical transaction and cannot partially commit a note. Existing Blob rows are read without destructive migration. Older application builds do not understand binary rows: use the new build or restore a compatible portable backup, never roll back by opening an older build against the same updated profile. This change addresses observed WebKit photo save failures; full cross-engine CI is required before publishing.
