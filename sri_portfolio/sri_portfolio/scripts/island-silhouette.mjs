import {Vector3} from "three";
import {ConvexHull} from "three/addons/math/ConvexHull.js";

// Bin vertices conservatively, then take their convex hull. Unlike one bounding
// box for the entire island, sea-level headlands cannot acquire mountain height.
export function silhouette(points) {
  const cells=new Map();
  for(let i=0;i<points.length;i+=3) {
    const x=points[i],y=points[i+1],z=points[i+2];
    if(y<-.08) continue;
    const key=Math.floor(x/8)+","+Math.floor(z/8);
    let cell=cells.get(key);
    if(!cell) cells.set(key,cell={lo:[x,y,z],hi:[x,y,z]});
    for(let k=0;k<3;k++) {
      cell.lo[k]=Math.min(cell.lo[k],points[i+k]);
      cell.hi[k]=Math.max(cell.hi[k],points[i+k]);
    }
  }
  const corners=[];
  for(const {lo,hi} of cells.values())for(const x of [lo[0],hi[0]])for(const y of [0,hi[1]])for(const z of [lo[2],hi[2]])
    corners.push(new Vector3(x,y,z));
  const result=new Map();
  for(const f of new ConvexHull().setFromPoints(corners).faces) {
    let edge=f.edge;
    do {
      const p=edge.head().point.toArray().map(n=>Number(n.toFixed(2)));
      result.set(p.join(),p); edge=edge.next;
    } while(edge!==f.edge);
  }
  return [...result.values()];
}
