import { readPhotoHeader } from '../processing/photo.js';
import { decodeBrowserPhoto, inspectPhoto } from './import.js';

export function createImportDialog(elements, { state, processing, findHolds, makeHolds, openViews }) {
  const { dialog, form, wall, single, pair, photo, left, right, singleFields, pairFields, status, close,
    open, link, build, accept, previewBox, previewImage } = elements;
  let mode = 'single';
  let job;
  let preview;
  let decoding = false;

  function setStatus(message = '', variant = '') {
    status.hidden = !message;
    status.textContent = message;
    status.dataset.variant = variant;
  }

  function draw() {
    const isPair = mode === 'pair';
    single.setAttribute('aria-pressed', String(!isPair));
    pair.setAttribute('aria-pressed', String(isPair));
    singleFields.hidden = isPair;
    pairFields.hidden = !isPair;
    open.hidden = isPair;
    link.hidden = !isPair;
    build.hidden = !isPair || Boolean(preview);
    accept.hidden = !preview;
    previewBox.hidden = !preview;
    for (const button of [open, link, build]) button.disabled = Boolean(job) || decoding;
  }

  function release(sources) {
    for (const source of sources) URL.revokeObjectURL(source.src);
  }

  function resetDraft() {
    job = undefined;
    if (preview) {
      release([preview.view, ...preview.sources]);
      previewImage.removeAttribute('src');
      preview = undefined;
    }
    const files = mode === 'single' ? [photo.files[0]] : [left.files[0], right.files[0]];
    state.setDraftSources(files.filter(Boolean).map(() => state.nextId('source')));
    setStatus();
    draw();
  }

  function setMode(nextMode) {
    if (mode === nextMode) return;
    mode = nextMode;
    resetDraft();
  }

  function active(request) {
    if (job !== request || !dialog.open) return false;
    if (state.isCurrentStitch(request)) return true;
    resetDraft();
    setStatus('The wall changed. Review your photos and try again.', 'warning');
    return false;
  }

  function addViews(views) {
    openViews(views);
    dialog.close();
  }

  function linkedViews(sources, reason = '') {
    return sources.map((source, index) => ({
      ...source,
      name: `${index === 0 ? 'Left' : 'Right'} · ${source.name}`,
      kind: 'Linked panel',
      status: reason,
      recognition: source.recognition ?? 'new',
      holds: makeHolds(source.candidates ?? []),
    }));
  }

  async function submit(operation) {
    const files = operation === 'open' ? [photo.files[0]] : [left.files[0], right.files[0]];
    if (job || preview || decoding) return;
    if (files.some(file => !file)) {
      setStatus(operation === 'open' ? 'Choose a wall photo.' : 'Choose both a left and a right photo.', 'warning');
      return;
    }

    const request = state.captureStitch();
    job = request;
    decoding = true;
    draw();
    setStatus('Checking photos…');
    const sources = [];
    let failure;
    try {
      for (const [index, blob] of files.entries()) {
        const photo = await inspectPhoto(blob, readPhotoHeader, decodeBrowserPhoto);
        sources.push({ ...photo, id: request.draftSources[index], blob, name: blob.name.replace(/\.[^.]*$/, '') || 'Wall photo' });
        if (!active(request)) break;
      }
    } catch (error) {
      failure = error;
    } finally {
      decoding = false;
      draw();
    }
    if (!active(request)) {
      release(sources);
      return;
    }
    if (failure) {
      release(sources);
      job = undefined;
      setStatus(failure.message, 'warning');
      draw();
      return;
    }
    if (operation === 'open') {
      addViews([{ ...sources[0], kind: 'Photo', recognition: 'new' }]);
      return;
    }
    if (operation === 'link') {
      addViews(linkedViews(sources));
      return;
    }

    setStatus('Looking for holds and aligning photos…');
    await Promise.all(sources.map(async source => Object.assign(source, await findHolds(source, 0))));
    if (!active(request)) {
      release(sources);
      return;
    }

    let result;
    try {
      result = await processing.stitch({
        sources: sources.map(({ id, blob, candidates }) => ({ id, blob, holds: candidates })),
        viewRevision: request.generation,
      });
    } catch {
      result = { kind: 'linked', reason: 'Panorama processing is unavailable.' };
    }
    if (!active(request)) {
      release(sources);
      return;
    }
    if (result.kind !== 'panorama') {
      addViews(linkedViews(sources, `Opened as linked panels. ${result.reason ?? 'The photos could not be aligned.'}`));
      return;
    }

    const view = {
      id: state.nextId('panorama'), name: `Panorama · ${sources[0].name} + ${sources[1].name}`, kind: 'Panorama',
      width: result.width, height: result.height, src: URL.createObjectURL(result.blob),
      holds: makeHolds(result.holds), sources: request.draftSources, transforms: result.transforms,
    };
    if (!view.holds.length) view.status = 'No holds on this panorama yet. Add holds by hand.';
    preview = { view, sources, request };
    previewImage.src = view.src;
    job = undefined;
    setStatus();
    draw();
    accept.focus();
  }

  form.addEventListener('submit', event => { event.preventDefault(); if (mode === 'single') void submit('open'); });
  single.addEventListener('click', () => setMode('single'));
  pair.addEventListener('click', () => setMode('pair'));
  for (const input of [photo, left, right]) input.addEventListener('change', resetDraft);
  close.addEventListener('click', () => dialog.close());
  function takePreview() {
    if (!state.isCurrentStitch(preview.request)) {
      resetDraft();
      setStatus('The wall changed. Review your photos and try again.', 'warning');
      return;
    }
    const accepted = preview;
    preview = undefined;
    previewImage.removeAttribute('src');
    return accepted;
  }

  link.addEventListener('click', () => {
    if (!preview) {
      void submit('link');
      return;
    }
    const selected = takePreview();
    if (!selected) return;
    release([selected.view]);
    addViews(linkedViews(selected.sources));
  });
  build.addEventListener('click', () => void submit('stitch'));
  accept.addEventListener('click', () => {
    if (!preview) return;
    const selected = takePreview();
    if (selected) addViews([selected.view, ...linkedViews(selected.sources)]);
  });

  function clearDialog() {
    form.reset();
    mode = 'single';
    resetDraft();
  }

  dialog.addEventListener('close', () => { if (!dialog.open) clearDialog(); });

  return {
    show() {
      clearDialog();
      wall.textContent = state.activeWall.name;
      dialog.showModal();
    },
  };
}
