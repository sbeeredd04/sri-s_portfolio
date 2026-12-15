"use client";
import { memo, useEffect, useId, useRef } from "react";

const ink = "#161817";
const ember = "#ff6329";
const gold = "#ffb566";

// Draw each bank of LEDs with one path. Keep the same lights on when
// React hydrates the print and when the visitor comes back to this dial.
function bank(count, draw) {
  let seed = 104729;
  const dice = (n) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor((seed / 4294967296) * n);
  };
  return Array.from({ length: count }, (_, i) => draw(i, dice)).join("");
}
const stars = bank(118, (_, r) => `M${r(500)} ${r(110)}h1`);
const tide = bank(340, (_, r) => `M${r(500)} ${178 + r(89)}h${r(15) + 1}`);
const glitter = bank(150, (_, r) => {
  const depth = r(91);
  const spread = 35 + depth;
  return `M${306 + r(spread) - r(spread)} ${178 + depth}h${r(12) + 1}`;
});
const trail = bank(85, (_, r) => {
  const depth = r(86);
  const spread = 21 + Math.floor(depth * 0.32);
  return `M${300 + r(spread) - r(spread)} ${178 + depth}h${3 + r(9)}`;
});
const street = bank(123, (_, r) => `M${r(500)} ${170 + r(6)}h${r(3) + 1}`);
const truss = bank(73, (i) => `M${i * 6} 0l3 4 3-4`);
const windows = bank(80, (_, r) => `M${r(14) * 3} ${r(14) * 3}h1.3`);

// The cables follow the same parabolas as the tops of the hangers.
function cables(start, end, a, b, sag, count) {
  const point = (t) => {
    const x = start + (end - start) * t;
    const y = a + (b - a) * t + 4 * sag * t * (1 - t);
    return [Math.round(x * 10) / 10, Math.round(y * 10) / 10];
  };
  return bank(count, (i) => {
    const [x, y] = point(i / count);
    return `M${x} ${y}V${Math.round(130 + x * 0.063)}`;
  });
}
const suspension =
  cables(-16, 114, 115, 30, 21, 16) +
  cables(114, 276, 30, 85, 64, 27) +
  cables(276, 395, 85, 151, 19, 23);
const cable = "M-16 115Q49 114.5 114 30Q195 185.5 276 85Q335.5 156 395 151";

function Tower({ x, y, scale }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <path
        d="M-17 0V-6H-8V0H8V-6H17V0L20 151H-20ZM-8 5H8V29H-8ZM-8 35H8V59H-8ZM-8 65H8V89H-8ZM-8 95H8V108H-8ZM-8 115H8V145H-8Z"
        fill={ink}
        fillRule="evenodd"
      />
      <path d="M-17 -6H-9V147H-20ZM8 -6H16L19 147H8Z" fill="#af3c1d" />
      <path
        d="M-10 -5V145M15 -5L18 145M-16 1H15M-15 30H16M-15 60H16M-16 90H16"
        stroke={ember}
        strokeWidth="2"
      />
      <path d="M-13 0V145M12 0V145" stroke="#5c281c" strokeWidth="2" />
      <path
        d="M-15 -6H-9M10 -6H16M16 -6L19 146M-9 0V105M-10 2H11M-9 31H9M-9 61H9M-9 91H10"
        stroke={gold}
        strokeWidth="1.2"
      />
      <path fill={ink} d="M-22 141H22V147H27V153H-27V147H-22Z" />
      <path
        d="M-21 142H21V147H26V152"
        fill="none"
        stroke="#bd5127"
        strokeWidth="2"
      />
      <path d="M-14 -9H-11M11 -9H14" stroke={gold} strokeWidth="3" />
    </g>
  );
}

