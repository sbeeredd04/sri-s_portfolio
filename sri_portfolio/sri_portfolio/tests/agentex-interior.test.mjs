import test from "node:test";
import assert from "node:assert/strict";
import {
  Box3,
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  Raycaster,
  Triangle,
  Vector3,
} from "three";
import {
  agentexInterior,
  buildAgentexInterior,
} from "../app/lib/agentex-interior.mjs";
import { madeCampus } from "../app/lib/made-campus-data.mjs";
import {
  buildMadeGallery,
  madeGalleryLayout,
} from "../app/lib/made-gallery.mjs";

const site = madeCampus.studios.find((s) => s.id === "agentex");
const layout = madeGalleryLayout(site);
const built = buildAgentexInterior();

test("Agentex complete editorial furniture clears the full entry and review approach", () => {
  const aisle = new Box3(
    new Vector3(-2, layout.floor + 0.026, -0.8),
    new Vector3(2, 2.4, site.size[2] / 2),
  );
  const base = buildMadeGallery(site);
  try {
    // Test every rendered triangle, including the original paving, connecting
    // floor, bench, signs, ceiling light and all new editorial furniture.
    for (const [key, geometry] of Object.entries({
      ...base,
      ...Object.fromEntries(
        Object.entries(built.geometries).map(([k, g]) => [`editorial-${k}`, g]),
      ),
    })) {
      const p = geometry.attributes.position;
      for (let i = 0; i < p.count; i += 3) {
        const triangle = new Triangle(
          ...[0, 1, 2].map((j) => new Vector3().fromBufferAttribute(p, i + j)),
        );
        assert(
          !aisle.intersectsTriangle(triangle),
          `${key} triangle ${i / 3} crosses the full approach`,
        );
      }
    }
  } finally {
    Object.values(base).forEach((g) => g.dispose());
  }
});

test("Agentex furniture stays inside the room and below the real first-floor ceiling", () => {
  for (const piece of built.pieces) {
    assert(
      piece.bounds.min.x > -6.2 && piece.bounds.max.x < 6.2,
      `${piece.name} crosses a side wall`,
    );
    // The rear plaster is an attached finish, deliberately contacting masonry.
    assert(
      piece.bounds.min.z >= -5.131 && piece.bounds.max.z < 5.05,
      `${piece.name} crosses the room depth`,
    );
    assert(
      piece.bounds.max.y < 4.4,
      `${piece.name} crosses the actual 4.41m ceiling`,
    );
    assert(
      piece.bounds.min.y >= layout.floor - 0.008,
      `${piece.name} penetrates the finished floor`,
    );
  }
  for (const piece of built.pieces.filter((p) =>
    /^(desk-leg|chair-leg|reading-table-leg)/.test(p.name),
  ))
    assert(
      Math.abs(piece.bounds.min.y - layout.floor) < 0.008,
      `${piece.name} does not reach the floor`,
    );
});

test("Agentex seat and document surfaces meet their supports at useful human scale", () => {
  const part = (name) => built.pieces.find((p) => p.name === name).bounds;
  const seat = part("chair-seat"),
    frame = part("chair-seat-frame"),
    desk = part("review-desk-top");
  assert(
    Math.abs(seat.min.y - frame.max.y) < 0.001,
    "chair cushion touches its frame",
  );
  assert(
    Math.abs(seat.max.y - layout.floor - 0.46) < 0.001,
    "chair has a 46cm seat",
  );
  assert(
    Math.abs(desk.max.y - layout.floor - 0.77) < 0.001,
    "desk is 77cm high",
  );
  assert(
    part("chair-curved-back").min.z > agentexInterior.chair.center[2],
    "chair back is behind the sitter facing the desk",
  );
  const paper = part("document-paper");
  assert(
    Math.abs(agentexInterior.document.center[1] - paper.max.y) < 0.002,
    "printed sheet rests on its physical paper",
  );
  assert(
    part("lamp-base").min.y >= desk.max.y - 0.001,
    "task lamp rests on the desk",
  );
  assert(
    part("reading-folio-pages").min.y >=
      part("reading-folio-cover").max.y - 0.001,
    "folio pages rest on their cover",
  );
});

test("Agentex rendered side worktable leaves a clear seated position and chair-to-desk gap", () => {
  const material = new MeshBasicMaterial({ side: DoubleSide });
  const meshes = Object.values(built.geometries).map(
    (g) => new Mesh(g, material),
  );
  meshes.forEach((m) => m.updateMatrixWorld(true));
  // Adult seated head, then space in front of the chair up to the desk edge.
  const eye = new Vector3(4.12, layout.floor + 1.23, 1.12);
  assert.equal(
    new Raycaster(eye, new Vector3(0, 1, 0), 0, 1.3).intersectObjects(meshes)
      .length,
    0,
  );
  const gap =
    built.pieces.find((p) => p.name === "chair-seat").bounds.min.z -
    built.pieces.find((p) => p.name === "review-desk-top").bounds.max.z;
  assert(gap >= 0.29, `chair touches the desk: ${gap}m`);
  material.dispose();
});

test("Agentex uses distinct untextured surface roles and a bounded merged mesh cost", () => {
  assert(
    agentexInterior.materials.linen.roughness >
      agentexInterior.materials.walnut.roughness,
  );
  assert(agentexInterior.materials.plaster.metalness === 0);
  assert(agentexInterior.materials.brass.metalness > 0.5);
  let triangles = 0;
  for (const g of Object.values(built.geometries)) {
    triangles += g.attributes.position.count / 3;
    assert(
      !g.attributes.uv,
      "new furniture does not depend on photographic textures",
    );
    for (const n of g.attributes.position.array) assert(Number.isFinite(n));
  }
  assert.equal(
    Object.keys(built.geometries).length,
    6,
    "static furniture batches by material",
  );
  assert(triangles < 18000, `furniture triangle count ${triangles}`);
});

test("sculpted chair back has outward-facing skins rather than invisible reversed polygons", () => {
  const material = new MeshBasicMaterial();
  const mesh = new Mesh(built.geometries.linen, material);
  mesh.updateMatrixWorld(true);
  for (const direction of [-1, 1]) {
    const ray = new Raycaster(
      new Vector3(4.12, layout.floor + 0.8, 1.4 + direction * 0.6),
      new Vector3(0, 0, -direction),
      0,
      0.8,
    );
    assert(
      ray.intersectObject(mesh).length > 0,
      `chair back disappears from side ${direction}`,
    );
  }
  material.dispose();
});

test.after(() => Object.values(built.geometries).forEach((g) => g.dispose()));
