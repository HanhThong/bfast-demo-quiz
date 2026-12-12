import { defineConfig, devices } from '@playwright/test'
import { SLOW, SLOW_MO_MS } from './support/slow.ts'

// BFAST's master environment hands every test command WEB_PORT, nginx's port: the one way into the stack.
const webPort = process.env.WEB_PORT ?? '8080'

export default defineConfig({
  testDir: './tests',
  outputDir: './test-results',
  // The evidence reporter empties evidence/ when a run begins.
  workers: 1,
  // Slow mode (see slow.ts) makes a long journey take minutes.
  timeout: SLOW ? 180_000 : 60_000,
  expect: { timeout: 10_000 },
  reporter: [['list'], ['./support/evidence-reporter.ts']],
  use: {
    ...devices['Desktop Chrome'],
    baseURL: `http://localhost:${webPort}`,
    // tests/languages/ (EP-4) sets its own per group: ja-JP, fr-FR, en-US.
    locale: 'en-US',
    launchOptions: { slowMo: SLOW_MO_MS },
    video: {
      mode: 'on',
      size: { width: 1280, height: 720 },
      show: {
        actions: SLOW ? { duration: SLOW_MO_MS, position: 'bottom', cursor: 'pointer' } : undefined,
        test: { level: 'title', position: 'top-left', fontSize: 11 },
      },
    },
    trace: 'on',
    // The title drawn on each video is an inline style, which nginx's Content-Security-Policy forbids. The UI
    // tour (scripts/ui-tour.ts) is what runs every screen under the policy.
    bypassCSP: true,
    screenshot: 'only-on-failure',
  },
})
