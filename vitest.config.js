import { defineConfig } from 'vitest/config'

export default defineConfig({
    test: {
        include: ['test/**/*.test.js'],
        globalSetup: ['test/global-setup.js'],
        testTimeout: 60000,
        // A cold run encodes the twenty photographs first (≈ 90 s locally,
        // several minutes in CI).
        hookTimeout: 900000,
    },
})
