import { ImageResponse } from "next/og";
import {
  portfolioProject,
  portfolioProjects,
} from "../../../lib/portfolio-projects.js";

export const dynamic = "force-static";
export function generateStaticParams() {
  return portfolioProjects.map(({ slug }) => ({ slug }));
}

export async function GET(_request, { params }) {
  const { slug } = await params;
  const project = portfolioProject(slug);
  if (!project) return new Response(null, { status: 404 });
  const description =
    project.description.length > 142
      ? project.description.slice(0, 139).replace(/\s+\S*$/, "") + "…"
      : project.description;
  return new ImageResponse(
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        width: "100%",
        height: "100%",
        padding: "62px 76px",
        color: "#fff8e7",
        background: "#102a2b",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          fontSize: 30,
        }}
      >
        <b>Sri Ujjwal Reddy</b>
        <span style={{ color: "#a1dbcb" }}>
          Portfolio / {project.year || "Portfolio"}
        </span>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
        <div
          style={{
            fontSize: project.name.length > 28 ? 64 : 86,
            fontWeight: 700,
            letterSpacing: -3,
          }}
        >
          {project.name}
        </div>
        <div style={{ fontSize: 34, lineHeight: 1.27, color: "#e6e9df" }}>
          {description}
        </div>
      </div>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 22,
          fontSize: 24,
          color: "#ffb482",
          borderTop: "1px solid #4f6a67",
          paddingTop: 25,
        }}
      >
        <svg width="102" height="32" viewBox="0 0 102 32">
          <path
            d="M3 16H98 M20 16C41 16 37 4 54 4H84"
            fill="none"
            stroke="#e6e9df"
            strokeWidth="2"
          />
          {[6, 38, 69, 96].map((x) => (
            <circle key={x} cx={x} cy="16" r="5" fill="#ffb482" />
          ))}
        </svg>
        {project.category}
      </div>
    </div>,
    { width: 1200, height: 630 },
  );
}
