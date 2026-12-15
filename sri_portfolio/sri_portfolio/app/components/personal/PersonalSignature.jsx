const strokes = [
  "M28 14c-4-5-18-3-18 4 0 7 17 2 17 9 0 8-15 10-20 4",
  "M36 34V14",
  "M36 24c2-8 6-11 13-10",
  "M57 16v18",
];

export default function PersonalSignature({ draw = false }) {
  return (
    <svg className="personal-signature" viewBox="0 0 88 44" aria-hidden="true">
      {(draw ? strokes : [strokes.join("")]).map((d) => (
        <path
          key={d}
          className="signature-stroke"
          pathLength="1"
          d={d}
          fill="none"
          stroke="currentColor"
          strokeWidth="5.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
      <circle
        className="signature-i-dot"
        cx="57"
        cy="6"
        r="3.2"
        fill="currentColor"
      />
      <circle
        className="signature-period"
        cx="74"
        cy="32"
        r="4"
        fill="currentColor"
      />
    </svg>
  );
}
