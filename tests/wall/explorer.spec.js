import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';

const fixture = name => fileURLToPath(new URL(`../../web/fixtures/${name}.jpg`, import.meta.url));
const markers = page => page.locator('[data-hold-id]');
const activeMarkers = page => page.locator('[data-hold-id][aria-pressed="true"]');
const view = page => page.getByRole('combobox', { name: 'Wall view', exact: true });

async function openSingle(page, path = fixture('wall-left')) {
  await page.getByRole('button', { name: 'Import photos' }).click();
  await page.getByLabel('Wall photo', { exact: true }).setInputFiles(path);
  await page.getByRole('button', { name: 'Open photo' }).click();
}

async function openPair(page, first, second, action) {
  await page.getByRole('button', { name: 'Import photos' }).click();
  await page.getByRole('button', { name: 'Photo pair' }).click();
  await page.getByLabel('Left photo').setInputFiles(fixture(first));
  await page.getByLabel('Right photo').setInputFiles(fixture(second));
  await page.getByRole('button', { name: action }).click();
}

async function photoPoint(page, x, y) {
  const stage = page.getByRole('region', { name: 'Interactive wall photo' });
  await stage.scrollIntoViewIfNeeded();
  const bounds = await page.locator('#wall-image').boundingBox();
  return { x: bounds.x + x * bounds.width, y: bounds.y + y * bounds.height };
}

