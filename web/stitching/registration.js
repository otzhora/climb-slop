const PYRAMID_EDGES = [112, 256, 512];
const MIN_HORIZONTAL_OVERLAP = 0.24;
const MIN_VERTICAL_OVERLAP = 0.64;
const MAX_CANDIDATES = 12;
const MIN_VARIANCE = 25;

export function registerTranslation(leftBitmap, rightBitmap) {
  // The two crops share pixel scale and orientation. Search for integer translations from
  // a small shared-resolution image, then check the fit across the seam at working resolution.
  const edge = Math.max(leftBitmap.width, leftBitmap.height, rightBitmap.width, rightBitmap.height);
  const scales = [...PYRAMID_EDGES.filter(size => size < edge).map(size => size / edge), 1];
  const canvas = new OffscreenCanvas(1, 1);
  const context = canvas.getContext('2d', { willReadFrequently: true });
  try {
    let scale = scales[0];
    let left = luminance(leftBitmap, scale, canvas, context);
    let right = luminance(rightBitmap, scale, canvas, context);
    let bounds = searchBounds(left, right);
    let candidates = searchCoarse(left, right, bounds);
    if (!candidates.length) return null;

    for (const nextScale of scales.slice(1)) {
      const ratio = nextScale / scale;
      scale = nextScale;
      left = luminance(leftBitmap, scale, canvas, context);
      right = luminance(rightBitmap, scale, canvas, context);
      bounds = searchBounds(left, right);
      candidates = refine(left, right, bounds, candidates, ratio);
      if (!candidates.length) return null;
    }

    const [best, ...alternatives] = candidates;
    const distinct = Math.max(5, Math.round(edge * 0.025));
    const rival = alternatives.find(({ dx, dy }) => Math.hypot(dx - best.dx, dy - best.dy) >= distinct);
    const overlap = overlapBounds(left, right, best.dx, best.dy);
    if (best.score < 0.86 || (rival && best.score - rival.score < 0.07)) return null;
    if (!distributedSupport(left, right, overlap, best.dx, best.dy)) return null;
    return { dx: best.dx, dy: best.dy, overlap };
  } finally {
    canvas.width = 1;
    canvas.height = 1;
  }
}

function luminance(bitmap, scale, canvas, context) {
  const width = Math.max(1, Math.floor(bitmap.width * scale));
  const height = Math.max(1, Math.floor(bitmap.height * scale));
  canvas.width = width;
  canvas.height = height;
  context.imageSmoothingQuality = 'high';
  context.drawImage(bitmap, 0, 0, bitmap.width * scale, bitmap.height * scale);
  const { data } = context.getImageData(0, 0, width, height);
  const pixels = new Uint8Array(width * height);
  for (let i = 0, rgba = 0; i < pixels.length; i += 1, rgba += 4) {
    pixels[i] = (54 * data[rgba] + 183 * data[rgba + 1] + 19 * data[rgba + 2]) >> 8;
  }
  return { width, height, pixels };
}

function searchBounds(left, right) {
  const minWidth = Math.max(12, Math.ceil(Math.min(left.width, right.width) * MIN_HORIZONTAL_OVERLAP));
  const minHeight = Math.max(12, Math.ceil(Math.min(left.height, right.height) * MIN_VERTICAL_OVERLAP));
  return {
    maxX: left.width - minWidth,
    minY: minHeight - right.height,
    maxY: left.height - minHeight,
    minWidth,
    minHeight,
  };
}

function overlapBounds(left, right, dx, dy) {
  return {
    left: Math.max(0, dx),
    top: Math.max(0, dy),
    right: Math.min(left.width, dx + right.width),
    bottom: Math.min(left.height, dy + right.height),
  };
}

function searchCoarse(left, right, bounds) {
  const candidates = [];
  for (let dx = 0; dx <= bounds.maxX; dx += 1) {
    for (let dy = bounds.minY; dy <= bounds.maxY; dy += 1) {
      const score = scoreShift(left, right, bounds, dx, dy, 12);
      if (score > 0.24) candidates.push({ dx, dy, score });
    }
  }
  return bestPeaks(candidates, 3);
}

