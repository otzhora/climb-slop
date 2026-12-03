import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';

const fixturePrefix = '/__browser-test__/';
const workerName = 'smoke-worker.js';
const workerPath = `${fixturePrefix}${workerName}`;

test('serves the demo shell at phone dimensions', async ({ page }) => {
  const response = await page.goto('/');
  expect(response?.status()).toBe(200);
  await expect(page).toHaveTitle(/Climb Slop/);
  await expect(page.getByRole('main')).toBeVisible();
  expect(await page.evaluate(() => [window.innerWidth, window.innerHeight])).toEqual([390, 844]);
});

test('keeps repository documents outside the demo origin', async ({ page }) => {
  await page.goto('/');
  const status = await page.evaluate(async () => {
    const response = await fetch('/docs/idea/idea.md');
    return response.status;
  });
  expect(status).toBe(404);
});

test('round-trips a message through a same-origin module worker', async ({ context, page, request }) => {
  expect((await request.get(workerPath)).status()).toBe(404);

  for (const name of [workerName, 'smoke-message.js']) {
    const path = fileURLToPath(new URL(`./fixtures/${name}`, import.meta.url));
    await context.route(`${fixturePrefix}${name}`, (route) =>
      route.fulfill({ path, contentType: 'text/javascript' }),
    );
  }

  await page.goto('/');
  const reply = await page.evaluate(async (path) => {
    const worker = new Worker(path, { type: 'module' });
    try {
      return await new Promise((resolve, reject) => {
        worker.addEventListener('message', ({ data }) => resolve(data), { once: true });
        worker.addEventListener('error', ({ message }) => reject(new Error(message)), { once: true });
        worker.postMessage({ id: 'browser-smoke', type: 'ping' });
      });
    } finally {
      worker.terminate();
    }
  }, workerPath);

  expect(reply).toEqual({
    id: 'browser-smoke',
    origin: new URL(page.url()).origin,
    type: 'pong',
  });
});
