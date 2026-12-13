import { BufferAttribute, BufferGeometry, Ray, Vector3 } from "three";
import { bayCapRadius, bayShoulderRadius, planetRadiusAt, regions, surfaceHeight, WORLD_RADIUS } from "./world-layout.mjs";

// All five islands occupy one level patch of sea. Only the shoulder that
// rolls this patch back into the globe needs closely spaced profile rings.
const sectors = 160;
const shoulderRings = 40;
const globeRings = 70;
const capAngle = Math.atan(bayCapRadius / WORLD_RADIUS);
const shoulderAngle = Math.atan(bayShoulderRadius / WORLD_RADIUS);
const ringCount = 2 + shoulderRings + globeRings;
const stride = sectors + 1;
const turn = 2 * Math.PI;
const capApothem = bayCapRadius * Math.cos(Math.PI / sectors);
const globeStep = (Math.PI - shoulderAngle) / globeRings;
const globeFaceDistance = WORLD_RADIUS * Math.cos(globeStep / 2);

// Each pair of adjacent spherical rings has planar trapezoids. For a ring
// centred at polar angle a, the outward face normal (before normalization)
// has radial component sin(a)/cos(pi/sectors) and vertical component cos(a).
// Bound the eye's dot product over *all* longitudes. Once even that maximum
// is behind the face plane, the rest of the sphere faces away from this eye.
// The flat bay and its nonspherical shoulder always keep their full indices.
export function visibleSeaIndexCount(eye) {
  const radial = Math.hypot(eye.x, eye.z) / Math.cos(Math.PI / sectors);
  const distance = Math.hypot(radial, eye.y);
  const polar = Math.atan2(radial, eye.y);
  const tangent = Math.acos(Math.min(1, (globeFaceDistance - 0.01) / Math.max(1, distance)));
  const visibleRings = Math.max(0, Math.ceil((polar + tangent - shoulderAngle) / globeStep));
  if (visibleRings >= globeRings) return (ringCount - 2) * sectors * 6;
  return sectors * 3 + (shoulderRings + visibleRings) * sectors * 6;
}

function profileAngle(row) {
  if (row === 0) return 0;
  if (row <= 1 + shoulderRings) {
    return capAngle + (shoulderAngle - capAngle) * (row - 1) / shoulderRings;
  }
  return shoulderAngle + (Math.PI - shoulderAngle) * (row - 1 - shoulderRings) / globeRings;
}

function profilePoint(angle) {
  const direction = new Vector3(Math.sin(angle), Math.cos(angle), 0);
  return direction.multiplyScalar(planetRadiusAt(direction));
}

function* buildTerrainGeometry() {
  const vertexCount = ringCount * stride;
  const positions = new Float32Array(vertexCount * 3);
  const normals = new Float32Array(vertexCount * 3);
  const uvs = new Float32Array(vertexCount * 2);
  const indices = new Uint16Array((ringCount - 2) * sectors * 6);
  const meridians = Array.from({ length: stride }, (_, i) => {
    const angle = turn * (i % sectors) / sectors;
    return [Math.cos(angle), Math.sin(angle)];
  });
  let offset = 0;
  for (let row = 0; row < ringCount; row++) {
    const angle = profileAngle(row);
    const point = profilePoint(angle);
    const pole = row === 0 || row === ringCount - 1;
    // A rotational profile has one normal per latitude. A shared seam normal
    // keeps reflections continuous; an exactly flat cap keeps the bay level.
    const tangent = profilePoint(Math.min(Math.PI, angle + 0.00001))
      .sub(profilePoint(Math.max(0, angle - 0.00001))).normalize();
    const normalRadius = pole || row === 1 ? 0 : -tangent.y;
    const normalY = row <= 1 ? 1 : row === ringCount - 1 ? -1 : tangent.x;
    for (let col = 0; col < stride; col++) {
      const [x, z] = meridians[col];
      const id = row * stride + col;
      const radius = pole ? 0 : point.x;
      positions.set([radius * x, row <= 1 ? WORLD_RADIUS : point.y, radius * z], id * 3);
      normals.set([normalRadius * x, normalY, normalRadius * z], id * 3);
      uvs.set([col / sectors, 1 - angle / Math.PI], id * 2);
      if (col >= sectors || row === ringCount - 1) continue;
      const below = id + stride;
      if (row > 0) {
        indices.set([id, id + 1, below], offset);
        offset += 3;
      }
      if (row < ringCount - 2) {
        indices.set([id + 1, below + 1, below], offset);
        offset += 3;
      }
    }
    yield;
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new BufferAttribute(normals, 3));
  geometry.setAttribute("uv", new BufferAttribute(uvs, 2));
  geometry.setIndex(new BufferAttribute(indices, 1));
  return geometry;
}

