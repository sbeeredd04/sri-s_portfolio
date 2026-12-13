// Main-colour and auxiliary passes can reuse the same scene within one frame.
// Share its callback and inspect the draw list while each pass still owns it.
const observers = new WeakMap();

export function observeCameraDraw(scene, camera, listener) {
  let state = observers.get(scene);
  if (!state) {
    const previous = scene.onAfterRender;
    const watchers = new Map();
    function onDraw(renderer, renderedScene, renderedCamera, ...rest) {
      previous.call(this, renderer, renderedScene, renderedCamera, ...rest);
      if (renderedScene !== scene || renderedScene.overrideMaterial) return;
      const list = renderer.renderLists.get(scene, 0);
      for (const [notify, watchedCamera] of watchers) {
        if (watchedCamera === renderedCamera) notify(list);
      }
    }
    state = { previous, watchers, onDraw };
    observers.set(scene, state);
    scene.onAfterRender = onDraw;
  }
  state.watchers.set(listener, camera);
  return () => {
    if (!state.watchers.delete(listener)) return;
    if (!state.watchers.size) {
      if (scene.onAfterRender === state.onDraw)
        scene.onAfterRender = state.previous;
      observers.delete(scene);
    }
  };
}
