import { Euler, Group, InstancedMesh, Matrix4, Quaternion, Vector3 } from "three";

// Build one instance batch per part of the original chair. Rods are already
// instanced inside each chair; preserve both transforms and their actual ends.
export function instancePierSeats(prototype, seats) {
  prototype.updateWorldMatrix(true,true);
  const inverse = prototype.matrixWorld.clone().invert();
  const placements = seats.map(({position,yaw}) => new Matrix4().compose(
    new Vector3(...position), new Quaternion().setFromEuler(new Euler(0,yaw,0)), new Vector3(1,1,1)));
  const row=new Group();
  row.name="Pier_CinemaSeatRow";
  prototype.traverse(part => {
    if(!part.isMesh)return;
    const count=part.isInstancedMesh?part.count:1;
    const batch=new InstancedMesh(part.geometry,part.material,count*seats.length);
    batch.name=part.name;
    const local=new Matrix4().multiplyMatrices(inverse,part.matrixWorld);
    const matrix=new Matrix4(),member=new Matrix4();
    for(let seat=0;seat<placements.length;seat++)for(let piece=0;piece<count;piece++){
      matrix.multiplyMatrices(placements[seat],local);
      if(part.isInstancedMesh){part.getMatrixAt(piece,member);matrix.multiply(member);}
      batch.setMatrixAt(seat*count+piece,matrix);
    }
    batch.castShadow=part.castShadow;batch.receiveShadow=part.receiveShadow;
    batch.instanceMatrix.needsUpdate=true;batch.computeBoundingSphere();
    batch.raycast=()=>{};
    row.add(batch);
  });
  return row;
}
