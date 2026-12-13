"use client";

import { useEffect, useRef } from "react";
import { replaceWorldHistory } from "../../lib/world-return.mjs";
import UiIcon from "./UiIcon";

export default function HarnessStoryLink() {
  const link = useRef(null);
  useEffect(() => {
    function restore(event) {
      const state = window.history.state;
      if (!state?.fromHarnessStoryLink) return;
      const { fromHarnessStoryLink, ...rest } = state;
      replaceWorldHistory(window.history, location.href, rest);
      if (event?.persisted || performance.getEntriesByType("navigation")[0]?.type === "back_forward")
        link.current?.focus({ preventScroll: true });
    }
    restore();
    window.addEventListener("pageshow", restore);
    return () => window.removeEventListener("pageshow", restore);
  }, []);
  function remember(event) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    replaceWorldHistory(window.history, location.href, {
      ...window.history.state,
      fromHarnessStoryLink: true,
    });
  }
  return (
    <a className="portfolio-origin" href="/story#harness-engineering" ref={link} onClick={remember}>
      How my projects led here <UiIcon name="arrow" size={14} />
    </a>
  );
}
