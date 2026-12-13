"use client";

import { useEffect, useState } from "react";
import { entranceChapters } from "../../lib/entrance-motion.mjs";
import PersonalSignature from "./PersonalSignature";
import UiIcon from "./UiIcon";
import s from "./TideEntrance.module.css";

const beats = entranceChapters.filter(({ id }) => id !== "wander");

// The cables meet the deck at the far approaches and hang in a parabola
// between the two towers. Only the lights and ferry move after the drawing.
const suspenders = Array.from({ length: 55 }, (_, i) => {
  const x = 60 + i * 20;
  const dx = Math.abs(x - 600);
  const y =
    dx < 200
      ? 274 - 157 * (dx / 200) ** 2
      : 314 - 197 * ((560 - dx) / 360) ** 2;
  return `M${x} ${y.toFixed(1)}V318`;
}).join("");

function BayPrint() {
  return (
    <svg
      className={s.bay}
      viewBox="0 0 1200 560"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="bay-ink" x2="0" y2="1">
          <stop stopColor="#41435b" />
          <stop offset="1" stopColor="#1e2438" />
        </linearGradient>
        <linearGradient id="bay-reflection" x2="0" y2="1">
          <stop stopColor="#f7ab78" />
          <stop offset="1" stopColor="#c16a54" stopOpacity="0" />
        </linearGradient>
        <g id="bay-tower" fill="#8e392d">
          <path d="M-18 366L-13 105h8l-2 261zm36 0L13 105H5l2 261z" />
          <path
            stroke="currentColor"
            strokeWidth="6"
            d="M-9 120H9M-9 146H9M-9 176H9M-9 210H9M-10 248H10M-10 289H10"
          />
          <path d="M-24 358H24V367H-24Z" fill="#34314a" />
          <path
            d="M-14 107L-19 358 M6 107L8 358"
            stroke="#fcbb83"
            strokeWidth="2.5"
          />
          <circle r="3.5" cy="102" cx="-9" fill="#fff1ae" />
          <circle r="3.5" cy="102" cx="9" fill="#fff1ae" />
        </g>
      </defs>
      <g className={s.sun}>
        <circle cx="600" cy="266" r="130" fill="#ffdaa0" opacity=".12" />
        <circle cx="600" cy="266" r="112" fill="#ffd892" opacity=".28" />
        <circle cx="600" cy="266" r="96" fill="#ffe0a1" />
        <path
          d="M425 227h139l-23 4H396m204 8h187l-27 4H573M508 201h74l-7 3h-88"
          fill="#ffce9d"
        />
      </g>
      <path
        fill="#ad6871"
        d="M0 255 75 230 112 240 161 215 239 269 311 242 390 289 451 270 500 306 562 319 660 292 716 263 839 288 938 213 991 224 1060 190 1200 143V405H0Z"
      />
      <path
        fill="#81566b"
        d="M0 200 103 243 144 229 237 243 298 292 375 300 471 350 602 313 645 330 697 324 740 302 814 315 909 275 960 253 1034 278 1200 194V390H0Z"
      />
      <path
        fill="#534560"
        d="M666 357 724 329h17v-19h15v10h8v-37h26v43h20v-48h24v20h14v-62q0-17 13-30 13 13 13 30v70h9v-46h26v24h9l16-107 15 107h8v-38h20v42h8v-29h27v41h16v-70h30v100l142-51v99H666Z"
      />
      <path
        stroke="#fbc98d"
        strokeDasharray="3 6 8 7"
        strokeWidth="3"
        fill="none"
        d="M828 311h257M853 248h19M850 258h20M801 322h245M770 337h286"
      />
      <path
        fill="#353149"
        d="M0 222 143 270 179 265 236 304 321 331 374 357 435 371 680 369 772 359 880 325 999 300 1030 266 1100 243 1200 197V378H0Z"
      />
      <path fill="url(#bay-ink)" d="M0 365H1200V560H0Z" />
      <path
        fill="url(#bay-reflection)"
        d="M507 365H693L664 370H701L646 377H683L651 382 695 386 630 390H670L626 401H661L622 409H645L611 415H643L604 438 559 422 590 418H578L595 414 541 403 586 398 560 397 524 389 571 384H543L514 377H554Z"
      />
      <path
        fill="none"
        stroke="#ddaba0"
        strokeWidth="2"
        opacity=".56"
        d="M128 373h322m252 1h334M203 390h234m-60 7h109m210-9h205m-286 18h162m-84 27h169m-609-15h76m138 4h98m20 14h72m-186 4h94m-140 17h40m238 34h204M877 420h96"
      />
      <g color="#8e392d">
        <path
          d={suspenders}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          opacity=".85"
        />
        <path
          className={s.cable}
          pathLength="1"
          stroke="currentColor"
          fill="none"
          strokeWidth="5"
          d="M40 314Q220 314 400 117Q600 431 800 117Q980 314 1160 314"
        />
        <path fill="currentColor" d="M0 316H1200V325H0Z" />
        <path
          stroke="#ffdea0"
          strokeDasharray="2.7 12"
          strokeWidth="2.6"
          d="M0 316H1200"
        />
        <use href="#bay-tower" x="400" />
        <use href="#bay-tower" x="800" />
        <circle className={s.beacon} cx="50" cy="311" r="5" fill="#fffac4" />
      </g>
      <g className={s.ferry}>
        <path
          d="M438 413h80l-8 10h-60zM453 401h44l10 11h-61zM470 394h15v6h-15z"
          fill="#201f34"
        />
        <path
          stroke="#ffdc97"
          strokeDasharray="6 3"
          strokeWidth="4"
          d="M453 407h42"
        />
        <path
          fill="none"
          stroke="#ffd68f"
          strokeWidth="1.5"
          d="M386 424h123m-100 4h67"
        />
      </g>
      <path
        className={s.birds}
        stroke="#4b3043"
        strokeWidth="3"
        strokeLinecap="round"
        fill="none"
        d="M683 129q10-4 17 7 6-13 22-14m-65 28q9-4 13 3 3-7 11-9m49 15q8-4 12 2 4-6 11-7"
      />
      <path
        fill="#1e2438"
        d="M0 278 151 318 240 331 273 369 350 389 249 399 176 453 315 489 424 560H0ZM1200 302 1040 328 991 381 847 408 942 427 1020 453 875 489 782 560H1200Z"
      />
    </svg>
  );
}

