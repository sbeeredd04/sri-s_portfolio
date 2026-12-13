import assert from "node:assert/strict";
import test from "node:test";
import {createHash} from "node:crypto";
import {Box3,DoubleSide,Raycaster,Triangle,Vector3} from "three";
import {homeSite} from "../app/lib/home-site.mjs";
import {homeDockArrival} from "../app/lib/home-waterfront.mjs";
import {dispatchLayout,dispatchView} from "../app/lib/home-dispatch.mjs";
import {homeDispatchSource} from "../app/lib/home-dispatch-source.mjs";
import {eastTableView,eastLandingView} from "../app/lib/home-east-junction.mjs";
import {homeTransitLantern} from "../app/lib/home-transit-lantern-source.mjs";
import {prismMaterial,transitLantern} from "../app/lib/home-transit-lantern.mjs";
import {shippedModel} from "./helpers/authored-model.mjs";

const [fixture,dispatch,house,coast]=await Promise.all(
  [homeTransitLantern,homeDispatchSource,homeSite.architecture,homeSite.landform]
    .map(src=>shippedModel(src.split("?")[0],{geometryOnly:true})));
const optics=[],walkways=[],v=(...p)=>new Vector3(...p);
fixture.scene.traverse(o=>{if(o.isMesh){o.material.side=DoubleSide;optics.push(o)}});
const pier=coast.scene.getObjectByName("Home_HarborPierAndStairs");
for(const route of homeSite.walks) {
  const node=coast.scene.getObjectByName(route.name)||house.scene.getObjectByName(route.name);
  assert(node,route.name);
  node.traverse(o=>{if(o.isMesh)walkways.push(o)});
}
walkways.push(pier);
function triangles(m) {
  const p=m.geometry.attributes.position,ind=m.geometry.index,ts=[];
  for(let i=0;i<(ind?.count??p.count);i+=3)ts.push(new Triangle(...[0,1,2].map(
    j=>new Vector3().fromBufferAttribute(p,ind?ind.getX(i+j):i+j).applyMatrix4(m.matrixWorld))));
  return ts;
}
function nearest(ray,targets){return ray.intersectObjects(targets,false)[0]}
function pathClearance(tile,obj) {
  const bound=new Box3().setFromPoints([tile.a,tile.b,tile.c]);
  // A vertical extrusion of the actual triangle is contained by this box;
  // rejecting an intersection with the whole box is conservative at corners.
  bound.max.y+=2.13;
  return !bound.intersectsBox(obj.bounds)||!bound.intersectsTriangle(obj.tri);
}
const fixed=optics.flatMap(m=>triangles(m).map(tri=>({name:m.name,tri,bounds:new Box3().setFromPoints([tri.a,tri.b,tri.c])})));
const wharf=optics.filter(m=>m.name.includes("Wharf")),barn=optics.filter(m=>m.name.includes("Barn"));
const canopy=dispatch.scene.getObjectByName("Dispatch_PassengerCanopy");
const hall=house.scene.getObjectByName("Rowhouse_09_Shell");
const glass=dispatch.scene.getObjectByName("Dispatch_Rooflights");

test("the Home lanterns ship two independently culled glass/casting pairs with a shared, correct version",()=>{
  assert.equal(optics.length,4);assert.equal(wharf.length,2);assert.equal(barn.length,2);
  assert(fixture.bytes.length<148000);assert(fixed.length<12000);
  assert(homeTransitLantern.endsWith(createHash("sha256").update(fixture.bytes).digest("hex").slice(0,16)));
  assert(optics.every(o=>o.geometry.hasAttribute("color")));
  const rx=house.scene.getObjectByName(transitLantern.east.house).getWorldPosition(new Vector3());
  assert(rx.distanceTo(v(...transitLantern.east.origin))<.0001);
  const glazing = new Box3().setFromObject(glass,true);
  assert(glazing.min.x>2.55 && glazing.max.x<3.47 && glazing.min.y>5.85);
  assert(glazing.max.z-glazing.min.z>8.5,"the laminated strip spans both folded bays");
});

test("all decoded paving and the original timber/stair treads retain full-width headroom",()=>{
  const corners=optics.map(o=>new Box3().setFromObject(o,true));
  let inspected=0;
  for(const route of new Set(walkways)) for(const tile of triangles(route)) {
    const n=tile.getNormal(new Vector3());
    if(n.y<.72)continue;
    const floor=new Box3().setFromPoints([tile.a,tile.b,tile.c]);
    if(route===pier && floor.min.y>2.61)continue;
    inspected++;
    floor.max.y+=2.13;
    if(!corners.some(b=>b.intersectsBox(floor)))continue;
    for(const item of fixed)assert(pathClearance(tile,item),route.name+" blocked by "+item.name);
  }
  assert(inspected>500,"check the complete rendered district paving");
  // Use closed rectangular envelopes too; a bolt above a gap between two
  // timber planks is still a pedestrian obstruction.
  for(const b of [new Box3(v(4,1.35,55.78),v(8,3.48,67.70)),
                 new Box3(v(4,1.35,52.90),v(8,4.73,55.79))])
    for(const o of fixed)assert(!b.intersectsBox(o.bounds)||!b.intersectsTriangle(o.tri),o.name);
  for(const person of [dispatchLayout.operator,dispatchLayout.runner,dispatchLayout.receiver]) {
    const p=v(...person),occupied=new Box3(p.clone().add(v(-.46,0,-.50)),p.clone().add(v(.46,1.9,.50)));
    for(const o of fixed)assert(!occupied.intersectsTriangle(o.tri),o.name+" enters a worker's bay");
  }
});

