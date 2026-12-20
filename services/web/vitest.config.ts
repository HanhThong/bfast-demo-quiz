import path from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// Apart from vite.config.ts: the React Compiler is the build's business, not the tests'.
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
    setupFiles: ['./src/test/setup.ts'],
    // Node 25+ has a localStorage of its own (empty without --localstorage-file) that shadows jsdom's.
    execArgv: ['--no-experimental-webstorage'],
    testTimeout: 30_000,
    clearMocks: true,
    restoreMocks: true,
    unstubGlobals: true,
    // `pnpm test` (tests.services[web].unit in bfast.json) writes test-results/unit.xml and coverage/lcov.info.
    reporters: ['default', ['junit', { outputFile: 'test-results/unit.xml' }]],
    coverage: {
      provider: 'v8',
      reporter: ['text-summary', 'lcov'],
      reportsDirectory: 'coverage',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.test.{ts,tsx}', 'src/test/**', 'src/main.tsx', 'src/**/*.d.ts'],
    },
  },
})
