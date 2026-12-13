import { CylinderGeometry, Euler, Matrix4, Quaternion, Vector3 } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { roundedBox } from "./model-geometry.mjs";
import { workbenchNotebooks } from "./workbench-notebooks.mjs";

// Metres in the decoded Made campus frame. The tabletop and pavilion floor
// are different from the quay datum; never place their contents at sea level.
export const madeWorkbench = {
  floor: 1.410, tableTop: 2.270,
  table: { center: [30,2.20,46.35], size: [4,.14,1.2] },
  view: {
    position: [30.4,3.1,49.9], target: [30,2.52,46.35], fov: 50,
    portrait: { position: [30,3.15,50.3], target: [30,2.55,46.35], fov: 78 },
  },
  lamps: [-1,1].map(side => ({
    mount: [30+side*2.5,4.55,44.3], bulb: [30+side*2.5,3.847,45.35],
  })),
  notebooks: workbenchNotebooks.map((book,i)=>({
    ...book, center: [28.95+i*1.05,2.270,46.45], rotation: [-.22,book.turn,0],
  })),
};
export function workbenchOrbitLimits(distance, targetHeight) {
  const minDistance=3.2, maxDistance=4.25;
  const radius=Math.max(minDistance,Math.min(maxDistance,distance));
  const angle=height=>Math.acos(Math.max(-1,Math.min(1,(height-targetHeight)/radius)));
  return {minDistance,maxDistance,minPolar:angle(3.5),maxPolar:angle(2.9),minAzimuth:-.18,maxAzimuth:.18};
}
const point = p => new Vector3(...p);
export function buildMadeWorkbench() {
  const pools={brass:[],shade:[],glow:[],walnut:[]};
  const add=(pool,geometry,position,rotation=[0,0,0])=>{
    geometry.applyMatrix4(new Matrix4().compose(point(position),new Quaternion().setFromEuler(new Euler(...rotation)),new Vector3(1,1,1)));
    const surface=geometry.index ? geometry.toNonIndexed() : geometry.clone();
    pools[pool].push(surface);geometry.dispose();
  };
  const rod=(pool,a,b,radius)=>{
    const delta=point(b).sub(point(a));
    const g=new CylinderGeometry(radius,radius,delta.length(),8);
    g.applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0,1,0),delta.clone().normalize()));
    add(pool,g,point(a).add(point(b)).multiplyScalar(.5).toArray());
  };
  for (const {mount,bulb} of madeWorkbench.lamps) {
    add('brass',roundedBox([.19,.055,.24],.025,1),[mount[0],mount[1]-.0275,mount[2]]);
    const elbow=[mount[0],4.19,mount[2]];
    const shadeTop=[bulb[0],4.19,bulb[2]];
    rod('brass',mount,elbow,.018);rod('brass',elbow,shadeTop,.018);
    add('shade',new CylinderGeometry(.10,.25,.25,10,1,true),[bulb[0],3.995,bulb[2]]);
    add('brass',new CylinderGeometry(.255,.255,.025,10),[bulb[0],3.865,bulb[2]]);
    add('glow',new CylinderGeometry(.215,.215,.018,10),bulb);
  }
  const books=madeWorkbench.notebooks.map(book=>{
    const cover=roundedBox([.34,.455,.018],.008,1);
    const back=cover.clone().translate(0,0,-.072);
    cover.translate(0,0,.043);
    const spine=roundedBox([.025,.455,.108],.007,1).translate(-.164,0,0);
    const binding=mergeGeometries([cover,back,spine]);
    [cover,back,spine].forEach(g=>g.dispose());
    const pages=roundedBox([.306,.424,.075],.004,1).translate(.006,0,0);
    // Derive the placement from the complete tilted binding's lowest corner.
    const q=new Quaternion().setFromEuler(new Euler(...book.rotation));
    binding.applyQuaternion(q);pages.applyQuaternion(q);
    binding.computeBoundingBox();
    const lift=-binding.boundingBox.min.y;
    const center=[book.center[0],madeWorkbench.tableTop+lift+.026,book.center[2]];
    binding.translate(...center);pages.translate(...center);
    const coverPosition=new Vector3(0,0,.053).applyQuaternion(q).add(point(center)).toArray();
    // Small walnut book rest supports the leaned display; table remains clear
    // along the entire near edge for a visitor approaching the notebooks.
    add('walnut',roundedBox([.40,.024,.29],.01,1),[center[0],madeWorkbench.tableTop+.012,center[2]-.035]);
    return {...book,binding,pages,coverPosition,coverSize:[.316,.43]};
  });
  const geometry=Object.fromEntries(Object.entries(pools).map(([key,parts])=>{
    const merged=mergeGeometries(parts);parts.forEach(g=>g.dispose());return[key,merged];
  }));
  return {geometry,books};
}
