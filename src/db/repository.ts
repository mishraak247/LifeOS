import { migratePhotos } from './assets'
import { bufferAsset, decodeAsset, decodeDraft, type StoredAsset, type StoredDraft } from './binary-storage'
import { checked } from './schema'
import Dexie, { type Table } from 'dexie'
import { maxNotebookDrafts, maxNotebookDraftBytes, maxNotebookDraftTotal, notebookDraftBytes, validNotebookDraftKey, type NotebookDraft, type NotebookDraftEpoch } from './notebook-drafts'
import { blank, defaults, maxBytes, newTask, unexpiredPlanner, validate, type Planner } from './schema'

// Only touch changed keys. Replacing a backup and editing one checkbox use the same transaction path.
async function reconcile<T, K>(table: Table<T, K>, before: T[], after: T[], key: (row: T) => K) {
  if (before === after) return
  const previous = new Map(before.map((row) => [JSON.stringify(key(row)), row]))
  const changed = after.filter((row) => {
    const id = JSON.stringify(key(row))
    const old = previous.get(id)
    previous.delete(id)
    return !old || JSON.stringify(old) !== JSON.stringify(row)
  })
  if (previous.size) await table.bulkDelete([...previous.values()].map(key))
  if (changed.length) await table.bulkPut(changed)
}

// Only used for validated, deeply frozen snapshots. Cache unchanged collection sizes
// and reserve space for the JSON envelope and base64 expansion of each JPEG.
const byteCounts = new WeakMap<object, number>()
function backupBytes(data: Planner) {
  let total = 512
  for (const value of Object.values(data)) {
    let count = byteCounts.get(value)
    if (count === undefined) {
      count = new TextEncoder().encode(JSON.stringify(value)).length
      byteCounts.set(value, count)
    }
    total += count
  }
  return total + data.assets.reduce((n, a) => n + Math.ceil(a.blob.size / 3) * 4 + 50, 0)
}

export class PlannerDB extends Dexie {
  private revision = 0
  private snapshot = blank()
  constructor(name = 'LifeOS') {
    super(name)
    this.version(1).stores({ tasks: 'id,date' })
    this.version(2)
      .stores({
        tasks: 'id,date,order,category',
        settings: 'id',
        logs: '[taskId+date],taskId,date',
      })
      .upgrade(async (tx) => {
        await tx
          .table('tasks')
          .toCollection()
          .modify((row) => Object.assign(row, { ...newTask(row.date), ...row }))
      })
    this.version(3)
      .stores({
        products: 'id',
        events: 'id,date,end',
        projects: 'id,deadline',
        tasks: 'id,date,order,category,projectId',
        habits: 'id',
        checks: '[habitId+date],date',
      })
      .upgrade(async (tx) => {
        const config = await tx.table('settings').get('local')
        validate({
          ...blank(),
          tasks: await tx.table('tasks').toArray(),
          logs: await tx.table('logs').toArray(),
          settings: config?.value ?? defaults,
        })
      })
    this.version(4)
      .stores({
        lists: 'id,date',
        items: 'id,listId',
        recipes: 'id',
        meals: 'id,date',
        notes: 'id,folder,updated',
        folders: 'id,parent',
        assets: 'id',
      })
      .upgrade(async (tx) => {
        const products = await tx.table('products').toArray()
        const assets = migratePhotos(products)
        await tx.table('assets').bulkPut(await Dexie.waitFor(Promise.all(assets.map(bufferAsset))))
        await tx.table('products').bulkPut(products)
        const data = blank()
        for (const name of Object.keys(data))
          if (name !== 'settings' && name !== 'trash' && !name.startsWith('money') && name !== 'visionBoards' && name !== 'goals' && !['advancedTrackers', 'supplements', 'workoutPlans', 'workoutSessions', 'focusRuns', 'reminders', 'principles'].includes(name)) Object.assign(data, { [name]: await tx.table(name).toArray() })
        data.assets = (await tx.table<StoredAsset>('assets').toArray()).map(decodeAsset)
        data.settings = (await tx.table('settings').get('local'))?.value ?? defaults
        validate(data)
      })
    this.version(5).stores({ moneyEntries: 'id,date,currency,billId', moneyBills: 'id,start,currency', moneyBudgets: 'id,month,currency' })
    this.version(6).stores({ visionBoards: 'id' })
    this.version(7).stores({ goals: 'id,deadline,status' })
    this.version(8).stores({ advancedTrackers: 'id', supplements: 'id', workoutPlans: 'id', workoutSessions: 'id,date,planId' })
    this.version(9).stores({ focusRuns: 'id,status,started', reminders: 'id,date', principles: 'id' })
    this.version(10).stores({ notebookDrafts: '[noteId+owner],noteId', notebookDraftFences: 'key' })
    this.version(11).stores({ trash: 'id,expiresAt' })
  }

