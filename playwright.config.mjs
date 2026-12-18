import { defineConfig, devices } from '@playwright/test';

const testPort = Number(process.env.PLAYWRIGHT_PORT ?? 4174);
if (!Number.isInteger(testPort) || testPort < 1 || testPort > 65535) {
  throw new Error('PLAYWRIGHT_PORT must be a port number from 1 to 65535.');
}
const url = `http://127.0.0.1:${testPort}`;
const launchOptions = { executablePath: process.env.CHROMIUM_EXECUTABLE_PATH };

export default defineConfig({
  testDir: './tests',
  testIgnore: 'pages.spec.mjs',
  testMatch: '*.spec.mjs',
  use: { baseURL: url, launchOptions },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'touch', use: { ...devices['Pixel 7'], viewport: { width: 320, height: 640 } } },
  ],
  webServer: {
    command: `npm run dev -- --port ${testPort}`,
    url,
  },
});
