import { defineConfig } from 'vitest/config'

// Needs the running stack, reached through nginx. Run one test case with `pnpm e2e -t "TC-3.1.2.1 "`.
export default defineConfig({
  test: {
    include: ['tests/e2e/**/*.spec.ts'],
    environment: 'node',
    // A PIN test may wait out a minute's lock that other tests left (joinWithPin in helpers.ts).
    testTimeout: 120_000,
    hookTimeout: 60_000,
  },
})
