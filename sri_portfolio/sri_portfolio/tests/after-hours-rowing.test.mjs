import assert from "node:assert/strict";
import test from "node:test";
import { DoubleSide, PerspectiveCamera, Raycaster, Vector3 } from "three";
import { shippedModel } from "./helpers/authored-model.mjs";
import { rowingFloatView, rowingGalleryView, rowingSite, rowingPoint, rowingStairs } from "../app/lib/after-hours-rowing.mjs";
import { atGallerySightline } from "../app/lib/after-hours-gallery-sightline.mjs";
import { worldPoint } from "../app/lib/world-layout.mjs";
import { raisedContentPoint } from "../app/lib/authored-island-sites.mjs";
import { rowingSource } from "../app/lib/after-hours-rowing-source.mjs";

const coast=(await shippedModel("/models/islands/after-hours-coast.glb")).scene;
const club=(await shippedModel(rowingSource.split("?")[0])).scene;
for (const root of [coast,club]) {
  root.updateMatrixWorld(true);
  root.traverse(mesh => {
    if (mesh.isMesh) for (const m of [].concat(mesh.material)) m.side=DoubleSide;
  });
}
const ground=coast.getObjectByName("AfterHours_ContinuousCoast");
const ridge=coast.getObjectByName("AfterHours_TailRidgePath");
const enclosure=club.getObjectByName("BoatClub_QuayAndBoatHouse");
const joinery=club.getObjectByName("BoatClub_ClubJoinery");
const down=new Vector3(0,-1,0), up=new Vector3(0,1,0);
const ray=new Raycaster();
test("the gallery only masks distant interiors at its surveyed stationary sightline",()=>{
  const camera=new PerspectiveCamera(rowingGalleryView.fov,1.6,.1,1000);
  const world = local => worldPoint("entertainment",raisedContentPoint("entertainment",local));
  camera.position.copy(world(rowingGalleryView.position));
  camera.lookAt(world(rowingGalleryView.target));
  assert.ok(atGallerySightline(camera));
  camera.position.y-=.20;
  assert.equal(atGallerySightline(camera),false);
  camera.position.copy(world(rowingGalleryView.position));
  camera.rotateY(.08);
  assert.equal(atGallerySightline(camera),false);
  camera.lookAt(world(rowingGalleryView.target));
  camera.aspect=3;
  assert.equal(atGallerySightline(camera),false);
});

function elevation(meshes,x,z,start) {
  ray.set(new Vector3(x,start,z),down);
  return ray.intersectObjects(meshes,true)[0]?.point.y ?? -Infinity;
}

test("both public gallery and float and the intervening stair widths have physical support and headroom",()=>{
  let samples=0;
  for(let i=1;i<rowingStairs.length;i++){
    const a=new Vector3(...rowingStairs[i-1]), b=new Vector3(...rowingStairs[i]);
    const across=new Vector3(a.z-b.z,0,b.x-a.x).normalize();
    const count=Math.ceil(a.distanceTo(b)/.09);
    for(let j=0;j<=count;j++)for(const width of [-.60,-.30,0,.30,.60]) {
      const p=new Vector3().lerpVectors(a,b,j/count).addScaledVector(across,width);
      const [x,,z]=rowingPoint(p.x,p.y,p.z);
      const deck=elevation([enclosure,joinery],p.x,p.z,p.y+.205);
      const oldTrail=elevation([ridge,ground],x,z,p.y+.205);
      const floor=Math.max(deck,oldTrail);
      assert.ok(Math.abs(floor-p.y)<.205,`unsupported leg ${i}: ${p.toArray()} / ${floor}`);
      ray.set(new Vector3(p.x,p.y+.215,p.z),up);
      const obstruction=ray.intersectObjects([enclosure,joinery],true)[0];
      assert.ok(!obstruction || obstruction.distance>1.84,`headroom on leg ${i}: ${p.toArray()} / ${obstruction?.point.y}`);
      const existingTerrain=elevation([ground],x,z,45);
      assert.ok(existingTerrain-p.y < .16,`headland buries leg ${i}: ${x},${z} / ${existingTerrain}`);
      samples++;
    }
  }
  assert.ok(samples>900);
});

