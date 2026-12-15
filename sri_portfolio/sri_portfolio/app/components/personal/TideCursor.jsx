"use client";

import { useEffect } from "react";

// The browser owns all cursor movement, including when WebGL is busy.
// Only completed control clicks get a small, place-specific release mark.
export default function TideCursor() {
  useEffect(() => {
    const fine = matchMedia("(any-pointer:fine) and (forced-colors:none)");
    const reduced = matchMedia("(prefers-reduced-motion:reduce)");
    if (fine.matches) {
      for (const state of ["active", "press", "drag", "turn"])
        new Image().src = "/brand/point-" + state + ".svg";
    }

    const mark = document.createElement("i");
    mark.className = "tide-pointer-echo";
    mark.setAttribute("aria-hidden", "true");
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
        target.closest(
          ":disabled,[aria-disabled=true],[data-resize],[data-dial],dialog",
        )
      )
        return;
      animation?.cancel();
      const place = target.closest("[data-theme], [data-channel]")?.dataset;
      mark.dataset.tone = place?.theme || place?.channel || "";
      mark.style.left = e.clientX + "px";
      mark.style.top = e.clientY + "px";
      document.body.appendChild(mark);
      animation = mark.animate(
        [
          { transform: "scale(.56)", opacity: 0.85 },
          { transform: "scale(1.15)", opacity: 0 },
        ],
        { duration: 165, easing: "cubic-bezier(.18,.65,.32,1)" },
      );
      animation.onfinish = () => mark.remove();
    }
    document.addEventListener("click", release, true);
    return () => {
      animation?.cancel();
      mark.remove();
      document.removeEventListener("click", release, true);
    };
  }, []);
  return null;
}
