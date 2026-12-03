export function stitchHolds(sources, bitmaps, offsets, overlap, geometry) {
  const [left, right] = sources.map((source, index) => projectHolds(source.holds, bitmaps[index], offsets[index]));
  const leftMatches = left.map(hold => matchingIndices(hold, right, overlap));
  const rightMatches = right.map(hold => matchingIndices(hold, left, overlap));
  const merged = new Set();
  const combined = left.map((hold, index) => {
    const [match] = leftMatches[index];
    if (leftMatches[index].length !== 1 || rightMatches[match].length !== 1 || rightMatches[match][0] !== index) return hold;
    merged.add(match);
    return averageHolds(hold, right[match]);
  });
  combined.push(...right.filter((_, index) => !merged.has(index)));
  return combined.map(hold => normalize(hold, geometry));
}

function projectHolds(holds, bitmap, offset) {
  return (holds ?? []).flatMap(({ x, y, width, height, score }) => {
    if (![x, y, width, height].every(Number.isFinite) || x < 0 || x > 1 || y < 0 || y > 1 || width <= 0 || height <= 0) return [];
    const left = offset.x + Math.max(0, x - width / 2) * bitmap.width;
    const right = offset.x + Math.min(1, x + width / 2) * bitmap.width;
    const top = offset.y + Math.max(0, y - height / 2) * bitmap.height;
    const bottom = offset.y + Math.min(1, y + height / 2) * bitmap.height;
    return [{
      x: (left + right) / 2,
      y: (top + bottom) / 2,
      width: right - left,
      height: bottom - top,
      score: Number.isFinite(score) ? Math.max(0, Math.min(1, score)) : 0,
    }];
  });
}

function matchingIndices(hold, candidates, overlap) {
  if (!inside(hold, overlap)) return [];
  return candidates.flatMap((candidate, index) => inside(candidate, overlap) && matches(hold, candidate) ? [index] : []);
}

function inside(hold, bounds) {
  return hold.x >= bounds.left && hold.x <= bounds.right && hold.y >= bounds.top && hold.y <= bounds.bottom;
}

function matches(first, second) {
  const width = Math.min(first.width, second.width);
  const height = Math.min(first.height, second.height);
  if (Math.max(first.width, second.width) > width * 1.7 || Math.max(first.height, second.height) > height * 1.7) return false;
  const dx = (first.x - second.x) / width;
  const dy = (first.y - second.y) / height;
  return Math.hypot(dx, dy) <= 0.30;
}

function averageHolds(first, second) {
  return {
    x: (first.x + second.x) / 2,
    y: (first.y + second.y) / 2,
    width: (first.width + second.width) / 2,
    height: (first.height + second.height) / 2,
    score: Math.max(first.score, second.score),
  };
}

function normalize(hold, { width, height, scale, left, top }) {
  return {
    x: (hold.x - left) * scale / width,
    y: (hold.y - top) * scale / height,
    width: hold.width * scale / width,
    height: hold.height * scale / height,
    score: hold.score,
  };
}
