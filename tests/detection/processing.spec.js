import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.route('**/__recognition-test__', (route) => route.fulfill({
    contentType: 'text/html', body: '<!doctype html><title>Photo processing test</title>',
  }));
  await page.goto('/__recognition-test__');
});

test('finds individual holds on a development wall through the recognition worker', async ({ page, context }) => {
  const session = await context.newCDPSession(page);
  await session.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const result = await page.evaluate(async () => {
    const { createProcessingClient } = await import('/processing/client.js');
    const canvas = new OffscreenCanvas(640, 400);
    const wall = canvas.getContext('2d');
    const lighting = wall.createLinearGradient(0, 0, 640, 400);
    lighting.addColorStop(0, '#a39b8a');
    lighting.addColorStop(1, '#827d74');
    wall.fillStyle = lighting;
    wall.fillRect(0, 0, 640, 400);
    wall.fillStyle = '#625d51';
    for (let y = 16; y < 400; y += 24) {
      for (let x = 12; x < 640; x += 24) {
        wall.fillRect(x, y, 2, 2);
      }
    }
    const holds = [
      [80, 90, 16, 11, '#ec6935'], [148, 285, 17, 14, '#33343d'],
      [218, 165, 10, 17, '#376ceb'], [314, 285, 17, 11, '#aced3e'],
      [408, 101, 13, 18, '#b936bc'], [483, 160, 15, 12, '#ece7dd'],
      [505, 168, 8, 14, '#39c8c3'], [560, 300, 13, 8, '#ebc336'],
    ];
    for (const [x, y, width, height, color] of holds) {
      wall.fillStyle = color;
      wall.beginPath();
      wall.ellipse(x, y, width, height, 0, 0, 2 * Math.PI);
      wall.fill();
    }
    const blob = await canvas.convertToBlob({ type: 'image/png' });
    const client = createProcessingClient();
    const progress = [];
    try {
      const start = performance.now();
      const output = await client.recognize({ blob, sourceId: 'dev-wall', editRevision: 4,
        onProgress: (message) => progress.push(message) });
      const coldMs = performance.now() - start;
      const warmStart = performance.now();
      const warm = await client.recognize({ blob, sourceId: 'dev-wall', editRevision: 4 });
      return { output, warm, holds, progress, coldMs, warmMs: performance.now() - warmStart };
    } finally {
      client.dispose();
    }
  });

  const { width, height, candidates } = result.output;
  expect([width, height]).toEqual([640, 400]);
  const remaining = [...result.holds];
  for (const proposal of candidates) {
    expect(proposal.x).toBeGreaterThanOrEqual(0);
    expect(proposal.y).toBeGreaterThanOrEqual(0);
    expect(proposal.x).toBeLessThanOrEqual(1);
    expect(proposal.y).toBeLessThanOrEqual(1);
    expect(proposal.width).toBeGreaterThan(0);
    expect(proposal.height).toBeGreaterThan(0);
    expect(proposal.score).toBeGreaterThan(0);
    expect(proposal.score).toBeLessThanOrEqual(1);
    const match = remaining.findIndex(([x, y, radiusX, radiusY]) =>
      Math.hypot((proposal.x * width - x) / radiusX, (proposal.y * height - y) / radiusY) <= 1);
    if (match !== -1) remaining.splice(match, 1);
  }
  const truePositives = result.holds.length - remaining.length;
  await test.info().attach('development recognition counts and latency', {
    body: JSON.stringify({ labels: result.holds.length, predictions: candidates.length, truePositives,
      misses: remaining, coldMs: result.coldMs, warmMs: result.warmMs }),
    contentType: 'application/json',
  });
  expect(truePositives / result.holds.length, 'development recall').toBeGreaterThanOrEqual(0.8);
  expect(truePositives / candidates.length, 'development precision').toBeGreaterThanOrEqual(0.8);
  expect(result.warm).toEqual(result.output);
  expect(result.progress.map(({ sourceId, editRevision, phase }) => [sourceId, editRevision, phase])).toEqual([
    ['dev-wall', 4, 'decoding'], ['dev-wall', 4, 'recognizing'],
  ]);
  expect(new Set(result.progress.map(({ jobId }) => jobId)).size).toBe(1);
});

