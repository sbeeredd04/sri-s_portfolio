import {
  MeshBasicMaterial,
  InstancedMesh,
  Object3D,
  DoubleSide,
  Shape,
  ShapeGeometry,
} from "three";
// Small amber inlays flow along the walkable route and stop at the next bend.
export function wayfinding() {
  const arrow = new Shape();
  arrow.moveTo(0, -0.14);
  arrow.lineTo(0.18, 0.07);
  arrow.lineTo(0.18, 0.14);
  arrow.lineTo(0, -0.025);
  arrow.lineTo(-0.18, 0.14);
  arrow.lineTo(-0.18, 0.07);
  arrow.closePath();
  const geo = new ShapeGeometry(arrow).rotateX(-Math.PI / 2);
  const mat = new MeshBasicMaterial({
    color: 0xffe1a2,
    side: DoubleSide,
    transparent: true,
    opacity: 0.91,
    depthWrite: false,
  });
  const group = new InstancedMesh(geo, mat, 14);
  const obj = new Object3D();
  group.frustumCulled = false;
  group.visible = false;
  return {
    group,
    update(p, path) {
      group.visible = !!path?.length;
      if (!group.visible) return;
      let j = 0,
        prev = p,
        remaining = 0.78;
      for (const next of path) {
        const x = next.x - prev.x,
          z = next.z - prev.z,
          d = Math.hypot(x, z);
        if (d < 0.001) continue;
        while (remaining < d && j < 14) {
          obj.position.set(
            prev.x + (x * remaining) / d,
            0.034,
            prev.z + (z * remaining) / d,
          );
          obj.rotation.y = Math.atan2(x, z);
          obj.scale.setScalar(1 - 0.035 * j);
          obj.updateMatrix();
          group.setMatrixAt(j++, obj.matrix);
          remaining += 0.96;
        }
        if (j === 14) break;
        remaining -= d;
        prev = next;
      }
      group.count = j;
      group.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      group.dispose();
      mat.dispose();
      geo.dispose();
    },
  };
}
