import assert from "node:assert/strict";
import test from "node:test";
import {PerspectiveCamera,Vector3} from "three";
import {islandOverviewFrame} from "../app/lib/island-overview-frame.mjs";
import {regions} from "../app/lib/world-layout.mjs";
import {orbitCoasts} from "../app/lib/orbit-coast-sources.mjs";
import {outThereLiveSource} from "../app/lib/out-there-site.mjs";
import {outThereFrame} from "../app/lib/out-there-p11.mjs";
import {treadSection,treadRevision} from "../app/lib/out-there-tread-section.mjs";
import {shippedModel} from "./helpers/authored-model.mjs";

test("each rendered trail triangle crosses the full measured grade from one litter margin to the other",async()=>{
  const [path,revision]=outThereLiveSource.split("?v=");
  assert.equal(revision,treadRevision);
  const {scene}=await shippedModel(path);
  const mesh=scene.getObjectByName("trail_continuous"),g=mesh.geometry;
  const offsets=new Int8Array(Buffer.from(treadSection,"base64"));
  assert.equal(offsets.length,g.attributes.position.count);
  const a=new Vector3(),b=new Vector3(),seen=new Set();
  for(let i=0;i<g.index.count;i+=3){
    const ids=[0,1,2].map(j=>g.index.getX(i+j));
    const left=ids.filter(j=>offsets[j]<0),right=ids.filter(j=>offsets[j]>0);
    assert(left.length && right.length,"every triangle contains both sides of the footpath");
    const half=Math.abs(offsets[ids[0]])/64;
    assert(ids.every(j=>Math.abs(offsets[j])/64===half),"crossing has one true width");
    seen.add(half);
    // One of the two cross-trail edges is the section joining a Blender station pair.
    let error=Infinity;
    for(const l of left)for(const r of right){
      a.fromBufferAttribute(g.attributes.position,l).applyMatrix4(mesh.matrixWorld);
      b.fromBufferAttribute(g.attributes.position,r).applyMatrix4(mesh.matrixWorld);
      error=Math.min(error,Math.abs(a.distanceTo(b)/outThereFrame.unitsPerMetre-2*half));
    }
    assert(error<.022,"material width follows the actual metre-scale grade");
  }
  assert.equal(seen.size,3,"camp, lakeside and wider switchback grades");
});

test("neighboring island coasts clear the forest foreground in portrait",async()=>{
  const trail=regions.find(r=>r.id==="trail");
  const positions=[];
  for(const id of Object.keys(orbitCoasts).filter(id=>id!=="trail")){
    const {scene}=await shippedModel(orbitCoasts[id].split("?")[0]);
    const delta=regions.find(r=>r.id===id).center.clone().sub(trail.center);
    scene.traverse(mesh=>{
      if(!mesh.isMesh)return;
      const attr=mesh.geometry.attributes.position;
      for(let i=0;i<attr.count;i++)positions.push(new Vector3().fromBufferAttribute(attr,i).applyMatrix4(mesh.matrixWorld).add(delta));
    });
  }
  for(const [w,h] of [[320,740],[390,844],[430,932]]){
    const frame=islandOverviewFrame("trail","island-overview",w,h);
    const camera=new PerspectiveCamera(frame.fov,w/h,.1,1400);
    camera.position.fromArray(frame.position);camera.lookAt(...frame.target);
    camera.setViewOffset(w,h,frame.offsetX,frame.offsetY,w,h);camera.updateMatrixWorld();
    const p=new Vector3();
    for(const source of positions){
      p.copy(source).project(camera);
      if(Math.abs(p.x)<.9 && Math.abs(p.z)<1)
        assert(p.y>-.15 || p.y<-1,"keep the bay clear below the trees");
    }
  }
});