export default function TideEntrance({ ready, explore }) {
  const [phase, setPhase] = useState("opening");
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (explore || phase === "skip" || phase === "gone") return;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => {
      if (motion.matches) setPhase("skip");
      else setPlaying(!document.hidden);
    };
    const escape = (event) => {
      if (event.key === "Escape" && !event.defaultPrevented) setPhase("skip");
    };
    update();
    document.addEventListener("visibilitychange", update);
    window.addEventListener("keydown", escape);
    motion.addEventListener("change", update);
    return () => {
      document.removeEventListener("visibilitychange", update);
      window.removeEventListener("keydown", escape);
      motion.removeEventListener("change", update);
    };
  }, [explore, phase]);

  // If an extension disables CSS animations the end events never arrive.
  // A hidden tab pauses the visible sequence and this fallback together.
  useEffect(() => {
    if (!playing || !ready || phase === "skip" || phase === "gone") return;
    const fallback = setTimeout(
      () => setPhase("gone"),
      phase === "hold" ? 900 : 5200,
    );
    return () => clearTimeout(fallback);
  }, [playing, phase, ready]);

  const still = explore || phase === "skip";
  if ((ready && still) || phase === "gone") return null;
  return (
    <div
      className={s.cover}
      data-still={still}
      data-playing={playing}
      data-reveal={ready && phase === "hold"}
      onAnimationEnd={(event) => {
        if (event.target === event.currentTarget) setPhase("gone");
      }}
    >
      <BayPrint />
      <div className={s.type} aria-hidden="true">
        {beats.map(({ id, word }, index) => (
          <b key={id} data-chapter={id} style={{ "--step": index }}>
            {word}
          </b>
        ))}
        <div
          className={s.signature}
          onAnimationEnd={(event) => {
            if (event.target === event.currentTarget) setPhase("hold");
          }}
        >
          <PersonalSignature />
        </div>
      </div>
      {!ready && (
        <span className={s.loading} role="status">
          Bringing the bay into view
        </span>
      )}
      {!still && (
        <button
          type="button"
          className={s.skip}
          data-sound="open"
          onClick={() => setPhase("skip")}
          onPointerDown={(event) => event.stopPropagation()}
        >
          Skip intro <UiIcon name="arrowRight" size={15} />
        </button>
      )}
    </div>
  );
}
