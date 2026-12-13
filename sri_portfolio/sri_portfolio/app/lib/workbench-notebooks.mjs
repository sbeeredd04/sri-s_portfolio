// The physical notebooks and their keyboard controls share one reading order.
export const workbenchNotebooks = [
  {
    id: "food-thought",
    name: "Food Thought",
    line: "A shared working day",
    color: "#91aba5",
    x: -1.16,
    turn: 0.055,
  },
  {
    id: "nous",
    name: "Nous",
    line: "A thought that continues",
    color: "#b1a1bf",
    x: 0,
    turn: -0.025,
  },
  {
    id: "psych",
    name: "Psych",
    line: "A conversation in several forms",
    color: "#b5a481",
    x: 1.16,
    turn: -0.06,
  },
];

export function folioLeaves(project) {
  return [
    { title: "Project brief", body: project.description },
    ...(project.story || []).filter(section => section.title && section.body),
  ];
}
