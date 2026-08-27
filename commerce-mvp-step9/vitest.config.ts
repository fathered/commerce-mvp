import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['worker/**/*.test.ts', 'shared/**/*.test.ts', 'tests/unit/**/*.test.ts'],
    environment: 'node',
    coverage: {
      enabled: false,
    },
  },
})
