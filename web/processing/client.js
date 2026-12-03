const maxJobs = 3;

function clientError(code, message, details) {
  return Object.assign(new Error(message), { code, ...details });
}

function cancelled() {
  return new DOMException('Photo processing was cancelled.', 'AbortError');
}

export function createProcessingClient() {
  const waiting = [];
  let worker;
  let active;
  let disposed = false;
  let nextJobId = 0;

  function stop(error) {
    worker?.terminate();
    worker = undefined;
    active?.reject(error);
    active = undefined;
    for (const job of waiting.splice(0)) job.reject(error);
  }

  function receive({ data }) {
    if (!active || data.stamp?.jobId !== active.stamp.jobId) return;
    if (data.type === 'progress') {
      if (!active.cancelled) active.onProgress?.({ ...active.stamp, phase: data.phase });
      return;
    }

    const job = active;
    active = undefined;
    if (!job.cancelled) {
      if (data.type === 'error') job.reject(clientError(data.code, data.message, data.details));
      else job.resolve(data.result);
    }
    startNext();
  }

  function unavailable() {
    return clientError('processing-unavailable', 'Browser photo processing is unavailable.');
  }

  function startNext() {
    if (disposed || active || !waiting.length) return;
    active = waiting.shift();
    try {
      if (!worker) {
        const instance = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
        worker = instance;
        const fail = () => {
          if (worker === instance) stop(unavailable());
        };
        instance.addEventListener('message', receive);
        instance.addEventListener('error', fail);
        instance.addEventListener('messageerror', fail);
      }
      const { type, input, stamp } = active;
      worker.postMessage({ type, input, stamp });
    } catch {
      stop(unavailable());
    }
  }

  function schedule(type, input, identity, onProgress) {
    if (disposed) return Promise.reject(cancelled());
    if (waiting.length + Number(Boolean(active)) >= maxJobs) {
      return Promise.reject(clientError('processing-busy', 'Photo processing is busy. Try again when it finishes.'));
    }
    const stamp = { jobId: ++nextJobId, ...identity };
    return new Promise((resolve, reject) => {
      waiting.push({ type, input, stamp, onProgress, resolve, reject });
      startNext();
    });
  }

  function cancelRecognition(sourceId) {
    const matches = ({ type, stamp }) => type === 'recognize' && stamp.sourceId === sourceId;
    for (let index = waiting.length - 1; index >= 0; index -= 1) {
      if (matches(waiting[index])) waiting.splice(index, 1)[0].reject(cancelled());
    }
    if (active && matches(active) && !active.cancelled) {
      active.cancelled = true;
      active.reject(cancelled());
    }
  }

  return {
    recognize({ blob, sourceId, editRevision, onProgress }) {
      cancelRecognition(sourceId);
      return schedule('recognize', { blob }, { sourceId, editRevision }, onProgress);
    },
    stitch({ sources, viewRevision, onProgress }) {
      return schedule('stitch', { sources }, { sourceIds: sources.map(({ id }) => id), viewRevision }, onProgress);
    },
    cancelRecognition,
    dispose() {
      disposed = true;
      stop(cancelled());
    },
  };
}
