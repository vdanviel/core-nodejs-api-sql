import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    exclude: [
      'test/e2e/**'
    ],
    env: {
      TEST_MODE: '1',
    },
    setupFiles: ['./test/setup/loadTestEnv.js'],
  },
})
