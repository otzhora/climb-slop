export function fitImage(viewport, image) {
  const scale = Math.min(viewport.width / image.width, viewport.height / image.height);
  return {
    width: image.width * scale,
    height: image.height * scale,
    centerX: viewport.width / 2,
    centerY: viewport.height / 2,
  };
}

export function screenPoint(point, fit, camera) {
  return {
    x: fit.centerX + camera.x + (point.x - 0.5) * fit.width * camera.scale,
    y: fit.centerY + camera.y + (point.y - 0.5) * fit.height * camera.scale,
  };
}

export function imagePoint(point, fit, camera) {
  return {
    x: 0.5 + (point.x - fit.centerX - camera.x) / (fit.width * camera.scale),
    y: 0.5 + (point.y - fit.centerY - camera.y) / (fit.height * camera.scale),
  };
}

export function zoomAt(fit, camera, anchor, scale) {
  const point = imagePoint(anchor, fit, camera);
  const projected = screenPoint(point, fit, { ...camera, scale });
  return { scale, x: camera.x + anchor.x - projected.x, y: camera.y + anchor.y - projected.y };
}

export function constrainCamera(fit, camera) {
  const maxX = Math.max(0, fit.width * camera.scale / 2 - fit.centerX);
  const maxY = Math.max(0, fit.height * camera.scale / 2 - fit.centerY);
  return {
    ...camera,
    x: Math.max(-maxX, Math.min(maxX, camera.x)),
    y: Math.max(-maxY, Math.min(maxY, camera.y)),
  };
}

export function clampPoint(point) {
  return { x: Math.max(0, Math.min(1, point.x)), y: Math.max(0, Math.min(1, point.y)) };
}
