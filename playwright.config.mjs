import { defineConfig, devices } from '@playwright/test';

const testPort = process.env.PLAYWRIGHT_PORT ?? '4174';
const url = `http://127.0.0.1:${testPort}`;
const launchOptions = { executablePath: process.env.CHROMIUM_EXECUTABLE_PATH };

export default defineConfig({
  testDir: './tests',
  testMatch: '*.spec.mjs',
  use: { baseURL: url, launchOptions },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'touch', use: { ...devices['Pixel 7'], viewport: { width: 320, height: 640 } } },
  ],
  webServer: { command: 'npm start', url, env: { PORT: testPort } },
});
