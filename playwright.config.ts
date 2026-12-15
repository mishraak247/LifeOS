import { existsSync } from 'node:fs'
import { chromium, defineConfig } from '@playwright/test'

const baseURL = 'http://127.0.0.1:4173/'
// Prefer the pinned Playwright browser. Support machines with only system Chromium.
const systemBrowser = '/usr/bin/chromium'
const useSystem = !process.env.CI && !existsSync(chromium.executablePath()) && existsSync(systemBrowser)
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ?? (useSystem ? systemBrowser : undefined)

export default defineConfig({
  testDir: 'tests/e2e',
  forbidOnly: Boolean(process.env.CI),
  reporter: 'list',
  workers: 3,
  use: {
    baseURL,
    locale: 'en-US',
    timezoneId: 'America/New_York',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    launchOptions: executablePath ? { executablePath } : {},
  },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1440, height: 900 } } },
    { name: 'tablet', use: { viewport: { width: 768, height: 1024 }, hasTouch: true } },
    { name: 'mobile', use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
  ],
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --port 4173 --strictPort --bypass-lock',
    url: baseURL,
    reuseExistingServer: false,
  },
})
