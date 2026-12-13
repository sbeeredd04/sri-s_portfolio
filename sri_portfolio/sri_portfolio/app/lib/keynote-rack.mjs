import { BufferGeometry, Color, Float32BufferAttribute, CatmullRomCurve3, TubeGeometry, Vector3 } from "three";
import { madeCampus } from "./made-campus-data.mjs";

// In the screen's rear-facing frame. The front anchor is 7 cm forwards of
// the centre; the original wall is 10 cm thick. Keep all service hardware
// inside the truss feet's existing depth.
const [x, y, z] = madeCampus.anchors.Made_KeynoteDisplayAnchor;
export const keynoteRack = { origin:[x, y, z - .12], monitor:[0,.18,.185], width:1.55, height:.878 };

export const keynoteAudience = {
  position:[.9,3.88,.85], target:[-1.26,4.60,-6.74], fov:54,
  portrait:{position:[.42,3.88,1.83], target:[0,4.62,-6.74], fov:82},
};

export function buildKeynoteRack() {
  const positions = [], colors = [], indices = [];
  const enamel = new Color("#d3c7a8"), oxide = new Color("#34676b"), steel = new Color("#687777");
  const copper = new Color("#b97947"), seam = new Color("#303d43"), jade = new Color("#79aa97");
  function vertex(p, color) {
    positions.push(...p);
    colors.push(color.r, color.g, color.b);
    return positions.length / 3 - 1;
  }
  function face(points, color) {
    const start = positions.length / 3;
    for (const point of points) vertex(point, color);
    for (let i=1; i < points.length-1; i++) indices.push(start,start+i,start+i+1);
  }
  function clippedRing(cx, cy, w, h, corner, depth) {
    return [[w-corner,h],[-w+corner,h],[-w,h-corner],[-w,-h+corner],
      [-w+corner,-h],[w-corner,-h],[w,-h+corner],[w,h-corner]]
      .map(([px,py])=>[cx+px,cy+py,depth]);
  }
  function pressedPanel(cx, cy, w, h, corner, base, depth, color) {
    const lip = clippedRing(cx,cy,w/2,h/2,corner,base);
    const top = clippedRing(cx,cy,w/2-.035,h/2-.035,corner*.9,depth);
    for (let i=0; i<8; i++) {
      const j=(i+1)%8;
      face([lip[i],lip[j],top[j],top[i]],color);
    }
    face(top,color);
  }
  function conduit(points, radius, color) {
    const curve = new CatmullRomCurve3(points.map(p=>new Vector3(...p)), false, "centripetal");
    const geometry = new TubeGeometry(curve, Math.max(10,points.length*3),radius,7,false);
    const pos = geometry.attributes.position, start = positions.length/3;
    for (let i=0; i<pos.count; i++) vertex([pos.getX(i),pos.getY(i),pos.getZ(i)],color);
    for (const i of geometry.index.array) indices.push(start+i);
    geometry.dispose();
  }
  // Each cast door folds out from its gasket. A real gap under each
  // projecting louver exposes the dark intake behind it.
  for (const side of [-1,1]) {
    const cx=side*1.98;
    pressedPanel(cx,0,1.79,2.98,.15,.002,.054,seam);
    pressedPanel(cx,0,1.73,2.90,.145,.054,.126,enamel);
    if (side === -1) {
      // The power supply uses a full-height, vertical convection fin pack.
      pressedPanel(cx,.12,1.24,2.17,.10,.128,.158,oxide);
      for (let fin=0; fin<7; fin++) {
        const fx=cx-.44+fin*.146;
        face([[fx,-.8,.158],[fx+.038,-.75,.248],[fx+.038,.97,.248],[fx,1.03,.158]],copper);
        face([[fx+.038,-.75,.248],[fx+.068,-.8,.158],[fx+.068,1.03,.158],[fx+.038,.97,.248]],steel);
      }
    } else {
      pressedPanel(cx,.51,1.17,1.19,.10,.128,.154,oxide);
      for (let row=0; row<5; row++) {
        const py=.17+row*.17;
        face([[cx-.48,py,.218],[cx+.48,py,.218],[cx+.48,py+.10,.155],[cx-.48,py+.10,.155]],steel);
        face([[cx-.48,py,.218],[cx-.48,py+.10,.155],[cx-.48,py,.155]],seam);
        face([[cx+.48,py,.155],[cx+.48,py+.10,.155],[cx+.48,py,.218]],seam);
      }
    }
    const latch=cx-side*.70;
    conduit([[latch,-.94,.125],[latch,-.91,.20],[latch,-.84,.226],[latch,-.64,.226],
      [latch,-.57,.20],[latch,-.54,.125]],.035,copper);
    conduit([[side*.49,-.96,.158],[side*.49,-1.12,.188],[side*.72,-1.26,.155],
      [side*.98,-1.27,.097],[side*1.09,-1.13,.09],[side*1.11,-.94,.085]],.026,copper);
  }
  // The power loom follows the truss to the supply with a low strain-relief bend.
  conduit([[-3.18,-2.51,.06],[-3.18,-1.68,.06],[-3.14,-1.30,.085],
    [-3.04,-1.20,.091],[-2.84,-1.18,.112],[-2.81,-1.08,.125]],.037,seam);
  pressedPanel(0,.18,1.89,1.32,.14,.01,.18,oxide);
  // Lip over the confidence monitor shades it from the quay sun.
  face([[-.91,.81,.178],[.91,.81,.178],[.86,.76,.33],[-.86,.76,.33]],steel);
  face([[-.86,.76,.33],[.86,.76,.33],[.86,.735,.327],[-.86,.735,.327]],seam);
  pressedPanel(0,-.81,1.4,.41,.08,.006,.15,steel);
  for (const cx of [-.49,-.16,.16,.49]) pressedPanel(cx,-.81,.16,.19,.03,.15,.174,jade);
  const geometry = new BufferGeometry();
  geometry.setAttribute("position",new Float32BufferAttribute(positions,3));
  geometry.setAttribute("color",new Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();geometry.computeBoundingSphere();
  return geometry;
}
