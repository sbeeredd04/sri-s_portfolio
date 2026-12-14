// Media above an expanded row may settle late. Only the latest jump owns
// the scroll position, and any new navigation or user input takes priority.
export function settleWorkPosition(library, target, place) {
  const host = library.ownerDocument.defaultView;
  const inputs = new AbortController();
  const observer = new host.ResizeObserver(() => {
    if (inputs.signal.aborted || !target.isConnected) return stop();
    place();
  });
  function stop() {
    observer.disconnect();
    inputs.abort();
    host.clearTimeout(timer);
  }
  const timer = host.setTimeout(stop, 1500);
  for (const type of [
    "wheel",
    "touchstart",
    "keydown",
    "pointerdown",
    "popstate",
  ]) {
    host.addEventListener(type, stop, { passive: true, signal: inputs.signal });
  }
  observer.observe(library);
  return stop;
}
