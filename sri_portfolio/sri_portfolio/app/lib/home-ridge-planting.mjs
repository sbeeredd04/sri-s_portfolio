import { Box3, BufferGeometry, Group, Mesh, Sphere, Vector3 } from "three";
import { batchHomeOaks } from "./home-oak-batches.mjs";

// From an uphill standing eye only a strip of the planted slope is visible.
// Retain the exact authored triangles and palette. Culling can then reject
// the cells behind the visitor without replacing the flowers at their feet.
export function batchRidgePlanting(root) {
  const allocated=batchHomeOaks(root);
  for(const name of ["Home_BranchedShrubs","Home_CoastalUnderstory","Home_FlowerDrifts","Home_SlopeLeafMats"]) {
    const original=root.getObjectByName(name);
    if (!original?.isMesh) continue;
    const source=original.geometry,index=source.index,positions=source.attributes.position;
    const cells=new Map(),center=new Vector3();
    const corners=[new Vector3(),new Vector3(),new Vector3()];
    original.updateMatrix();
    for(let i=0;i<index.count;i+=3) {
      center.set(0,0,0);
      for(let c=0;c<3;c++) center.add(corners[c].fromBufferAttribute(positions,index.getX(i+c)));
      center.multiplyScalar(1/3).applyMatrix4(original.matrix);
      const key=`${Math.floor(center.x/22)},${Math.floor(center.z/22)}`;
      if(!cells.has(key))cells.set(key,{indices:[],bounds:new Box3()});
      const cell=cells.get(key);
      for(let c=0;c<3;c++){
        cell.indices.push(index.getX(i+c));
        cell.bounds.expandByPoint(corners[c]);
      }
    }
    const group=new Group();
    group.name=name;
    group.position.copy(original.position);group.quaternion.copy(original.quaternion);group.scale.copy(original.scale);
    for(const [key,cell] of cells) {
      const geometry=new BufferGeometry();
      for(const [attribute,buffer] of Object.entries(source.attributes))geometry.setAttribute(attribute,buffer);
      geometry.setIndex(cell.indices);
      geometry.boundingBox=cell.bounds;
      geometry.boundingSphere=cell.bounds.getBoundingSphere(new Sphere());
      const mesh=new Mesh(geometry,original.material);
      mesh.name=`${name}_${key}`;
      mesh.castShadow=original.castShadow;mesh.receiveShadow=original.receiveShadow;
      group.add(mesh);
      allocated.push(geometry);
    }
    original.parent.add(group);
    original.removeFromParent();
  }
  return allocated;
}
