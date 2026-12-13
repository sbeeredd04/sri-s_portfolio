import assert from "node:assert/strict";
import test from "node:test";
import { Raycaster,Vector3 } from "three";
import {MeshBVH,acceleratedRaycast} from "three-mesh-bvh";
import sources from "../app/lib/waterfront/sources.json" with {type:"json"};
import {waterfronts,waterfrontPaths,waterfrontNumber,waterfrontStudyId,studyTarget,waterfrontCamera,waterfrontStopList,editionNumber,streetPoint,shopPoint,workPosition} from "../app/lib/waterfront-workshops.mjs";
import {shippedModel} from "./helpers/authored-model.mjs";
import {designModelHref,plateModelHref} from "../app/lib/island-model-visit.mjs";
import {modernPlateStop} from "../app/lib/modern-island-art.mjs";
import {placeStops} from "../app/lib/place-stops.mjs";

for(const site of waterfronts) {
  test(site.name+" has supported full-width pavement and views into each actual workshop",async()=>{
    const {scene}=await shippedModel(sources[site.district].split("?")[0],{geometryOnly:true});
    scene.position.set(...site.origin);scene.rotation.y=site.yaw;scene.updateMatrixWorld(true);
    const meshes=[];
    scene.traverse(o=>{if(o.isMesh){o.geometry.boundsTree=new MeshBVH(o.geometry);o.raycast=acceleratedRaycast;meshes.push(o);}});
    const ray=new Raycaster();ray.firstHitOnly=true;
    const down=new Vector3(0,-1,0);
    const clipped=new Map();
    for(const path of waterfrontPaths(site).filter(p=>p.kind!=="gangway")) {
      const a=new Vector3(...path.a),b=new Vector3(...path.b);
      const along=b.clone().sub(a),lateral=new Vector3(-along.z,0,along.x).normalize();
      const slices=Math.max(2,Math.ceil(along.length()/.16));
      for(let i=0;i<=slices;i++) for(const fraction of [-1,-.66,-.33,0,.33,.66,1]) {
        const point=a.clone().lerp(b,i/slices).addScaledVector(lateral,fraction*path.width/2);
        const eye=point.clone();eye.y=site.origin[1]+2.03;
        ray.set(eye,down);ray.near=0;ray.far=2.20;
        const hit=ray.intersectObjects(meshes,false)[0];
        assert.ok(hit,site.name+" unsupported "+path.kind+" at "+point.toArray());
        if(hit.point.y>=site.origin[1]+(path.kind==="sill"?.23:.12)) clipped.set(hit.object.name, [path.kind,point.toArray(),hit.point.y]);
      }
    }
    assert.equal(clipped.size,0,JSON.stringify([...clipped]));
    for(const portrait of [false,true]) {
      const shot=waterfrontCamera(site.region,waterfrontNumber(site,editionNumber(site)),portrait);
      const [x,y,z]=workPosition(site,editionNumber(site));
      const [dx,dy]=site.district==="home"?[-.11,.832]:site.district==="after-hours"?[-.44,.976]:[-.57,.866];
      const target = new Vector3(...streetPoint(site,...shopPoint(site.hero,x+dx,y+dy,z)));
      const eye=new Vector3(...shot.position);
      ray.set(eye,target.clone().sub(eye).normalize());ray.far=eye.distanceTo(target)+.60;
      const first=ray.intersectObjects(meshes,false)[0];
      assert.ok(first?.object.name.includes("_Work_"),"Fixture obscured at "+site.name+": "+first?.object.name);
    }
    for(const [key,study] of Object.entries(site.studies)) {
      const number=Number(key);
      const subject=scene.getObjectByName(site.district.replace("-","_")+(number>=33?"_Edition_":"_Study_")+String(number).padStart(2,"0"));
      assert.ok(subject?.isMesh && subject.userData.source_job && subject.userData.source_slot===site.district+"-"+String(number).padStart(2,"0"),"Original source missing: "+study.title);
      const coords=studyTarget(study);if(number>=33)coords[2]+=.034;
      const target=new Vector3(...streetPoint(site,...shopPoint(study.bay,...coords)));
      for(const portrait of [true,false]) {
        const pose=waterfrontCamera(site.region,waterfrontStudyId(site,number),portrait);
        const eye=new Vector3(...pose.position);
        // Find actual visible surfaces in a small field around the subject center. Open frames and foliage leave gaps.
        let visible=false; const blockers=new Set();
        for(const dz of [-.20,0,.20]) for(const dy of [-.22,0,.22]) {
          const sample=target.clone().add(new Vector3(0,dy,dz));
          ray.set(eye,sample.clone().sub(eye).normalize());ray.far=eye.distanceTo(sample)+.80;
          const hit=ray.intersectObjects(meshes,false)[0]?.object;
          if(hit===subject) visible=true; else if(hit) blockers.add(hit.name);
        }
        assert.ok(visible,study.title+" is occluded in the finished street by "+[...blockers]);
      }
    }
    for(const [number,view] of Object.entries(site.shore||{})) {
      const part=scene.getObjectByName("Shared_Shore_"+number);
      assert.equal(part.userData.source_slot,"original-shared-"+number);
      for(const portrait of [false,true]) {
        const camera=waterfrontCamera(site.region,view.id,portrait);
        const origin=new Vector3(...camera.position),target=new Vector3(...camera.target);
        let seen=false; const blockers=new Set();
        for(const sy of [-.18,0,.18]) for(const sx of [-.12,0,.12]) {
          const sample=target.clone().add(new Vector3(sx,sy,0));
          ray.set(origin,sample.clone().sub(origin).normalize());ray.far=origin.distanceTo(sample)+1;
          const hit=ray.intersectObjects(meshes,false)[0];
          if(hit?.object===part) seen=true; else blockers.add(hit?.object.name||"open water");
        }
        assert.ok(seen,view.title+" hidden by "+[...blockers]);
      }
    }
    for(const n of [1,2,7,18,23,35,40]) {
      const u=new URL(plateModelHref(site.district,n,"harbor & work"),"http://localhost");
      assert.equal(u.searchParams.get("q"),"harbor & work");
      assert.equal(u.searchParams.get("plate"),String(n));
      const rebuilt=modernPlateStop(site.district,n);
      if(rebuilt) assert.equal(u.searchParams.get("stop"),rebuilt);
      else assert.ok(waterfrontStopList(site).some(v=>v.id===u.searchParams.get("stop")));
    }
  });
}

