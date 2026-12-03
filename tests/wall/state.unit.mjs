import assert from 'node:assert/strict';
import test from 'node:test';
import { fitImage, imagePoint, screenPoint, zoomAt } from '../../web/wall/geometry.js';
import { inspectPhoto } from '../../web/wall/import.js';
import { createWallState } from '../../web/wall/state.js';

function setup() {
  return createWallState([
    { id: 'main', views: [{ id: 'panorama', holds: [{ id: 'home', x: 0.4, y: 0.6 }] }, { id: 'photo' }] },
    { id: 'side', views: [{ id: 'side-photo' }] },
  ]);
}

test('image coordinates stay fixed through zoom, pan and a tall phone viewport', () => {
  const fit = fitImage({ width: 390, height: 380 }, { width: 1600, height: 1000 });
  const camera = { scale: 1.7, x: -20, y: 33 };
  const hold = { x: 0.68, y: 0.47 };
  const screen = screenPoint(hold, fit, camera);
  const zoomed = zoomAt(fit, camera, screen, 3.3);
  const afterZoom = screenPoint(hold, fit, zoomed);
  const mapped = imagePoint(afterZoom, fit, zoomed);
  assert.ok(Math.abs(mapped.x - hold.x) < 1e-12 && Math.abs(mapped.y - hold.y) < 1e-12);
  assert.ok(Math.abs(screen.x - afterZoom.x) < 1e-12 && Math.abs(screen.y - afterZoom.y) < 1e-12);
});

test('an unsupported or corrupt input never replaces the open view', async () => {
  const state = setup();
  const origin = state.activeView;
  const file = new Blob(['malformed']);
  const invalidHeader = async () => { throw new Error('unsupported'); };
  const invalidDecode = async () => { throw new Error('corrupt'); };
  await assert.rejects(inspectPhoto(file, invalidHeader, invalidDecode), { code: 'invalid-photo' });
  await assert.rejects(inspectPhoto(file, async () => {}, invalidDecode), { code: 'invalid-photo' });
  assert.equal(state.activeView, origin);
  assert.equal(origin.holds[0].id, 'home');
});

test('recognition ignores results after switching wall, switching photo or correcting a hold', () => {
  const state = setup();
  let request = state.capture();
  state.selectWall('side');
  state.selectWall('main');
  assert.equal(state.applyRecognition(request, [{ x: 0.2, y: 0.2 }]), false);

  request = state.capture();
  state.selectView('photo');
  state.selectView('panorama');
  assert.equal(state.applyRecognition(request, [{ x: 0.2, y: 0.2 }]), false);

  request = state.capture();
  state.moveHold('home', { x: 0.3, y: 0.3 });
  assert.equal(state.applyRecognition(request, [{ x: 0.2, y: 0.2 }]), false);
  assert.deepEqual(state.activeView.holds, [{ id: 'home', x: 0.3, y: 0.3 }]);
});

test('stitching ignores its result after navigation, a hold edit, or a change of source membership', () => {
  const state = setup();
  state.setDraftSources(['left', 'right']);
  let request = state.captureStitch();
  state.selectWall('side');
  state.selectWall('main');
  assert.equal(state.isCurrentStitch(request), false);

  request = state.captureStitch();
  state.selectView('photo');
  state.selectView('panorama');
  assert.equal(state.isCurrentStitch(request), false);

  request = state.captureStitch();
  state.moveHold('home', { x: 0.2, y: 0.3 });
  assert.equal(state.isCurrentStitch(request), false);

  request = state.captureStitch();
  state.setDraftSources(['left', 'new-right']);
  assert.equal(state.isCurrentStitch(request), false);
  assert.equal(state.isCurrentStitch(state.captureStitch()), true);
});
