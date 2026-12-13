import { useLayoutEffect, useRef } from "react";
import { tour } from "../../lib/tide-tour.mjs";
import { survey } from "../../lib/tide-survey.mjs";
import UiIcon from "./UiIcon";
import s from "./TideStation.module.css";

export default function TideItinerary({ current, close, walk }) {
  const dialog = useRef(null);
  useLayoutEffect(() => {
    const el = dialog.current;
    el.showModal();
    el.querySelector("[aria-current]")?.focus();
    return () => el.close();
  }, []);
  return (
    <dialog
      className={s.itinerary}
      ref={dialog}
      aria-labelledby="tour-title"
      onCancel={close}
      onClick={(e) => {
        if (e.target === dialog.current) close();
      }}
    >
      <section>
        <header>
          <h2 id="tour-title">Waterfront tour</h2>
          <button onClick={close} aria-label="Close itinerary">
            <UiIcon name="close" />
          </button>
        </header>
        <p>
          Choose a stop to walk there. You can leave the path and resume the
          tour at any time.
        </p>
        <ol>
          {tour.map((stop, i) => (
            <li key={stop.place + stop.id}>
              <button
                aria-current={i === current ? "step" : undefined}
                onClick={() => {
                  dialog.current.close();
                  close();
                  if (i !== current) walk(i);
                }}
              >
                <span>{String(i + 1).padStart(2, "0")}</span>
                {stop.title}
                <small>
                  {i === current ? "You’re here" : survey[stop.place].label}
                </small>
              </button>
            </li>
          ))}
        </ol>
      </section>
    </dialog>
  );
}
