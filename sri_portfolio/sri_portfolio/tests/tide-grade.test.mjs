import test, { after } from "node:test";
import assert from "node:assert/strict";
import { Matrix4, Texture, Vector3, Triangle } from "three";
import { walkingRise } from "../app/lib/tide-grade.mjs";
import { bridges } from "../app/lib/tide-survey.mjs";
import { rails, paving, terraces, width } from "../app/lib/tide-plan.mjs";
import { paths } from "../app/lib/tide-paths.mjs";
import { wayfinding } from "../app/lib/tide-trail.mjs";

const deck = paths(
  [new Texture(), new Texture(), new Texture()],
  false,
  walkingRise,
);
deck.group.updateMatrixWorld(true);
after(() => deck.dispose());
const up = new Vector3(0, 1, 0);
const under = deck.group.children.find(
  (m) => m !== deck.floor && m !== deck.film && !m.isInstancedMesh,
);
const near = (value, target, tolerance) =>
  assert.ok(
    Math.abs(value - target) <= tolerance,
    value + " expected within " + tolerance + " of " + target,
  );
const blend = ([x, z], [X, Z], t) => [x + (X - x) * t, z + (Z - z) * t];

function triangles(mesh, visit) {
  const {
    attributes: { position },
    index,
    drawRange,
  } = mesh.geometry;
  const end = Math.min(index.count, drawRange.start + drawRange.count);
  assert.ok(end > drawRange.start && (end - drawRange.start) % 3 === 0);
  const vertex = (i) =>
    new Vector3()
      .fromBufferAttribute(position, index.getX(i))
      .applyMatrix4(mesh.matrixWorld);
  for (let k = drawRange.start; k < end; k += 3)
    visit(vertex(k), vertex(k + 1), vertex(k + 2));
}

// Resolve height from the actual indexed triangles. A grade-only check
// misses chords that dip through the timber between two samples.
function elevation(mesh) {
  const tris = [];
  triangles(mesh, (a, b, c) => {
    const u = b.clone().sub(a),
      v = c.clone().sub(a);
    const det = u.x * v.z - u.z * v.x;
    assert.ok(Math.abs(det) > 1e-8);
    tris.push({
      a,
      u,
      v,
      det,
      left: Math.min(a.x, b.x, c.x) - 1e-5,
      right: Math.max(a.x, b.x, c.x) + 1e-5,
      back: Math.min(a.z, b.z, c.z) - 1e-5,
      front: Math.max(a.z, b.z, c.z) + 1e-5,
    });
  });
  return (x, z) => {
    for (const t of tris) {
      if (x < t.left || x > t.right || z < t.back || z > t.front) continue;
      const { a, u, v, det } = t;
      const i = ((x - a.x) * v.z - (z - a.z) * v.x) / det,
        j = ((z - a.z) * u.x - (x - a.x) * u.z) / det;
      if (Math.min(i, j, 1 - i - j) >= -0.0001) return a.y + i * u.y + j * v.y;
    }
    assert.fail("Missing deck at " + [x, z]);
  };
}
const wood = elevation(deck.floor),
  soffit = elevation(under);

test("All four arches have a distinct, smooth climb and level landings", () => {
  assert.equal(bridges.length, 4);
  const crests = new Set();
  for (const { path } of bridges) {
    const normal = new Vector3(),
      mid = path.length / 2,
      a = path[mid - 1],
      b = path[mid];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]),
      dx = (b[0] - a[0]) / len,
      dz = (b[1] - a[1]) / len;
    const crest = walkingRise(...blend(a, b, 0.5));
    assert.ok(crest > 0.65 && crest < 2.5);
    crests.add(Math.round(crest * 10));
    let previous = 0,
      priorSlope = 0;
    for (let k = 0; k <= 500; k++) {
      const [x, z] = blend(a, b, k / 500),
        h = walkingRise(x, z, normal);
      assert.ok(h >= 0 && h <= crest + 1e-8);
      if (k <= 250) assert.ok(h >= previous);
      else assert.ok(h <= previous);
      const slope = ((h - previous) * 500) / len;
      assert.ok(Math.abs(slope) < 0.17 && Math.abs(slope - priorSlope) < 0.005);
      near(normal.length(), 1, 1e-6);
      near(-(normal.x * dx + normal.z * dz) / normal.y, slope, 0.003);
      for (const w of [-width / 2, width / 2])
        near(walkingRise(x + w * dz, z - w * dx), h, 1e-6);
      previous = h;
      priorSlope = slope;
    }
    for (const [x, z] of path) {
      assert.equal(walkingRise(x, z, normal), 0);
      assert.ok(normal.equals(up));
    }
  }
  assert.equal(crests.size, bridges.length);
});

