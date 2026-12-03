import { detectHolds } from '../detection/holds.js';
import { decodePhoto, readPhotoHeader } from './photo.js';

async function recognize({ blob }, progress) {
  progress('decoding');
  const { bitmap, width, height } = await decodePhoto(blob);
  try {
    progress('recognizing');
    return { width, height, candidates: detectHolds(bitmap) };
  } catch {
    throw Object.assign(new Error('Hold recognition failed. You can still mark holds by hand.'), {
      code: 'recognition-failed', details: { width, height },
    });
  } finally {
    bitmap.close();
  }
}

async function stitch({ sources }, progress) {
  if (sources.length !== 2) return { kind: 'linked', reason: 'Choose two photos to create a panorama.' };
  progress('validating');
  for (const { blob } of sources) await readPhotoHeader(blob);

  progress('aligning');
  try {
    const { stitchPair } = await import('../stitching/stitch.js');
    return await stitchPair(sources);
  } catch (error) {
    if (error.code === 'invalid-photo') throw error;
    return { kind: 'linked', reason: 'The photos could not be aligned. Both are available as linked views.' };
  }
}

let busy = false;
self.addEventListener('message', async ({ data: { stamp, type, input } }) => {
  const reply = (message) => self.postMessage({ ...message, stamp });
  if (busy) {
    reply({ type: 'error', code: 'processing-busy', message: 'Photo processing is busy.' });
    return;
  }
  busy = true;
  const progress = (phase) => reply({ type: 'progress', phase });
  try {
    const result = await (type === 'recognize' ? recognize(input, progress) : stitch(input, progress));
    reply({ type: 'result', result });
  } catch (error) {
    reply({ type: 'error', code: error.code ?? 'processing-unavailable',
      message: error.message, details: error.details });
  } finally {
    busy = false;
  }
});
