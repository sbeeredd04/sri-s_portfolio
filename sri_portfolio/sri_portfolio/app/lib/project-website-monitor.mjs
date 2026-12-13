import { projectDemos } from "../json/project-demos.mjs";

export const exhibitMonitorScreen = {
  center: [0, 0, 0.061],
  size: [2.56, 1.68],
};

// These are the authored screen surfaces, in their enclosing monitor's frame.
// Aether dimensions use decoded (quantized) GLB vertices, not metadata bounds.
export const websiteMonitorSurfaces = {
  gitcue: {
    center: [0, 0, exhibitMonitorScreen.center[2] + 0.007],
    size: exhibitMonitorScreen.size,
  },
  aether: {
    center: [0, 2.451171875, -5.119],
    size: [3.203125, 1.80078125],
  },
};
export const websiteSandbox =
  "allow-scripts allow-same-origin allow-forms allow-popups";
export function websiteMonitorConfig(id) {
  if (!Object.hasOwn(websiteMonitorSurfaces, id)) return null;
  return { id, ...projectDemos[id], surface: websiteMonitorSurfaces[id] };
}

export function websiteMonitorViewport(surface, phone = false) {
  const width = phone ? 480 : 1024;
  return {
    width,
    height: (width * surface.size[1]) / surface.size[0],
    // Drei Html's transform maps CSS pixels to world units at factor / 400.
    distanceFactor: (400 * surface.size[0]) / width,
  };
}

// Real session lifecycle shared by the UI and event-based tests. Pausing motion
// is deliberately independent: a static page remains usable with reduced motion.
export function createWebsiteMonitorSession({
  owner,
  events,
  visibility,
  claim,
  release,
  onChange,
  onEscape,
}) {
  let open = false,
    disposed = false;
  function close() {
    if (!open) return;
    open = false;
    release(owner);
    onChange(false);
  }
  function hidden() {
    if (visibility.hidden) close();
  }
  function media(event) {
    if (event.detail !== owner) close();
  }
  function key(event) {
    if (open && event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      close();
      onEscape?.();
    }
  }
  visibility.addEventListener("visibilitychange", hidden);
  events.addEventListener("sri:media-owner", media);
  events.addEventListener("keydown", key, true);
  return {
    activate() {
      if (disposed || open || visibility.hidden) return;
      open = true;
      onChange(true);
      claim(owner);
    },
    close,
    dispose() {
      disposed = true;
      visibility.removeEventListener("visibilitychange", hidden);
      events.removeEventListener("sri:media-owner", media);
      events.removeEventListener("keydown", key, true);
      if (open) release(owner);
      open = false;
    },
  };
}
