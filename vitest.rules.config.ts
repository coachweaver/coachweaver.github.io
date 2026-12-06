import { defineConfig } from 'vitest/config'

// Security rules tests. They need the Firestore emulator, so they run with
// `npm run test:rules`, which starts the emulator, runs these, then stops it.
export default defineConfig({
  test: {
    include: ['tests/rules/**/*.test.ts'],
    environment: 'node',
    fileParallelism: false,
    testTimeout: 15000,
  },
})
