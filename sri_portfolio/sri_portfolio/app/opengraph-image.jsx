import { ImageResponse } from "next/og";

export const alt =
  "Harness engineering for AI agents. Sri Ujjwal Reddy, Founding Engineer at Offseason.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    <div
      style={{
        display: "flex",
        width: "100%",
        height: "100%",
        padding: "65px 76px",
        flexDirection: "column",
        background: "#f7f2e7",
        color: "#252338",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 25,
          paddingBottom: 23,
          borderBottom: "2px dashed #b5a9bf",
        }}
      >
        <span style={{ color: "#574180", fontSize: 46, fontWeight: 700, fontStyle: "italic", lineHeight: 1 }}>
          sri.
        </span>
        <span style={{ fontSize: 32, fontWeight: 700 }}>Sri Ujjwal Reddy</span>
      </div>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "flex-start",
          marginTop: 59,
          fontSize: 84,
          fontWeight: 700,
          letterSpacing: -4,
          lineHeight: 1.13,
        }}
      >
        <span>Harness engineering</span>
        <div style={{ display: "flex", position: "relative", color: "#574180" }}>
          <span
            style={{
              position: "absolute",
              left: 1,
              right: -8,
              bottom: 2,
              height: 18,
              background: "#e4d6f4",
              transform: "rotate(-1.5deg)",
            }}
          />
          <span style={{ position: "relative" }}>for AI agents.</span>
        </div>
      </div>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          marginTop: "auto",
          paddingTop: 26,
          borderTop: "2px dashed #b5a9bf",
          fontSize: 28,
          color: "#51495e",
        }}
      >
        <span>Founding Engineer at Offseason</span>
        <span>sriujjwalreddy.com</span>
      </div>
    </div>,
    size,
  );
}