async function tapMarker(page, id) {
  const marker = page.locator(`[data-hold-id="${id}"]`);
  const bounds = await marker.boundingBox();
  await page.touchscreen.tap(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
}

async function addHold(page, x, y) {
  await page.getByRole('button', { name: 'Add hold' }).click();
  const position = await photoPoint(page, x, y);
  await page.touchscreen.tap(position.x, position.y);
  return await markers(page).last().getAttribute('data-hold-id');
}

async function saveProblem(page, name, ids) {
  await page.getByRole('button', { name: 'New problem' }).click();
  for (const id of ids) await tapMarker(page, id);
  await page.getByLabel('Problem name').fill(name);
  await page.getByRole('button', { name: 'Save problem' }).click();
  await expect(activeMarkers(page)).toHaveCount(ids.length);
}

async function fakeProcessing(page, implementation) {
  await page.route('**/processing/client.js', route => route.fulfill({ contentType: 'text/javascript', body: `
    export function createProcessingClient() {
      return { cancelRecognition() {}, ${implementation} };
    }
  ` }));
}

test('opens and zooms the demo problem, preserves it across walls, and rejects unsupported input', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Wall explorer' })).toBeVisible();
  const demoProblem = page.getByRole('button', { name: /^Chalk Line/ });
  await expect(demoProblem).toHaveAttribute('aria-pressed', 'true');
  await expect(activeMarkers(page)).toHaveCount(5);
  await page.getByRole('button', { name: 'Zoom in' }).click();
  await expect(page.locator('#zoom-level')).toHaveText('130%');
  const beforePan = await page.locator('#wall-image').boundingBox();
  const panStart = await photoPoint(page, 0.5, 0.32);
  await page.mouse.move(panStart.x, panStart.y);
  await page.mouse.down();
  await page.mouse.move(panStart.x + 32, panStart.y, { steps: 5 });
  await page.mouse.up();
  expect((await page.locator('#wall-image').boundingBox()).x).toBeGreaterThan(beforePan.x + 20);
  await page.getByRole('button', { name: 'Side Wall', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Side Wall' })).toBeVisible();
  await page.getByRole('button', { name: 'Main Overhang', exact: true }).click();
  await expect(activeMarkers(page)).toHaveCount(5);
  await expect(page.locator('#zoom-level')).toHaveText('130%');

  await openSingle(page, { name: 'bad.txt', mimeType: 'text/plain', buffer: Buffer.from('not an image') });
  await expect(page.locator('#import-status')).toContainText('Choose a readable JPEG or PNG');
  await page.getByRole('button', { name: 'Close import' }).click();
  await expect(demoProblem).toHaveAttribute('aria-pressed', 'true');
  await expect(activeMarkers(page)).toHaveCount(5);
});

test('recognizes a real photo, preserves three corrections after navigation, and reopens a named problem', async ({ page }) => {
  await page.goto('/');
  await openSingle(page);
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(markers(page).nth(2)).toBeVisible();
  const first = await markers(page).first().getAttribute('data-hold-id');
  const second = await markers(page).nth(1).getAttribute('data-hold-id');
  const added = await addHold(page, 0.25, 0.83);
  expect(added).not.toBe(first);

  await page.getByRole('button', { name: 'Move hold', exact: true }).click();
  await tapMarker(page, added);
  const position = await photoPoint(page, 0.27, 0.77);
  await page.touchscreen.tap(position.x, position.y);
  const moved = page.locator(`[data-hold-id="${added}"]`);
  const beforeSwitch = await moved.getAttribute('style');
  expect(beforeSwitch).toMatch(/left: 2[67]/);

  await page.getByRole('button', { name: 'Remove hold' }).click();
  await tapMarker(page, first);
  await expect(page.locator(`[data-hold-id="${first}"]`)).toHaveCount(0);
  await saveProblem(page, 'After the move', [second, added]);

  await page.getByRole('button', { name: 'Side Wall', exact: true }).click();
  await page.getByRole('button', { name: 'Main Overhang', exact: true }).click();
  await expect(moved).toHaveAttribute('style', beforeSwitch);
  await expect(page.locator(`[data-hold-id="${first}"]`)).toHaveCount(0);
  const problem = page.getByRole('button', { name: /^After the move/ });
  await problem.click();
  await expect(activeMarkers(page)).toHaveCount(0);
  await problem.click();
  await expect(activeMarkers(page)).toHaveCount(2);
  await expect(moved).toHaveAttribute('aria-pressed', 'true');
});

for (const [outcome, implementation, message] of [
  ['empty', 'async recognize() { return { candidates: [] }; }', 'No holds found'],
  ['failed', 'async recognize() { throw Object.assign(new Error(), { code: "recognition-failed" }); }', 'Hold recognition failed'],
  ['unavailable', 'async recognize() { throw Object.assign(new Error(), { code: "processing-unavailable" }); }', 'Hold recognition is unavailable'],
]) {
  test(`supports manual holds and named problems after ${outcome} recognition`, async ({ page }) => {
    await fakeProcessing(page, implementation);
    await page.goto('/');
    await openSingle(page);
    await expect(page.locator('#wall-status')).toContainText(message);
    await expect(markers(page)).toHaveCount(0);
    const manual = await addHold(page, 0.42, 0.55);
    await saveProblem(page, 'Manual circuit', [manual]);
    const card = page.getByRole('button', { name: /^Manual circuit/ });
    await card.click();
    await expect(activeMarkers(page)).toHaveCount(0);
    await card.click();
    await expect(activeMarkers(page)).toHaveCount(1);
  });
}

test('opens a real panorama preview, marks both sides, and preserves my route across linked panels', async ({ page }) => {
  test.setTimeout(60000);
  await page.goto('/');
  await openPair(page, 'wall-left', 'wall-right', 'Build panorama');
  await expect(page.getByRole('heading', { name: 'Panorama preview' })).toBeVisible({ timeout: 35000 });
  await expect(page.getByAltText('Preview of the stitched wall photos')).toBeVisible();
  await page.getByRole('button', { name: 'Accept panorama' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(view(page)).toHaveValue(/^panorama-/);
  const panoramaId = await view(page).inputValue();
  const left = await addHold(page, 0.16, 0.80);
  const right = await addHold(page, 0.82, 0.80);
  expect(left).not.toBe(right);
  await saveProblem(page, 'Across the join', [left, right]);

  await view(page).selectOption({ label: 'Left · wall-left' });
  await expect(view(page).locator('option:checked')).toHaveText(/Left · wall-left/);
  await view(page).selectOption({ label: 'Right · wall-right' });
  await expect(view(page).locator('option:checked')).toHaveText(/Right · wall-right/);
  await expect(page.getByRole('button', { name: /^Across the join/ })).toHaveCount(0);
  await view(page).selectOption(panoramaId);
  await expect(page.getByRole('button', { name: /^Across the join/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(activeMarkers(page)).toHaveCount(2);
});

test('keeps Link panels available on a finished preview', async ({ page }) => {
  await fakeProcessing(page, `
    async recognize() { return { candidates: [] }; },
    async stitch({ sources }) {
      return { kind: 'panorama', blob: sources[0].blob, width: 1200, height: 1280, holds: [] };
    }
  `);
  await page.goto('/');
  await openPair(page, 'wall-left', 'wall-right', 'Build panorama');
  await expect(page.getByRole('heading', { name: 'Panorama preview' })).toBeVisible();
  await page.getByRole('button', { name: 'Link panels' }).click({ timeout: 2500 });
  await expect(view(page).locator('option:checked')).toHaveText('Left · wall-left');
  await expect(view(page).locator('option')).toHaveCount(3);
});

test('a center tap selects the nearer of two holds with overlapping hit areas', async ({ page }) => {
  await fakeProcessing(page, 'async recognize() { return { candidates: [{ x: .45, y: .5 }, { x: .49, y: .5 }] }; }');
  await page.goto('/');
  await openSingle(page);
  await expect(markers(page)).toHaveCount(2);
  const first = await markers(page).first().getAttribute('data-hold-id');
  await page.getByRole('button', { name: 'New problem' }).click();
  await tapMarker(page, first);
  await expect(markers(page).first()).toHaveAttribute('aria-pressed', 'true', { timeout: 2000 });
  await expect(markers(page).last()).toHaveAttribute('aria-pressed', 'false');
});

test('keeps both validated photos editable after registration failure', async ({ page }) => {
  await fakeProcessing(page, `
    async recognize() { return { candidates: [] }; },
    async stitch() { return { kind: 'linked', reason: 'Could not align these photos.' }; }
  `);
  await page.goto('/');
  await openPair(page, 'wall-left', 'wall-other', 'Build panorama');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.locator('#wall-status')).toContainText('Could not align these photos');
  const left = await view(page).inputValue();
  await addHold(page, 0.35, 0.52);
  await view(page).selectOption({ label: 'Right · wall-other' });
  await expect(markers(page)).toHaveCount(0);
  await addHold(page, 0.62, 0.45);
  await view(page).selectOption(left);
  await expect(markers(page)).toHaveCount(1);
});

test('the real registration worker falls back for unrelated wall photos', async ({ page }) => {
  test.setTimeout(60000);
  await page.goto('/');
  await openPair(page, 'wall-left', 'wall-other', 'Build panorama');
  await expect(page.getByRole('dialog')).toBeHidden({ timeout: 35000 });
  await expect(page.locator('#wall-status')).toContainText('Opened as linked panels');
  await view(page).selectOption({ label: 'Right · wall-other' });
  await expect(page.getByAltText('Right · wall-other')).toBeVisible();
});

test('late recognition preserves a manual correction and selected problem', async ({ page }) => {
  await fakeProcessing(page, `
    async recognize() {
      await new Promise(resolve => { globalThis.finishRecognizing = resolve; });
      return { candidates: [{ x: .7, y: .5 }] };
    }
  `);
  await page.goto('/');
  await openSingle(page);
  await page.waitForFunction(() => globalThis.finishRecognizing);
  const manual = await addHold(page, 0.42, 0.55);
  await saveProblem(page, 'Manual during recognition', [manual]);
  await page.evaluate(() => globalThis.finishRecognizing());
  await expect(page.locator('#wall-status')).toContainText('Your manual edits');
  await expect(markers(page)).toHaveCount(1);
  await expect(activeMarkers(page)).toHaveCount(1);
});

test('late registration after a draft change leaves the existing walls untouched', async ({ page }) => {
  await fakeProcessing(page, `
    async recognize() { return { candidates: [] }; },
    async stitch({ sources }) {
      await new Promise(resolve => { globalThis.finishStitching = resolve; });
      return { kind: 'panorama', blob: sources[0].blob, width: 1200, height: 1280, holds: [] };
    }
  `);
  await page.goto('/');
  await openPair(page, 'wall-left', 'wall-right', 'Build panorama');
  await page.waitForFunction(() => globalThis.finishStitching);
  await page.getByLabel('Right photo').setInputFiles(fixture('wall-other'));
  await page.evaluate(() => globalThis.finishStitching());
  await expect(page.getByRole('button', { name: 'Build panorama' })).toBeEnabled();
  await expect(page.getByRole('heading', { name: 'Panorama preview' })).toBeHidden();
  await page.getByRole('button', { name: 'Close import' }).click();
  await page.getByRole('button', { name: 'Side Wall', exact: true }).click();
  await expect(page.getByAltText('Side Wall photo')).toBeVisible();
  await page.getByRole('button', { name: 'Main Overhang', exact: true }).click();
  await expect(page.getByAltText('Demo panorama')).toBeVisible();
  await expect(activeMarkers(page)).toHaveCount(5);
});

test('source decodes stay serial when the import dialog closes and reopens', async ({ page }) => {
  await page.addInitScript(() => {
    const decode = HTMLImageElement.prototype.decode;
    globalThis.decodeCalls = 0;
    HTMLImageElement.prototype.decode = async function () {
      globalThis.decodeCalls++;
      if (globalThis.decodeCalls === 1) {
        await new Promise(resolve => { globalThis.releaseDecode = resolve; });
      }
      return await decode.call(this);
    };
  });
  await fakeProcessing(page, 'async recognize() { return { candidates: [] }; }');
  await page.goto('/');
  await openPair(page, 'wall-left', 'wall-right', 'Link panels');
  await page.waitForFunction(() => globalThis.releaseDecode);
  expect(await page.evaluate(() => globalThis.decodeCalls)).toBe(1);

  await page.getByRole('button', { name: 'Close import' }).click();
  await page.getByRole('button', { name: 'Import photos' }).click();
  await page.getByLabel('Wall photo', { exact: true }).setInputFiles(fixture('wall-other'));
  const open = page.getByRole('button', { name: 'Open photo' });
  await expect(open).toBeDisabled();
  await page.evaluate(() => globalThis.releaseDecode());
  await expect(open).toBeEnabled();
  expect(await page.evaluate(() => globalThis.decodeCalls)).toBe(1);
  await open.click();
  await expect(page.getByAltText('wall-other')).toBeVisible();
  expect(await page.evaluate(() => globalThis.decodeCalls)).toBe(2);
});
