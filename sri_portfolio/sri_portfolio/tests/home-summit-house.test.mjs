import assert from "node:assert/strict";
import test from "node:test";
import {createHash} from "node:crypto";
import {Box3,DoubleSide,Raycaster,Triangle,Vector3} from "three";
import {homeCirculation,homeInteriorRoutes} from "../app/lib/home-circulation.mjs";
import {summitHouseSource} from "../app/lib/home-summit-house-source.mjs";
import wardrobe from "../app/lib/plate-resident-sources.json" with {type:"json"};
import {porchPrintmaker, porchPrintAngle, movePorchPrint} from "../app/lib/home-summit-entrance.mjs";
import {homePlanters,buildHomePlanter} from "../app/lib/home-planters.mjs";
import {studioFloorLamp,workspacePoint} from "../app/lib/studio-layout.mjs";
import {homeSite} from "../app/lib/home-site.mjs";
import {shippedModel} from "./helpers/authored-model.mjs";

const [asset,home,resident]=await Promise.all([summitHouseSource,homeSite.architecture,wardrobe["home/10"]].map(u=>shippedModel(u.split("?")[0],{geometryOnly:true})));
const v=(...p)=>new Vector3(...p),origin=v(...homeCirculation.origin);
const objects=[]; asset.scene.traverse(o=>{if(o.isMesh){objects.push(o);o.material.side=DoubleSide;}});
const houseShell=home.scene.getObjectByName("Summit_Structure");houseShell.material.side=DoubleSide;
function triangles(mesh) {
  const pos=mesh.geometry.attributes.position,idx=mesh.geometry.index,out=[];
  for(let i=0;i<(idx?.count??pos.count);i+=3) {
    const triangle=new Triangle(...[0,1,2].map(j=>v().fromBufferAttribute(pos,idx?idx.getX(i+j):i+j).applyMatrix4(mesh.matrixWorld)));
    out.push({triangle,bounds:new Box3().setFromPoints([triangle.a,triangle.b,triangle.c])});
  }
  return out;
}
resident.scene.position.fromArray(porchPrintmaker.feet);
resident.scene.rotation.y=porchPrintmaker.facing;
resident.scene.updateMatrixWorld(true);
const costume=resident.scene.getObjectByName("Costume_home-10");
const moving=["Forearms_home-10","Implement_home-10"].map(name=>resident.scene.getObjectByName(name));
const solids=[...objects,costume,...moving].flatMap(triangles);

test("the versioned porch streams four color batches separately from the dressed printmaker",()=>{
  assert(summitHouseSource.endsWith(createHash("sha256").update(asset.bytes).digest("hex").slice(0,16)));
  assert.equal(objects.length,4);
  assert(objects.flatMap(triangles).length<12000);
  assert(asset.bytes.length<95000);
  assert(objects.every(o=>o.geometry.hasAttribute("color")));
  assert(!asset.scene.getObjectByName("House_ResidentInspectingPrint"));
});
test("both printmaker soles meet the actual porch and both hands accompany the lifting print",()=>{
  const pos=costume.geometry.attributes.position;
  const soles=[0,0];
  for(let i=0;i<pos.count;i++){
    const pt=v().fromBufferAttribute(pos,i).applyMatrix4(costume.matrixWorld);
    if(pt.y>porchPrintmaker.feet[1]+.010) continue;
    const ray=new Raycaster(pt.clone().add(v(0,.04,0)),v(0,-1,0),0,.10);
    const hit=ray.intersectObject(asset.scene.getObjectByName("House_CopperPrintPorch"))[0];
    assert(hit&&Math.abs(hit.point.y-pt.y)<.009,`unsupported sole ${pt.toArray()}`);
    soles[Number(pt.x>porchPrintmaker.feet[0])]++;
  }
  assert(soles.every(n=>n>5));
  const [arms,paper]=moving;
  const rest=moving.map(mesh=>mesh.position.clone());
  const initial=new Box3().setFromObject(paper,true).getCenter(v());
  for(const angle of [porchPrintAngle(0),porchPrintAngle(Math.PI/.90)]){
    moving.forEach((mesh,i)=>movePorchPrint(mesh,rest[i],angle));
    resident.scene.updateMatrixWorld(true);
    const sheet=triangles(paper).map(p=>p.triangle);
    const contact=[0,0];
    for(let j=0;j<arms.geometry.attributes.position.count;j++){
      const p=v().fromBufferAttribute(arms.geometry.attributes.position,j).applyMatrix4(arms.matrixWorld);
      if(sheet.some(t=>t.closestPointToPoint(p,v()).distanceTo(p)<.022))
        contact[Number(resident.scene.worldToLocal(p.clone()).x>0)]++;
    }
    assert(contact.every(n=>n>5),`paper grip ${contact}`);
    if(angle<0) assert(new Box3().setFromObject(paper,true).getCenter(v()).y>initial.y+.025);
  }
  moving.forEach((mesh,i)=>movePorchPrint(mesh,rest[i],0));
  resident.scene.updateMatrixWorld(true);
  const pedestal=new Raycaster(origin.clone().add(v(3.60,.14,-6.83)),v(0,-1,0),0,.17);
  assert(pedestal.intersectObject(houseShell)[0],"step bears on the original slab");
});
test("the porch and real desk, room and stair routes have headroom over their full pedestrian width",()=>{
  function clear(centre,radius,name){
    const box=new Box3(centre.clone().add(v(-radius,.05,-radius)),centre.clone().add(v(radius,2.07,radius)));
    for(const {triangle,bounds} of solids)
      if(bounds.intersectsBox(box)&&box.intersectsTriangle(triangle))assert.fail(`${name} obstruction at ${centre.toArray()}`);
  }
  for(const route of homeInteriorRoutes()){
    const points=route.points.map(p=>v(...p).add(origin));
    for(let j=1;j<points.length;j++){
      const steps=Math.ceil(points[j].distanceTo(points[j-1])/.17);
      for(let k=0;k<=steps;k++)clear(points[j-1].clone().lerp(points[j],k/steps),homeCirculation.width/2,route.id);
    }
  }
  // The final threshold is the original operable door. Stop at its front face.
  const end=homeSite.anchors.Summit_EntryAnchor;
  const trail=homeSite.walks.find(o=>o.name==="Home_SummitTrail");
  for(const point of trail.points.slice(-20))clear(v(...point),.54,"summit approach");
  for(let z=end[2]-.8;z<end[2]-.06;z+=.1)clear(v(end[0],end[1],z),.54,"sill");
});

