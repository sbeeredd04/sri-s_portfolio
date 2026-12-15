// Pointers are captured on the scene only. A second thumb on the movement
// stick must never turn a single free-look drag into a pinch.
export function sceneGesture() {
  const fingers = new Map();
  let travel = 0;
  const span = () => {
    const [a, b] = fingers.values();
    return Math.max(12, Math.hypot(a.x - b.x, a.y - b.y));
  };
  return {
    start({ pointerId, clientX: x, clientY: y }) {
      if (fingers.size >= 2) return false;
      travel = fingers.size ? Infinity : 0;
      fingers.set(pointerId, { x, y });
      return true;
    },
    move({ pointerId, pointerType, buttons, clientX: x, clientY: y }, ctl) {
      const p = fingers.get(pointerId);
      if (!p) return false;
      // On a lost release the browser can resume delivering hover events
      // with the old pointer id. Never interpret them as a fresh camera drag.
      if (pointerType === "mouse" && !(buttons & 1)) {
        fingers.delete(pointerId);
        return false;
      }
      const dx = x - p.x,
        dy = y - p.y;
      const before = fingers.size === 2 ? span() : 0;
      p.x = x;
      p.y = y;
      if (before) {
        // Invert the driver's exponential scale to track finger separation.
        ctl.zoom?.(Math.log(before / span()) / 0.0008);
      } else {
        travel += Math.hypot(dx, dy);
        if (travel <= 4) return false;
        ctl.look?.(dx, dy);
      }
      return true;
    },
    end({ pointerId, clientX, clientY }, ctl) {
      if (fingers.delete(pointerId) && travel <= 4) ctl.tap?.(clientX, clientY);
    },
    cancel({ pointerId }) {
      fingers.delete(pointerId);
    },
    reset() {
      fingers.clear();
    },
  };
}

// A shortcut modifier can be pressed or focus can move into a field between
// keydown and keyup. Always release keys already owned by the world.
export function stationShortcut(event, held) {
  const key = event.key.toLowerCase();
  if (event.type === "keyup") {
    held.delete(key);
    return "";
  }
  if (
    event.defaultPrevented ||
    event.isComposing ||
    event.metaKey ||
    event.altKey ||
    event.ctrlKey ||
    event.target?.closest?.(
      "dialog,input,select,textarea,audio,[contenteditable]",
    )
  )
    return "";
  return key;
}

// Sample only on mouse movement, at most once per paint. Never put cursor
// coordinates into React state or ask the renderer to draw another frame.
export function sceneCursor() {
  let frame = null;
  function show(node, state) {
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    if (!node || (node.dataset.pointer || "") === state) return;
    if (state) node.dataset.pointer = state;
    else delete node.dataset.pointer;
  }
  return {
    show,
    clear: (node) => show(node, ""),
    hover({ currentTarget, clientX, clientY }, ctl) {
      if (frame !== null) cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        frame = null;
        show(currentTarget, ctl.hasTarget?.(clientX, clientY) ? "target" : "");
      });
    },
  };
}
