import { Vector3 } from "three";
import { safeCameraPoint } from "./world-layout.mjs";

export const exteriorOrbitMaxPolar = Math.PI / 2;
export const orbitGroundClearance = 1.25;
export const orbitCameraFootprint = 0.45;
const cellSize = 4;
const inlandWaterNames = /^(pool|tarn|plunge|creek)$/;
// The authored inland-water shader displaces at most .021 m at full wind.
const inlandWaveCrest = 0.025;
function inlandWater(mesh) {
  for (let owner = mesh; owner; owner = owner.parent)
    if (inlandWaterNames.test(owner.name)) return true;
  return false;
}
const groundNames = /^(Home_(ContinuousHill|HarborDressedStone|HarborPromenade|DockApproach|EastAlleyRamp|WestAlleyRamp|EastLandingWalk|BackAlley|SummitTrail|SummitDoorWalk)|Rowhouse_\d+_WalkToStoop|Made_(CampusGroundTop|EastFacetedRockBluff|FilmPlazaPaving|Promenade|WestBoardwalk|NorthStudioWalk|NorthServiceStrip|PierApproach|PierHouseEntryDeck|PierStairTreads|FerryGangway|PlazaRing_[EW]|PlazaToPromenade|AetherToPlaza|AlleePlazaJoin|L5ToAllee|NorthLandingJoin)|(?:Aether|Agentex|GitCue|Mesa|csDNA|SoDA|ThisWorld)_Approach|AfterHours_(ContinuousCoast|QuayPromenade|CourtsToLawn|CoveApproach|CoveStairTreads|LawnReturn|TailRidgePath|TipDeck|WestBridgeLandingDeck|WestLandingWalk)|Fieldnotes_(LandSurface|BluffAndWaterline|WestSpur)|terrain|rock|trail_continuous|trail_camp_embankment|lake_granite_apron_\d+|lake_rocks|lake_shore_stones)$/;

// GLTF multi-material objects put unnamed primitives under a named parent.
// Deliberately exclude roofs, trees, furniture and glazing: those need camera
// cutaway, not a ground clamp that would eject an occupied interior upstairs.
export function isCameraGroundMesh(mesh) {
  if (!mesh.isMesh) return false;
  if (inlandWater(mesh)) return true;
  for (let owner = mesh; owner; owner = owner.parent)
    if (groundNames.test(owner.name)) return true;
  return false;
}

function meshIndex(mesh) {
  const position = mesh.geometry.attributes.position, indices = mesh.geometry.index;
  const cells = new Map();
  let maxHeight = -Infinity;
  const vertices = [new Vector3(), new Vector3(), new Vector3()];
  const waveCrest = inlandWater(mesh) ? inlandWaveCrest : 0;
  for (let i = 0; i < (indices?.count ?? position.count); i += 3) {
    for (let j = 0; j < 3; j++) vertices[j]
      .fromBufferAttribute(position, indices ? indices.getX(i + j) : i + j)
      .applyMatrix4(mesh.matrixWorld);
    for (const vertex of vertices) vertex.y += waveCrest;
    const [a, b, c] = vertices;
    const denominator = (b.z - c.z) * (a.x - c.x) + (c.x - b.x) * (a.z - c.z);
    if (Math.abs(denominator) < 1e-10) continue;
    const triangle = { ax: a.x, ay: a.y, az: a.z, bx: b.x, by: b.y, bz: b.z,
      cx: c.x, cy: c.y, cz: c.z, denominator };
    maxHeight = Math.max(maxHeight, a.y, b.y, c.y);
    const x0 = Math.floor(Math.min(a.x, b.x, c.x) / cellSize);
    const x1 = Math.floor(Math.max(a.x, b.x, c.x) / cellSize);
    const z0 = Math.floor(Math.min(a.z, b.z, c.z) / cellSize);
    const z1 = Math.floor(Math.max(a.z, b.z, c.z) / cellSize);
    for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
      const key = `${x}:${z}`;
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push(triangle);
    }
  }
  return { cells, maxHeight, geometry: mesh.geometry, matrix: mesh.matrixWorld.elements.slice() };
}

// Cache a small X/Z spatial index of the actual mounted GLTF triangles. This
// avoids nine full-scene raycasts per orbit frame and works when a decorative
// terrain mesh deliberately disables pointer raycasting (Fieldnotes does).
export function createCameraGroundIndex(scene) {
  const cache = new WeakMap();
  let surfaces = [], maxHeight = -Infinity;
  function refresh() {
    const next = [];
    scene.traverse(mesh => {
      if (!isCameraGroundMesh(mesh)) return;
      mesh.updateWorldMatrix(true, false);
      let entry = cache.get(mesh);
      if (!entry || entry.geometry !== mesh.geometry || entry.matrix.some((value, i) => value !== mesh.matrixWorld.elements[i])) {
        entry = meshIndex(mesh);
        cache.set(mesh, entry);
      }
      next.push(entry);
    });
    surfaces = next;
    maxHeight = Math.max(-Infinity, ...surfaces.map(surface => surface.maxHeight));
  }
  function heightAt(x, z) {
    let height = -Infinity;
    const key = `${Math.floor(x / cellSize)}:${Math.floor(z / cellSize)}`;
    for (const surface of surfaces) for (const t of surface.cells.get(key) || []) {
      const u = ((t.bz - t.cz) * (x - t.cx) + (t.cx - t.bx) * (z - t.cz)) / t.denominator;
      const v = ((t.cz - t.az) * (x - t.cx) + (t.ax - t.cx) * (z - t.cz)) / t.denominator;
      if (u >= -1e-7 && v >= -1e-7 && u + v <= 1 + 1e-7)
        height = Math.max(height, u * t.ay + v * t.by + (1 - u - v) * t.cy);
    }
    return height;
  }
  refresh();
  return { refresh, heightAt, get maxHeight() { return maxHeight; }, get surfaceCount() { return surfaces.length; } };
}

const footprint = [[0, 0], ...Array.from({ length: 8 }, (_, i) => [
  Math.cos(i * Math.PI / 4) * orbitCameraFootprint,
  Math.sin(i * Math.PI / 4) * orbitCameraFootprint,
])];

export function keepCameraAboveGround(point, ground) {
  point.copy(safeCameraPoint(point, orbitGroundClearance));
  if (point.y >= ground.maxHeight + orbitGroundClearance) return point;
  let floor = -Infinity;
  for (const [x, z] of footprint) floor = Math.max(floor, ground.heightAt(point.x + x, point.z + z));
  point.y = Math.max(point.y, floor + orbitGroundClearance);
  return point;
}
