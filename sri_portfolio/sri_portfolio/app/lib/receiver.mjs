// The sample mirrors the two lines in the Harness lab. No network or model
// request is needed to run both sides of the regression check.
export function compareSearch(spaces) {
  const query = spaces ? " Bay " : "Bay";
  const expected = "bay";
  const before = query.toLowerCase();
  const after = query.trim().toLowerCase();
  return {
    query,
    before,
    after,
    caught: before !== expected && after === expected,
  };
}

export const channels = [
  {
    id: "home",
    name: "Home",
    screen: "San Francisco",
    destination: "/explore?place=foundry&tour=hands-on",
    invitation: "Take the four-stop 3D tour",
  },
  {
    id: "foundry",
    name: "Foundry",
    screen: "Regression test",
    destination:
      "/explore?place=foundry&camera=desk&stop=workshop&item=evaluation",
    invitation: "Review a draft in the 3D lab",
  },
  {
    id: "after-hours",
    name: "After hours",
    screen: "On the turntable",
    destination: "/explore?place=after-hours&camera=desk&stop=cinema",
    invitation: "Pick a show in the 3D cinema",
  },
  {
    id: "fieldnotes",
    name: "Fieldnotes",
    screen: "Editing desk",
    destination:
      "/explore?place=fieldnotes&camera=desk&stop=lookout&item=golden-gate",
    invitation: "Make a postcard at the 3D lookout",
  },
];

export function dialPosition(pos) {
  return Math.max(0, Math.min(channels.length - 1, pos));
}

export function channelIndex(pos) {
  return Math.round(dialPosition(pos));
}
