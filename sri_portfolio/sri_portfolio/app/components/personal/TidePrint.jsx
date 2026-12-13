// Original vector plates share one waterline. The span and the city keep
// their own proportions even when a portrait viewport crops the headlands.
import { memo } from "react";
import s from "./TideEntrance.module.css";

const path = (n, draw) => Array.from({ length: n }, (_, i) => draw(i)).join("");
const stars = path(86, (i) => {
  const x = (i * 137 + 19 * i * i) % 1432;
  const y = 18 + ((i * 73 + 57 * i * i) % 290);
  return `M${x} ${y}h${i % 7 ? 1 : 2}`;
});
const cables = path(79, (i) => {
  const x = 57 + i * 17,
    a = Math.abs(x - 720);
  const y =
    a < 230 ? 193 - 152 * (a / 230) ** 2 : 233 - 192 * ((690 - a) / 460) ** 2;
  return `M${x} ${Math.round(y)}V234`;
});
const truss = path(90, (i) => `M${i * 16} 243l8-8 8 8`);
const swell = path(82, (i) => {
  const x = (139 * i * i + 13 * i) % 1420;
  return `M${x} ${4 + ((i * 67) % 158)}h${8 + ((27 * i) % 105)}`;
});
const ripple = path(38, (i) => {
  const w = 60 + Math.round(41 * Math.sin(i * 18) + 17 * Math.cos(i * 4));
  return `M${720 - w + Math.round(19 * Math.sin(i * 4.8))} ${i * 5 + 1}h${2 * w}l-24 2h-${Math.max(2, w - 12)}Z`;
});
const windows = path(
  66,
  (i) => `M${(i * 37) % 224} ${190 - ((i * 9) % 56)}h${(i % 3) + 1}`,
);

function Headlands() {
  return (
    <svg
      className={s.skyline}
      viewBox="0 0 1440 600"
      preserveAspectRatio="none"
    >
      <defs>
        <linearGradient id="far-ridge" x2="0" y2="1">
          <stop stopColor="#a45e74" />
          <stop offset="1" stopColor="#fda071" />
        </linearGradient>
        <linearGradient id="near-ridge" x2="0" y2="1">
          <stop stopColor="#453c62" />
          <stop offset="1" stopColor="#945369" />
        </linearGradient>
      </defs>
      <path
        d={stars}
        stroke="#ffedcf"
        strokeWidth="1.6"
        strokeLinecap="round"
        opacity=".64"
      />
      <g className={s.clouds}>
        <path
          fill="#c37c98"
          opacity=".23"
          d="M0 142l163 54 146 15 70 19-119-9 175 34-177-13-56-13L0 221ZM1440 124l-183 57-98 18-45 17-113 14 64 6 130-12 245-12Z"
        />
        <path
          fill="#feae95"
          opacity=".41"
          d="M0 220l179 15 130 14-156-7zm1440-10-309 30 129-4-188 38 368-42zM434 356l-253-18 79-3 49 6 43-1zm581-16 147-26-39 13 74-3-107 15z"
        />
        <path
          fill="#ffc593"
          opacity=".65"
          d="M41 379l190 2 201 19-116 1-115-14zm435 45 127 3 23 6-86-1zm964-106-267 51 95-4-197 30 175-16zM791 441l138-7-85 11z"
        />
      </g>
      <path
        fill="url(#far-ridge)"
        d="M0 400l77 32 62-8 96 31 80-28 59 12 17-4 82 35 17-2 89 34 26-3 67 36 107-39 30 3 62-34 27-1 58-31 43 17 69-27 86 4 150-45 34 4 102-32V600H0Z"
      />
      <path
        fill="#ffd19d"
        opacity=".38"
        d="M0 462l240 11-51 8 192-2 172 29-351-13L0 502zm1440-38-345 49 182-11-304 46 274-26 193-5z"
      />
      <path
        fill="url(#near-ridge)"
        d="M0 339l144 58 60 9 54 35 44 7 104 48 108 11 82 35 94 18 70-20 48 2 98-34 112 4 126-44 85 9 104-27 107-60V600H0Z"
      />
      <path
        fill="#e7a087"
        opacity=".5"
        d="M0 491l244 3 126 12 162 32-202-7-233-24zm1440-34-173 46-179 24 148-4-69 18 145-11 128-32z"
      />
      <path
        fill="#473650"
        d="M0 422l124 24 179 87 154 18 86 28 63 21H0Zm1440 38-105 51-133 9-120 48-112 1-70 31h540Z"
      />
      <path
        d="M73 474l112 43 53-2 56 29 119 16 91 31m565-8 174-51 97-7 84-33"
        fill="none"
        stroke="#ffcb8f"
        strokeDasharray="4 12 2 5 1 16"
        strokeLinecap="round"
        strokeWidth="2"
      />
    </svg>
  );
}

