import { Box3, Vector3 } from "three";

export function prepareIslandDistanceVariants(root, variants) {
  root.updateMatrixWorld(true);
  const inverse = root.matrixWorld.clone().invert();
  return variants.flatMap(([nearName, farName]) => {
    const near = root.getObjectByName(nearName);
    const far = root.getObjectByName(farName);
    if (!near || !far) return [];
    const bounds = new Box3().setFromObject(near, true).applyMatrix4(inverse);
    return [{ near, far, bounds }];
  });
}

export function selectIslandDistanceVariants(root, variants, eye, nearIsland, restoreDistance, scratch = new Vector3()) {
  if (!nearIsland) root.worldToLocal(scratch.copy(eye));
  for (const { near, far, bounds } of variants) {
    near.visible = nearIsland || bounds.distanceToPoint(scratch) <= restoreDistance;
    far.visible = !near.visible;
  }
}
