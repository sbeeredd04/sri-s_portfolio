"use client";

import { useEffect } from "react";

// The hotspot is a native cursor: a busy render frame can't delay pointing.
// Only the short hover and press ripples are animated, never a tracking loop.
export default function TideCursor() {
  useEffect(() => {
    const enabled = matchMedia(
      "(pointer:fine) and (hover:hover) and (prefers-reduced-motion:no-preference) and (forced-colors:none)",
    );
    const ring = document.createElement("i");
    ring.className = "tide-pointer-echo";
    ring.setAttribute("aria-hidden", "true");
    let animation;
    function echo(e) {
      if (!enabled.matches || e.pointerType !== "mouse" || e.button > 0) return;
      const press = e.type === "pointerdown";
      const target = e.target.closest(
        "a,button,summary,[role=button],[data-waterfront-view]",
      );
      if (
        !target ||
        target.matches(":disabled,[aria-disabled=true],[data-resize]") ||
        (!press &&
          (target.contains(e.relatedTarget) ||
            target.hasAttribute("data-waterfront-view")))
      )
        return;
      const parent = target.closest("dialog[open]") || document.body;
      if (ring.parentNode !== parent) parent.appendChild(ring);
      const accent = target.closest("[data-theme]")?.dataset.theme;
      ring.dataset.tone = accent || "";
      // A transformed native dialog establishes its own fixed positioning.
      const rect =
        parent !== document.body ? parent.getBoundingClientRect() : null;
      const local = rect && getComputedStyle(parent).transform !== "none";
      ring.style.left = e.clientX - (local ? rect.left : 0) + "px";
      ring.style.top = e.clientY - (local ? rect.top : 0) + "px";
      animation?.cancel();
      animation = ring.animate(
        press
          ? [
              { transform: "scale(.25)", opacity: 0.96 },
              { transform: "scale(1.6)", opacity: 0 },
            ]
          : [
              { transform: "scale(1.1)", opacity: 0.62 },
              { transform: "scale(.36)", opacity: 0 },
            ],
        { duration: press ? 460 : 290, easing: "cubic-bezier(.16,.72,.28,1)" },
      );
      animation.onfinish = () => ring.remove();
    }
    document.addEventListener("pointerover", echo, true);
    document.addEventListener("pointerdown", echo, true);
    return () => {
      animation?.cancel();
      ring.remove();
      document.removeEventListener("pointerover", echo, true);
      document.removeEventListener("pointerdown", echo, true);
    };
  }, []);
  return null;
}