  private get notebookDrafts() { return this.table<StoredDraft, [string, string]>('notebookDrafts') }
  private get notebookDraftFences() { return this.table<{ key: string; epoch: string }, string>('notebookDraftFences') }
  private async readNotebookEpoch(noteId: string): Promise<NotebookDraftEpoch> {
    const [global, note] = await this.notebookDraftFences.bulkGet(['global', 'note:' + noteId])
    return { global: global?.epoch ?? '', note: note?.epoch ?? '' }
  }
  async getNotebookEpoch(noteId: string) {
    if (!validNotebookDraftKey(noteId)) throw Error('Invalid note.')
    return this.transaction('r', this.notebookDraftFences, () => this.readNotebookEpoch(noteId))
  }
  async stageNotebookDraft(draft: NotebookDraft, expected: NotebookDraftEpoch) {
    const bytes = notebookDraftBytes(draft)
    if (bytes > maxNotebookDraftBytes) return false
    const { noteId, owner, stamp, base, body } = draft
    const clean: StoredDraft = { noteId, owner, stamp, base, body, assets: await Promise.all(draft.assets.map(bufferAsset)) }
    return this.transaction('rw', [this.notebookDrafts, this.notebookDraftFences, this.table('notes')], async () => {
      const note = await this.table('notes').get(noteId)
      const fence = await this.readNotebookEpoch(noteId)
      if (!note || note.trash || fence.global !== expected.global || fence.note !== expected.note) return false
      if (await this.notebookDrafts.count() > maxNotebookDrafts) return false
      const others = (await this.notebookDrafts.toArray()).filter(row => row.noteId !== noteId || row.owner !== owner)
      if (others.length >= maxNotebookDrafts || others.reduce((sum, row) => sum + notebookDraftBytes(decodeDraft(row)), bytes) > maxNotebookDraftTotal) return false
      await this.notebookDrafts.put(clean)
      return true
    })
  }
  async listNotebookDrafts(noteId: string) {
    if (!validNotebookDraftKey(noteId)) return []
    return (await this.notebookDrafts.where('noteId').equals(noteId).limit(maxNotebookDrafts).toArray())
      .map(decodeDraft).filter(row => notebookDraftBytes(row) <= maxNotebookDraftBytes)
  }
  async dropNotebookDraft(noteId: string, owner: string, stamp: string) {
    if (![noteId, owner, stamp].every(validNotebookDraftKey)) return false
    return this.transaction('rw', this.notebookDrafts, async () => {
      const key: [string, string] = [noteId, owner]
      if ((await this.notebookDrafts.get(key))?.stamp !== stamp) return false
      await this.notebookDrafts.delete(key)
      return true
    })
  }
  async load(immutable = false) {
    const { revision, data } = await this.transaction('r', this.tables, async () => {
      const config = await this.table('settings').get('local')
      const data = checked({
        trash: await this.table<Planner['trash'][number]>('trash').toArray(),
        focusRuns: await this.table('focusRuns').toArray(),
        reminders: await this.table('reminders').toArray(),
        principles: await this.table('principles').toArray(),
        advancedTrackers: await this.table('advancedTrackers').toArray(),
        supplements: await this.table('supplements').toArray(),
        workoutPlans: await this.table('workoutPlans').toArray(),
        workoutSessions: await this.table('workoutSessions').toArray(),
        goals: await this.table('goals').toArray(),
        visionBoards: await this.table('visionBoards').toArray(),
        moneyEntries: await this.table('moneyEntries').toArray(),
        moneyBills: await this.table('moneyBills').toArray(),
        moneyBudgets: await this.table('moneyBudgets').toArray(),
        lists: await this.table('lists').toArray(),
        items: await this.table('items').toArray(),
        recipes: await this.table('recipes').toArray(),
        meals: await this.table('meals').toArray(),
        notes: await this.table('notes').toArray(),
        folders: await this.table('folders').toArray(),
        assets: (await this.table<StoredAsset>('assets').toArray()).map(decodeAsset),

        products: await this.table('products').toArray(),
        events: await this.table('events').toArray(),
        projects: await this.table('projects').toArray(),
        habits: await this.table('habits').toArray(),
        checks: await this.table('checks').toArray(),
        tasks: await this.table('tasks').toArray(),
        logs: await this.table('logs').toArray(),
        settings: config?.value ?? defaults,
      })
      return { revision: config?.revision ?? 0, data }
    })
    this.revision = revision
    this.snapshot = data
    const visible = checked(unexpiredPlanner(data))
    return immutable ? visible : structuredClone(visible)
  }
  async initialize() {
    // Avoid creating a database on a read-only sample visit where enumeration is supported.
    if (
      typeof indexedDB.databases === 'function' &&
      !(await indexedDB.databases()).some((d) => d.name === this.name)
    )
      return blank()
    return this.load(true)
  }
  async save(input: Planner, options?: { clearNotebookRecovery?: boolean }) {
    const now = Date.now()
    const data = checked(unexpiredPlanner(input, now))
    // A saved planner must always fit the restore size limit.
    if (backupBytes(data) > maxBytes)
      throw Error('This change exceeds the 100 MiB backup limit. Remove photos or shorten the record.')
    const revision = this.revision
    // Convert before opening the IndexedDB transaction: awaiting Blob reads
    // inside an ordinary IDB transaction may let the transaction auto-close.
    // Unchanged assets retain their keys and are not rewritten on edits.
    const beforeAssets = new Map(this.snapshot.assets.map(a=>[a.id,a.blob]))
    const afterIds = new Set(data.assets.map(a=>a.id))
    const removedAssets = [...beforeAssets.keys()].filter(id=>!afterIds.has(id))
    const changedAssets = await Promise.all(data.assets.filter(a=>beforeAssets.get(a.id)!==a.blob).map(bufferAsset))
    await this.transaction('rw', this.tables, async () => {
      const config = await this.table('settings').get('local')
      if ((config?.revision ?? 0) !== revision)
        throw Error('Your planner changed in another tab. Reload before editing.')
      await this.table('settings').put({
        id: 'local',
        value: data.settings,
        revision: revision + 1,
      })
      await this.table('trash').where('expiresAt').belowOrEqual(now).delete()
      await reconcile(this.table('trash'), this.snapshot.trash, data.trash, (r) => r.id)
      await reconcile(this.table('focusRuns'), this.snapshot.focusRuns, data.focusRuns, (r) => r.id)
      await reconcile(this.table('reminders'), this.snapshot.reminders, data.reminders, (r) => r.id)
      await reconcile(this.table('principles'), this.snapshot.principles, data.principles, (r) => r.id)
      await reconcile(this.table('advancedTrackers'), this.snapshot.advancedTrackers, data.advancedTrackers, (r) => r.id)
      await reconcile(this.table('supplements'), this.snapshot.supplements, data.supplements, (r) => r.id)
      await reconcile(this.table('workoutPlans'), this.snapshot.workoutPlans, data.workoutPlans, (r) => r.id)
      await reconcile(this.table('workoutSessions'), this.snapshot.workoutSessions, data.workoutSessions, (r) => r.id)
      await reconcile(this.table('goals'), this.snapshot.goals, data.goals, (r) => r.id)
      await reconcile(this.table('visionBoards'), this.snapshot.visionBoards, data.visionBoards, (r) => r.id)
      await reconcile(this.table('moneyEntries'), this.snapshot.moneyEntries, data.moneyEntries, (r) => r.id)
      await reconcile(this.table('moneyBills'), this.snapshot.moneyBills, data.moneyBills, (r) => r.id)
      await reconcile(this.table('moneyBudgets'), this.snapshot.moneyBudgets, data.moneyBudgets, (r) => r.id)
      await reconcile(this.table('lists'), this.snapshot.lists, data.lists, (r) => r.id)
      await reconcile(this.table('items'), this.snapshot.items, data.items, (r) => r.id)
      await reconcile(this.table('recipes'), this.snapshot.recipes, data.recipes, (r) => r.id)
      await reconcile(this.table('meals'), this.snapshot.meals, data.meals, (r) => r.id)
      // Keep purge and saved planner changes in the same commit, and fence old editors.
      if (options?.clearNotebookRecovery) {
        await this.notebookDrafts.clear()
        await this.notebookDraftFences.clear()
        await this.notebookDraftFences.put({ key: 'global', epoch: crypto.randomUUID() })
      } else if (this.snapshot.notes !== data.notes) {
        const notes = new Map(data.notes.map(n => [n.id, n]))
        for (const old of this.snapshot.notes) {
          const next = notes.get(old.id)
          if (!next) await this.notebookDrafts.where('noteId').equals(old.id).delete()
          // Preserve already committed drafts in Trash, but fence editors from either prior state.
          if (!next || next.trash !== old.trash)
            await this.notebookDraftFences.put({ key: 'note:' + old.id, epoch: crypto.randomUUID() })
        }
      }
      await reconcile(this.table('notes'), this.snapshot.notes, data.notes, (r) => r.id)
      await reconcile(this.table('folders'), this.snapshot.folders, data.folders, (r) => r.id)
      if (removedAssets.length) await this.table('assets').bulkDelete(removedAssets)
      if (changedAssets.length) await this.table('assets').bulkPut(changedAssets)
      await reconcile(this.table('products'), this.snapshot.products, data.products, (r) => r.id)
      await reconcile(this.table('events'), this.snapshot.events, data.events, (r) => r.id)
      await reconcile(this.table('projects'), this.snapshot.projects, data.projects, (r) => r.id)
      await reconcile(this.table('habits'), this.snapshot.habits, data.habits, (r) => r.id)
      await reconcile(this.table('checks'), this.snapshot.checks, data.checks, (r) => [r.habitId, r.date])
      await reconcile(this.table('tasks'), this.snapshot.tasks, data.tasks, (row) => row.id)
      await reconcile(this.table('logs'), this.snapshot.logs, data.logs, (row) => [row.taskId, row.date])
    })
    this.revision = revision + 1
    this.snapshot = data
    return data
  }
}
