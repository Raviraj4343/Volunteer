// A tiny in-app event bus. Socket.io events (real backend) and mock-API events
// both land here, so components subscribe the same way in either mode.
// Deliberately has no imports, so the mock adapter can use it without import cycles.

const listeners = new Map();

/** Subscribe to an event. Returns an unsubscribe function (handy for useEffect cleanup). */
export function on(event, callback) {
  if (!listeners.has(event)) listeners.set(event, new Set());
  listeners.get(event).add(callback);
  return () => listeners.get(event)?.delete(callback);
}

export function emit(event, payload) {
  listeners.get(event)?.forEach((callback) => {
    try {
      callback(payload);
    } catch (error) {
      console.error(`[realtime] listener for "${event}" failed`, error);
    }
  });
}
