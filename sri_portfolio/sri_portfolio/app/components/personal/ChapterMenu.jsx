"use client";

import { useEffect, useRef } from "react";
import UiIcon from "./UiIcon";

// Keep the destinations as ordinary links, including before hydration.
export default function ChapterMenu({ label, className, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const menu = ref.current;
    function dismiss(event) {
      if (menu.open && !menu.contains(event.target)) menu.open = false;
    }
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
    };
  }, []);
  return (
    <details
      className={className}
      ref={ref}
      onKeyDown={(event) => {
        if (event.key === "Escape" && ref.current.open) {
          ref.current.open = false;
          ref.current.querySelector("summary").focus({ preventScroll: true });
        }
      }}
      onClick={(event) => {
        if (event.target.closest("a")) ref.current.open = false;
      }}
      onToggle={(event) => {
        const menu = event.currentTarget;
        if (!menu.open) return;
        const nav = menu.closest("nav");
        // A disclosure opened as its bar enters at the bottom of the screen
        // needs enough room for the whole menu, even in landscape.
        if (menu.lastElementChild.getBoundingClientRect().bottom > innerHeight)
          nav.scrollIntoView({ block: "start", behavior: "instant" });
      }}
    >
      <summary>
        {label}
        <UiIcon name="chevronDown" size={14} />
      </summary>
      <div>{children}</div>
    </details>
  );
}