let preparedGeometry, preparation;

export function installTerrainGeometry(geometry) {
  if (preparedGeometry) geometry.dispose();
  else preparedGeometry = geometry;
}

function sharedGeometry() {
  if (!preparedGeometry) {
    const builder = buildTerrainGeometry();
    let step;
    do { step = builder.next(); } while (!step.done);
    installTerrainGeometry(step.value);
  }
  return preparedGeometry;
}

// Callers own their copy and can dispose it when a route unmounts.
export function createTerrainGeometry() {
  return sharedGeometry().clone();
}

function yieldForInput() {
  if (globalThis.scheduler?.yield) return globalThis.scheduler.yield();
  return new Promise((resolve) => setTimeout(resolve, 0));
}

export function prepareTerrainGeometry() {
  if (preparedGeometry) return Promise.resolve();
  if (preparation) return preparation;
  preparation = (async () => {
    await yieldForInput();
    if (preparedGeometry) return;
    const builder = buildTerrainGeometry();
    let start = performance.now();
    for (;;) {
      const step = builder.next();
      if (step.done) {
        installTerrainGeometry(step.value);
        return;
      }
      if (performance.now() - start >= 5) {
        await yieldForInput();
        start = performance.now();
      }
    }
  })().catch((error) => {
    preparation = undefined;
    throw error;
  });
  return preparation;
}

export function renderedSurfaceHeight(id, x, z) {
  const region = regions.find((r) => r.id === id);
  const px = region.center.x + x, pz = region.center.z + z;
  // Inside the cap polygon every rendered vertex is at this exact datum.
  if (Math.hypot(px, pz) < capApothem - 0.001) return WORLD_RADIUS - region.center.y;
  const angle = (Math.atan2(pz, px) + turn) % turn;
  const sector = Math.floor(sectors * angle / turn);
  const vertices = sharedGeometry().attributes.position;
  const ray = new Ray(new Vector3(px, WORLD_RADIUS + 1, pz), new Vector3(0, -1, 0));
  const a = new Vector3(), b = new Vector3(), c = new Vector3(), d = new Vector3(), hit = new Vector3();
  // The shoulder can fold back in plan. Test the actual indexed faces and
  // return the highest hit. Adjacent sectors handle float32 seam rounding.
  let highest = -Infinity;
  for (let row = 0; row < ringCount - 1; row++) {
    for (const adjacent of [0, -1, 1]) {
      const col = (sectors + sector + adjacent) % sectors;
      const i = row * stride + col;
      const below = i + stride;
      a.fromBufferAttribute(vertices, i);
      b.fromBufferAttribute(vertices, i + 1);
      c.fromBufferAttribute(vertices, below);
      d.fromBufferAttribute(vertices, below + 1);
      if (row > 0 && ray.intersectTriangle(a, b, c, false, hit))
        highest = Math.max(highest, hit.y);
      if (row < ringCount - 2 && ray.intersectTriangle(b, d, c, false, hit))
        highest = Math.max(highest, hit.y);
    }
  }
  if (Number.isFinite(highest)) return highest - region.center.y;
  return surfaceHeight(id, x, z);
}
