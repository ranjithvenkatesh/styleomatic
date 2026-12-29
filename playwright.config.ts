import { defineConfig, devices } from '@playwright/test'

const base = process.env.BASE_PATH ?? '/styleomatic/'
const port = 4173
// Use a browser that is already installed, where Playwright cannot download its own.
const executablePath = process.env.CHROMIUM_PATH

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  // Most tests use the German text. language.spec.ts covers English.
  use: { baseURL: `http://localhost:${port}${base}`, locale: 'de-DE', trace: 'retain-on-failure' },
  projects: [
    { name: 'chromium', use: { ...devices['Pixel 7'], launchOptions: executablePath ? { executablePath } : {} } },
    { name: 'webkit', use: { ...devices['iPhone 15'] } },
  ],
  webServer: {
    command: `npx vite preview --port ${port} --strictPort`,
    url: `http://localhost:${port}${base}`,
    reuseExistingServer: !process.env.CI,
  },
})