test('recognizes rotated and mirrored JPEGs in oriented capture coordinates', async ({ page }) => {
  const results = await page.evaluate(async () => {
    const { createProcessingClient } = await import('/processing/client.js');
    const client = createProcessingClient();
    try {
      const output = [];
      for (const [orientation, scale] of [[6, 1], [2, 1], [6, 10]]) {
        const canvas = new OffscreenCanvas(240 * scale, 160 * scale);
        const image = canvas.getContext('2d');
        image.scale(scale, scale);
        image.fillStyle = '#aca298';
        image.fillRect(0, 0, 240, 160);
        image.fillStyle = '#2767ed';
        image.fillRect(42, 32, 20, 16);
        const original = await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.95 });
        const exif = Uint8Array.of(0xff, 0xe1, 0, 34, 69, 120, 105, 102, 0, 0,
          0x4d, 0x4d, 0, 42, 0, 0, 0, 8, 0, 1, 1, 18, 0, 3, 0, 0, 0, 1, 0, orientation, 0, 0, 0, 0, 0, 0);
        const blob = new Blob([original.slice(0, 2), exif, original.slice(2)], { type: 'image/jpeg' });
        output.push(await client.recognize({ blob, sourceId: String(orientation), editRevision: 0 }));
      }
      return output;
    } finally {
      client.dispose();
    }
  });
  const expected = [[160, 240, 0.75, 52 / 240], [240, 160, 188 / 240, 0.25], [1600, 2400, 0.75, 52 / 240]];
  for (const [index, [width, height, x, y]] of expected.entries()) {
    const output = results[index];
    expect([output.width, output.height]).toEqual([width, height]);
    expect(output.candidates).toHaveLength(1);
    expect(output.candidates[0].x).toBeCloseTo(x, 1);
    expect(output.candidates[0].y).toBeCloseTo(y, 1);
  }
});

test('uses PNG EXIF orientation for dimensions and working pixels', async ({ page }) => {
  const output = await page.evaluate(async () => {
    const { decodePhoto } = await import('/processing/photo.js');
    const canvas = new OffscreenCanvas(120, 80);
    const drawing = canvas.getContext('2d');
    drawing.fillStyle = '#fff';
    drawing.fillRect(0, 0, 120, 80);
    drawing.fillStyle = '#00f';
    drawing.fillRect(20, 15, 10, 10);
    const original = await canvas.convertToBlob({ type: 'image/png' });
    // A PNG eXIf chunk with TIFF orientation 6 and its CRC, inserted after IHDR.
    const exif = Uint8Array.of(0, 0, 0, 26, 101, 88, 73, 102, 0x4d, 0x4d, 0, 42, 0, 0, 0, 8,
      0, 1, 1, 18, 0, 3, 0, 0, 0, 1, 0, 6, 0, 0, 0, 0, 0, 0, 214, 103, 75, 105);
    const blob = new Blob([original.slice(0, 33), exif, original.slice(33)], { type: 'image/png' });
    const { bitmap, width, height } = await decodePhoto(blob);
    const oriented = new OffscreenCanvas(80, 120).getContext('2d');
    try {
      oriented.drawImage(bitmap, 0, 0);
      const pixel = [...oriented.getImageData(60, 25, 1, 1).data];
      return { width, height, bitmapWidth: bitmap.width, bitmapHeight: bitmap.height, pixel };
    } finally {
      bitmap.close();
    }
  });
  expect(output).toEqual({ width: 80, height: 120, bitmapWidth: 80, bitmapHeight: 120, pixel: [0, 0, 255, 255] });
});

