import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  workers: 2,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://127.0.0.1:4174',
    trace: 'retain-on-failure',
    launchOptions: process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {},
    screenshot: 'only-on-failure',
  },
  projects: (process.env.CHROMIUM_PATH ? ['chromium'] : ['chromium', 'firefox', 'webkit']).map(browserName => ({ name: browserName, use: { browserName } })),
  webServer: {
    command: 'npm run build && npm exec vite -- preview --host 127.0.0.1 --port 4174 --strictPort',
    port: 4174,
    env: { VITE_GAS_URL: 'https://prayer-test.invalid/exec' },
  },
});