function City() {
  return (
    <svg className={s.city} viewBox="0 0 440 240">
      <defs>
        <clipPath id="city-towers">
          <path d="M0 199h18v-34h12v-21h9v-44h15v17h8v37h12V96h18v50h5v-25h20v28h9V74q0-38 17-50 16 12 16 50v69h9v-38h20v56h6v-42h10l16-108 17 108h8v43h6v-39h22v29h12V99h21v69h11v-25h15v44h26v-24h13v13h26v15h24v49H0Z" />
        </clipPath>
      </defs>
      <g clipPath="url(#city-towers)">
        <path fill="#53415c" d="M0 0H440V240H0Z" />
        <path
          fill="#a96069"
          d="M39 100h5v80h-5m35-84h6v88h-6m17-63h12v57H91m43-154q-9 20-2 107l11-19V22M201 145l19-134-4 134zm50-22h5v57h-5m29-81h7v80h-7"
        />
        <path
          stroke="#fac991"
          strokeWidth="2.5"
          strokeDasharray="3 5 1 3 2 8"
          d="M42 106v60m37-65v68m25-43v52m27-116v84m12-117v77m12-57v100m19-41v70m45-91v57m12-32v33m25-13v43m34-73v51"
        />
      </g>
      <path
        fill="#302d4b"
        d="M0 199h20v-19h38v-17h54v-37h22v51h12v-14h37v-15h19v11h36v21h26v-32h26v31h21v-12h12v40h117v33H0Z"
      />
      <path
        stroke="#ffd59a"
        strokeWidth="2"
        d={windows}
        transform="translate(31 12)"
      />
    </svg>
  );
}

function Bridge() {
  return (
    <svg className={s.bridge} viewBox="0 0 1440 300" preserveAspectRatio="none">
      <defs>
        <linearGradient id="ironwork">
          <stop stopColor="#522437" />
          <stop offset=".58" stopColor="#973631" />
          <stop offset="1" stopColor="#e5643e" />
        </linearGradient>
        <g id="south-tower">
          <path fill="#28263e" d="M-30 300v-10h5v-13h50v13h5v10Z" />
          <path
            fill="url(#ironwork)"
            d="M-20 278l6-251h10l-2 251Zm40 0-6-251H4l2 251Z"
          />
          <path
            d="M-9 51H9M-9 76H9M-10 107H10M-11 143H11M-11 184H11M-11 228H11M-11 248H11"
            stroke="#8f312c"
            strokeWidth="7"
          />
          <path
            d="M-14 30l-6 246M4 30l2 245M-9 48H9M-9 73H9M-10 104H10M-11 140H11M-11 181H11M-11 225H11"
            stroke="#ff9f66"
            strokeWidth="1.5"
          />
          <path
            d="M-21 276H21M-18 231H18M-17 27H-2M17 27H2"
            stroke="#582034"
            strokeWidth="5"
          />
          <g fill="#ffe0a4">
            <circle cx="-9" cy="23" r="3" />
            <circle cx="9" cy="23" r="3" />
            <circle cx="0" cy="232" r="3" />
          </g>
        </g>
      </defs>
      <g className={s.span}>
        <path stroke="#95372c" strokeWidth="1.65" fill="none" d={cables} />
        <path
          stroke="#602639"
          strokeWidth="5"
          fill="none"
          d="M30 233Q260 233 490 41Q720 345 950 41Q1180 233 1410 233"
        />
        <path
          className={s.cable}
          pathLength="1"
          stroke="#ff9a54"
          strokeWidth="2"
          fill="none"
          d="M30 231Q260 231 490 39Q720 343 950 39Q1180 231 1410 231"
        />
        <path stroke="#4c2436" strokeWidth="2.6" fill="none" d={truss} />
        <path stroke="#451b31" strokeWidth="4" d="M0 244H1440M0 235H1440" />
        <path
          stroke="#ffbd75"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeDasharray="1 13"
          d="M0 232H1440"
        />
        <use href="#south-tower" x="490" />
        <use href="#south-tower" x="950" />
        <path
          stroke="#632c3b"
          strokeWidth="9"
          d="M185 244v54m107-54v54m837-54v54m128-54v54"
        />
        <g className={s.beacon}>
          <path d="M0 230h29" stroke="#ff9d52" strokeWidth="3" />
          <circle cx="29" cy="230" r="3" fill="#fffadb" />
        </g>
      </g>
    </svg>
  );
}

