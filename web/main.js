import { createProcessingClient } from './processing/client.js';
import { addProblem, problemHoldIds } from './routes/problems.js';
import { createImportDialog } from './wall/import-dialog.js';
import { createStage } from './wall/stage.js';
import { createWallState } from './wall/state.js';

const element = id => document.getElementById(id);
const seededHolds = (prefix, coordinates) => coordinates.map(([x, y], index) => ({
  id: `${prefix}-${index + 1}`, x: x / 1920, y: y / 1280,
}));

const state = createWallState([
  {
    id: 'main-wall', name: 'Main Overhang', views: [{
      id: 'demo-panorama', name: 'Demo panorama', kind: 'Panorama',
      src: './fixtures/wall-overview.jpg', width: 1920, height: 1280,
      sources: ['./fixtures/wall-left.jpg', './fixtures/wall-right.jpg'],
      holds: seededHolds('main-hold', [
        [65, 176], [276, 239], [219, 432], [350, 481], [148, 708], [296, 737], [416, 882],
        [522, 753], [577, 870], [791, 279], [839, 379], [741, 490], [877, 549], [795, 697],
        [775, 811], [785, 961], [758, 1031], [896, 354], [1016, 630], [1002, 743],
        [1192, 452], [1223, 539], [1049, 469], [1142, 642], [1340, 887], [1434, 791],
        [1526, 779], [1600, 357], [1608, 505], [1735, 569], [1665, 718], [1706, 844],
      ]),
      problems: [{ id: 'chalk-line', name: 'Chalk Line', holdIds: [18, 19, 20, 21, 22].map(id => `main-hold-${id}`) }],
      selectedProblemId: 'chalk-line',
    }],
  },
  {
    id: 'side-wall', name: 'Side Wall', views: [{
      id: 'demo-side', name: 'Side Wall photo', kind: 'Photo',
      src: './fixtures/wall-other.jpg', width: 1920, height: 1280,
      holds: seededHolds('side-hold', [
        [173, 500], [322, 164], [386, 463], [365, 700], [386, 900], [295, 1158], [841, 489],
        [1009, 376], [1031, 324], [929, 503], [1380, 94], [1294, 150], [1414, 298],
        [1489, 366], [1379, 409], [1477, 649], [1636, 810], [1645, 927], [1813, 866],
      ]),
    }],
  },
]);

const processing = createProcessingClient();
const wallButtons = new Map();
const views = element('views');
const modeButtons = [...element('modes').querySelectorAll('[data-mode]')];
const problemList = element('problems');
const problemForm = element('problem-form');
const problemName = element('problem-name');
const problemCount = element('problem-count');
const saveProblem = element('save-problem');
const viewRecognition = {
  working: 'Looking for holds… You can add holds by hand now.',
  empty: 'No holds found. Add holds by hand to get started.',
  failed: 'Hold recognition failed. You can still add holds by hand.',
  unavailable: 'Hold recognition is unavailable. You can still add holds by hand.',
  edited: 'Your manual edits are active.',
};
let mode = 'explore';
let problemDraft;

const stage = createStage({
  stage: element('stage'), layer: element('image-layer'), photo: element('wall-image'), marks: element('hold-layer'),
  zoomIn: element('zoom-in'), zoomOut: element('zoom-out'), zoomFit: element('zoom-fit'), zoomLevel: element('zoom-level'),
}, {
  add(point) { state.addHold(point); finishCorrection(); },
  move(id, point) { if (state.moveHold(id, point)) finishCorrection(); },
  remove(id) {
    if (!state.removeHold(id)) return;
    problemDraft?.delete(id);
    finishCorrection();
  },
  toggle(id) {
    if (!problemDraft) return;
    if (problemDraft.has(id)) problemDraft.delete(id);
    else problemDraft.add(id);
    state.noteSelection();
    render();
  },
});

const importer = createImportDialog({
  dialog: element('import-dialog'), form: element('import-form'), wall: element('import-wall'),
  single: element('single-import'), pair: element('pair-import'), photo: element('photo'), left: element('left-photo'),
  right: element('right-photo'), singleFields: element('import-single-fields'), pairFields: element('import-pair-fields'),
  status: element('import-status'), close: element('close-import'), open: element('open-photo'), link: element('link-photos'),
  build: element('stitch-photos'), accept: element('accept-panorama'), previewBox: element('preview'),
  previewImage: element('preview-image'),
}, {
  state, processing, findHolds, makeHolds,
  openViews(addedViews) {
    const oldView = state.activeView;
    state.addViews(addedViews);
    changedView(oldView);
  },
});

function makeHolds(candidates) {
  return candidates.map(candidate => ({ ...candidate, id: state.nextId('hold') }));
}

async function findHolds(source, editRevision) {
  try {
    const { candidates } = await processing.recognize({ blob: source.blob, sourceId: source.id, editRevision });
    return { candidates, recognition: candidates.length ? 'done' : 'empty' };
  } catch (error) {
    const unavailable = ['processing-unavailable', 'processing-busy'].includes(error.code);
    return { candidates: [], recognition: unavailable ? 'unavailable' : 'failed' };
  }
}

async function recognizeActivePhoto() {
  const view = state.activeView;
  if (view.recognition !== 'new') return;
  const request = state.capture();
  view.recognition = 'working';
  renderStatus(view);
  const { candidates, recognition } = await findHolds(view, request.editRevision);
  if (!state.applyRecognition(request, candidates)) return;
  view.recognition = recognition;
  render();
}

