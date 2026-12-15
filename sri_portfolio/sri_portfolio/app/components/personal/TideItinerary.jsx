import { useId, useLayoutEffect, useRef, useState } from "react";
import {
  chartRoute,
  chartSize,
  decks,
  guides,
  initialChoice,
  shores,
} from "../../lib/tide-chart.mjs";
import { survey } from "../../lib/tide-survey.mjs";
import UiIcon from "./UiIcon";
import s from "./TideItinerary.module.css";

const number = (i) => String(i + 1).padStart(2, "0");
const [width, height] = chartSize;

// District names and miniature elevations sit outside the
// path itself. The shoreline, bridges and the walking line are surveyed.
const captions = {
  home: [
    244,
    118,
    "M-24 -18 Q-2 -13 8 -20 Q17 -26 25 -24 Q10 -19 7 -13 V-7 H-14 V-14 M-20 -7 H15 M-5 -7 V-15 M1 -7 V-16",
  ],
  foundry: [
    133,
    66,
    "M-23 -7 H23 M-18 -7 V-19 H-15 V-14 L-6 -21 V-14 L6 -21 V-14 L18 -21 V-7 M-18 -12 H18 M-13 -12 V-7 M-3 -12 V-7 M9 -12 V-7",
  ],
  "after-hours": [
    139,
    274,
    "M-23 -7 H23 M-17 -7 Q-17 -24 0 -24 Q17 -24 17 -7 M-13 -7 Q-13 -20 0 -20 Q13 -20 13 -7 M-7 -7 V-11 H7 V-7",
  ],
  fieldnotes: [
    255,
    223,
    "M0 -7 Q-9 -13 -19 -9 L-20 -22 Q-9 -25 0 -19 Q9 -25 20 -22 L19 -9 Q9 -13 0 -7 V-19 M3 -15 L14 -18 M-3 -15 L-14 -18",
  ],
};

function Chart({ destinations, route, selected, ids, here, seen }) {
  const pattern = useId();
  return (
    <div className={s.chart} aria-hidden="true">
      <div className={s.paper}>
        <svg viewBox={`0 0 ${width} ${height}`} fill="none">
          <defs>
            <pattern
              id={pattern}
              patternUnits="userSpaceOnUse"
              width="28"
              height="28"
            >
              <path d="M28 0H0V28" stroke="#275850" opacity=".13" />
            </pattern>
          </defs>
          <rect width={width} height={height} fill={`url(#${pattern})`} />
          <g className={s.compass} transform="translate(340 47)">
            <circle r="15" />
            <circle r="19" strokeDasharray="1 2" />
            <path d="M-21 0H21 M0 -23L-5 6 0 2 5 6Z M0 -19V20" />
            <path d="M0 -22V2L-5 6Z" fill="currentColor" />
            <text y="-28">N</text>
          </g>
          <g className={s.ripples}>
            {[
              [191, 46],
              [271, 24],
              [126, 134],
              [133, 195],
              [330, 234],
              [133, 324],
            ].map(([x, y]) => (
              <path
                key={x + "-" + y}
                transform={`translate(${x} ${y})`}
                d="M-14 0q4 3 8 0t8 0t8 0 M-5 5q4 3 8 0t8 0"
              />
            ))}
          </g>
          <g strokeLinejoin="round">
            {shores.map((site) => (
              <g key={site.id} className={s.footprint}>
                <polygon points={site.main} />
                <polygon points={site.wing} />
                <polygon points={site.grove} fill="#abc5a5" />
                {site.beds.map((bed, i) => (
                  <polygon key={i} points={bed} fill="#729878" stroke="none" />
                ))}
              </g>
            ))}
            <g stroke="#688479" strokeWidth=".85" fill="#fff6e8">
              {decks.map((deck, i) => (
                <polygon key={i} points={deck} />
              ))}
            </g>
            {Object.entries(captions).map(([id, [x, y, d]]) => (
              <g
                key={id}
                className={s.caption}
                transform={`translate(${x} ${y})`}
              >
                <path d={d} transform="translate(0 -6)" />
                <text>{survey[id].label}</text>
              </g>
            ))}
            {destinations.map(({ key, point, pin }) => (
              <path
                key={key}
                d={`M${point}L${pin}`}
                stroke="#345347"
                strokeWidth=".85"
                strokeDasharray="2 2"
              />
            ))}
            {route && route.length > 0 && (
              <g
                key={selected}
                fill="none"
                strokeLinejoin="round"
                strokeLinecap="round"
              >
                <polyline
                  points={route.points}
                  stroke="#fffaf0"
                  strokeWidth="5"
                />
                <polyline
                  points={route.points}
                  stroke="var(--pigment)"
                  strokeWidth="3"
                />
                <polyline
                  className={s.trail}
                  points={route.points}
                  stroke="#fffdf1"
                  strokeWidth="1.5"
                  strokeDasharray="1 9"
                />
              </g>
            )}
            {route && (
              <circle
                cx={route.origin[0]}
                cy={route.origin[1]}
                r="5"
                fill="#244e43"
                stroke="#fffaf0"
                strokeWidth="2"
              />
            )}
            {destinations.map(({ key, point: [x, y] }, i) => (
              <circle
                key={key}
                cx={x}
                cy={y}
                r={i === selected ? 4.5 : 2.35}
                stroke={i === selected ? "var(--pigment)" : "#214138"}
                fill={i === selected || i === here ? "var(--ink)" : "#fffaf0"}
                strokeWidth={i === selected ? 2 : 1}
              />
            ))}
          </g>
        </svg>
        {destinations.map(({ key, pin: [x, y] }, i) => (
          <label
            key={key}
            className={s.pin}
            htmlFor={ids + i}
            title={destinations[i].title}
            data-seen={seen.has(key)}
            data-selected={i === selected}
            data-here={i === here}
            style={{
              left: (x / width) * 100 + "%",
              top: (y / height) * 100 + "%",
            }}
          >
            <span>{i + 1}</span>
          </label>
        ))}
      </div>
    </div>
  );
}