export default memo(function SignalBay({ active = true }) {
  const host = useRef(null);
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const paint = (name) => `url(#${id}-${name})`;
  useEffect(() => {
    const node = host.current;
    if (!active || !window.IntersectionObserver) return;
    const observer = new IntersectionObserver(([entry]) => {
      node.style.setProperty(
        "--bay-motion",
        entry.isIntersecting ? "running" : "paused",
      );
    });
    observer.observe(node);
    return () => {
      observer.disconnect();
      node.style.removeProperty("--bay-motion");
    };
  }, [active]);
  return (
    <svg
      ref={host}
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 500 268"
      preserveAspectRatio="xMidYMid slice"
      width="100%"
      height="100%"
      style={{ display: "block", pointerEvents: "none" }}
      fill="none"
    >
      <style>{`
      @keyframes bay-glints { from {opacity:.36;transform:translateX(-3px)} to {opacity:1;transform:translateX(6px)} }
      @keyframes bay-sloop { from {transform:translate(-5px,1px) rotate(-2deg)} to {transform:translate(6px,-1px) rotate(1deg)} }
      @media (prefers-reduced-motion:no-preference){
        .bay-glints, .bay-sloop {animation:bay-glints 3.6s ease-in-out infinite alternate; animation-play-state:var(--bay-motion,paused)}
        .bay-sloop {animation-name:bay-sloop; animation-duration:8s;transform-origin:203px 224px}
      }
    `}</style>
      <defs>
        <radialGradient id={id + "-sky"} cx=".61" cy=".7" r=".66">
          <stop stopColor={gold} />
          <stop offset=".24" stopColor={ember} />
          <stop offset=".56" stopColor="#73311c" />
          <stop offset="1" stopColor={ink} />
        </radialGradient>
        <linearGradient id={id + "-sun"} x2="0" y2="1">
          <stop stopColor="#ffcd80" />
          <stop offset=".53" stopColor={gold} />
          <stop offset="1" stopColor={ember} />
        </linearGradient>
        <linearGradient id={id + "-water"} x2="0" y2="1">
          <stop stopColor="#6c321e" />
          <stop offset="1" stopColor={ink} />
        </linearGradient>
        <pattern
          id={id + "-windows"}
          width="42"
          height="42"
          patternUnits="userSpaceOnUse"
        >
          <path d={windows} stroke={gold} strokeWidth="1.6" />
        </pattern>
        <pattern
          id={id + "-pixels"}
          width="3"
          height="3"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M0 0H3V3H0ZM.35 1.5a1.15 1.15 0 1 0 2.3 0a1.15 1.15 0 1 0-2.3 0"
            fill="#101312"
            fillRule="evenodd"
          />
        </pattern>
        <path
          id={id + "-city"}
          d="M316 178V166H330V153H338V157H348V143H354V134H365V149H371V128H380V148H385V138H391L400 83L409 138H416V120H427V141H433V102Q434 88 441 88Q448 88 449 102V134H455V110H463V106H472V126H475V144H481V114H492V140H500V178Z"
        />
        <path
          id={id + "-fir"}
          stroke="#48291d"
          strokeWidth=".8"
          d="M0 0L-3 10H-1L-5 17L-2 16L-7 24L-3 23L-8 29L-1 28V34H1V28L8 29L4 22L7 24L3 16L6 18L2 10H4Z"
        />
      </defs>
      <path fill={paint("sky")} d="M0 0H500V180H0Z" />
      <path d={stars} stroke={gold} strokeWidth="1.1" opacity=".53" />
      <path
        d="M57 42h5m-2.5 -2v4M220 30h5m-2.5-2v4M453 58h5m-2.5-2v4"
        stroke={gold}
      />
      <circle cx="306" cy="112" r="67" fill={paint("sun")} />
      <path
        d="M1 84H85M25 80H101M159 94H252M176 91H239M325 72H460M347 69H431M421 48H500M342 113H462M369 108H419"
        stroke="#9c361e"
        strokeWidth="1.6"
        opacity=".78"
      />
      <path
        d="M0 89H46M49 90H75M198 98H264M339 70H382M42 102H92M445 78H500"
        stroke={ember}
        strokeWidth="2"
      />
      <path
        fill="#983b1e"
        d="M0 132L30 115L54 132L87 110L151 152L197 124L220 135L248 130L273 156L290 147L308 156L354 137L380 151L403 119L470 146L500 135V183H0Z"
      />
      <path
        fill="#55281b"
        d="M0 96L36 112L55 123L71 120L98 140L123 133L175 156L211 144L252 155L293 167L336 146L362 154L413 147L500 130V180H0Z"
      />
      <use href={"#" + id + "-city"} fill={ink} stroke={ink} strokeWidth="2" />
      <use href={"#" + id + "-city"} fill={paint("windows")} />
      <path
        d="M400 78V96L393 141M401 107V142M433 128V101Q435 85 444 89M430 110H449M455 140V110H463M360 135H354V144"
        stroke={gold}
        strokeWidth="1.4"
      />
      <path
        fill={ink}
        d="M0 120L38 138L57 155L100 158L132 167L178 171L212 163L244 172L284 168L327 171L333 157L375 164L397 147L412 155L454 141L500 151V182H0Z"
      />
      <path d={street} stroke={ember} strokeWidth="1.4" />
      <path fill={paint("water")} d="M0 177H500V268H0Z" />
      <path d={tide} stroke={ink} strokeWidth="2.5" />
      <path d={glitter} stroke={ember} strokeWidth="2" opacity=".65" />
      <path d={trail} stroke={gold} strokeWidth="1.5" className="bay-glints" />
      <path
        stroke={ember}
        strokeWidth="1.6"
        d="M72 185H113M104 191H151M88 199H129M117 204H136M98 211H121M96 225H109M402 181H463M433 185H446M437 191H452M400 199H423M159 237H186M55 244H100M134 258H165"
      />
      <path d={suspension} stroke="#8a351c" strokeWidth="1.15" />
      <path d={cable} stroke={ink} strokeWidth="3.5" />
      <path
        d={cable}
        stroke={ember}
        strokeWidth="1.6"
        transform="translate(0 -1)"
      />
      <path
        d={cable}
        stroke="#9c4124"
        strokeWidth="1.5"
        transform="translate(5 4)"
      />
      <Tower x={114} y={30} scale={1} />
      <Tower x={276} y={85} scale={0.59} />
      <g transform="matrix(1 .063 0 1 0 130)">
        <path d="M0 1H432" stroke={ink} strokeWidth="10" />
        <path d={truss} stroke="#b5461c" strokeWidth="1.2" />
        <path d="M0 -2H426" stroke={ember} strokeWidth="2" />
        <path
          d="M0 -5H426"
          stroke={gold}
          strokeWidth="1.8"
          strokeDasharray="2 7"
        />
      </g>
      <g stroke="#171715" strokeWidth="2">
        <path d="M171 65l8 4 6-6m10-11 6 3 5-4m5 16 5 3 5-4" />
      </g>
      <g className="bay-sloop">
        <path d="M177 221L227 219L218 227H184Z" fill={ink} stroke={ember} />
        <path
          d="M202 182V222M178 221L225 219"
          stroke={gold}
          strokeWidth="1.6"
        />
        <path
          d="M199 189L182 218L199 216ZM205 185L206 216L224 216Z"
          fill={gold}
        />
        <path
          d="M181 231H220M196 235H214M186 240H203"
          stroke={ember}
          strokeWidth="1.7"
        />
      </g>
      <g fill="#1c1a15">
        <path d="M0 122L37 156L58 160L81 181L104 192L64 197L33 210L0 224ZM500 139L449 180L403 201L414 211L349 233L391 242L337 268H500Z" />
        {[
          [6, 93, 2],
          [18, 117, 1.32],
          [30, 110, 1.72],
          [45, 134, 1.26],
          [58, 146, 0.99],
          [72, 157, 0.75],
          [420, 185, 0.88],
          [430, 166, 1.25],
          [443, 177, 1.1],
          [457, 149, 1.67],
          [468, 131, 2.1],
          [481, 153, 1.54],
          [492, 112, 2.68],
        ].map(([x, y, scale]) => (
          <use
            key={x}
            href={"#" + id + "-fir"}
            transform={`translate(${x} ${y}) scale(${scale})`}
          />
        ))}
      </g>
      <path
        d="M0 205H26L43 199H58M34 191H90M370 234H389L412 225H435M393 211H446M328 255H380"
        stroke="#914224"
        strokeWidth="2"
      />
      <path d="M0 0H500V268H0Z" fill={paint("pixels")} opacity=".72" />
    </svg>
  );
});