test("Every board, seam and miter agrees with the foot height and has a continuous underside", (t) => {
  let error = 0;
  triangles(deck.floor, (a, b, c) => {
    const n = Triangle.getNormal(a, b, c, new Vector3());
    assert.ok(
      n.dot(up) > Math.cos((10 * Math.PI) / 180),
      "reversed or steep board",
    );
    for (const p of [
      a,
      b,
      c,
      a.clone().lerp(b, 0.5),
      b.clone().lerp(c, 0.5),
      c.clone().lerp(a, 0.5),
      a.clone().add(b).add(c).divideScalar(3),
    ]) {
      error = Math.max(error, Math.abs(p.y - walkingRise(p.x, p.z)));
      near(p.y - soffit(p.x, p.z), 0.307, 0.005);
    }
  });
  t.diagnostic(
    "Largest plank contact error " + (error * 1000).toFixed(2) + " mm",
  );
  assert.ok(error < 0.0005, "foot contact must be within half a millimetre");
  triangles(under, (a, b, c) =>
    assert.ok(
      Triangle.getNormal(a, b, c, new Vector3()).y < -0.98,
      "upside-down or detached soffit",
    ),
  );
  const wet = deck.film.geometry.attributes.position,
    dry = deck.floor.geometry.attributes.position;
  assert.equal(wet.count, dry.count);
  for (let i = 0; i < wet.count; i++) {
    const p = new Vector3()
      .fromBufferAttribute(wet, i)
      .applyMatrix4(deck.film.matrixWorld);
    near(p.x, dry.getX(i), 1e-5);
    near(p.y, dry.getY(i) + 0.003, 1e-5);
    near(p.z, dry.getZ(i), 1e-5);
  }
  const landings = new Set(Object.values(terraces));
  assert.equal(landings.size, 4);
  for (const section of paving) {
    const [a, b, c, d] = section;
    const steps = Math.ceil(
      Math.max(
        Math.hypot(a[0] - d[0], a[1] - d[1]),
        Math.hypot(b[0] - c[0], b[1] - c[1]),
      ) / 0.16,
    );
    for (let k = 0; k <= steps; k++) {
      const l = blend(a, d, k / steps),
        r = blend(b, c, k / steps);
      for (const u of [0, 0.25, 0.5, 0.75, 1]) {
        const [x, z] = blend(l, r, u),
          y = wood(x, z);
        if (landings.has(section)) near(y, 0, 1e-6);
        near(y - soffit(x, z), 0.307, 0.005);
      }
    }
  }
});

