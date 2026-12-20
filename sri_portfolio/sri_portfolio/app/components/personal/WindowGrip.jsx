import { useRef } from "react";

// Both frames stay anchored (right edge for previews, centre for a reader).
// Drag with capture so the document inside the reader cannot steal a gesture.
export default function WindowGrip({ frame, corner = false, className }) {
  const drag = useRef(null);
  const label = corner ? "Resize reading window" : "Resize previews";
  const measure = () => {
    // An opening frame can still be scaled by its entrance animation.
    const node = frame.current;
    return { width: node.offsetWidth, height: node.offsetHeight };
  };
  function resize(box, dx, dy) {
    const node = frame.current;
    const css = getComputedStyle(node);
    const limit = (value, min, max) =>
      Math.min(parseFloat(max), Math.max(parseFloat(min), value)) + "px";
    const width = box.width + dx * (corner ? 2 : -1);
    node.style.setProperty(
      "--requested-width",
      limit(width, css.minWidth, css.maxWidth),
    );
    if (corner)
      node.style.setProperty(
        "--requested-height",
        limit(box.height + 2 * dy, css.minHeight, css.maxHeight),
      );
  }
  function reset() {
    frame.current.style.removeProperty("--requested-width");
    frame.current.style.removeProperty("--requested-height");
  }
  function end() {
    drag.current = null;
    frame.current?.removeAttribute("data-sizing");
  }
  return (
    <button
      type="button"
      className={className}
      data-resize=""
      aria-label={label}
      title={label + " · Drag or use arrow keys · Double-click to reset"}
      onPointerDown={(event) => {
        if (event.button !== 0 || !event.isPrimary) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        frame.current.dataset.sizing = "true";
        drag.current = { ...measure(), x: event.clientX, y: event.clientY };
      }}
      onPointerMove={(event) => {
        const box = drag.current;
        if (box && event.currentTarget.hasPointerCapture(event.pointerId))
          resize(box, event.clientX - box.x, event.clientY - box.y);
      }}
      onLostPointerCapture={end}
      onDoubleClick={reset}
      onClick={(e) => {
        if (e.detail === 0) reset();
      }}
      onKeyDown={(event) => {
        const { key } = event;
        if (!key.startsWith("Arrow")) return;
        event.preventDefault();
        event.stopPropagation();
        resize(
          measure(),
          key === "ArrowRight" ? 16 : key === "ArrowLeft" ? -16 : 0,
          key === "ArrowDown" ? 16 : key === "ArrowUp" ? -16 : 0,
        );
      }}
    >
      {corner ? (
        <svg
          aria-hidden="true"
          width="15"
          height="15"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
        >
          <path d="M3 13 13 3M9 13l4-4" />
        </svg>
      ) : (
        <i aria-hidden="true" />
      )}
    </button>
  );
}
