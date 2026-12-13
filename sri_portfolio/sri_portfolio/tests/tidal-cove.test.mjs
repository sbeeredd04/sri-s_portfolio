import assert from "node:assert/strict";
import test from "node:test";
import {Box3, DoubleSide, Raycaster, Vector3} from "three";
import {cove} from "../app/lib/tidal-cove.mjs";
import {coveBoatsSource} from "../app/lib/cove-boats-source.mjs";
import {sceneryDistantSource,sceneryShopSource} from "../app/lib/scenic-print-shop-source.mjs";
import {shippedModel} from "./helpers/authored-model.mjs";

const file = source => shippedModel(source.split("?")[0],{geometryOnly:true});
const [boats,coast,near,far] = await Promise.all([
  file(coveBoatsSource),file("/models/islands/after-hours-coast.glb"),
  file(sceneryShopSource),file(sceneryDistantSource),
]);
const hull=boats.scene.getObjectByName("AfterHours_MooredTouringKayak");
const rack=boats.scene.getObjectByName("AfterHours_TwoKayaksOnRack");
const sand=coast.scene.getObjectByName("AfterHours_ContinuousCoast");
const jetty=coast.scene.getObjectByName("AfterHours_KayakJetty");
const down=new Vector3(0,-1,0);
function hits(mesh,x,z) {
  mesh.material.side=DoubleSide;
  return new Raycaster(new Vector3(x,20,z),down).intersectObject(mesh).map(hit=>hit.point.y);
}

test("the floating boat has an open seat well, a free boarding side and an eye alongside the fixed cleat",()=>{
  const [x,,z]=cove.kayak;
  const box=new Box3().setFromObject(hull,true);
  assert.ok(box.max.x-box.min.x>4.35 && box.max.z-box.min.z<.8);
  assert.ok(hits(hull,x+.18,z)[0]<0 && hits(hull,x+.18,z+.245)[0]>.13);
  const jettyBox=new Box3().setFromObject(jetty,true);
  assert.ok(box.min.z>jettyBox.max.z+.1);
  for(let dx=-1.5;dx<=1.5;dx+=.15) {
    const top=hits(jetty,x+dx,cove.jetty[2]+1.47)[0];
    assert.ok(top<1.1 && top>.77,"boarding side has no upper rail");
  }
  const cleatTop=hits(jetty,cove.cleat[0],cove.cleat[2])[0];
  assert.ok(Math.abs(cleatTop-cove.cleat[1])<.035);
  const bow=new Vector3(...cove.bowEye).add(new Vector3(...cove.kayak));
  assert.ok(Math.abs(hits(hull,bow.x,bow.z)[0]-bow.y)<.06);
  assert.ok(boats.bytes.length<100000);
});

test("all four rack posts reach the actual sloping shore and the boats clear the cove stairs",()=>{
  for(const x of [-27.15,-24.45]) for(const z of [33.78,34.82]){
    const base=Math.min(...hits(rack,x,z)), ground=hits(sand,x,z)[0];
    assert.ok(base < ground+.02 && base > ground-.075,`post at ${x},${z} misses shore by ${base-ground} m`);
  }
  const stairs=coast.scene.getObjectByName("AfterHours_CoveStairTreads");
  assert.ok(!new Box3().setFromObject(stairs,true).intersectsBox(new Box3().setFromObject(rack,true)));
});

test("the distant print shop keeps the real roof height and footprint in one draw",()=>{
  const exterior=far.scene.getObjectByName("Scenery_StreetRoof");
  const detailed=near.scene.getObjectByName("Scenery_House");
  const a=new Box3().setFromObject(exterior,true), b=new Box3().setFromObject(detailed,true);
  assert.ok(Math.abs(a.max.y-b.max.y)<.04 && Math.abs(a.min.z-b.min.z)<.18);
  assert.ok(Math.abs(a.min.x-b.min.x)<.23 && Math.abs(a.max.x-b.max.x)<.18);
  assert.ok(far.bytes.length<16000 && exterior.geometry.index.count/3<900);
});
