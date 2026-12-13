// A single example from the case, rendered as text so labels stay crisp.
export default function FactoryProof() {
  return (
    <svg
      viewBox="0 0 480 210"
      aria-hidden="true"
      fill="none"
      fontFamily="ui-monospace, monospace"
    >
      <path
        stroke="#82ad9d"
        strokeWidth="2"
        d="M55 68v92m0-87q0 37 43 37h325M98 110q28 0 48 35t48 35h229"
      />
      <circle cx="55" cy="70" r="5" fill="#a9decc" />
      <circle cx="55" cy="160" r="5" fill="#a9decc" />
      <text x="48" y="38" fill="#f7f6ec" fontSize="20">
        Does --version print the version?
      </text>
      <g fontSize="18" fill="#f7f6ec">
        <text x="134" y="96">
          Original
        </text>
        <text x="202" y="166">
          Change
        </text>
      </g>
      {[
        [110, "#f5aa89", "Fail", "M354 105l10 10m0-10-10 10"],
        [180, "#90e8bf", "Pass", "M352 180l5 5 9-11"],
      ].map(([y, color, result, path]) => (
        <g key={result}>
          <rect
            x="334"
            y={y - 20}
            width="105"
            height="40"
            rx="20"
            fill="#132926"
            stroke={color}
          />
          <path
            d={path}
            stroke={color}
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <text x="375" y={y + 6} fontSize="18" fill={color}>
            {result}
          </text>
        </g>
      ))}
    </svg>
  );
}