test("the print console remains clear of the existing studio lamp and both planted pots",()=>{
  const consoleFaces=triangles(asset.scene.getObjectByName("House_PrintArchive"));
  const lamp=v(...workspacePoint(studioFloorLamp.position));
  const free=[new Box3(lamp.clone().add(v(-.24,0,-.24)),lamp.clone().add(v(.24,2.9,.24)))];
  for(const plant of homePlanters){
    const bounds=new Box3(),built=buildHomePlanter(plant.kind);
    for(const geometry of Object.values(built.geometries)){
      const pos=geometry.attributes.position;
      for(let i=0;i<pos.count;i++){
        const leaf=v().fromBufferAttribute(pos,i).applyAxisAngle(v(0,1,0),plant.rotation).add(v(...plant.position));
        bounds.expandByPoint(v(...workspacePoint(leaf.toArray())));
      }
      geometry.dispose();
    }
    free.push(bounds);
  }
  for(const occupied of free)for(const {bounds,triangle} of consoleFaces)
    if(occupied.intersectsBox(bounds)&&occupied.intersectsTriangle(triangle))assert.fail("print console and furnishings intersect");
});

test("an actual step, turn or wider screen restores the distant street and planting",async()=>{
  const {PerspectiveCamera}=await import("three");
  const {homeHouseSightline}=await import("../app/lib/home-house-sightlines.mjs");
  const {summitEntranceView}=await import("../app/lib/home-summit-entrance.mjs");
  const {apartmentPoint,studioDeskView}=await import("../app/lib/studio-layout.mjs");
  const {worldPoint}=await import("../app/lib/world-layout.mjs");
  for(const [route,desk] of [["desk",true],["porch",false]])for(const portrait of [true,false]){
    const shot=desk?studioDeskView:summitEntranceView,lens=portrait?shot.portrait:shot;
    const world=p=>worldPoint("studio",desk?apartmentPoint(p):p);
    const camera=new PerspectiveCamera(lens.fov,portrait?390/844:1.6,.1,1000);
    camera.position.copy(world(lens.position));camera.lookAt(world(lens.target));camera.updateMatrixWorld();
    assert.equal(homeHouseSightline(camera),route);
    camera.aspect+=.05;assert.equal(homeHouseSightline(camera),null);camera.aspect-=.05;
    camera.position.x+=.06;assert.equal(homeHouseSightline(camera),null);camera.position.x-=.06;
    camera.rotateY(.035);assert.equal(homeHouseSightline(camera),null);
  }
});
