import { defineConfig, devices } from '@playwright/test';

const port = Number(process.env.CLIMB_SLOP_TEST_PORT ?? 4173);
const origin = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: './tests',
  outputDir: `./node_modules/.cache/playwright/results/${port}`,
  use: { baseURL: origin },
  projects: [{
    name: 'chromium',
    use: {
      ...devices['Pixel 5'],
      viewport: { width: 390, height: 844 },
    },
  }],
  webServer: {
    command: `python -m http.server ${port} --bind 127.0.0.1 --directory web`,
    url: origin,
  },
});
