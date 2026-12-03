import { clampPoint, constrainCamera, fitImage, imagePoint, screenPoint, zoomAt } from './geometry.js';

const MIN_ZOOM = 1;
const MAX_ZOOM = 5;
const HOLD_HIT_SIZE = 32;
const HOME_CAMERA = { scale: MIN_ZOOM, x: 0, y: 0 };

function midpoint(a, b) {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

export function createStage({ stage, layer, photo, marks, zoomIn, zoomOut, zoomFit, zoomLevel }, actions) {
  let view;
  let fit;
  let mode = 'explore';
  let selected = [];
  let movingId;
  let gesture;
  let suppressClick = false;
  const pointers = new Map();
  const buttons = new Map();

  function stagePoint(event) {
    const area = stage.getBoundingClientRect();
    return { x: event.clientX - area.left, y: event.clientY - area.top };
  }

  function position(button, point) {
    button.style.left = `${point.x * 100}%`;
    button.style.top = `${point.y * 100}%`;
  }

  function nearbyHold(point) {
    let nearest;
    let distance = HOLD_HIT_SIZE / 2;
    for (const hold of view.holds) {
      const center = screenPoint(hold, fit, view.camera);
      const nextDistance = Math.hypot(center.x - point.x, center.y - point.y);
      if (nextDistance >= distance) continue;
      nearest = hold.id;
      distance = nextDistance;
    }
    return nearest;
  }

  function draw() {
    if (!fit) return;
    const { x, y, scale } = view.camera;
    layer.style.width = `${fit.width}px`;
    layer.style.height = `${fit.height}px`;
    layer.style.transform = `translate(-50%, -50%) translate(${x}px, ${y}px) scale(${scale})`;
    layer.style.setProperty('--hit-size', `${HOLD_HIT_SIZE / scale}px`);
    layer.style.setProperty('--dot-size', `${13 / scale}px`);
    layer.style.setProperty('--dot-border', `${2 / scale}px`);
    layer.style.setProperty('--dot-shadow', `${1 / scale}px`);
    layer.style.setProperty('--active-outline', `${3.5 / scale}px`);
    zoomLevel.value = `${Math.round(scale * 100)}%`;
    zoomIn.disabled = scale >= MAX_ZOOM;
    zoomOut.disabled = scale <= MIN_ZOOM;
  }

  function renderHolds() {
    if (!view) return;
    const visibleIds = new Set(view.holds.map(hold => hold.id));
    for (const [id, button] of buttons) {
      if (visibleIds.has(id)) continue;
      button.remove();
      buttons.delete(id);
    }
    view.holds.forEach((hold, index) => {
      let button = buttons.get(hold.id);
      if (!button) {
        button = document.createElement('button');
        button.type = 'button';
        button.className = 'hold';
        button.dataset.holdId = hold.id;
        buttons.set(hold.id, button);
        marks.append(button);
      }
      button.setAttribute('aria-label', `Hold ${index + 1}`);
      button.setAttribute('aria-pressed', String(selected.includes(hold.id)));
      button.dataset.moving = String(movingId === hold.id);
      position(button, hold);
    });
  }

  function resize(preserveCenter = true) {
    if (!view || !stage.clientWidth || !stage.clientHeight) return;
    const priorCenter = preserveCenter && fit && imagePoint({ x: fit.centerX, y: fit.centerY }, fit, view.camera);
    fit = fitImage({ width: stage.clientWidth, height: stage.clientHeight }, view);
    if (priorCenter) {
      const { scale } = view.camera;
      const projected = screenPoint(priorCenter, fit, { scale, x: 0, y: 0 });
      view.camera = { scale, x: fit.centerX - projected.x, y: fit.centerY - projected.y };
    }
    setCamera(view.camera);
  }

  function setCamera(camera) {
    if (!fit) return;
    view.camera = constrainCamera(fit, camera);
    draw();
  }

  function pan(dx, dy) {
    if (!view) return;
    setCamera({ ...view.camera, x: view.camera.x + dx, y: view.camera.y + dy });
  }

  function zoom(factor, anchor) {
    if (!fit) return;
    const scale = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, view.camera.scale * factor));
    const center = anchor ?? { x: fit.centerX, y: fit.centerY };
    setCamera(zoomAt(fit, view.camera, center, scale));
  }

  function updatePosition(point) {
    const mapped = imagePoint(point, fit, view.camera);
    if (mapped.x < 0 || mapped.x > 1 || mapped.y < 0 || mapped.y > 1) return;
    if (mode === 'add') actions.add(mapped);
    if (mode === 'move' && movingId) {
      const id = movingId;
      movingId = undefined;
      actions.move(id, mapped);
      renderHolds();
    }
  }

  stage.addEventListener('pointerdown', event => {
    if (!fit || event.button !== 0) return;
    const point = stagePoint(event);
    pointers.set(event.pointerId, point);
    if (pointers.size === 1) {
      suppressClick = false;
      gesture = { start: point, holdId: mode === 'move' ? nearbyHold(point) : undefined };
    }
  });

  stage.addEventListener('pointermove', event => {
    const last = pointers.get(event.pointerId);
    if (!last || !gesture) return;
    const next = stagePoint(event);
    const partner = [...pointers].find(([id]) => id !== event.pointerId)?.[1];
    pointers.set(event.pointerId, next);
    if (partner) {
      const lastMidpoint = midpoint(partner, last);
      const nextMidpoint = midpoint(partner, next);
      const previousDistance = Math.hypot(partner.x - last.x, partner.y - last.y);
      const currentDistance = Math.hypot(partner.x - next.x, partner.y - next.y);
      if (previousDistance > 0) zoom(currentDistance / previousDistance, lastMidpoint);
      pan(nextMidpoint.x - lastMidpoint.x, nextMidpoint.y - lastMidpoint.y);
      if (gesture.holdId) renderHolds();
      gesture.holdId = undefined;
      gesture.drag = true;
      stage.setPointerCapture(event.pointerId);
      return;
    }
    if (!gesture.drag && Math.hypot(next.x - gesture.start.x, next.y - gesture.start.y) < 5) return;
    if (!gesture.drag) stage.setPointerCapture(event.pointerId);
    const delta = gesture.drag ? last : gesture.start;
    gesture.drag = true;
    if (mode === 'move' && gesture.holdId) {
      const point = clampPoint(imagePoint(next, fit, view.camera));
      position(buttons.get(gesture.holdId), point);
    } else {
      pan(next.x - delta.x, next.y - delta.y);
    }
  });

  function finishGesture(event) {
    if (!pointers.delete(event.pointerId) || !gesture || pointers.size > 0) return;
    const { drag, holdId } = gesture;
    suppressClick = Boolean(drag);
    gesture = undefined;
    if (event.type === 'pointerup' && drag && mode === 'move' && holdId) {
      movingId = undefined;
      actions.move(holdId, clampPoint(imagePoint(stagePoint(event), fit, view.camera)));
    }
    if (holdId && drag) renderHolds();
  }

  stage.addEventListener('pointerup', finishGesture);
  stage.addEventListener('pointercancel', finishGesture);
  stage.addEventListener('pointerleave', event => {
    if (!stage.hasPointerCapture(event.pointerId)) finishGesture(event);
  });

  stage.addEventListener('click', event => {
    if (!fit || (event.detail && suppressClick)) return;
    const point = stagePoint(event);
    if (mode === 'add') {
      if (event.detail) updatePosition(point);
      return;
    }
    if (mode === 'move' && movingId && event.detail) {
      const movingHold = view.holds.find(hold => hold.id === movingId);
      const center = screenPoint(movingHold, fit, view.camera);
      if (Math.hypot(center.x - point.x, center.y - point.y) > 5) {
        updatePosition(point);
        return;
      }
    }
    const holdId = event.detail ? nearbyHold(point) : event.target.closest('[data-hold-id]')?.dataset.holdId;
    if (!holdId) {
      if (event.detail) updatePosition(point);
      return;
    }
    if (mode === 'move') {
      movingId = movingId === holdId ? undefined : holdId;
      renderHolds();
    }
    if (mode === 'remove') {
      actions.remove(holdId);
      if (!event.detail) stage.focus({ preventScroll: true });
    }
    if (mode === 'problem') actions.toggle(holdId);
  });

  stage.addEventListener('wheel', event => {
    event.preventDefault();
    zoom(event.deltaY < 0 ? 1.13 : 1 / 1.13, stagePoint(event));
  }, { passive: false });

  const arrows = { ArrowLeft: [-1, 0], ArrowUp: [0, -1], ArrowRight: [1, 0], ArrowDown: [0, 1] };
  stage.addEventListener('keydown', event => {
    if (!fit) return;
    const direction = arrows[event.key];
    if (direction) {
      event.preventDefault();
      const [dx, dy] = direction;
      const id = event.target.dataset.holdId;
      if (mode === 'move' && id) {
        const hold = view.holds.find(candidate => candidate.id === id);
        const step = event.shiftKey ? 0.02 : 0.004;
        actions.move(id, clampPoint({ x: hold.x + dx * step, y: hold.y + dy * step }));
      } else {
        pan(-dx * 40, -dy * 40);
      }
    }
    if (event.key === '+' || event.key === '=') zoom(1.3);
    if (event.key === '-') zoom(1 / 1.3);
    if (event.key === '0') setCamera(HOME_CAMERA);
    if (event.key === 'Enter' && event.target === stage) updatePosition({ x: fit.centerX, y: fit.centerY });
  });

  zoomIn.addEventListener('click', () => zoom(1.3));
  zoomOut.addEventListener('click', () => zoom(1 / 1.3));
  zoomFit.addEventListener('click', () => setCamera(HOME_CAMERA));
  new ResizeObserver(() => resize()).observe(stage);

  return {
    show(nextView, nextMode, selectedIds) {
      if (view !== nextView) {
        pointers.clear();
        gesture = undefined;
        movingId = undefined;
        view = nextView;
        photo.src = view.src;
        photo.alt = view.name;
        stage.dataset.viewId = view.id;
        resize(false);
      }
      if (mode !== nextMode) movingId = undefined;
      mode = nextMode;
      selected = selectedIds;
      stage.dataset.mode = mode;
      renderHolds();
    },
  };
}
