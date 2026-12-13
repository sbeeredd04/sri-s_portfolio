import { Vector3, MathUtils, Group } from "three";
// The glass, seals, hand pulls and frame are authored in their retracted
// pockets. Split the two mobile leaves out of the static material batches
// by their track envelope so the rail, lintel and jambs stay in place.
export function entryDoors(building) {
  const owned = [],
    leaves = [new Group(), new Group()];
  building.updateMatrixWorld(true);
  const q = new Vector3();
  const parts = [];
  building.traverse((m) => {
    if (m.isMesh && ["Rubbed brass", "Optical glass"].includes(m.material.name))
      parts.push(m);
  });
  for (const mesh of parts) {
    const geo = mesh.geometry,
      indices = geo.index;
    const bins = [[], [], []];
    const side = new Uint8Array(geo.attributes.position.count);
    for (let j = 0; j < side.length; j++) {
      q.fromBufferAttribute(geo.attributes.position, j).applyMatrix4(
        mesh.matrixWorld,
      );
      if (Math.abs(q.x) < 1.99 || Math.abs(q.x) > 4.25 || q.y > 3.316) continue;
      if (
        Math.abs(q.z - 7.79) < 0.049 ||
        (Math.abs(Math.abs(q.x) - 2.175) < 0.035 &&
          Math.abs(q.z - 7.79) < 0.153 &&
          q.y > 0.95 &&
          q.y < 1.95)
      )
        side[j] = q.x > 0 ? 2 : 1;
    }
    for (let j = 0; j < indices.count; j += 3) {
      const a = indices.getX(j),
        b = indices.getX(j + 1),
        c = indices.getX(j + 2);
      const bin = side[a] === side[b] && side[b] === side[c] ? side[a] : 0;
      bins[bin].push(a, b, c);
    }
    bins.forEach((idx, j) => {
      const split = j === 0 ? mesh : mesh.clone();
      // Only the index changes. Share read-only compressed vertex buffers.
      const g = (split.geometry = geo.clone());
      for (const [key, value] of Object.entries(geo.attributes))
        g.setAttribute(key, value);
      g.setIndex(idx);
      owned.push(g);
      if (j) leaves[j - 1].add(split);
    });
  }
  building.add(...leaves);
  return {
    leaves,
    update(p, mode, still) {
      const d = Math.hypot(p.x, p.z - 7.79);
      const shut =
        mode === "walk" && !still ? MathUtils.smoothstep(d, 4.6, 8.55) : 0;
      leaves[0].position.x = shut * 2.002;
      leaves[1].position.x = -shut * 2.002;
    },
    dispose() {
      for (const g of owned) g.dispose();
    },
  };
}
