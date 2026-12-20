import { useLayoutEffect, useRef, useState } from "react";
import { moveReader } from "../../lib/reader-motion.mjs";
import WindowGrip from "./WindowGrip";
import SiteIcon from "./SiteIcon";
import UiIcon from "./UiIcon";
import s from "./TideReader.module.css";

// Both entry points use the same native dialog. The directory remains at
// its selected page and scroll position while the world behind it rests.
export default function TideReader({
  page,
  opener,
  dismiss,
  preview,
  escape = dismiss,
  inWorld = true,
  Reader,
}) {
  const frame = useRef(null);
  const closeButton = useRef(null);
  const [current, setCurrent] = useState(page);
  const closing = useRef(false);
  const entrance = useRef(null);
  useLayoutEffect(() => {
    const node = frame.current;
    node.showModal();
    closeButton.current.focus({ preventScroll: true });
    entrance.current = moveReader(node, opener, false);
    return () => {
      entrance.current?.cancel();
      node.close();
    };
  }, []);
  const close = (returnTo = dismiss) => {
    const node = frame.current;
    if (closing.current || !node) return;
    closing.current = true;
    const finish = () => {
      if (!frame.current) return;
      node.close();
      returnTo();
    };
    node.dataset.closing = "true";
    // Escape can arrive before the reader lands. Retrace that exact
    // animation rather than measuring the partly scaled window.
    const entry = entrance.current;
    if (entry?.playState === "running") {
      entry.playbackRate = -1.6;
      entry.finished.then(finish, finish);
      return;
    }
    const exit = moveReader(node, opener, true);
    if (exit) exit.finished.then(finish, finish);
    else finish();
  };
  const external = page.embeddable;
  return (
    <dialog
      ref={frame}
      aria-label={current.label}
      className={s.window + " room-tone"}
      data-room={page.id}
      onCancel={(e) => {
        e.preventDefault();
        close(escape);
      }}
      onClick={(e) => {
        if (e.target === frame.current) close();
      }}
    >
      <div className={s.title}>
        {preview && (
          <button
            className={s.preview}
            type="button"
            aria-label="Back to preview"
            onClick={() => close(preview)}
          >
            <UiIcon name="arrowLeft" size={16} />
            <span>Preview</span>
          </button>
        )}
        <SiteIcon id={page.id} size={18} />
        <strong title={current.label}>{current.label}</strong>
        {external && <small>{page.domain}</small>}
        <a
          href={current.href}
          {...(external
            ? { target: "_blank", rel: "noopener noreferrer" }
            : {})}
          aria-label={
            external
              ? "Open " + page.domain + " in a new tab"
              : "Open " + current.label + " full page"
          }
        >
          {external ? "Open site" : "Open page"} <UiIcon />
        </a>
        <button
          type="button"
          ref={closeButton}
          aria-label="Close page"
          onClick={() => close()}
        >
          <UiIcon name="close" size={20} />
        </button>
      </div>
      <div className={s.document}>
        <Reader
          page={page}
          back={() => close(escape)}
          returnToWorld={inWorld ? () => close() : null}
          onReading={setCurrent}
        />
      </div>
      <WindowGrip corner frame={frame} className={s.grip} />
    </dialog>
  );
}
