const maxProposals = 250;
const brightContrast = 5;
const darkContrast = 6;

function localContrastMask(pixels, width, height) {
  const mask = new Uint8Array(width * height);
  const radius = Math.max(9, Math.round(Math.min(width, height) * 0.055));
  const columns = new Int32Array(3 * width);

  // Slide one neighborhood across the image. Column sums make the work linear in pixel count.
  for (let y = 0; y < Math.min(radius, height); y += 1) {
    for (let channel = 0; channel < columns.length; channel += 3) {
      const pixel = y * width * 4 + (channel / 3) * 4;
      columns[channel] += pixels[pixel];
      columns[channel + 1] += pixels[pixel + 1];
      columns[channel + 2] += pixels[pixel + 2];
    }
  }

  for (let y = 0; y < height; y += 1) {
    const entering = y + radius;
    const leaving = y - radius - 1;
    const rows = Math.min(height - 1, entering) - Math.max(0, leaving + 1) + 1;
    let red = 0;
    let green = 0;
    let blue = 0;
    for (let x = 0; x < width; x += 1) {
      const channel = x * 3;
      if (entering < height) {
        const pixel = (entering * width + x) * 4;
        columns[channel] += pixels[pixel];
        columns[channel + 1] += pixels[pixel + 1];
        columns[channel + 2] += pixels[pixel + 2];
      }
      if (leaving >= 0) {
        const pixel = (leaving * width + x) * 4;
        columns[channel] -= pixels[pixel];
        columns[channel + 1] -= pixels[pixel + 1];
        columns[channel + 2] -= pixels[pixel + 2];
      }
      if (x < radius) {
        red += columns[channel];
        green += columns[channel + 1];
        blue += columns[channel + 2];
      }
    }

    for (let x = 0; x < width; x += 1) {
      const right = x + radius;
      const left = x - radius - 1;
      const pixelCount = rows * (Math.min(width - 1, right) - Math.max(0, left + 1) + 1);
      if (right < width) {
        red += columns[right * 3];
        green += columns[right * 3 + 1];
        blue += columns[right * 3 + 2];
      }
      if (left >= 0) {
        red -= columns[left * 3];
        green -= columns[left * 3 + 1];
        blue -= columns[left * 3 + 2];
      }

      const index = y * width + x;
      const pixel = index * 4;
      if (pixels[pixel + 3] < 128) continue;
      const r = pixels[pixel];
      const g = pixels[pixel + 1];
      const b = pixels[pixel + 2];
      const dr = r - red / pixelCount;
      const dg = g - green / pixelCount;
      const db = b - blue / pixelCount;
      // Normalize brightness before comparing colors so shadows of the wall paint stay neutral.
      const brightnessScale = (r + g + b) / Math.max(1, red + green + blue);
      const colorRed = r - red * brightnessScale;
      const colorGreen = g - green * brightnessScale;
      const colorBlue = b - blue * brightnessScale;
      const chroma = Math.max(colorRed, colorGreen, colorBlue) - Math.min(colorRed, colorGreen, colorBlue);
      if (chroma > 50 && Math.max(r, g, b) - Math.min(r, g, b) > 44) {
        // Use the strongest chromatic direction so differently colored neighbors stay separate.
        const warm = colorRed - colorBlue;
        const greenMagenta = colorGreen - (colorRed + colorBlue) / 2;
        mask[index] = Math.abs(warm) > Math.abs(greenMagenta) * 1.5
          ? (warm > 0 ? 1 : 2)
          : (greenMagenta > 0 ? 3 : 4);
      } else {
        const lightness = 0.21 * dr + 0.72 * dg + 0.07 * db;
        if (lightness > 43) mask[index] = brightContrast;
        if (lightness < -48) mask[index] = darkContrast;
      }
    }
  }
  return mask;
}

function connectedProposals(mask, width, height) {
  const proposals = [];
  const stack = new Uint32Array(mask.length);
  const minimumColorArea = Math.max(12, Math.round(mask.length * 0.00004));
  const minimumNeutralArea = Math.max(16, Math.round(mask.length * 0.00007));
  const minimumSide = Math.max(3, Math.round(Math.min(width, height) * 0.003));
  const maximumSide = Math.max(20, Math.min(width, height) * 0.44);

  for (let index = 0; index < mask.length; index += 1) {
    const color = mask[index];
    if (!color) continue;
    let head = 0;
    let tail = 1;
    stack[0] = index;
    mask[index] = 0;
    let minX = width;
    let minY = height;
    let maxX = 0;
    let maxY = 0;
    while (head < tail) {
      const current = stack[head++];
      const x = current % width;
      const y = (current - x) / width;
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);

      if (x > 0 && mask[current - 1] === color) {
        stack[tail++] = current - 1;
        mask[current - 1] = 0;
      }
      if (x + 1 < width && mask[current + 1] === color) {
        stack[tail++] = current + 1;
        mask[current + 1] = 0;
      }
      if (y > 0 && mask[current - width] === color) {
        stack[tail++] = current - width;
        mask[current - width] = 0;
      }
      if (y + 1 < height && mask[current + width] === color) {
        stack[tail++] = current + width;
        mask[current + width] = 0;
      }
    }

    const boxWidth = maxX - minX + 1;
    const boxHeight = maxY - minY + 1;
    const shortSide = Math.min(boxWidth, boxHeight);
    const longSide = Math.max(boxWidth, boxHeight);
    const density = tail / (boxWidth * boxHeight);
    const colorful = color < brightContrast;
    const minimumArea = colorful ? minimumColorArea : minimumNeutralArea;
    const clipped = minX === 0 || minY === 0 || maxX === width - 1 || maxY === height - 1;
    if (tail < minimumArea || shortSide < minimumSide || longSide > maximumSide ||
        longSide / shortSide > 6 || density < (colorful ? 0.32 : 0.45) || clipped) continue;

    // Score describes component shape and support. It is used to rank suggestions for editing.
    proposals.push({
      x: (minX + boxWidth / 2) / width,
      y: (minY + boxHeight / 2) / height,
      width: boxWidth / width,
      height: boxHeight / height,
      score: 0.35 + density * 0.38 + Math.min(1, tail / (minimumArea * 12)) * 0.15 + (colorful ? 0.12 : 0.04),
    });
  }
  proposals.sort((a, b) => b.score - a.score);
  return proposals;
}

function overlapping(a, b) {
  const dx = Math.abs(a.x - b.x);
  const dy = Math.abs(a.y - b.y);
  const width = Math.min(a.width, b.width, (a.width + b.width) / 2 - dx);
  const height = Math.min(a.height, b.height, (a.height + b.height) / 2 - dy);
  if (width <= 0 || height <= 0) return false;

  const area = width * height;
  const union = a.width * a.height + b.width * b.height - area;
  const centered = dx < Math.min(a.width, b.width) * 0.4 && dy < Math.min(a.height, b.height) * 0.4;
  return area / union > 0.42 || centered;
}

export function detectHolds(bitmap) {
  const { width, height } = bitmap;
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.drawImage(bitmap, 0, 0);
  const { data } = context.getImageData(0, 0, width, height);
  canvas.width = 1;
  canvas.height = 1;
  const proposals = connectedProposals(localContrastMask(data, width, height), width, height);
  const distinct = [];
  for (const proposal of proposals) {
    if (!distinct.some((accepted) => overlapping(accepted, proposal))) distinct.push(proposal);
    if (distinct.length === maxProposals) break;
  }
  return distinct;
}