test('finds visible holds in a real wall photo using local processing', async ({ page, context }) => {
  const session = await context.newCDPSession(page);
  await session.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const requests = [];
  context.on('request', (request) => requests.push({ url: request.url(), method: request.method() }));
  const result = await page.evaluate(async () => {
    const { createProcessingClient } = await import('/processing/client.js');
    const blob = await fetch('/fixtures/wall-overview.jpg').then((response) => response.blob());
    const client = createProcessingClient();
    try {
      const start = performance.now();
      const output = await client.recognize({ blob, sourceId: 'seattle-demo', editRevision: 0 });
      const coldMs = performance.now() - start;
      const warmStart = performance.now();
      await client.recognize({ blob, sourceId: 'seattle-demo', editRevision: 0 });
      const warmMs = performance.now() - warmStart;
      const crops = [];
      for (const side of ['left', 'right']) {
        const crop = await fetch(`/fixtures/wall-${side}.jpg`).then((response) => response.blob());
        const recognized = await client.recognize({ blob: crop, sourceId: side, editRevision: 0 });
        crops.push({ side, width: recognized.width, height: recognized.height, proposals: recognized.candidates.length });
      }
      return { output, crops, coldMs, warmMs };
    } finally {
      client.dispose();
    }
  });
  const { width, height, candidates } = result.output;
  expect([width, height]).toEqual([1920, 1280]);
  const visibleExamples = [
    [789, 283, 45, 'large yellow hold'], [835, 381, 23, 'small yellow hold'],
    [1525, 778, 28, 'blue hold'], [1744, 566, 50, 'large red hold'],
  ];
  const matches = visibleExamples.map(([x, y, radius, example]) => ({ example, matched: candidates.some((candidate) =>
    Math.hypot(candidate.x * width - x, candidate.y * height - y) <= radius) }));
  const floorProposals = candidates.filter(({ y }) => y * height > 1120).length;
  await test.info().attach('real development photo observations', {
    body: JSON.stringify({ proposals: candidates.length, floorProposals, matches, crops: result.crops,
      coldMs: result.coldMs, warmMs: result.warmMs, requests }),
    contentType: 'application/json',
  });
  expect(matches.every(({ matched }) => matched)).toBe(true);
  expect(candidates.length).toBeLessThanOrEqual(120);
  expect(floorProposals).toBe(0);
  const staticPaths = ['/processing/client.js', '/processing/worker.js', '/processing/photo.js',
    '/detection/holds.js', '/fixtures/wall-overview.jpg', '/fixtures/wall-left.jpg', '/fixtures/wall-right.jpg'];
  expect(requests.length).toBeGreaterThanOrEqual(2);
  for (const request of requests) {
    expect(request.method).toBe('GET');
    const url = new URL(request.url);
    expect(url.origin).toBe(new URL(page.url()).origin);
    expect(url.search).toBe('');
    expect(staticPaths).toContain(url.pathname);
  }

});

test('reports a detector failure with usable dimensions and validates both photos before loading stitch', async ({ page, context }) => {
  await context.route('**/detection/holds.js', (route) => route.fulfill({
    contentType: 'application/javascript', body: "export function detectHolds() { throw new Error('Test failure'); }",
  }));
  const stitchRequests = [];
  context.on('request', (request) => {
    if (new URL(request.url()).pathname === '/stitching/stitch.js') stitchRequests.push(request.url());
  });
  const output = await page.evaluate(async () => {
    const { createProcessingClient } = await import('/processing/client.js');
    const canvas = new OffscreenCanvas(40, 60);
    canvas.getContext('2d');
    const blob = await canvas.convertToBlob({ type: 'image/png' });
    const client = createProcessingClient();
    const results = {};
    try {
      await client.recognize({ blob, sourceId: 'photo', editRevision: 0 }).catch(({ code, width, height }) => {
        results.recognition = { code, width, height };
      });
      await client.stitch({ sources: [{ id: 'first', blob, holds: [] }, { id: 'damaged', blob: new Blob(), holds: [] }],
        viewRevision: 1 }).catch(({ code }) => { results.stitch = code; });
      return results;
    } finally {
      client.dispose();
    }
  });
  expect(output).toEqual({ recognition: { code: 'recognition-failed', width: 40, height: 60 }, stitch: 'invalid-photo' });
  expect(stitchRequests).toEqual([]);
});

