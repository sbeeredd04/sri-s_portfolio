import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { Raycaster, Vector2, Vector3 } from "three";
import { madeCampus } from "../app/lib/made-campus-data.mjs";
import { shippedModel } from "./helpers/authored-model.mjs";
import { foundryQuayFinish } from "../app/components/personal/foundryQuayPaving.mjs";

const {scene}=await shippedModel(madeCampus.source.split("?")[0]);
const stats=JSON.parse(await readFile(new URL("../asset-src/stats/made-campus.json",import.meta.url)));
function probe(object,start,dir,far=100){
  const ray=new Raycaster(new Vector3(...start),new Vector3(...dir).normalize(),0,far);
  return ray.intersectObject(object,true)[0];
}
test("Foundry route UVs follow both real edges and all the curved corner stations",()=>{
  for(const name of ["Made_OliveAllee","Made_L5ToAllee","Made_NorthLandingJoin","Made_WestBoardwalk"]){
    const route=stats.renderedPaving.find(p=>p.name===name), mesh=scene.getObjectByName(name);
    const uv=mesh.geometry.attributes.uv,coords=mesh.geometry.attributes.position;
    const verts=Array.from({length:coords.count},(_,i)=>({
      p:new Vector3().fromBufferAttribute(coords,i).applyMatrix4(mesh.matrixWorld),
      uv:new Vector2().fromBufferAttribute(uv,i),
    }));
    let cumulative=0;
    for(const seg of route.segments){
      const mid=(a,b)=>new Vector2((a[0]+b[0])/2,(a[1]+b[1])/2);
      const length=mid(seg[0],seg[1]).distanceTo(mid(seg[2],seg[3]));
      for(const [j,[x,z]] of seg.entries()){
        const station=cumulative+(j>=2?length:0);
        const side=j===0||j===3?1:0;
        assert.ok(verts.some(v=>Math.hypot(v.p.x-x,v.p.z-z)<.008 &&
          Math.abs(v.uv.x-station)<.007 && Math.abs(v.uv.y-side)<.001),name+" lost surveyed edge");
      }
      cumulative+=length;
    }
    const mat=foundryQuayFinish(mesh);
    assert.ok(mat.isMeshStandardMaterial && !mat.map);
    mat.dispose();
  }
  assert.equal(foundryQuayFinish(scene.getObjectByName("Made_GalleryGardenSoil")),null);
});
test("the flush grate spans an actual sump draining through an open scupper in the west wall",()=>{
  const yard=scene.getObjectByName("Made_CampusGroundTop");
  const sea=scene.getObjectByName("Made_Platform95x80_SeawallCoping");
  const x=-42.72,z=-28.35;
  const pitch=(.92-.052)/29;
  for(let i=0;i<28;i++){
    const barZ=z-.46+.026+pitch*(i+.5);
    const top=probe(yard,[x,2.3,barZ],[0,-1,0]);
    const gap=probe(yard,[x,2.3,barZ+pitch/2],[0,-1,0]);
    assert.ok(Math.abs(top.point.y-2.198)<.004);
    assert.ok(Math.abs(gap.point.y-1.86)<.006,"10 mm slot opens to actual pit");
  }
  for(const path of stats.renderedPaving.filter(p=>!p.reservationOnly)){
    const mesh=scene.getObjectByName(path.name);
    for(const dx of [-.17,0,.17])for(const dz of [-.46,0,.46]){
      assert.ok(!probe(mesh,[x+dx,3,z+dz],[0,-1,0],2),path.name+" intersects the catchpit");
    }
  }
  assert.ok(!probe(sea,[-48,.875,z],[1,0,0],1.3),"seawall has a real outlet");
  assert.ok(probe(sea,[-48,.875,z+.25],[1,0,0],1.3),"wall cheek supports the opening");
  const from=new Vector3(-48,.745,z),to=new Vector3(x-.17,1.985,z);
  assert.ok(!probe(yard,from.toArray(),to.clone().sub(from).toArray(),from.distanceTo(to)-.01),
    "flow path continues through the duct to the well");
});