test("modern design references and earlier saved links reach the functioning building",()=>{
  for(const [island,plate,old,stop] of [
    ["home",7,"lantern-row-07","pier-shelter"],["after-hours",4,"b-side-pier-04","cinema"],
    ["after-hours",5,"b-side-pier-05","scenery-shop"],["fieldnotes",3,"proof-lane-03","wet-room"],
    ["fieldnotes",18,"proof-lane-18","paper-mill"],["out-there",2,"shake-lodge","survey-lodge"],
  ]){
    const id=`original-${island}-${String(plate).padStart(2,"0")}`;
    const link=new URL(designModelHref(island,id,"wet & dry"),"http://localhost");
    assert.equal(link.searchParams.get("stop"),stop);
    assert.equal(link.searchParams.get("q"),"wet & dry");
    assert.equal(modernPlateStop(island,plate,old),stop);
    assert.equal(modernPlateStop(island,plate,"arrival"),"arrival");
  }
  const quay=new URL(designModelHref("home","home-quay-01"),"http://localhost");
  assert.equal(placeStops.studio.find(s=>s.id===quay.searchParams.get("stop"))?.label,"Quay studio");
});

test("Proof Lane gangway and both edges leave the older paper mill and its entry free",async()=>{
  const {paperMillGround}=await import("../app/lib/paper-maker-site.mjs");
  const {trees,lanternPosts}=await import("../app/lib/fieldnotes-quarter.mjs");
  const {a,b}=waterfrontPaths(waterfronts.find(s=>s.district==="fieldnotes"))[0];
  const dx=b[0]-a[0],dz=b[2]-a[2],run=Math.hypot(dx,dz);
  for(let i=0;i<=Math.ceil(run/.05);i++){
    const t=Math.min(1,i*.05/run);
    for(const offset of [-1.26,-.63,0,.63,1.26]){
      const x=a[0]+dx*t-dz/run*offset,z=a[2]+dz*t+dx/run*offset;
      for(const rect of paperMillGround)assert.ok(Math.abs(x-rect.x)>rect.width/2+.05 || Math.abs(z-rect.z)>rect.depth/2+.05,"gangway crosses paper mill or threshold at "+[x,z]);
      for(const {x:tx,z:tz} of trees)assert.ok(Math.hypot(x-tx,z-tz)>.50,"gangway crosses tree");
      for(const [lx,lz] of lanternPosts())assert.ok(Math.hypot(x-lx,z-lz)>.10,"gangway crosses lantern");
    }
  }
});
