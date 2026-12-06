import { defineConfig } from 'vitest/config'

// Logic tests in src/. Security rules tests live in tests/rules and use vitest.rules.config.ts.
export default defineConfig({
  test: {
    include: ['src/**/*.test.ts', 'shared/**/*.test.ts'],
  },
})