test("the ferry direction strips attach to the fascia and the barn hangers meet the east lintel",()=>{
  const {center:[cx,height,cz],crossfall,folds,lampOffsets:[inner,outer]}=transitLantern.ferry;
  for(const side of [-1,1])for(const t of [.12,.50,.88]) {
    const x=cx+side*(outer+(inner-outer)*t);
    const y=height+crossfall*(x-cx)+folds.at(-1)[1]-.113;
    const ray=new Raycaster(v(x,y,cz+.6),v(0,0,-1),0,.95);
    const fascia=nearest(ray,[canopy]),socket=nearest(ray,[wharf.find(o=>o.name.includes("Socket"))]);
    assert(fascia && socket,"each lens sits on the actual passenger canopy fascia");
    assert(Math.abs(fascia.point.z-cz)<.025 && Math.abs(socket.point.z-cz)<.075);
  }
  const [ox,oy,oz]=transitLantern.east.origin;
  for(const [side,span] of [[-1,5.25],[1,5.14]])for(const t of [.045,.25,.54,.80,.97]){
    const z=oz+side*(span-(span-.25)*t),p=v(ox+transitLantern.east.lintelX,oy+6.4,z);
    const ray=new Raycaster(p.clone().add(v(1,0,0)),v(-1,0,0),0,1.3);
    const old=nearest(ray,[hall]),shoe=nearest(ray,barn);
    assert(old&&shoe);assert(Math.abs(shoe.point.x-old.point.x)<.22);
  }
});

test("ferry clock, print routing pixels, front carriage and original direction instrument stay visible",()=>{
  const mat=dispatch.scene.getObjectByName("Dispatch_RouteMatrix"),matrix=new Box3().setFromObject(mat,true);
  const clear=(eye,point,objects)=>{
    const ray=new Raycaster(eye,point.clone().sub(eye).normalize(),0,eye.distanceTo(point)-.016);
    assert(!nearest(ray,objects),`new optical work blocks ${point.toArray()}`);
  };
  for(const shot of [homeDockArrival,homeDockArrival.portrait,dispatchView,dispatchView.portrait]){
    const eye=v(...shot.position);
    for(const u of [.07,.18,.5,.82,.94])for(const row of [.14,.52,.84]){
      clear(eye,v(matrix.min.x+u*(matrix.max.x-matrix.min.x),matrix.min.y+row*(matrix.max.y-matrix.min.y),
        matrix.max.z-u*(matrix.max.z-matrix.min.z)),optics);
    }
    if(shot===homeDockArrival||shot===homeDockArrival.portrait)clear(eye,v(-3.14,12.1,34.12),wharf);
  }
  for(const shot of [eastLandingView,eastLandingView.portrait,eastTableView,eastTableView.portrait]){
    const eye=v(...shot.position);
    for(const dz of [-.88,0,.88])for(const dy of [-.32,0,.32])clear(eye,v(46.51,6.53+dy,31.43+dz),barn);
    clear(eye,v(42,4.7,30.4),barn);
  }
});

test("each rendered lamp selects the side ordered SOUTH then EAST on the surviving permanent instrument",()=>{
  const controls={yaw:{value:0},drive:{value:0},dusk:{value:1}};
  const barnGlass=barn.find(o=>o.name.endsWith("Prisms")),wharfGlass=wharf.find(o=>o.name.endsWith("Prisms"));
  const axes=[barnGlass,wharfGlass].map(glass=>{
    const material=prismMaterial(glass,controls);
    const compiled={uniforms:{},vertexShader:"#include <begin_vertex>",fragmentShader:"#include <color_fragment>\n#include <emissivemap_fragment>"};
    material.onBeforeCompile(compiled);
    assert.match(compiled.fragmentShader,/step\(0\.,dot\(vTransit-uTransitCenter,uTransitAxis\)\)/);
    assert.equal(compiled.uniforms.uTransitYaw,controls.yaw);
    material.dispose();
    return [compiled.uniforms.uTransitAxis.value,compiled.uniforms.uTransitCenter.value];
  });
  // Project the actual lettering triangles along the east portal's horizontal
  // axis. The etched SOUTH legend is at larger Z than the EAST legend.
  const pos=hall.geometry.attributes.position;
  const letters=[];
  for(let i=0;i<pos.count;i++) {
    const p=new Vector3().fromBufferAttribute(pos,i).applyMatrix4(hall.matrixWorld);
    if(p.x>46.50&&p.x<46.54&&p.y>6.64&&p.y<6.88&&p.z>30.28&&p.z<32.43)letters.push(p);
  }
  const centreZ=31.43,southInk=letters.filter(p=>p.z>centreZ+.2),eastInk=letters.filter(p=>p.z<centreZ-.2);
  assert(southInk.length>30&&eastInk.length>30,"both engraved half-legends exist on the actual panel");
  const average=pts=>pts.reduce((a,p)=>a.add(p),new Vector3()).multiplyScalar(1/pts.length);
  const legendDirection=average(eastInk).sub(average(southInk)).normalize();
  assert(legendDirection.dot(axes[0][0])>.97,"barn east filament is over the EAST legend's side");
  for(const [glass,[direction,centre]] of [[barnGlass,axes[0]],[wharfGlass,axes[1]]]){
    const points=triangles(glass).map(t=>t.getMidpoint(new Vector3()));
    const range=points.map(p=>p.sub(centre).dot(direction));
    assert(Math.min(...range)<-2&&Math.max(...range)>2,"both selectable optical banks are exported");
  }
  assert(axes[1][0].x>0,"at the shore-facing entry the ferry's east return remains on the right");
});
