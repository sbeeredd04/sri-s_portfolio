import {Box3, DoubleSide, Line3, Matrix3, Matrix4, Ray, Triangle, Vector3} from "three";
import {ExtendedTriangle, MeshBVH} from "three-mesh-bvh";
import {regions,WORLD_RADIUS} from "./world-layout.mjs";

const trees = new WeakMap();
const extents = new Map(regions.map(r=>[r.id,r.outer+22]));
const radius = .27, maxStep = .27, maxDrop = .42;
const down = new Vector3(0,-1,0);
const soleEdge = [[.022,0],[-.022,0],[0,.022],[0,-.022]];
const shoulders = [[0,0],[.21,0],[-.21,0],[0,.21],[0,-.21]];
const soft = /sprays|needles|leaves|foliage|ferns?|grass|petals?|flowers?|mist|foam|shadow|decal|sky_card|lightcone|reflection|glow|duff|understory/i;
const liquid = /^(pool|waterfall|falls_lip|water|ocean|sea)$|PT_LakeWater|PT_Water|PT_Falls/i;

// A broad phase only retains nearby, rendered instances. The shared geometry
// stays in its original metre/quantized frame, including non-uniform scaling.
export function freeWalkSurface() {
  let bodies = [], waters = [];
  const query = new Box3(), bounds = new Box3(), instance = new Matrix4();
  const probe = new Ray(), origin = new Vector3(), point = new Vector3(), normal = new Vector3();
  const axis = new Line3(), extent = new Box3(), local = new Box3(), face = new ExtendedTriangle();
  const closest = new Vector3(), onAxis = new Vector3();
  function include(mesh, matrix, region, water) {
    const geometry = mesh.geometry;
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    bounds.copy(geometry.boundingBox).applyMatrix4(matrix);
    if (!bounds.intersectsBox(query)) return;
    let tree = trees.get(geometry);
    if (!tree) {
      tree = new MeshBVH(geometry, {indirect:true});
      trees.set(geometry,tree);
    }
    const body = {tree, matrix:matrix.clone(), inverse:matrix.clone().invert(),
      normals:new Matrix3().getNormalMatrix(matrix), bounds:bounds.clone(), region};
    (water ? waters : bodies).push(body);
  }
  function refresh(scene, position) {
    bodies = []; waters = [];
    query.min.set(position.x-7.5,position.y-2,position.z-7.5);
    query.max.set(position.x+7.5,position.y+7,position.z+7.5);
    function visit(node,region,deck=false) {
      if (!node.visible || node.userData.walker) return;
      region = node.userData.district || region;
      if (node.name==="WorldDistrict_"+region && extents.has(region)) {
        point.setFromMatrixPosition(node.matrixWorld);
        if(Math.hypot(point.x-position.x,point.z-position.z)>extents.get(region)) return;
      }
      deck ||= Boolean(node.userData.walkDeck);
      if ((region || deck) && node.isMesh && !node.isSkinnedMesh && node.geometry.attributes.position) {
        const materials = Array.isArray(node.material) ? node.material : [node.material];
        const water = liquid.test(node.name) || materials.some(m=>liquid.test(m.name));
        if (water || (!soft.test(node.name) && materials.some(m=>m.visible && !m.alphaTest &&
          (!m.transparent || /glass|glaz/i.test(m.name)) && !soft.test(m.name)))) {
          if (node.isInstancedMesh) {
            if(!node.boundingBox) node.computeBoundingBox();
            if(!bounds.copy(node.boundingBox).applyMatrix4(node.matrixWorld).intersectsBox(query)) return;
            for (let i=0;i<node.count;i++) {
              node.getMatrixAt(i,instance);
              include(node,instance.premultiply(node.matrixWorld),region,water);
            }
          } else include(node,node.matrixWorld,region,water);
        }
      }
      for (const child of node.children) visit(child,region,deck);
    }
    visit(scene,null);
  }
  function top(list,x,z,y,checkSlope) {
    let result = null, height = -Infinity;
    for (const body of list) {
      const {min,max} = body.bounds;
      if (x<min.x || x>max.x || z<min.z || z>max.z || min.y>y+maxStep || max.y<y-maxDrop) continue;
      probe.set(origin.set(x,y+maxStep+.005,z),down).applyMatrix4(body.inverse);
      const hit = body.tree.raycastFirst(probe,DoubleSide);
      if (!hit) continue;
      point.copy(hit.point).applyMatrix4(body.matrix);
      if (point.y<=height || point.y<y-maxDrop || point.y>y+maxStep+.005) continue;
      if (checkSlope && Math.abs(normal.copy(hit.face.normal).applyMatrix3(body.normals).normalize().y)<.71) continue;
      height=point.y; result={height,region:body.region};
    }
    return result;
  }
  function obstruction(x,y,z) {
    axis.start.set(x,y+maxStep+radius,z);
    axis.end.set(x,y+1.47-radius,z);
    extent.makeEmpty().expandByPoint(axis.start).expandByPoint(axis.end).expandByScalar(radius);
    for (const body of bodies) {
      if (!extent.intersectsBox(body.bounds)) continue;
      local.copy(extent).applyMatrix4(body.inverse);
      const blocked=body.tree.shapecast({
        intersectsBounds:box=>box.intersectsBox(local),
        intersectsTriangle:tri=>{
          face.a.copy(tri.a).applyMatrix4(body.matrix);
          face.b.copy(tri.b).applyMatrix4(body.matrix);
          face.c.copy(tri.c).applyMatrix4(body.matrix);
          face.needsUpdate=true;
          if (face.closestPointToSegment(axis,closest,onAxis)>=radius-.002) return false;
          // A pitched floor can touch the capsule beside its centre.
          return closest.y>y+maxStep+.025 || Math.abs(Triangle.getNormal(face.a,face.b,face.c,normal).y)<.71;
        },
      });
      if (blocked) return true;
    }
    return false;
  }
  function foothold(x,z,previousY) {
    let center;
    for (const [dx,dz] of shoulders) {
      const px=x+dx,pz=z+dz;
      let support=top(bodies,px,pz,previousY,true);
      // The oak steps have open 9 mm joints. A sole can bear on an edge
      // beside the ray even when the ray itself hits lower soil or air.
      if(!support || support.height<previousY-.055){
        for(const [sx,sz] of soleEdge){
          const adjacent=top(bodies,px+sx,pz+sz,previousY,true);
          if(adjacent && (!support || adjacent.height>support.height)) support=adjacent;
        }
      }
      if (!support || support.height<WORLD_RADIUS-.05) return null;
      const water=top(waters,x+dx,z+dz,support.height,false);
      if (water && water.height>support.height+.025) return null;
      center ??= support;
    }
    return obstruction(x,center.height,z) ? null : center;
  }
  function cameraClearance(start,end) {
    const direction=normal.subVectors(end,start), length=direction.length();
    if(length===0) return 0;
    direction.normalize();
    let clearance=length;
    for(const body of bodies){
      probe.set(start,direction);
      if(!probe.intersectsBox(body.bounds))continue;
      const hit=body.tree.raycastFirst(probe.applyMatrix4(body.inverse),DoubleSide);
      if(!hit)continue;
      const distance=point.copy(hit.point).applyMatrix4(body.matrix).distanceTo(start);
      if(distance>=.12)clearance=Math.min(clearance,Math.max(.30,distance-.17));
    }
    return clearance;
  }
  return {refresh,foothold,cameraClearance};
}