test("the moored skiff has water below its actual hull and its blade turns inside the oarlock",()=>{
  const hull=club.getObjectByName("BoatClub_PracticeSkiff"),pin=club.getObjectByName("BoatClub_Oarlock");
  let keelSamples=0;
  hull.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const pos=mesh.geometry.attributes.position;
    for(let i=0;i<pos.count;i++){
      const pt=new Vector3().fromBufferAttribute(pos,i).applyMatrix4(mesh.matrixWorld);
      if(pt.y>0)continue;
      const [x,,z]=rowingPoint(pt.x,pt.y,pt.z);
      assert.ok(elevation([ground],x,z,45)<pt.y-.02,`keel grounds at ${x},${z}`);
      keelSamples++;
    }
  });
  assert.ok(keelSamples>40);
  const centre=pin.getWorldPosition(new Vector3());
  for(const angle of [0,Math.PI/2]){
    pin.rotation.x=angle;pin.updateMatrixWorld(true);
    assert.ok(centre.distanceTo(pin.getWorldPosition(new Vector3()))<.00001);
    assert.ok(club.getObjectByName("BoatClub_SweepBlade"));
  }
  assert.ok(rowingSite.float>.34 && rowingSite.upperDeck>5.5);
});

test("both small-screen views keep the skiff athlete and the actual sweep blade in frame",()=>{
  const view=rowingFloatView.portrait;
  const point=local=>worldPoint("entertainment",raisedContentPoint("entertainment",local));
  const pin=club.getObjectByName("BoatClub_Oarlock"), blade=club.getObjectByName("BoatClub_SweepBlade");
  for(const ratio of [390/844,320/568]){
    const camera=new PerspectiveCamera(view.fov,ratio,.1,1000);
    camera.position.copy(point(view.position));camera.lookAt(point(view.target));camera.updateMatrixWorld();
    for(const rotation of [0,Math.PI/2]){
      pin.rotation.x=rotation;pin.updateMatrixWorld(true);
      for(const object of [blade,club.getObjectByName("BoatClub_Rower")])object.traverse(mesh=>{
        if(!mesh.isMesh)return;
        const attr=mesh.geometry.attributes.position;
        for(let i=0;i<attr.count;i++){
          const p=new Vector3().fromBufferAttribute(attr,i).applyMatrix4(mesh.matrixWorld);
          const ndc=worldPoint("court",rowingPoint(p.x,p.y,p.z)).project(camera);
          assert.ok(Math.abs(ndc.x)<.94 && Math.abs(ndc.y)<.79,`cropped ${mesh.name}: ${ndc.toArray()}`);
        }
      });
    }
  }
  pin.rotation.x=0;pin.updateMatrixWorld(true);
});

test("the surveyed upper branch meets the actual tail walk and both eyes land on their modeled decks",()=>{
  const [x,y,z]=rowingPoint(...rowingStairs[0]);
  assert.ok(Math.abs(elevation([ridge],x,z,15)-y)<.13);
  for(const [name,index] of [["BoatClub_UpperGalleryEye",0],["BoatClub_FloatEye",rowingStairs.length-1]]){
    const [x,y,z]=rowingStairs[index];
    assert.ok(club.getObjectByName(name).getWorldPosition(new Vector3()).distanceTo(new Vector3(x,y+1.68,z))<.015);
  }
});

test("the rowing-club landing keeps both outer edges of the existing headland walk clear",()=>{
  let samples=0;
  const c=Math.cos(rowingSite.yaw),s=Math.sin(rowingSite.yaw);
  const marks=new Set();
  ridge.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const pos=mesh.geometry.attributes.position,idx=mesh.geometry.index;
    const triangles=(idx?.count ?? pos.count)/3;
    for(let tri=0;tri<triangles;tri++){
      const [a,b,d]=[0,1,2].map(k=>new Vector3().fromBufferAttribute(pos,idx?idx.getX(tri*3+k):tri*3+k).applyMatrix4(mesh.matrixWorld));
      for(let j=0;j<=3;j++)for(let k=0;k<=3-j;k++){
        const p=a.clone().multiplyScalar(1-(j+k)/3).addScaledVector(b,j/3).addScaledVector(d,k/3);
        const key=p.toArray().map(v=>v.toFixed(3)).join("/");
        if(marks.has(key))continue;
        marks.add(key);
        const dx=p.x-rowingSite.x,dz=p.z-rowingSite.z;
        ray.set(new Vector3(dx*c-dz*s,p.y+.20,dx*s+dz*c),up);
        const hit=ray.intersectObjects([enclosure,joinery],true)[0];
        assert.ok(!hit || hit.distance>1.85,`club crosses existing ridge at ${p.toArray()}`);
        samples++;
      }
    }
  });
  assert.ok(samples>1000);
});
