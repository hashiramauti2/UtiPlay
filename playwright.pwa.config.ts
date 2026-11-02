import { defineConfig } from '@playwright/test'
import base from './playwright.config'

// PWA checks require `npm run build` first: development never registers a worker.
export default defineConfig({
  ...base,
  testMatch: 'pwa.spec.ts',
  testIgnore: [],
  use: { ...base.use, baseURL: 'http://127.0.0.1:4175', serviceWorkers: 'allow' },
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --port 4175 --strictPort',
    url: 'http://127.0.0.1:4175',
    reuseExistingServer: false,
    timeout: 30_000,
  },
})
