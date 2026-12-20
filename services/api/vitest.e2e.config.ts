import { defineConfig } from 'vitest/config'

// Needs the running stack, reached through nginx. Run one test case with `pnpm e2e -t "TC-3.1.2.1 "`.
export default defineConfig({
  test: {
    include: ['tests/e2e/**/*.spec.ts'],
    environment: 'node',
    // BFAST lists the suite's tests from this file (tests.services[api].e2e in bfast.json).
    reporters: ['default', ['junit', { outputFile: 'test-results/e2e.xml' }]],
    // A PIN test may wait out a minute's lock that other tests left (joinWithPin in helpers.ts).
    testTimeout: 120_000,
    hookTimeout: 60_000,
  },
})
