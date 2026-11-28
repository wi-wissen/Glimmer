import { defineConfig } from 'vitest/config';

// Unit and content tests only; the browser tests in tests/e2e run with Playwright (npm run test:e2e).
export default defineConfig({
  test: { include: ['tests/engine/**/*.test.js', 'tests/content/**/*.test.js'], environment: 'node' },
});