test('rejects oversized or damaged headers before decoding and limits working pixels', async ({ page }) => {
  const output = await page.evaluate(async () => {
    const { readPhotoHeader, decodePhoto } = await import('/processing/photo.js');
    const png = Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82,
      0, 0, 20, 0, 0, 0, 20, 0, 8, 2, 0, 0, 0, 0, 0, 0, 0);
    const jpeg = Uint8Array.of(255, 216, 255, 192, 0, 17, 8, 20, 0, 20, 0, 3, 1, 17, 0, 2, 17, 0, 3, 17, 0);
    const badHeaders = await Promise.all([
      new Blob(['not a photo'], { type: 'image/png' }),
      new Blob([png], { type: 'image/png' }),
      new Blob([jpeg], { type: 'image/jpeg' }),
      new Blob([new Uint8Array(12_000_001)]),
      new Blob([Uint8Array.of(255, 216, 255, 225, 0, 255, 0)]),
    ].map((blob) => readPhotoHeader(blob).then(() => null, ({ code, message }) => ({ code, message }))));
    const blank = new OffscreenCanvas(2800, 1000);
    blank.getContext('2d');
    const blob = await blank.convertToBlob({ type: 'image/png' });
    const { bitmap, width, height } = await decodePhoto(blob);
    const sizes = [width, height, bitmap.width, bitmap.height];
    bitmap.close();
    const badDecode = await decodePhoto(new Blob([await blob.slice(0, 33).arrayBuffer()]))
      .then(() => null, ({ code }) => code);
    return { badHeaders, badDecode, sizes };
  });

  expect(output.badHeaders.map(({ code }) => code)).toEqual(Array(5).fill('invalid-photo'));
  expect(output.badHeaders.map(({ message }) => message)).toEqual([
    expect.stringMatching(/JPEG or PNG/), expect.stringMatching(/16 megapixels/),
    expect.stringMatching(/16 megapixels/), expect.stringMatching(/12 MB/), expect.stringMatching(/header/),
  ]);
  expect(output.badDecode).toBe('invalid-photo');
  expect(output.sizes).toEqual([2800, 1000, 2048, 731]);
});

test('bounds worker jobs, ignores cancelled results, and returns empty recognition for a valid blank photo', async ({ page }) => {
  const output = await page.evaluate(async () => {
    const { createProcessingClient } = await import('/processing/client.js');
    const canvas = new OffscreenCanvas(200, 150);
    const image = canvas.getContext('2d');
    image.fillStyle = '#84978c';
    image.fillRect(0, 0, 200, 150);
    const blob = await canvas.convertToBlob({ type: 'image/png' });
    const client = createProcessingClient();
    const progress = [];
    try {
      const jobs = Array.from({ length: 6 }, (_, index) => client.recognize({ blob,
        sourceId: String(index), editRevision: index,
        onProgress: ({ sourceId, phase }) => progress.push([sourceId, phase]),
      }).then((result) => result, ({ name, code }) => ({ name, code })));
      client.cancelRecognition('0');
      client.cancelRecognition('1');
      return { results: await Promise.all(jobs), progress };
    } finally {
      client.dispose();
    }
  });
  expect(output.results).toEqual([
    { name: 'AbortError', code: 20 }, { name: 'AbortError', code: 20 }, { width: 200, height: 150, candidates: [] },
    ...Array(3).fill({ name: 'Error', code: 'processing-busy' }),
  ]);
  expect(output.progress).toEqual([['2', 'decoding'], ['2', 'recognizing']]);
});
