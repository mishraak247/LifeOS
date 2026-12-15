/* global requestAnimationFrame */
import { chromium, expect } from '@playwright/test'
import { randomUUID as uuid } from 'node:crypto'
import { performance } from 'node:perf_hooks'
import { Buffer } from 'node:buffer'
import process from 'node:process'
import { existsSync } from 'node:fs'
import console from 'node:console'
const url = process.argv[2] || 'http://127.0.0.1:3000/'
const browser = await chromium.launch(
  existsSync('/usr/bin/chromium') ? { executablePath: '/usr/bin/chromium' } : {},
)
const page = await browser.newPage({ timezoneId: 'America/New_York' })
const date = '2026-12-14',
  time = '2026-12-14T12:00:00.000Z'
const series = (n, fn) => Array.from({ length: n }, (_, i) => fn(i))
const offset = (n) => new Date(Date.parse(date) + 86400000 * n).toISOString().slice(0, 10)
const projects = series(100, (i) => ({
  id: uuid(),
  title: 'Project ' + i,
  description: '',
  notes: '',
  date,
  deadline: '',
  status: 'Active',
  columns: ['Backlog', 'To do', 'In progress', 'Done'],
  icon: 'Folder',
  color: 'Sage',
}))
const tasks = series(1000, (i) => ({
  id: uuid(),
  title: 'Task ' + i,
  category: 'Work',
  time: '',
  date: offset(i % 100),
  priority: 'Normal',
  description: '',
  notes: '',
  subs: [],
  tags: [],
  createdAt: time,
  updatedAt: time,
  order: i,
  repeat: 'none',
  until: '',
  projectId: projects[i % 100].id,
}))
const events = series(1000, (i) => ({
  id: uuid(),
  title: 'Block ' + i,
  date: offset(i % 100),
  end: offset(i % 100),
  time: '09:00',
  finish: '10:00',
  location: '',
  description: '',
  repeat: 'none',
  excluded: [],
  until: '',
  color: 'Sage',
  category: 'Focus',
}))
const habits = series(50, (i) => ({
  id: uuid(),
  title: 'Habit ' + i,
  category: 'Personal',
  kind: 'Habit',
  time: '',
  steps: [],
  archived: false,
  rules: [{ from: offset(-365), days: [0, 1, 2, 3, 4, 5, 6], paused: false }],
}))
const checks = habits.flatMap((h) =>
  series(365, (i) => ({ habitId: h.id, date: offset(-365 + i), done: true, checked: [] })),
)
const settings = {
  name: '',
  theme: 'Light',
  accent: 'Sage',
  weekStart: 'Monday',
  clock: 'Automatic',
  format: 'Local',
  start: 'Home',
  reduced: true,
  hidden: [],
  collapsed: [],
}
const buffer = Buffer.from(
  JSON.stringify({
    version: 2,
    planner: { tasks, projects, events, habits, checks, settings, logs: [], products: [] },
  }),
)
const button = (name) => page.getByRole('button', { name, exact: true })
async function measure(name, fn) {
  const start = performance.now()
  await fn()
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true)))),
  )
  console.log(name, Math.round(performance.now() - start), 'ms')
}
try {
  await page.clock.setFixedTime(new Date(time))
  await page.goto(url + '#/settings')
  await page
    .locator('input[type=file]')
    .setInputFiles({ name: 'bench.json', mimeType: 'application/json', buffer })
  await page.getByRole('checkbox', { name: /I saved/ }).check()
  await measure('Restore through commit', async () => {
    await button('Replace data').click()
    await expect(page.getByText(/Backup restored/)).toBeVisible({ timeout: 30000 })
  })
  await measure('Home reload', async () => {
    await page.goto(url + '#/')
    await page.reload()
    await expect(page.locator('.progress')).toBeVisible()
  })
  await measure('Render Tasks', async () => {
    await page.goto(url + '#/tasks')
    await expect(page.locator('.item-title')).toHaveCount(100)
  })
  await measure('Search', async () => {
    await page.getByLabel('Search tasks').fill('Task 998')
    await expect(page.locator('.item-title')).toHaveCount(1)
  })
  await page.locator('.item-title').click()
  await page.getByLabel('Task title').fill('Changed')
  await measure('Save one edit', async () => {
    await button('Save task').click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
  })
  await page.goto(url + '#/calendar')
  await measure('Next agenda week', async () => {
    await button('Next period').click()
    await expect(page.locator('.cell').first()).toHaveAttribute('data-date', '2026-12-21')
  })
} finally {
  await browser.close()
}
