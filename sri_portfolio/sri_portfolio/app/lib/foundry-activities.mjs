import { madeCampus } from "./made-campus-data.mjs";

// Campus-local metres. The film plaza is a 5cm stone skin above the site datum.
// Positions are shared by the actors, their props and exported-mesh clearance tests.
export const foundryActivityFloor = madeCampus.landscape.groundDatum + 0.05;
export const foundryActivities = [
  {
    id: "designer",
    role: "discuss",
    position: [-8, 7],
    yaw: Math.PI / 2,
    variation: 0,
    phase: 0,
  },
  {
    id: "collaborator",
    role: "listen",
    position: [-6.4, 7],
    yaw: -Math.PI / 2,
    variation: 3,
    phase: 1.4,
  },
  {
    id: "camera-operator",
    role: "operate",
    position: [-2, 8.2],
    yaw: Math.PI,
    variation: 2,
    phase: 2.1,
  },
  {
    id: "reviewer",
    role: "review",
    position: [10, 10],
    yaw: Math.PI,
    variation: 4,
    phase: 3.7,
  },
  {
    id: "west-visitor",
    role: "walk",
    route: [
      [-11, -3],
      [-11, 4],
    ],
    variation: 1,
    phase: 4.4,
  },
  {
    id: "east-visitor",
    role: "walk",
    route: [
      [11, -3],
      [11, 6],
    ],
    variation: 5,
    phase: 9.2,
  },
];

// Conservative swept body/prop envelope, including elbows, walk stride and hand props.
export const foundryActivityEnvelope = { radius: 0.64, height: 1.82 };
export const foundryActivityProps = {
  operate: {
    position: [0, 1.06, 0.34],
    size: [0.35, 0.065, 0.23],
    radius: 0.018,
  },
  review: {
    position: [0, 1.08, 0.35],
    size: [0.34, 0.035, 0.25],
    radius: 0.015,
  },
};

export function advanceFoundryClock(time, delta, animate) {
  return animate ? time + Math.min(0.05, Math.max(0, delta)) : time;
}

const smooth = (t) => t * t * (3 - 2 * t);
const pulse = (t, from, until) => {
  const enter = Math.min(1, Math.max(0, (t - from) / 0.65));
  const leave = Math.min(1, Math.max(0, (until - t) / 0.65));
  return smooth(enter) * smooth(leave);
};

export function foundryActivityAt(actor, elapsed) {
  const t = elapsed + actor.phase;
  const result = {
    position: actor.position,
    yaw: actor.yaw || 0,
    speed: 0,
    pose: {},
  };
  if (actor.route) {
    const [a, b] = actor.route;
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const travel = length / 0.85,
      turn = 2.2,
      period = 2 * (travel + turn);
    const cycle = ((t % period) + period) % period;
    const heading = Math.atan2(b[0] - a[0], b[1] - a[1]);
    let distance, yaw;
    if (cycle < travel) {
      distance = cycle / travel;
      yaw = heading;
      result.speed = 0.85;
    } else if (cycle < travel + turn) {
      distance = 1;
      yaw = heading + Math.PI * smooth((cycle - travel) / turn);
    } else if (cycle < travel * 2 + turn) {
      distance = 1 - (cycle - travel - turn) / travel;
      yaw = heading + Math.PI;
      result.speed = 0.85;
    } else {
      distance = 0;
      yaw =
        heading +
        Math.PI +
        Math.PI * smooth((cycle - travel * 2 - turn) / turn);
    }
    return {
      ...result,
      position: [
        a[0] + (b[0] - a[0]) * distance,
        a[1] + (b[1] - a[1]) * distance,
      ],
      yaw,
    };
  }
  const cycle = ((t % 9) + 9) % 9;
  if (actor.role === "discuss") {
    const gesture = pulse(cycle, 0.5, 4.2);
    result.pose = {
      left: [-0.26, 0.98, 0.18],
      right: [
        0.29 + gesture * 0.12,
        0.92 + gesture * 0.35,
        0.12 + gesture * 0.23,
      ],
    };
  } else if (actor.role === "listen") {
    const reply = pulse(cycle, 4.5, 8.3);
    result.pose = {
      left: [-0.25 - reply * 0.1, 0.94 + reply * 0.26, 0.16 + reply * 0.19],
    };
  } else if (actor.role === "operate") {
    // Both hands remain on the handset; small control adjustments are distinct from a wave.
    result.pose = {
      left: [-0.17, 1.08, 0.35],
      right: [
        0.13 + Math.sin(t * 1.6) * 0.025,
        1.1,
        0.35 + Math.sin(t * 0.9) * 0.025,
      ],
    };
  } else if (actor.role === "review") {
    const tap = pulse(cycle, 2.1, 3.7);
    result.pose = {
      left: [-0.16, 1.09, 0.35],
      right: [0.1 - tap * 0.13, 1.12 + tap * 0.1, 0.35 + tap * 0.035],
    };
  }
  return result;
}
