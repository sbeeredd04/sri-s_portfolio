import assert from "node:assert/strict";
import test from "node:test";
import { Mesh, MeshBasicMaterial, Raycaster, Vector3 } from "three";
import { homeCrossingGeometry } from "../app/lib/home-crossing.mjs";
import {
  pathPose,
  pathSample,
  pathHalfWidth,
  walkingRoutes,
} from "../app/lib/world-paths.mjs";
import { WORLD_RADIUS } from "../app/lib/world-layout.mjs";

const route = walkingRoutes.find(
  (r) => r.from === "studio" && r.to === "court",
);
const geometry = homeCrossingGeometry(),
  mesh = new Mesh(geometry, new MeshBasicMaterial());
const first = 0.12,
  last = 0.88,
  bay = (last - first) / 18;
const point = (t, l, h) => pathSample(route, t, l, 0.115 + h).position;
function across(t, side, h) {
  const from = point(t, 0.96 * side, h),
    dir = pathPose(route, t).right.multiplyScalar(side);
  return new Raycaster(from, dir, 0, 0.34).intersectObject(mesh);
}
function tops(t, lane, above = 1.3) {
  const start = point(t, lane, above);
  return new Raycaster(start, new Vector3(0, -1, 0), 0, 8)
    .intersectObject(mesh)
    .map((hit) => above - hit.distance);
}
test("the indexed viaduct has real open drainage slots and a curved, grippable upper rail in every bay", () => {
  assert(geometry.index.count / 3 < 16000);
  assert.equal(geometry.groups.length, 0);
  for (let i = 0; i < 18; i++)
    for (const side of [-1, 1]) {
      for (const fraction of [0.25, 0.75]) {
        const t = first + bay * (i + fraction);
        assert.equal(
          across(t, side, 0.163).length,
          0,
          "both scupper openings pass right through the web",
        );
        for (const height of [0.06, 0.246])
          assert(
            across(t, side, height).length,
            "continuous load-carrying web straddles each opening",
          );
        const centre = tops(t, 1.13 * side)[0],
          shoulder = tops(t, 1.13 * side + 0.028)[0];
        assert(centre > 1.058 && centre < 1.07 && centre - shoulder > 0.009);
      }
      const opening = first + bay * (i + 1.5 / 14),
        bar = first + bay * (i + 1 / 14);
      assert.equal(across(opening, side, 0.61).length, 0);
      assert(
        across(bar, side, 0.61).length > 0,
        "all guard panels retain their narrow verticals",
      );
    }
});
test("flanges bear on real seats at every support and both terminal blocks reach the footing datum", () => {
  for (const t of [0.19, 0.34, 0.5, 0.66, 0.81])
    for (const side of [-1, 1]) {
      const z = tops(t, side * 1.13);
      assert(
        z.some((h) => h < -0.31 && h > -0.67),
        "underside girder has a continuous upper shoe",
      );
      assert(
        z.some((h) => h < -0.6 && h > -0.89),
        "pier crosshead and separate sole plate",
      );
    }
  for (const t of [first, last])
    for (const side of [-1, 1]) {
      const x = point(t, 1.13 * side, 0);
      x.y = WORLD_RADIUS - 0.72;
      const base = new Raycaster(
        x,
        new Vector3(0, 1, 0),
        0,
        0.18,
      ).intersectObject(mesh)[0];
      assert(
        base && Math.abs(base.point.y - (WORLD_RADIUS - 0.65)) < 0.002,
        "abutment shoe needs a physical foundation",
      );
    }
});
test("solid steel and abutments clear the full walking width between both district roads", () => {
  // This route is straight in plan. Clip each decoded triangle to the entire
  // walk prism before comparing heights; even a narrow projecting bolt is covered.
  const a = route.startPoint,
    b = route.endPoint,
    dir = b.clone().sub(a).setY(0);
  const length = dir.length();
  dir.normalize();
  const right = pathPose(route, 0.5).right,
    p = geometry.attributes.position,
    ix = geometry.index;
  function clip(vertices, axis, threshold, sign) {
    const next = [];
    for (let i = 0; i < vertices.length; i++) {
      const l = vertices[i],
        r = vertices[(i + 1) % vertices.length],
        dl = (l[axis] - threshold) * sign,
        dr = (r[axis] - threshold) * sign;
      if (dl >= 0) next.push(l);
      if (dl >= 0 !== dr >= 0) next.push(l.clone().lerp(r, dl / (dl - dr)));
    }
    return next;
  }
  const half = pathHalfWidth(route, 0.5);
  for (let i = 0; i < ix.count; i += 3) {
    let tri = [0, 1, 2].map((j) => {
      const q = new Vector3().fromBufferAttribute(p, ix.getX(i + j)),
        v = q.clone().sub(a);
      return new Vector3(v.dot(dir) / length, q.y, v.dot(right));
    });
    tri = clip(
      clip(clip(clip(tri, "x", 0, 1), "x", 1, -1), "z", -half, 1),
      "z",
      half,
      -1,
    );
    for (const q of tri)
      assert(
        q.y <= point(q.x, 0, 0).y + 0.002,
        "a physical triangle breaks through the public deck",
      );
  }
});
