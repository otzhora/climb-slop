import assert from 'node:assert/strict';
import test from 'node:test';
import { addProblem, problemHoldIds } from '../../web/routes/problems.js';
import { createWallState } from '../../web/wall/state.js';

test('named problems reopen with exact, independent membership while sharing a hold', () => {
  const view = { holds: [{ id: 'left' }, { id: 'join' }, { id: 'right' }], problems: [] };
  const first = addProblem(view, 'Crossing', ['right', 'left', 'left', 'missing'], 'crossing');
  const second = addProblem(view, 'Traverse', ['left', 'join'], 'traverse');
  assert.equal(first.name, 'Crossing');
  assert.deepEqual(problemHoldIds(view, first.id), ['right', 'left']);
  assert.deepEqual(problemHoldIds(view, second.id), ['left', 'join']);
});

test('moving a shared hold keeps its membership and removing a mark leaves every remaining member', () => {
  const state = createWallState([{ id: 'main', views: [{ id: 'panorama', holds: [
    { id: 'left', x: 0.3, y: 0.5 }, { id: 'join', x: 0.5, y: 0.6 }, { id: 'right', x: 0.8, y: 0.5 },
  ] }] }]);
  const view = state.activeView;
  addProblem(view, 'Crossing', ['left', 'join', 'right'], 'crossing');
  addProblem(view, 'Short', ['left', 'join'], 'short');
  state.moveHold('join', { x: 0.53, y: 0.57 });
  assert.equal(view.holds.find(hold => hold.id === 'join').x, 0.53);
  assert.deepEqual(problemHoldIds(view, 'crossing'), ['left', 'join', 'right']);
  state.removeHold('join');
  assert.deepEqual(problemHoldIds(view, 'crossing'), ['left', 'right']);
  assert.deepEqual(problemHoldIds(view, 'short'), ['left']);
});

test('rebuilding the panorama opens a new view and leaves the earlier problem available', () => {
  const state = createWallState([{ id: 'main', views: [{ id: 'original', holds: [{ id: 'mark' }] }] }]);
  addProblem(state.activeView, 'Original', ['mark'], 'problem');
  state.addViews([{ id: 'new-panorama', holds: [{ id: 'mark' }] }]);
  assert.equal(state.activeView.id, 'new-panorama');
  assert.deepEqual(problemHoldIds(state.activeView, 'problem'), []);
  state.selectView('original');
  assert.deepEqual(problemHoldIds(state.activeView, 'problem'), ['mark']);
});
