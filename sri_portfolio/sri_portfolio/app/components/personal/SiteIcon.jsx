// The directory, local shelf and lab share a symbol for each destination.
const icons = {
  work: "M3 7h18v14H3zM8 7V4h8v3M3 12q9 4 18 0M12 12v3",
  catalog: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  skills: "m8 6-6 6 6 6m8-12 6 6-6 6M14 4l-4 16",
  journey:
    "M7 6h10a3 3 0 0 1 0 6H7a3 3 0 0 0 0 6h10M7 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0m14 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
  writing: "M4 20l1-5L17 3q1-1 2 0l2 2q1 1 0 2L9 19zM15 5l4 4M13 20h8",
  resume: "M5 2h10l4 4v16H5zM14 2v6h5M9 12h6M9 16h5",
  contact: "M2.5 5h19v14h-19zM3 6l9 7 9-7",
  about: "M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21c0-9 16-9 16 0",
  music:
    "M9 17V6l12-3v12M9 10l12-3M9 17c0 5-7 5-7 1 0-2 4-4 7-1M21 15c0 5-7 5-7 1 0-2 4-4 7-1",
  shows: "M2 6h20v14H2zM9 10l6 3-6 3zM8 2l4 4 4-4",
  notes:
    "M1 20l7-14 5 9 4-7 6 12zM5 12l3-1 3 1M16 4a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0",
  socials: "M3 4h18v13H10l-5 4v-4H3zM8 10h.2M12 10h.2M16 10h.2",
  discoveries:
    "M10 2c0 6 2 9 8 9-6 0-8 2-8 10 0-8-2-10-8-10 6 0 8-3 8-9ZM19 2v5m-2.5-2.5h5M19 16v5m-2.5-2.5h5",
  story: "M2 5q5-2 10 1 5-3 10-1v15q-5-2-10 0-5-2-10 0zM12 6v14",
  aether: "M4 4C11-3 27 13 20 20S-3 11 4 4ZM20 4C13-3-3 13 4 20S27 11 20 4Z",
  gitcue:
    "M6 3v12m0 0a3 3 0 1 1 0 6 3 3 0 1 1 0-6ZM18 9a3 3 0 1 1 0-6 3 3 0 1 1 0 6ZM6 15c8 0 12-1 12-6",
  agentex: "M12 12c3-6 10-6 10 0s-7 6-10 0S2 6 2 12s7 6 10 0Z",
  "zsh-autocomplete": "M2 4h20v16H2zM6 9l3 3-3 3M12 15h5",
};
export default function SiteIcon({ id, size = 17, className }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth={id === "socials" ? 2 : 1.65}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={icons[id] || icons.work} />
    </svg>
  );
}