// The camera heading supplies both input axes. Sliding a rejected diagonal
// along the clear component lets the visitor follow a wall or skirt a trunk.
export function moveOnGround(state,desired,delta,speed,surface) {
  const dt=Math.min(Math.max(0,delta),.05);
  const target=desired.clone().clampLength(0,1).multiplyScalar(speed);
  let region;
  const steps=Math.max(1,Math.ceil(dt*speed/.12));
  for(let i=0;i<steps;i++) {
    const h=dt/steps;
    state.velocity.lerp(target,1-Math.exp(-h*(target.lengthSq()?15:24)));
    const dx=state.velocity.x*h,dz=state.velocity.z*h;
    if (Math.abs(dx)+Math.abs(dz)<.00001) break;
    const slide=Math.abs(dx)>Math.abs(dz) ? [[dx,0],[0,dz]] : [[0,dz],[dx,0]];
    for(const [a,b] of [[dx,dz],...slide]) {
      if (Math.abs(a)+Math.abs(b)<.00001) continue;
      const support=surface.foothold(state.position.x+a,state.position.z+b,state.position.y);
      if (!support) continue;
      const move=new Vector3(a,support.height+.004-state.position.y,b);
      state.distance+=move.length();
      state.position.add(move);
      state.forward.lerp(move.set(a,0,b).normalize(),1-Math.exp(-h*15)).normalize();
      region=support.region;
      break;
    }
  }
  return region;
}
