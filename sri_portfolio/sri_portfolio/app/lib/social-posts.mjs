// Curated from Sri's public timeline on 2026-12-14. Status IDs are strings.
// The Agent Wars update appeared twice. Keep the original with the photo.
// These summaries are local so the reader works without signing in to X.
export const xProfile = "https://x.com/srisubspace";

function post(id, status, date, title, summary) {
  return {
    id,
    platform: "X",
    href: xProfile + "/status/" + status,
    date,
    dateLabel: new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      timeZone: "UTC",
    }).format(new Date(date)),
    title,
    summary,
  };
}

export const agentWars = post(
  "agent-wars",
  "2132533483105071588",
  "2026-12-14",
  "Offseason at Agent Wars",
  "Our AI agent competed at Agent Wars. My favorite part of building it is the harness. It gives the model context and tools, and checks its work.",
);
export const xPosts = [
  agentWars,
  post(
    "portable-context",
    "2132526182633439679",
    "2026-12-14",
    "Sharing context across tools",
    "I use Claude Code and Cursor every day. When I want both to remember an instruction, I put it in a file.",
  ),
  post(
    "expertise",
    "2130523233539481921",
    "2026-12-08",
    "What makes an expert?",
    "Claude can do Einstein’s math for me. Understanding it and knowing what to do next is still on me.",
  ),
  post(
    "steering-agents",
    "2130394374055821807",
    "2026-12-08",
    "Steering a coding agent",
    "The more I let an agent do on its own, the more I need to know my codebase, what the agent can see and what it can change.",
  ),
];
