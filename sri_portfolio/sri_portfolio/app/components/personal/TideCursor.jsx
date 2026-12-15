"use client";

import { useEffect } from "react";

// The browser owns all cursor movement, including when WebGL is busy.
// Only completed control clicks get a small, place-specific release mark.
export default function TideCursor() {
  useEffect(() => {
    const fine = matchMedia("(any-pointer:fine) and (forced-colors:none)");
    const reduced = matchMedia("(prefers-reduced-motion:reduce)");
    if (fine.matches) {
      for (const state of ["active", "press", "drag"])
        new Image().src = "/brand/point-" + state + ".svg";
    }

    const ring = document.createElement("i");
    ring.className = "tide-pointer-echo";
    ring.setAttribute("aria-hidden", "true");
    let animation;
    function release(e) {
      if (
        !fine.matches ||
        reduced.matches ||
        e.pointerType !== "mouse" ||
        !e.detail ||
        e.button !== 0
      )
        return;
      const target = e.target.closest("a[href],button,summary,[role=button]");
      if (
        !target ||
        target.closest(":disabled,[aria-disabled=true],[data-resize],dialog")
      )
        return;
      animation?.cancel();
      ring.dataset.tone = target.closest("[data-theme]")?.dataset.theme || "";
      ring.style.left = e.clientX + "px";
      ring.style.top = e.clientY + "px";
      document.body.appendChild(ring);
      animation = ring.animate(
        [
          { transform: "scale(.45)", opacity: 0.85 },
          { transform: "scale(1.18)", opacity: 0 },
        ],
        { duration: 215, easing: "cubic-bezier(.18,.65,.32,1)" },
      );
      animation.onfinish = () => ring.remove();
    }
    document.addEventListener("click", release, true);
    return () => {
      animation?.cancel();
      ring.remove();
      document.removeEventListener("click", release, true);
    };
  }, []);
  return null;
}
