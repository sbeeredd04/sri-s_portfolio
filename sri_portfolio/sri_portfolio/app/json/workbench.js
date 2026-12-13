// Source audit: docs/research/github-refresh-2026-09-15.json and github-source-samples-2026-09-15.json.
export const workbenchProjects = [
  {
    id: "food-thought",
    name: "Food Thought",
    category: "TEAM WORKFLOW · PROTOTYPE",
    description:
      "A staff-management prototype with separate views for employees and managers: schedules, requests, training, and alerts.",
    stack: ["Next.js", "React"],
    url: "https://github.com/sbeeredd04/FoodThought",
    story: [
      {
        title: "One workplace, two perspectives",
        body: "I explored how the same schedule could serve people doing the work and people organizing it. The prototype separates those views while keeping the day-to-day tasks close at hand.",
      },
    ],
  },
  {
    id: "nous",
    name: "Nous",
    category: "AI SYSTEM · EXPERIMENT",
    description:
      "An experiment with background reasoning, memory, and a conversational foreground. A place to explore how a system might carry context between interactions.",
    stack: ["Python"],
    url: "https://github.com/sbeeredd04/Nous",
    story: [
      {
        title: "A thought that continues",
        body: "The architecture separates a background loop from the part that talks to a person. Its memory and simulated internal states are experiments in software behavior, not evidence of consciousness.",
      },
    ],
  },
  {
    id: "psych",
    name: "Psych",
    category: "CONVERSATIONAL INTERFACE · PROTOTYPE",
    description:
      "A chat-interface experiment around personal reflection, with messages, file input, audio playback, and settings.",
    stack: ["TypeScript", "Next.js"],
    url: "https://github.com/sbeeredd04/psych",
    story: [
      {
        title: "Exploring a more supportive interface",
        body: "The work brings several kinds of input into a conversation. It is an early software prototype, not a clinically validated mental-health product.",
      },
    ],
  },
];
