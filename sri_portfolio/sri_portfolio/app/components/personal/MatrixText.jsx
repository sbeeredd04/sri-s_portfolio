import { memo } from "react";
import { matrixText } from "../../lib/matrix-text.mjs";

// One stroke for the whole inscription. Keep the actual label selectable
// by screen readers and match the surrounding type's cap height.
export default memo(function MatrixText({ text, className }) {
  const sign = matrixText(text);
  if (!sign) return <span className={className}>{text}</span>;
  return (
    <span
      className={className}
      style={{ display: "inline-block", maxWidth: "100%" }}
    >
      <span className="sr-only">{text}</span>
      <svg
        aria-hidden="true"
        focusable="false"
        viewBox={"0 0 " + sign.width + " 7"}
        width={sign.width * 0.11 + "em"}
        style={{ display: "block", maxWidth: "100%", height: "auto" }}
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth=".855"
      >
        <path d={sign.path} />
      </svg>
    </span>
  );
});
