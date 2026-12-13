// Keep both merged batches intact. Each hull, sail and stay uses the same
// rigid transform about the mooring, sampled from the actual bay waves.
import {
  DynamicDrawUsage,
  BufferAttribute,
  Euler,
  Group,
  Matrix4,
  Vector3,
} from "three";
import { bellPivot, cutterMoorings } from "./line-islands.mjs";

const pose = new Euler();
const vertex = new Vector3();
export function boatFrames(moorings=cutterMoorings) {
  return moorings.map(([x, z]) => ({
    x,
    z,
    matrix: new Matrix4(),
    origin: new Matrix4().makeTranslation(-x, 5, -z),
  }));
}

export function followSea(frames, heave) {
  for (const { x, z, matrix, origin } of frames) {
    // Sample across the beam to average out short ripples under each keel.
    const pitch = (heave(x, z - 1.2) - heave(x, z + 1.2)) / 2.4;
    const roll = (heave(x + 1.2, z) - heave(x - 1.2, z)) / 2.4;
    matrix
      .makeRotationFromEuler(pose.set(pitch * 0.72, 0, roll * 0.75))
      .setPosition(x, -5 + heave(x, z), z)
      .multiply(origin);
  }
}

function bindCutters(mesh, frames) {
  // Undo Meshopt's packed local coordinates once, leaving the loader cache alone.
  const geometry = (mesh.geometry = mesh.geometry.clone());
  const count = geometry.attributes.position.count;
  const ids = new Uint8Array(count);
  const source = {};
  for (const key of ["position", "normal"]) {
    const input = geometry.attributes[key];
    const values = (source[key] = new Float32Array(count * 3));
    for (let i = 0; i < count; i++) {
      vertex.fromBufferAttribute(input, i);
      if (key === "position") {
        vertex.applyMatrix4(mesh.matrixWorld);
        let best = Infinity;
        frames.forEach(({ x, z }, j) => {
          const distance = (vertex.x - x) ** 2 + (vertex.z - z) ** 2;
          if (distance < best) {
            best = distance;
            ids[i] = j;
          }
        });
      } else vertex.transformDirection(mesh.matrixWorld);
      vertex.toArray(values, i * 3);
    }
    geometry.setAttribute(
      key,
      new BufferAttribute(values.slice(), 3).setUsage(DynamicDrawUsage),
    );
  }
  mesh.position.setScalar(0);
  mesh.quaternion.identity();
  mesh.scale.setScalar(1);
  mesh.updateMatrixWorld();
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  geometry.boundingSphere.radius += 1.6;
  const { position, normal } = geometry.attributes;
  return {
    geometry,
    update() {
      for (let i = 0; i < count; i++) {
        const matrix = frames[ids[i]].matrix;
        vertex
          .fromArray(source.position, i * 3)
          .applyMatrix4(matrix)
          .toArray(position.array, i * 3);
        vertex
          .fromArray(source.normal, i * 3)
          .transformDirection(matrix)
          .toArray(normal.array, i * 3);
      }
      position.needsUpdate = normal.needsUpdate = true;
    },
  };
}

export function harborMotion(coast, water, moorings) {
  coast.updateMatrixWorld(true);
  const frames = boatFrames(moorings);
  const batches = ["Gaff_cutters", "Champagne_canvas"].map((name) =>
    bindCutters(coast.getObjectByName(name), frames),
  );
  const pivot = new Group();
  pivot.position.set(...bellPivot);
  coast.add(pivot);
  if (!moorings) pivot.attach(coast.getObjectByName("Harbor_bell"));
  let last = -1,
    strike = 0,
    age = Infinity;
  return {
    pivot,
    batches,
    update(time, signal, still) {
      if (strike !== signal) {
        strike = signal;
        age = still ? Infinity : 0;
      }
      if (still) {
        age = Infinity;
        pivot.rotation.z = 0;
      }
      if (last === time) return;
      age += Math.max(0, time - last);
      last = time;
      pivot.rotation.z =
        age < 4.5 ? 0.38 * Math.sin(6.6 * age) * Math.exp(-1.1 * age) : 0;
      followSea(frames, water.heave);
      for (const batch of batches) batch.update();
    },
    dispose() {
      for (const batch of batches) batch.geometry.dispose();
    },
  };
}
