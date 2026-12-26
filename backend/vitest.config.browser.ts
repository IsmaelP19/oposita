import { defineConfig } from 'vitest/config';

/** The whole application in Chrome. It needs the client built in ../frontend. */
export default defineConfig({
  test: {
    globals: true,
    include: ['test/**/*.browser-spec.ts'],
    globalSetup: ['test/global-setup.ts'],
    testTimeout: 60_000,
    hookTimeout: 60_000,
  },
});