function refine(left, right, bounds, peaks, ratio) {
  const candidates = [];
  const seen = new Set();
  const radius = Math.ceil(ratio + 0.5);
  for (const peak of peaks) {
    const centerX = Math.round(peak.dx * ratio);
    const centerY = Math.round(peak.dy * ratio);
    for (let dx = Math.max(0, centerX - radius); dx <= Math.min(bounds.maxX, centerX + radius); dx += 1) {
      for (let dy = Math.max(bounds.minY, centerY - radius); dy <= Math.min(bounds.maxY, centerY + radius); dy += 1) {
        const key = dx * (bounds.maxY - bounds.minY + 1) + dy - bounds.minY;
        if (seen.has(key)) continue;
        seen.add(key);
        const score = scoreShift(left, right, bounds, dx, dy, 20);
        if (score > 0.24) candidates.push({ dx, dy, score });
      }
    }
  }
  return bestPeaks(candidates, 3);
}

function bestPeaks(candidates, spacing) {
  candidates.sort((first, second) => second.score - first.score);
  const peaks = [];
  for (const candidate of candidates) {
    if (peaks.some(peak => Math.abs(peak.dx - candidate.dx) <= spacing && Math.abs(peak.dy - candidate.dy) <= spacing)) continue;
    peaks.push(candidate);
    if (peaks.length === MAX_CANDIDATES) break;
  }
  return peaks;
}

function scoreShift(left, right, bounds, dx, dy, samples) {
  const overlap = overlapBounds(left, right, dx, dy);
  if (overlap.right - overlap.left < bounds.minWidth || overlap.bottom - overlap.top < bounds.minHeight) return -1;
  return correlation(left, right, overlap, dx, dy, samples);
}

function correlation(left, right, region, dx, dy, samples) {
  const columns = Math.min(samples, region.right - region.left);
  const rows = Math.min(samples, region.bottom - region.top);
  const count = rows * columns;
  if (rows < 3 || columns < 3) return -1;
  const xStep = (region.right - region.left) / columns;
  const yStep = (region.bottom - region.top) / rows;
  let sumA = 0;
  let sumB = 0;
  let sumAA = 0;
  let sumBB = 0;
  let sumAB = 0;
  for (let row = 0; row < rows; row += 1) {
    const y = region.top + Math.floor((row + 0.5) * yStep);
    const leftLine = y * left.width;
    const rightLine = (y - dy) * right.width - dx;
    for (let column = 0; column < columns; column += 1) {
      const x = region.left + Math.floor((column + 0.5) * xStep);
      const a = left.pixels[leftLine + x];
      const b = right.pixels[rightLine + x];
      sumA += a;
      sumB += b;
      sumAA += a * a;
      sumBB += b * b;
      sumAB += a * b;
    }
  }
  const varianceA = sumAA - sumA * sumA / count;
  const varianceB = sumBB - sumB * sumB / count;
  if (Math.min(varianceA, varianceB) < MIN_VARIANCE * count) return -1;
  return (sumAB - sumA * sumB / count) / Math.sqrt(varianceA * varianceB);
}

function distributedSupport(left, right, overlap, dx, dy) {
  const columns = [0, 1, 2, 3].map(cell => overlap.left + Math.floor((overlap.right - overlap.left) * cell / 3));
  const rows = [0, 1, 2, 3].map(cell => overlap.top + Math.floor((overlap.bottom - overlap.top) * cell / 3));
  const supported = rows.slice(0, 3).map((top, row) => columns.slice(0, 3).map((leftEdge, column) => {
    const region = { left: leftEdge, top, right: columns[column + 1], bottom: rows[row + 1] };
    return correlation(left, right, region, dx, dy, 16) >= 0.84;
  }));
  // Reject a high global score when matching detail is concentrated in one part of the seam.
  return supported.flat().filter(Boolean).length >= 7
    && supported.every(row => row.some(Boolean))
    && columns.slice(0, 3).every((_, column) => supported.some(row => row[column]));
}
