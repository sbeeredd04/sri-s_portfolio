import * as T from "three";
import { WORLD_TIME_ZONE } from "./world-time.mjs";
import { home } from "./tide-home.mjs";
import { gardens } from "./tide-gardens.mjs";
import { rails, width } from "./tide-plan.mjs";

const calendar = new Intl.DateTimeFormat("en-US", {
  month: "numeric",
  day: "numeric",
  timeZone: WORLD_TIME_ZONE,
});

// Recurring local calendar dates, inclusive MMDD. A smaller end date wraps
// around New Year's Day. Weather and time-of-day previews leave this alone.
const seasons = [{ id: "christmas", from: 1201, through: 105 }];
export function waterfrontEvent(now) {
  const parts = calendar.formatToParts(now);
  const date =
    Number(parts.find((p) => p.type === "month").value) * 100 +
    Number(parts.find((p) => p.type === "day").value);
  return (
    seasons.find(({ from, through }) =>
      from <= through
        ? date >= from && date <= through
        : date >= from || date <= through,
    )?.id ?? null
  );
}

const vec = (x, y, z) => new T.Vector3(x, y, z);
const up = vec(0, 1, 0);
const brass = new T.Color(0xdca35b),
  lacquer = new T.Color(0xb33328);
const stem = new T.Color(0x163526);
const greens = [0x24513b, 0x326347, 0x507454, 0x214935, 0x406b50].map(
  (c) => new T.Color(c),
);

// Fixed face of the Home lintel in tide_home.py, ahead of the door track.
// Each pair of brass clips carries one loop of cut fir.
function garlands(grade, attach) {
  const [x, , z] = home.door;
  const lintel = [];
  for (const offset of [-3.7, -1.85, 0, 1.85, 3.7])
    lintel.push(vec(x + offset, 3.34, z - 0.016));
  attach(lintel, vec(0, 0, 1), 0.171, 0.087, 0.217);

  // Follow the actual bridge rail and match its post spacing in tide-paths.
  // All of the greenery and fittings hang on the water side of each post.
  for (const [a, b, span] of rails) {
    if (
      !span ||
      b[1] !== gardens.home.bounds[3] ||
      Math.abs(b[0] - x) !== width / 2
    )
      continue;
    const first = vec(b[0], 0.937, b[1]);
    const last = vec(a[0], 0.937, a[1]);
    const count = Math.ceil(first.distanceTo(last) / 1.92);
    const side = Math.sign(b[0] - x);
    const posts = [];
    for (let j = 0; j <= 4; j++) {
      const post = first.clone().lerp(last, j / count);
      post.y += grade?.(post.x, post.z) ?? 0;
      post.x += side * 0.024;
      // Keep the first 24 mm collar clear of the perpendicular apron rail.
      if (!j) post.z += 0.025;
      posts.push(post);
    }
    attach(posts, vec(side, 0, 0), 0.137, 0, 0.156);
  }
}

// One indexed surface per finish. All measurements are in metres.
function surface() {
  const positions = [],
    colors = [],
    indices = [];
  function vertex(p, color, shade = 1) {
    positions.push(p.x, p.y, p.z);
    colors.push(color.r * shade, color.g * shade, color.b * shade);
    return positions.length / 3 - 1;
  }
  function quad(a, b, c, d) {
    indices.push(a, b, c, a, c, d);
  }
  // Turn an axial profile. Alternating ribs catch separate highlights on
  // the pressed-metal pendants, which have a narrower collar and a finial.
  function profile(start, end, sections, color, sides = 6, flute = 0) {
    const dir = end.clone().sub(start).normalize();
    const u = dir
      .clone()
      .cross(Math.abs(dir.y) < 0.95 ? up : vec(1, 0, 0))
      .normalize();
    const v = dir.clone().cross(u);
    let prev;
    for (const [t, r, paint = color] of sections) {
      const centre = start.clone().lerp(end, t);
      const base = positions.length / 3;
      for (let j = 0; j < sides; j++) {
        const theta = (j * Math.PI * 2) / sides;
        const radius = r * (j % 2 ? 1 - flute : 1);
        const p = centre
          .clone()
          .addScaledVector(u, radius * Math.cos(theta))
          .addScaledVector(v, radius * Math.sin(theta));
        vertex(p, paint, j % 2 ? 1 - flute : 1);
        const k = (j + 1) % sides;
        if (prev !== undefined) quad(prev + j, prev + k, base + k, base + j);
      }
      prev = base;
    }
  }
  function mesh(name, finish) {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute(
      "position",
      new T.Float32BufferAttribute(positions, 3),
    );
    geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    const result = new T.Mesh(
      geometry,
      new T.MeshStandardMaterial({ vertexColors: true, ...finish }),
    );
    result.name = name;
    return result;
  }
  return { vertex, quad, profile, mesh };
}