test("Handrails, wires, fascia, post feet and piers stay seated along both full edges", () => {
  // The batched box meshes distinguish members by section width.
  // Check each continuous course by its centerline above the deck.
  const rows = new Map([
    [0.061, 0.99],
    [0.063, 1.025],
    [0.157, -0.19],
    [0.159, -0.134],
    [0.164, -0.082],
  ]);
  const members = new Map(
    [...rows.values(), 0.22, 0.41, 0.6, 0.79].map((level) => [level, []]),
  );
  let posts = 0,
    piers = 0;
  for (const mesh of deck.group.children.filter((m) => m.isInstancedMesh)) {
    const matrix = new Matrix4();
    for (let k = 0; k < mesh.count; k++) {
      mesh.getMatrixAt(k, matrix);
      matrix.premultiply(mesh.matrixWorld);
      const p = new Vector3().setFromMatrixPosition(matrix);
      const width = +new Vector3().setFromMatrixScale(matrix).x.toFixed(3);
      if (width === 0.058 || width === 0.32) {
        const foot = new Vector3(0, -0.5, 0).applyMatrix4(matrix),
          top = new Vector3(0, 0.5, 0).applyMatrix4(matrix);
        near(p.x, foot.x, 1e-6);
        near(p.z, foot.z, 1e-6);
        if (width === 0.058) {
          posts++;
          near(foot.y, walkingRise(p.x, p.z), 1e-4);
        } else {
          piers++;
          assert.ok(foot.y < -5);
          near(top.y, wood(p.x, p.z) - 0.07, 0.003);
        }
        continue;
      }
      const level =
        width === 0.009
          ? Math.round((p.y - walkingRise(p.x, p.z)) * 100) / 100
          : rows.get(width);
      if (level === undefined) continue;
      const segment = [-0.5, 0.5].map((u) =>
        new Vector3(0, 0, u).applyMatrix4(matrix),
      );
      members.get(level).push(segment);
      for (const q of [p, ...segment])
        near(q.y - walkingRise(q.x, q.z), level, 0.006);
    }
  }
  assert.ok(posts > 150 && piers > 20);
  for (const [[x, z], [u, v]] of rails) {
    const length = Math.hypot(u - x, v - z),
      dx = (u - x) / length,
      dz = (v - z) / length;
    for (const segments of members.values()) {
      const along = (p) => (p.x - x) * dx + (p.z - z) * dz;
      const onLine = (p) => Math.abs((p.x - x) * dz - (p.z - z) * dx) < 1e-4;
      const ranges = segments
        .filter(([a, b]) => onLine(a) && onLine(b))
        .map((s) => s.map(along).sort((a, b) => a - b))
        .sort((a, b) => a[0] - b[0]);
      let end = 0;
      for (const [low, high] of ranges)
        if (low <= end + 0.0001) end = Math.max(end, high);
      assert.ok(end >= length - 0.0001, "gap at " + [x, z, end]);
    }
  }
});

test("Moving route inlays and turn stamps clear the real deck both ways", (t) => {
  const trail = wayfinding(walkingRise);
  let low = Infinity,
    high = -Infinity;
  try {
    for (const bridge of bridges)
      for (const route of [bridge.path, bridge.path.toReversed()]) {
        const points = route.map(([x, z]) => ({ x, z }));
        for (let i = 0; i < points.length - 1; i++) {
          const a = points[i],
            b = points[i + 1];
          const count = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 5);
          for (let k = 0; k < count; k++) {
            trail.update(
              {
                x: a.x + ((b.x - a.x) * k) / count,
                z: a.z + ((b.z - a.z) * k) / count,
              },
              points.slice(i + 1),
            );
            const geo = trail.group.geometry;
            assert.ok(
              trail.group.visible && geo.drawRange.count <= geo.index.count,
            );
            triangles(trail.group, (p, q, r) => {
              for (const v of [
                p,
                q,
                r,
                p.clone().lerp(q, 0.5),
                q.clone().lerp(r, 0.5),
                r.clone().lerp(p, 0.5),
                p.clone().add(q).add(r).divideScalar(3),
              ]) {
                const gap = v.y - wood(v.x, v.z);
                low = Math.min(low, gap);
                high = Math.max(high, gap);
              }
            });
          }
        }
      }
  } finally {
    trail.dispose();
  }
  t.diagnostic(
    "Route clearance " +
      [low, high].map((v) => (v * 1000).toFixed(1)).join("–") +
      " mm",
  );
  assert.ok(low > 0.018 && high < 0.036);
});
