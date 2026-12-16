import { defineConfig } from '@playwright/test'

const baseURL = 'http://127.0.0.1:4173/'
export default defineConfig({
  testDir: 'tests/e2e',
  // Reuse cross-engine acceptance scenarios without running Chromium-only
  // persistent-profile or platform-specific gesture tests on other engines.
  testMatch: /(?:public|offline|trash-archived|public-compat|floating-assistant)\.spec\.ts$/,
  outputDir: 'test-results-compat',
  forbidOnly: Boolean(process.env.CI),
  reporter: 'list',
  workers: 2,
  timeout: 90000,
  use: {
    baseURL,
    locale: 'en-US',
    timezoneId: 'America/New_York',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'firefox-desktop', use: { browserName: 'firefox', viewport: {width:1440,height:900} } },
    { name: 'webkit-desktop', use: { browserName: 'webkit', viewport: {width:1440,height:900} } },
    { name: 'webkit-phone', use: { browserName: 'webkit', viewport: {width:390,height:844}, hasTouch:true, isMobile:true, deviceScaleFactor:2 } },
  ],
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --port 4173 --strictPort --bypass-lock',
    url: baseURL,
    reuseExistingServer: false,
  },
})