export default function TideItinerary({
  tour = guides[0].stops,
  current = -1,
  resume = -1,
  origin,
  nearby,
  seen = new Set(),
  close,
  walk,
  visit,
}) {
  const dialog = useRef(null);
  const listRef = useRef(null);
  const ids = useId();
  const active = guides.find((g) => g.stops === tour) || guides[0];
  const [guide, showGuide] = useState(active);
  const destinations = guide.markers;
  const from = origin ?? active.markers[current]?.key;
  const here = destinations.findIndex((d) => d.key === from);
  const [choice, choose] = useState(() =>
    initialChoice(here, current, resume, destinations, nearby),
  );

  // Switching the map only previews a route. The current tour survives
  // cancellation and resumes at its original stop after a detour.
  function preview(next) {
    if (guide === next) return;
    const index =
      next === active
        ? initialChoice(
            next.markers.findIndex((d) => d.key === from),
            current,
            resume,
            next.markers,
            nearby,
          )
        : Math.max(
            0,
            next.markers.findIndex((d) => !seen.has(d.key)),
          );
    showGuide(next);
    choose(index);
  }
  const stop = destinations[choice];
  const route = chartRoute(from, stop.key);
  const count = destinations.filter((d) => seen.has(d.key)).length;
  const isHere = choice === here;
  const switchHere = isHere && (guide !== active || current < 0);
  useLayoutEffect(() => {
    const el = dialog.current;
    el.showModal();
    el.querySelector("input:checked")?.focus({ preventScroll: true });
    return () => el.close();
  }, []);
  useLayoutEffect(() => {
    const list = listRef.current;
    const row = list.children[choice];
    const reveal = () => {
      // The map and footer resize independently as the phone turns or the
      // district font loads. Keep the selection and its focus ring in view
      // without scrolling the dialog, page, or another ancestor.
      const top = row.offsetTop;
      const bottom = top + row.offsetHeight;
      if (
        top < list.scrollTop + 5 ||
        bottom > list.scrollTop + list.clientHeight - 5
      ) {
        list.scrollTop = Math.round((top + bottom - list.clientHeight) / 2);
      }
    };
    reveal();
    const frame = requestAnimationFrame(reveal);
    const observer = new ResizeObserver(reveal);
    observer.observe(list);
    observer.observe(row);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [choice, guide]);

  function depart(action) {
    dialog.current.close();
    close();
    if (switchHere) visit?.(choice, guide.stops);
    else if (!isHere) action?.(choice, guide.stops);
  }
  return (
    <dialog
      className={s.itinerary}
      data-district={stop.place}
      ref={dialog}
      aria-labelledby={ids + "title"}
      onCancel={close}
      onClick={(e) => {
        if (e.target === dialog.current) close();
      }}
    >
      <section>
        <header>
          <h2 id={ids + "title"}>Tour map</h2>
          <div className={s.routes} role="group" aria-label="Choose a tour">
            {guides.map((g) => (
              <button
                key={g.name}
                type="button"
                aria-pressed={g === guide}
                aria-label={g.name + " tour, " + g.stops.length + " stops"}
                onClick={() => preview(g)}
              >
                {g.name} <small>{g.stops.length}</small>
              </button>
            ))}
          </div>
          <div className={s.progress}>
            <span>
              {count} of {destinations.length} visited
            </span>
            <div aria-hidden="true">
              {destinations.map(({ key }) => (
                <b key={key} data-seen={seen.has(key)} />
              ))}
            </div>
          </div>
          <button type="button" onClick={close} aria-label="Close itinerary">
            <UiIcon name="close" size={20} />
          </button>
        </header>
        <div className={s.body}>
          <Chart
            destinations={destinations}
            route={route}
            selected={choice}
            ids={ids}
            here={here}
            seen={seen}
          />
          <ol
            ref={listRef}
            aria-label={guide.name + " stops"}
            style={{ "--stops": destinations.length }}
          >
            {destinations.map((d, i) => (
              <li key={d.key}>
                <label
                  className={s.choice}
                  data-selected={i === choice}
                  data-seen={seen.has(d.key)}
                >
                  <input
                    type="radio"
                    name={ids}
                    id={ids + i}
                    checked={i === choice}
                    onChange={() => choose(i)}
                    aria-current={i === here ? "step" : undefined}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        depart(walk);
                      }
                    }}
                  />
                  <span>{number(i)}</span>
                  {d.title}
                  <small>
                    {i === here ? "You’re here" : survey[d.place].label}
                  </small>
                  {seen.has(d.key) && (
                    <svg
                      viewBox="0 0 16 16"
                      width="14"
                      height="14"
                      aria-label="Visited"
                      role="img"
                    >
                      <path
                        d="m3 8 3 3 7-7"
                        stroke="currentColor"
                        strokeWidth="1.6"
                        fill="none"
                      />
                    </svg>
                  )}
                </label>
              </li>
            ))}
          </ol>
        </div>
        <footer>
          <div className={s.info} aria-live="polite" aria-atomic="true">
            <div className={s.category}>
              {isHere
                ? "Here"
                : here >= 0 && choice === here + 1
                  ? "Up next"
                  : "Stop"}{" "}
              {number(choice)} / {survey[stop.place].label}
            </div>
            <h3 key={stop.key}>{stop.title}</h3>
            <p>{stop.body}</p>
          </div>
          <div className={s.actions}>
            {visit && !isHere && (
              <button type="button" onClick={() => depart(visit)}>
                Open <UiIcon />
              </button>
            )}
            <button type="button" onClick={() => depart(walk)}>
              {switchHere
                ? "Start here"
                : isHere
                  ? "Return"
                  : route?.length
                    ? `Walk ${route.length} m`
                    : "Walk here"}
              <UiIcon name="arrowRight" />
            </button>
          </div>
        </footer>
      </section>
    </dialog>
  );
}