function christmas(group, small, grade) {
  const foliage = surface(),
    metal = surface(),
    lights = [];
  // Local seed keeps the cut branch lengths stable between views and honours
  // the scene's own random streams for weather, boats and vegetation.
  let seed = 1213;
  const sample = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;

  // A central green rib carries folded needle fans, alternating around
  // the cord. Overlap the cut ends in the middle of each shallow swag.
  function spray(p, axis, normal, phase, sign) {
    const radial = up
      .clone()
      .multiplyScalar(Math.cos(phase))
      .addScaledVector(normal, Math.sin(phase));
    const across = axis.clone().cross(radial);
    const tint = greens[Math.floor(sample() * greens.length)];
    const tip = p
      .clone()
      .addScaledVector(axis, sign * (0.117 + sample() * 0.067))
      .addScaledVector(radial, 0.077 + sample() * 0.032);
    const row = (t, a, depth, shade) =>
      foliage.vertex(
        p
          .clone()
          .lerp(tip, t)
          .addScaledVector(across, a)
          .addScaledVector(radial, depth),
        tint,
        shade,
      );
    foliage.quad(
      row(0, -0.014, 0, 0.5),
      row(0, 0.014, 0, 0.5),
      row(0.98, 0.003, 0, 1),
      row(0.98, -0.003, 0, 1),
    );
    const n = small ? 4 : 5;
    for (let j = 0; j < n; j++) {
      const t = (j / n) * 0.77;
      const w = (0.045 + sample() * 0.013) * (1 - 0.72 * t);
      for (const s of [-1, 1]) {
        const low = row(t, 0, 0, 0.55);
        const ridge = row(t + 0.145, s * w * 0.49, 0.01, 0.92);
        const high = row(t + 0.265, s * w, 0, 1.24);
        const inner = row(t + 0.224, 0, 0, 0.84);
        foliage.quad(low, ridge, high, inner);
      }
    }
  }
  garlands(grade, (posts, normal, offset, rise, sag) => {
    const portal = normal.z === 1;
    const face = normal.clone().multiplyScalar(portal ? 1 : -1);
    const hooks = posts.map((p) => {
      const hook = p.clone().addScaledVector(normal, offset);
      hook.y += rise;
      metal.profile(
        p,
        hook,
        [
          [0, 0.012],
          [0.87, 0.012],
          [0.9, 0.024],
          [1, 0.024],
        ],
        brass,
      );
      return hook;
    });
    for (let h = 1; h < hooks.length; h++) {
      const a = hooks[h - 1],
        b = hooks[h];
      const axis = b.clone().sub(a).normalize();
      const at = (t) =>
        a
          .clone()
          .lerp(b, t)
          .addScaledVector(up, -4 * sag * t * (1 - t));
      const n = Math.ceil(a.distanceTo(b) / 0.104);
      for (let j = 0; j < n; j++) {
        foliage.profile(
          at(j / n),
          at((j + 1) / n),
          [
            [0, 0.037],
            [1, 0.037],
          ],
          stem,
          5,
        );
        const t = (j + 0.5) / n;
        const phase = j * 2.4 + sample() * 0.39;
        const count = small ? 2 : 3;
        for (let k = 0; k < count; k++)
          spray(
            at(t),
            axis,
            normal,
            phase + (k * 2 * Math.PI) / count,
            t < 0.5 ? 1 : -1,
          );
      }
      for (const t of [0.228, 0.5, 0.772]) {
        const centre = at(t);
        const top = centre
          .clone()
          .addScaledVector(face, 0.064)
          .addScaledVector(up, -0.061);
        const end = top
          .clone()
          .addScaledVector(up, t === 0.5 ? -0.122 : -0.101);
        const color = t === 0.5 ? lacquer : brass;
        metal.profile(
          centre,
          top,
          [
            [0, 0.004],
            [1, 0.004],
          ],
          brass,
          4,
        );
        metal.profile(
          top,
          end,
          [
            [0, 0.012, brass],
            [0.12, 0.012, brass],
            [0.21, 0.03],
            [0.46, 0.046],
            [0.71, 0.032],
            [0.89, 0.01],
            [1, 0.003, brass],
          ],
          color,
          12,
          0.15,
        );
      }
      for (let j = 0; j < 10; j++) {
        const centre = at((j + 0.5) / 10);
        const socket = centre
          .clone()
          .addScaledVector(up, Math.sin(j * 1.86) * 0.052)
          .addScaledVector(face, 0.089);
        const bulb = socket.clone().addScaledVector(up, -0.026);
        foliage.profile(
          centre,
          socket,
          [
            [0, 0.0026],
            [1, 0.0026],
          ],
          stem,
          3,
        );
        metal.profile(
          socket,
          bulb,
          [
            [0, 0.01],
            [0.52, 0.011],
          ],
          brass,
          5,
        );
        lights.push(bulb);
      }
    }
  });

  const branch = foliage.mesh("Silver fir", {
    roughness: 0.81,
    side: T.DoubleSide,
  });
  const pendants = metal.mesh("Fluted brass & enamel", {
    roughness: 0.29,
    metalness: 0.67,
  });
  const bulbs = new T.InstancedMesh(
    new T.SphereGeometry(1, 7, 4),
    new T.MeshBasicMaterial(),
    lights.length,
  );
  bulbs.name = "Warm glass";
  const shape = new T.Matrix4().makeScale(0.018, 0.021, 0.018);
  lights.forEach((p, i) => bulbs.setMatrixAt(i, shape.setPosition(p)));
  group.add(branch, pendants, bulbs);

  const tint = new T.Color();
  let lastTick, lastLight;
  return (elapsed, sky, still) => {
    const tick = still ? -1 : Math.floor(elapsed * 12);
    if (tick === lastTick && sky === lastLight) return;
    lastTick = tick;
    lastLight = sky;
    const gain = sky === "day" ? 1.24 : sky === "night" ? 1.94 : 2.26;
    for (let i = 0; i < bulbs.count; i++) {
      const wave = still ? 1 : 1 + 0.105 * Math.sin(tick * 0.108 + i * 2.67);
      const power = gain * wave;
      bulbs.setColorAt(
        i,
        tint.setRGB(
          power,
          power * (0.57 + 0.052 * Math.cos(i * 2)),
          power * 0.206,
        ),
      );
    }
    bulbs.instanceColor.needsUpdate = true;
  };
}

export function waterfrontEvents(small, grade) {
  const group = new T.Group();
  const arrival = vec(home.door[0], 1, gardens.home.bounds[3]);
  group.name = "Waterfront calendar";
  let event, minute, light;
  function clear() {
    for (const model of group.children) {
      if (model.isInstancedMesh) model.dispose();
      model.geometry.dispose();
      model.material.dispose();
    }
    group.clear();
    light = undefined;
  }
  return {
    group,
    update(elapsed, sky, still, now = Date.now(), camera) {
      const key = Math.floor(now / 60000);
      if (key !== minute) {
        minute = key;
        const next = waterfrontEvent(now);
        if (next !== event) {
          clear();
          event = next;
          if (event === "christmas") light = christmas(group, small, grade);
        }
      }
      group.visible =
        Boolean(light) &&
        (!camera || camera.position.distanceToSquared(arrival) < 66 * 66);
      if (group.visible) light(elapsed, sky, still);
    },
    dispose() {
      clear();
      event = minute = undefined;
    },
  };
}
