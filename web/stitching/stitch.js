import { decodePhoto } from '../processing/photo.js';
import { stitchHolds } from './holds.js';
import { registerTranslation } from './registration.js';

const MAX_OUTPUT_EDGE = 4096;
const MAX_OUTPUT_PIXELS = 6_000_000;

// Source centers and box sizes use oriented normalized coordinates. Transforms are row-major
// matrices from each source's normalized coordinates to composite pixels in source order.
export async function stitchPair(sources) {
  if (sources.length !== 2) return linked('Choose two wall photos to make a panorama.');

  const bitmaps = [];
  try {
    for (const { blob } of sources) {
      const { bitmap } = await decodePhoto(blob);
      bitmaps.push(bitmap);
    }
    const [left, right] = bitmaps;
    const alignment = registerTranslation(left, right);
    if (!alignment) return linked('The photos could not be aligned reliably across the overlap. You can open them as linked panels.');

    const { dx, dy, overlap } = alignment;
    const offsets = [{ x: 0, y: 0 }, { x: dx, y: dy }];
    const geometry = compositeGeometry(left, right, dx, dy);
    const { width, height } = geometry;
    const blob = await compose(left, right, offsets, overlap, geometry);
    const holds = stitchHolds(sources, bitmaps, offsets, overlap, geometry);
    const transforms = sources.map(({ id }, index) => ({
      sourceId: id,
      matrix: toCompositeMatrix(bitmaps[index], offsets[index], geometry),
    }));
    return { kind: 'panorama', blob, width, height, holds, transforms };
  } finally {
    for (const bitmap of bitmaps) bitmap.close();
  }
}

function linked(reason) {
  return { kind: 'linked', reason };
}

function compositeGeometry(leftImage, rightImage, dx, dy) {
  const left = Math.min(0, dx);
  const top = Math.min(0, dy);
  const sourceWidth = Math.max(leftImage.width, dx + rightImage.width) - left;
  const sourceHeight = Math.max(leftImage.height, dy + rightImage.height) - top;
  let scale = Math.min(1, MAX_OUTPUT_EDGE / sourceWidth, MAX_OUTPUT_EDGE / sourceHeight);
  if (Math.ceil(sourceWidth * scale) * Math.ceil(sourceHeight * scale) > MAX_OUTPUT_PIXELS) {
    const areaScale = Math.sqrt(MAX_OUTPUT_PIXELS / (sourceWidth * sourceHeight));
    scale = Math.min(Math.floor(sourceWidth * areaScale) / sourceWidth, Math.floor(sourceHeight * areaScale) / sourceHeight);
  }
  return { left, top, width: Math.ceil(sourceWidth * scale - 1e-9), height: Math.ceil(sourceHeight * scale - 1e-9), scale };
}

function toCompositeMatrix(bitmap, offset, geometry) {
  const { x, y, width, height } = imageRect(bitmap, offset, geometry);
  return [width, 0, x, 0, height, y, 0, 0, 1];
}

function imageRect(bitmap, offset, { left, top, scale }) {
  return {
    x: (offset.x - left) * scale,
    y: (offset.y - top) * scale,
    width: bitmap.width * scale,
    height: bitmap.height * scale,
  };
}

async function compose(left, right, offsets, overlap, geometry) {
  const { width, height, scale } = geometry;
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext('2d', { alpha: false });
  context.imageSmoothingQuality = 'high';
  context.fillStyle = '#181818';
  context.fillRect(0, 0, width, height);
  const first = imageRect(left, offsets[0], geometry);
  const second = imageRect(right, offsets[1], geometry);
  const seam = {
    x: (overlap.left - geometry.left) * scale,
    y: (overlap.top - geometry.top) * scale,
    width: (overlap.right - overlap.left) * scale,
    height: (overlap.bottom - overlap.top) * scale,
  };

  context.drawImage(left, first.x, first.y, first.width, first.height);
  const outsideOverlap = new Path2D();
  outsideOverlap.rect(second.x, second.y, second.width, second.height);
  outsideOverlap.rect(seam.x, seam.y, seam.width, seam.height);
  context.save();
  context.clip(outsideOverlap, 'evenodd');
  context.drawImage(right, second.x, second.y, second.width, second.height);
  context.restore();
  crossfade(context, right, second, seam);

  try {
    return await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.92 });
  } finally {
    canvas.width = 1;
    canvas.height = 1;
  }
}

function crossfade(context, right, second, seam) {
  const x = Math.floor(seam.x);
  const y = Math.floor(seam.y);
  const width = Math.ceil(seam.x + seam.width) - x;
  const height = Math.ceil(seam.y + seam.height) - y;
  const canvas = new OffscreenCanvas(width, height);
  const blend = canvas.getContext('2d');
  blend.imageSmoothingQuality = 'high';
  blend.drawImage(right, second.x - x, second.y - y, second.width, second.height);
  const gradient = blend.createLinearGradient(seam.x - x, 0, seam.x + seam.width - x, 0);
  gradient.addColorStop(0, 'transparent');
  gradient.addColorStop(1, '#000');
  blend.globalCompositeOperation = 'destination-in';
  blend.fillStyle = gradient;
  blend.fillRect(0, 0, width, height);
  context.save();
  context.beginPath();
  context.rect(seam.x, seam.y, seam.width, seam.height);
  context.clip();
  context.drawImage(canvas, x, y);
  context.restore();
  canvas.width = 1;
  canvas.height = 1;
}
