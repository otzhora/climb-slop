import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';

const workerPath = '/__stitch-test__/worker.js';
const workerFixture = fileURLToPath(new URL('./worker.js', import.meta.url));

test.beforeEach(async ({ context, page }) => {
  await context.route(workerPath, (route) => route.fulfill({ path: workerFixture, contentType: 'text/javascript' }));
  await page.goto('/');
});

test('registers a pixel-derived offset and preserves neighboring and ambiguous holds', async ({ page }) => {
  const result = await stitchInBrowser(page, 'translated');
  expect(result.kind).toBe('panorama');
  expect(result.width).toBe(631);
  expect(result.height).toBe(313);
  expect(result.blobType).toBe('image/jpeg');
  expect(result.decodedSize).toEqual([631, 313]);
  expect(result.transforms).toEqual([
    { sourceId: 'left', matrix: [400, 0, 0, 0, 300, 0, 0, 0, 1] },
    { sourceId: 'right', matrix: [400, 0, 231, 0, 300, 13, 0, 0, 1] },
  ]);
  expect(result.holds).toHaveLength(7);
  const centers = result.holds.map(({ x, y }) => [Math.round(x * result.width), Math.round(y * result.height)]);
  expect(centers).toEqual(expect.arrayContaining([[69, 100], [260, 134], [277, 134], [330, 192], [329, 192], [331, 192], [572, 232]]));
  for (const { x, y, width, height } of result.holds) {
    expect(x - width / 2).toBeGreaterThanOrEqual(0);
    expect(y - height / 2).toBeGreaterThanOrEqual(0);
    expect(x + width / 2).toBeLessThanOrEqual(1);
    expect(y + height / 2).toBeLessThanOrEqual(1);
  }
});

test('returns a linked result when only a small part of the overlap aligns', async ({ page }) => {
  const result = await stitchInBrowser(page, 'partial');
  expect(result).toEqual({ kind: 'linked', reason: expect.any(String) });
});

test('returns a linked result when the input has no reliable translation', async ({ page }) => {
  const result = await stitchInBrowser(page, 'unrelated');
  expect(result).toEqual({ kind: 'linked', reason: expect.any(String) });
});

test('composes the real-wall crops and rejects a disjoint wall photo', async ({ page }) => {
  const result = await stitchInBrowser(page, 'real');
  expect(result.kind).toBe('panorama');
  expect(result.decodedSize).toEqual([1920, 1280]);
  expect(result.transforms.map(({ sourceId }) => sourceId)).toEqual(['left', 'right']);

  const knownCorrespondences = [[755, 185], [1060, 352], [900, 641], [1150, 1063]];
  for (const [x, y] of knownCorrespondences) {
    const left = project(result.transforms[0].matrix, x / 1200, y / 1280);
    const right = project(result.transforms[1].matrix, (x - 720) / 1200, y / 1280);
    expect(Math.hypot(left[0] - right[0], left[1] - right[1])).toBeLessThanOrEqual(12.8);
  }
  for (const regionError of result.regionErrors) expect(regionError).toBeLessThan(10);

  const unrelated = await stitchInBrowser(page, 'real-unrelated');
  expect(unrelated).toEqual({ kind: 'linked', reason: expect.any(String) });
});

function project(matrix, x, y) {
  const [a, b, c, d, e, f, g, h, i] = matrix;
  const scale = g * x + h * y + i;
  return [(a * x + b * y + c) / scale, (d * x + e * y + f) / scale];
}

function stitchInBrowser(page, scenario) {
  return page.evaluate(async ({ workerPath, scenario }) => {
    const worker = new Worker(workerPath, { type: 'module' });
    try {
      const result = await new Promise((resolve, reject) => {
        worker.addEventListener('message', ({ data }) => data.error ? reject(new Error(data.error)) : resolve(data), { once: true });
        worker.addEventListener('error', ({ message }) => reject(new Error(message || 'Stitch test worker failed')), { once: true });
        worker.postMessage(scenario);
      });
      if (result.kind === 'panorama') {
        const bitmap = await createImageBitmap(result.blob);
        result.decodedSize = [bitmap.width, bitmap.height];
        result.blobType = result.blob.type;
        delete result.blob;
        if (scenario === 'real') {
          const response = await fetch('/fixtures/wall-overview.jpg');
          const overview = await createImageBitmap(await response.blob());
          try {
            const canvas = new OffscreenCanvas(48, 512);
            const context = canvas.getContext('2d', { willReadFrequently: true });
            const read = (image, x) => {
              context.drawImage(image, x, 384, 48, 512, 0, 0, 48, 512);
              return context.getImageData(0, 0, 48, 512).data;
            };
            result.regionErrors = [320, 696, 875, 1176, 1500].map((x) => {
              const reference = read(overview, x);
              const actual = read(bitmap, x);
              let rgbError = 0;
              for (let pixel = 0; pixel < reference.length; pixel += 4) {
                for (let channel = 0; channel < 3; channel += 1) {
                  rgbError += Math.abs(reference[pixel + channel] - actual[pixel + channel]);
                }
              }
              return rgbError / (reference.length * 0.75);
            });
          } finally {
            overview.close();
          }
        }
        bitmap.close();
      }
      return result;
    } finally {
      worker.terminate();
    }
  }, { workerPath, scenario });
}
