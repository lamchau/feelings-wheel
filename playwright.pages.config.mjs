import { defineConfig } from '@playwright/test';

const port = 4175;
const base = '/feelings-wheel/';
const url = `http://127.0.0.1:${port}${base}`;

export default defineConfig({
  testDir: './tests',
  testMatch: 'pages.spec.mjs',
  use: {
    baseURL: url,
    launchOptions: { executablePath: process.env.CHROMIUM_EXECUTABLE_PATH },
  },
  webServer: {
    command: `npm run preview -- --port ${port} --base ${base}`,
    url,
  },
});
