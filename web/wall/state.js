import { removeHoldFromProblems } from '../routes/problems.js';

function initializeView(view) {
  return { holds: [], problems: [], editRevision: 0, camera: { scale: 1, x: 0, y: 0 }, ...view };
}

export function createWallState(wallDefinitions) {
  const walls = wallDefinitions.map(wall => ({
    ...wall, views: wall.views.map(initializeView), selectedViewId: wall.views[0].id,
  }));
  let activeWall = walls[0];
  let generation = 0;
  let selectionRevision = 0;
  let draftRevision = 0;
  let draftSources = [];
  let nextNumber = 0;

  function activeView() {
    return activeWall.views.find(view => view.id === activeWall.selectedViewId);
  }

  function nextId(prefix) {
    return `${prefix}-${++nextNumber}`;
  }

  function capture() {
    const view = activeView();
    return { wallId: activeWall.id, viewId: view.id, generation, editRevision: view.editRevision };
  }

  function isCurrent(request) {
    return request.wallId === activeWall.id && request.viewId === activeView().id
      && request.generation === generation && request.editRevision === activeView().editRevision;
  }

  function selectView(viewId) {
    if (viewId === activeWall.selectedViewId || !activeWall.views.some(view => view.id === viewId)) return false;
    activeWall.selectedViewId = viewId;
    generation++;
    return true;
  }

  return {
    walls,
    get activeWall() { return activeWall; },
    get activeView() { return activeView(); },
    nextId,
    capture,
    isCurrent,
    selectWall(wallId) {
      const wall = walls.find(candidate => candidate.id === wallId);
      if (!wall || wall === activeWall) return false;
      activeWall = wall;
      generation++;
      return true;
    },
    selectView,
    addViews(views) {
      activeWall.views.push(...views.map(initializeView));
      selectView(views[0].id);
    },
    addHold(point) {
      const hold = { ...point, id: nextId('hold') };
      activeView().holds.push(hold);
      activeView().editRevision++;
      return hold;
    },
    moveHold(holdId, point) {
      const hold = activeView().holds.find(candidate => candidate.id === holdId);
      if (!hold) return false;
      Object.assign(hold, point);
      activeView().editRevision++;
      return true;
    },
    removeHold(holdId) {
      const view = activeView();
      const index = view.holds.findIndex(hold => hold.id === holdId);
      if (index === -1) return false;
      view.holds.splice(index, 1);
      removeHoldFromProblems(view, holdId);
      view.editRevision++;
      return true;
    },
    applyRecognition(request, candidates) {
      if (!isCurrent(request)) return false;
      const view = activeView();
      view.holds.push(...candidates.map(candidate => ({ ...candidate, id: nextId('hold') })));
      return true;
    },
    noteSelection() { selectionRevision++; },
    setDraftSources(sources) {
      draftRevision++;
      draftSources = [...sources];
    },
    captureStitch() {
      return { ...capture(), draftRevision, draftSources: [...draftSources], selectionRevision };
    },
    isCurrentStitch(request) {
      return isCurrent(request) && request.draftRevision === draftRevision && request.selectionRevision === selectionRevision
        && request.draftSources.every((id, index) => id === draftSources[index]);
    },
  };
}
