import { useLayoutEffect, useRef, useState } from "react";
import WindowGrip from "./WindowGrip";
import SiteIcon from "./SiteIcon";
import UiIcon from "./UiIcon";
import s from "./TideReader.module.css";

// The thumbnail and live document share the same destination. The native
// dialog keeps keyboard focus inside while the world behind it is at rest.
export default function TideReader({ page, opener, dismiss, Reader }) {
  const frame = useRef(null);
  const [current, setCurrent] = useState(page);
  const closing = useRef(false);
  const animate = (reverse) => {
    const node = frame.current;
    if (
      !opener?.isConnected ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const from = opener.getBoundingClientRect(),
      to = node.getBoundingClientRect();
    const x = from.left + from.width / 2 - to.left - to.width / 2;
    const y = from.top + from.height / 2 - to.top - to.height / 2;
    const small = {
      opacity: 0.32,
      transform:
        "translate(" +
        x +
        "px," +
        y +
        "px) scale(" +
        Math.min(from.width / to.width, from.height / to.height) +
        ")",
    };
    const large = { opacity: 1, transform: "none" };
    return node.animate(reverse ? [large, small] : [small, large], {
      duration: reverse ? 240 : 480,
      easing: reverse
        ? "cubic-bezier(.35,0,.8,.5)"
        : "cubic-bezier(.18,.82,.2,1)",
      fill: "backwards",
    });
  };
  useLayoutEffect(() => {
    const node = frame.current;
    node.showModal();
    node.querySelector("button").focus({ preventScroll: true });
    const motion = animate(false);
    return () => {
      motion?.cancel();
      node.close();
    };
  }, []);
  const close = () => {
    if (closing.current || !frame.current) return;
    closing.current = true;
    const finish = () => {
      if (!frame.current) return;
      frame.current.close();
      dismiss();
    };
    frame.current.dataset.closing = "true";
    const exit = animate(true);
    if (exit) exit.finished.then(finish, finish);
    else finish();
  };
  return (
    <dialog
      ref={frame}
      aria-label={current.label}
      className={s.window + " room-tone"}
      data-room={page.id}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === frame.current) close();
      }}
    >
      <div className={s.title}>
        <SiteIcon id={page.id} size={18} />
        <strong>{current.label}</strong>
        <a
          href={current.href}
          aria-label={"Open " + current.label + " full page"}
        >
          Open page <UiIcon />
        </a>
        <button type="button" aria-label="Close page" onClick={close} autoFocus>
          <UiIcon name="close" size={20} />
        </button>
      </div>
      <div className={s.document}>
        <Reader page={page} back={close} onReading={setCurrent} />
      </div>
      <WindowGrip corner frame={frame} className={s.grip} />
    </dialog>
  );
}