function changedView(oldView) {
  if (oldView.recognition === 'working') {
    oldView.recognition = 'new';
    processing.cancelRecognition(oldView.id);
  }
  problemDraft = undefined;
  problemForm.reset();
  mode = 'explore';
  render();
  void recognizeActivePhoto();
}

function finishCorrection() {
  const view = state.activeView;
  if (view.recognition === 'working') {
    view.recognition = 'edited';
    processing.cancelRecognition(view.id);
  }
  render();
}

function renderStatus(view) {
  const status = element('wall-status');
  const messages = [view.status, viewRecognition[view.recognition]].filter(Boolean);
  status.hidden = !messages.length;
  status.textContent = messages.join(' ');
  status.dataset.variant = view.status || ['failed', 'unavailable'].includes(view.recognition) ? 'warning' : '';
}

function renderProblems(view) {
  const focusedProblem = document.activeElement?.dataset.problemId;
  const problemIds = new Set(view.problems.map(problem => problem.id));
  for (const card of [...problemList.children]) {
    if (!problemIds.has(card.dataset.problemId)) card.remove();
  }
  for (const problem of view.problems) {
    let card = [...problemList.children].find(child => child.dataset.problemId === problem.id);
    if (!card) {
      card = document.createElement('button');
      card.type = 'button';
      card.className = 'problem-card';
      card.dataset.problemId = problem.id;
      const cardText = document.createElement('span');
      cardText.className = 'problem-card-text';
      cardText.append(document.createElement('strong'), document.createElement('small'));
      card.append(cardText);
      problemList.append(card);
    }
    card.setAttribute('aria-pressed', String(!problemDraft && view.selectedProblemId === problem.id));
    card.querySelector('strong').textContent = problem.name;
    card.querySelector('small').textContent = describeCount(problem.holdIds.length);
    if (focusedProblem === problem.id) card.focus({ preventScroll: true });
  }
  element('no-problems').hidden = Boolean(view.problems.length || problemDraft);
  element('new-problem').hidden = Boolean(problemDraft);
  problemForm.hidden = !problemDraft;
  if (problemDraft) {
    problemCount.textContent = `${describeCount(problemDraft.size)} selected`;
    saveProblem.disabled = !problemDraft.size || !problemName.value.trim();
  }
}

function describeCount(count) {
  return `${count} ${count === 1 ? 'hold' : 'holds'}`;
}

const modeHints = {
  explore: 'Drag to pan · Pinch or scroll to zoom',
  add: 'Tap the wall to add a hold.',
  move: 'Drag a hold, or select it and tap its new spot.',
  remove: 'Tap a hold to remove it.',
  problem: 'Tap holds to select or deselect them.',
};

function render() {
  const wall = state.activeWall;
  const view = state.activeView;
  for (const [id, button] of wallButtons) button.setAttribute('aria-current', String(wall.id === id));
  element('wall-name').textContent = wall.name;
  element('view-kind').textContent = view.kind;
  element('view-control').hidden = wall.views.length < 2;
  views.replaceChildren(...wall.views.map(candidate => new Option(candidate.name, candidate.id, false, candidate.id === view.id)));
  modeButtons[0].dataset.mode = problemDraft ? 'problem' : 'explore';
  element('explore-label').textContent = problemDraft ? 'Select holds' : 'Explore';
  for (const button of modeButtons) button.setAttribute('aria-pressed', String(button.dataset.mode === mode));
  element('stage-hint').textContent = modeHints[mode];
  renderStatus(view);
  renderProblems(view);
  stage.show(view, mode, problemDraft ? [...problemDraft] : problemHoldIds(view, view.selectedProblemId));
}

for (const wall of state.walls) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = wall.name;
  button.addEventListener('click', () => {
    const oldView = state.activeView;
    if (state.selectWall(wall.id)) changedView(oldView);
  });
  wallButtons.set(wall.id, button);
  element('walls').append(button);
}

views.addEventListener('change', () => {
  const oldView = state.activeView;
  if (state.selectView(views.value)) changedView(oldView);
});
for (const button of modeButtons) button.addEventListener('click', () => { mode = button.dataset.mode; render(); });
element('open-import').addEventListener('click', () => importer.show());

function endProblemDraft() {
  problemDraft = undefined;
  problemForm.reset();
  mode = 'explore';
  state.noteSelection();
  render();
}

problemList.addEventListener('click', event => {
  const id = event.target.closest('[data-problem-id]')?.dataset.problemId;
  if (!id) return;
  const view = state.activeView;
  view.selectedProblemId = view.selectedProblemId === id && !problemDraft ? undefined : id;
  endProblemDraft();
});

element('new-problem').addEventListener('click', () => {
  problemDraft = new Set();
  mode = 'problem';
  state.noteSelection();
  render();
  element('stage').focus({ preventScroll: true });
  element('stage').scrollIntoView({ block: 'nearest' });
});
element('cancel-problem').addEventListener('click', () => {
  endProblemDraft();
  element('new-problem').focus({ preventScroll: true });
});
problemName.addEventListener('input', () => {
  saveProblem.disabled = !problemDraft?.size || !problemName.value.trim();
});
problemForm.addEventListener('submit', event => {
  event.preventDefault();
  if (!problemDraft) return;
  const view = state.activeView;
  const problem = addProblem(view, problemName.value, [...problemDraft], state.nextId('problem'));
  if (!problem) return;
  view.selectedProblemId = problem.id;
  endProblemDraft();
  problemList.lastElementChild?.focus({ preventScroll: true });
});

render();
