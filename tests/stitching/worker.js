self.onmessage = async ({ data: scenario }) => {
  try {
    const { stitchPair } = await import('/stitching/stitch.js');
    const sources = scenario.startsWith('real') ? await realSources(scenario) : await syntheticSources(scenario);
    self.postMessage(await stitchPair(sources));
  } catch (error) {
    self.postMessage({ error: String(error) });
  }
};

async function realSources(scenario) {
  const right = scenario === 'real' ? 'wall-right.jpg' : 'wall-other.jpg';
  return Promise.all([['left', 'wall-left.jpg'], ['right', right]].map(async ([id, filename]) => {
    const response = await fetch(`/fixtures/${filename}`);
    if (!response.ok) throw new Error(`Missing fixture ${filename}`);
    return { id, blob: await response.blob(), holds: [] };
  }));
}

async function syntheticSources(scenario) {
  const surface = makeSurface(1019);
  const left = crop(surface, 0, 0);
  const right = crop(scenario === 'translated' ? surface : makeSurface(5239), 231, 13);
  if (scenario === 'partial') {
    right.getContext('2d').drawImage(surface, 231, 13, 169, 85, 0, 0, 169, 85);
  }
  return Promise.all([
    { id: 'left', canvas: left, holds: [hold(69, 100), hold(260, 134), hold(277, 134), hold(330, 192)] },
    { id: 'right', canvas: right, holds: [hold(29, 121), hold(98, 179), hold(100, 179), hold(341, 219)] },
  ].map(async ({ id, canvas, holds }) => ({ id, blob: await canvas.convertToBlob(), holds })));
}

function hold(x, y) {
  return { x: x / 400, y: y / 300, width: 10 / 400, height: 10 / 300, score: 0.8 };
}

function makeSurface(seed) {
  const canvas = new OffscreenCanvas(631, 313);
  const context = canvas.getContext('2d');
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  context.fillStyle = '#9b8276';
  context.fillRect(0, 0, canvas.width, canvas.height);
  for (let i = 0; i < 2800; i += 1) {
    context.fillStyle = `hsl(${random() * 360} 45% ${15 + random() * 70}%)`;
    context.fillRect(random() * canvas.width, random() * canvas.height, 4 + random() * 28, 4 + random() * 28);
  }
  return canvas;
}

function crop(surface, x, y) {
  const canvas = new OffscreenCanvas(400, 300);
  canvas.getContext('2d').drawImage(surface, x, y, 400, 300, 0, 0, 400, 300);
  return canvas;
}
