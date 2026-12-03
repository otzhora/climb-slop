import { pong } from './smoke-message.js';

self.addEventListener('message', ({ data }) => {
  if (data.type === 'ping') {
    self.postMessage({ id: data.id, origin: self.location.origin, type: pong });
  }
});
