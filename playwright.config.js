import { defineConfig } from '@playwright/test';

// Browser tests against the built site (npm run build first). They check what a player sees:
// layout at real window sizes, no stray scrollbars, icons inside their tiles, menus, redirects.
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 30000,
  retries: 0,
  use: { baseURL: 'http://localhost:4400', trace: 'off' },
  webServer: { command: 'npx astro preview --port 4400', port: 4400, reuseExistingServer: true },
});
