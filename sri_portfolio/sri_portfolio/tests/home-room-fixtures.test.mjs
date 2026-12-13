import test from "node:test";
import assert from "node:assert/strict";
import { Box3, DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Triangle, Vector3 } from "three";
import { homeRoomFixtures, buildHomeRoomFixtures } from "../app/lib/home-room-fixtures.mjs";
import { homeCirculation, homeInteriorRoutes, homeStairHeight } from "../app/lib/home-circulation.mjs";
import { authoredModel } from "./helpers/authored-model.mjs";

const { scene } = await authoredModel("home-architecture");
const shell = scene.getObjectByName("Summit_Root"), solids = [];
const material = new MeshBasicMaterial({ side: DoubleSide });
shell.traverse((source) => {
  if (!source.isMesh || /Water|Beacon/.test(source.name)) return;
  const mesh = new Mesh(source.geometry, material);
  mesh.matrixAutoUpdate = false;
  mesh.matrixWorld.copy(source.matrixWorld);
  solids.push(mesh);
});
const ray = new Raycaster();
const built = buildHomeRoomFixtures();
function triangles(geometry) {
  const p = geometry.attributes.position, index = geometry.index, result = [];
  for (let i = 0; i < (index?.count ?? p.count); i += 3) {
    result.push(new Triangle(...[0, 1, 2].map((j) => new Vector3().fromBufferAttribute(p, index ? index.getX(i + j) : i + j))));
  }
  return result;
}
const fixtureTriangles = Object.values(built).flatMap(triangles);

test("ceiling roses contact real shipped slabs; opal shades stay below ceilings with walking headroom", () => {
  assert.deepEqual(shell.getWorldPosition(new Vector3()).toArray(), homeCirculation.origin);
  for (const fixture of homeRoomFixtures) {
    const [x, y, z] = fixture.position;
    // Probe the entire ceiling rose, not only a pivot conveniently in a slab.
    for (const [dx, dz] of [[0, 0], [.09, 0], [-.09, 0], [0, .09], [0, -.09]]) {
      ray.set(new Vector3(x + dx, y - .05, z + dz), new Vector3(0, 1, 0));
      ray.near = 0; ray.far = .09;
      const hit = ray.intersectObjects(solids, false)[0];
      assert.ok(hit, `${fixture.id}: unsupported ceiling rose`);
      assert.ok(Math.abs(hit.point.y - (y + .015)) < .008, `${fixture.id}: ceiling datum changed`);
    }
    const geometry = buildHomeRoomFixtures([fixture]);
    const bounds = new Box3();
    for (const part of Object.values(geometry)) bounds.union(part.boundingBox);
    assert.ok(bounds.min.y - homeCirculation.origin[1] - fixture.floor > 2.1, `${fixture.id}: walking headroom`);
    assert.ok(geometry.opal.boundingBox.max.y < y - .09, `${fixture.id}: shade enters slab`);
    assert.ok(geometry.opal.boundingBox.containsPoint(new Vector3(...fixture.bulb)), `${fixture.id}: light must originate in shade`);

    // Full rendered solid envelope must not intersect shipped furniture,
    // walls or stairs. Exclude only the final 5 mm inserted into the ceiling.
    bounds.max.y = y + .006;
    for (const mesh of solids) for (const triangle of triangles(mesh.geometry)) {
      triangle.a.applyMatrix4(mesh.matrixWorld);
      triangle.b.applyMatrix4(mesh.matrixWorld);
      triangle.c.applyMatrix4(mesh.matrixWorld);
      assert.ok(!bounds.intersectsTriangle(triangle), `${fixture.id}: intersects actual architecture/furniture`);
    }
    Object.values(geometry).forEach((part) => part.dispose());
  }
});

test("rendered ceiling fixtures clear every full-width room route and both full stair runs", () => {
  const radius = homeCirculation.width / 2;
  function clear(x, y, z, name) {
    const p = new Vector3(x, y, z).add(new Vector3(...homeCirculation.origin));
    const body = new Box3(
      new Vector3(p.x - radius, p.y + .04, p.z - radius),
      new Vector3(p.x + radius, p.y + 2.1, p.z + radius),
    );
    assert.ok(!fixtureTriangles.some((triangle) => body.intersectsTriangle(triangle)), `${name}: fixture in full-width walking envelope`);
  }
  for (const route of homeInteriorRoutes().filter((route) => !route.stair)) {
    for (let i = 1; i < route.points.length; i++) {
      const a = new Vector3(...route.points[i - 1]), b = new Vector3(...route.points[i]);
      const count = Math.ceil(a.distanceTo(b) / .1);
      for (let j = 0; j <= count; j++) clear(...a.clone().lerp(b, j / count).toArray(), route.id);
    }
  }
  const stairs = homeCirculation.stair;
  for (const level of stairs.levels) for (let z = stairs.bottomZ; z <= stairs.topZ; z += .035) {
    clear(stairs.x, homeStairHeight(z, level), z, `stairs-${level}`);
  }
});