function Water() {
  return (
    <>
      <svg
        className={s.water}
        preserveAspectRatio="none"
        viewBox="0 0 1440 320"
      >
        <defs>
          <linearGradient id="wake" x2="0" y2="1">
            <stop stopColor="#ffdf93" />
            <stop offset=".38" stopColor="#fa8e56" />
            <stop offset="1" stopColor="#9b5b71" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="print-tide" x2="0" y2="1">
            <stop stopColor="#9c6879" />
            <stop offset=".18" stopColor="#524666" />
            <stop offset=".64" stopColor="#1e253f" />
            <stop offset="1" stopColor="#111a30" />
          </linearGradient>
        </defs>
        <path fill="url(#print-tide)" d="M0 0H1440V320H0Z" />
        <path className={s.ripples} fill="url(#wake)" d={ripple} />
        <path d={swell} stroke="#ffdecb" opacity=".31" strokeWidth="1.2" />
        <path
          fill="#2c2c4a"
          d="M0 4h241l217 23-160 8 54 6-352 12zm1440 1h-242l-211 22 114 6-62 4 401 17Z"
        />
      </svg>
      <svg className={s.ferry} viewBox="0 0 176 54">
        <path d="M0 36h149L67 39m4 3h59l-22 2H55m78 2h18" fill="#f9a467" />
        <path
          fill="#1f203b"
          d="M66 29h103l-12 10H84ZM82 18h56l16 10H76Zm16-8h24l11 7H91Z"
        />
        <path
          d="M80 25h61m-42-10h23"
          stroke="#ffe09b"
          strokeWidth="4"
          strokeDasharray="5 3"
        />
        <path d="M109 6V1m-4 5h8" stroke="#2c263b" strokeWidth="2" />
        <circle r="1.5" cx="109" cy="1.5" fill="#ffdaa0" />
      </svg>
    </>
  );
}

function Shore() {
  return (
    <svg className={s.shore} viewBox="0 0 1440 370" preserveAspectRatio="none">
      <defs>
        <g id="wind-pine" fill="#151b32">
          <path d="M-15 50Q-27 19-12-24Q-29-5-73-12Q-28-6-11-31L-7-36Q-6-64-28-66L-9-63L1-51Q25-84 62-75Q32-76 2-46Q5-12 33-25Q28-7-4-16Q-16 4 0 42Z" />
          <path d="M-23-62l-28-5-9 1-21-7 4-5 19-5-2-4 24-5 5 3 14-2 13 3 25-9 47 3 11 6-4 4 15 3-5 7-26 4-32-2-14 5-18-1-6-3zm-9 43-25 11-26-1-31-7 6-9 28-3 6 3 25-4 7 3 14 2zm54 1-8-7 28-9 25 3 17 8-16 5-9-2-6 4Z" />
        </g>
        <path
          id="shoreline"
          d="M0 5l130 57 28 24 60-5 36 14 55 40 87 24-142 24-47 49-207 92Z"
        />
      </defs>
      <use href="#shoreline" fill="#28223b" />
      <use
        href="#shoreline"
        fill="#1f2038"
        transform="translate(1440 4) scale(-1 1)"
      />
      <path
        fill="#151b32"
        d="M0 29l87 13 91 74 16 41 145 22-148 28 69 25 94 94 105 44H0ZM1440 53l-113 13-102 75-66 11-75 47 196-10-36 37-253 144h449Z"
      />
      <use href="#wind-pine" transform="translate(99 76) scale(1.02)" />
      <use href="#wind-pine" transform="translate(165 102) scale(.47)" />
      <use href="#wind-pine" transform="translate(1321 90) scale(-.8 .86)" />
      <use href="#wind-pine" transform="translate(1380 72) scale(-1.4 1.28)" />
      <path
        d="M66 64l64 36 70 22 13 27M1416 83l-80 19-35 41-61 16"
        stroke="#de8663"
        fill="none"
        strokeDasharray="3 11 2 3 7 19"
        strokeWidth="2"
      />
    </svg>
  );
}

export default memo(function TidePrint() {
  return (
    <div className={s.print} aria-hidden="true">
      <div className={s.sun}>
        <i />
      </div>
      <Headlands />
      <City />
      <Bridge />
      <Water />
      <Shore />
      <svg className={s.birds} viewBox="0 0 137 46">
        <path
          stroke="#47283d"
          strokeWidth="2.4"
          fill="none"
          strokeLinecap="round"
          d="M1 28q11-4 17 6 5-13 20-15m35-9q14-5 22 7 7-16 24-15m-72 33q9-3 15 6 5-10 16-10m36-5q6-2 11 4 3-7 11-7"
        />
      </svg>
    </div>
  );
});
