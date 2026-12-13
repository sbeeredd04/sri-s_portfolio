import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { createHash } from "node:crypto";
import { DoubleSide, Group, Mesh, MeshBasicMaterial, PerspectiveCamera, Raycaster, Vector3 } from "three";
import site from "../app/lib/nurse-log-layout.json" with {type:"json"};
import { outThereFrame } from "../app/lib/out-there-p11.mjs";
import { nurseLogSource } from "../app/lib/out-there-nurse-log-source.mjs";
import { outThereLiveSource,outThereStop } from "../app/lib/out-there-site.mjs";
import { walkingRoutes,worldPavingGeometry } from "../app/lib/world-paths.mjs";
import { worldPoint } from "../app/lib/world-layout.mjs";
import { shippedModel } from "./helpers/authored-model.mjs";

const bytes=await readFile(new URL("../public"+nurseLogSource.split("?")[0],import.meta.url));
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  "meshopt.decoder":MeshoptDecoder, "meshopt.encoder":MeshoptEncoder,
});
const document=await io.readBinary(bytes);
const pigment=document.getRoot().listMaterials()[0].getBaseColorTexture();
// Decode the actual exported positions in Node. Raster sampling is checked in the browser.
document.getRoot().listMaterials()[0].setBaseColorTexture(null);
const decoded=await io.writeBinary(document);
const {scene:art}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(decoded.buffer,"");
art.updateMatrixWorld(true);
const {scene:island}=await shippedModel(outThereLiveSource.split("?")[0]);
const frame=new Group(); frame.scale.setScalar(1/outThereFrame.unitsPerMetre);
frame.position.y=-outThereFrame.seaLevel/outThereFrame.unitsPerMetre; frame.add(island); frame.updateMatrixWorld(true);
const terrain=island.getObjectByName("terrain"), log=art.getObjectByName("Trail_NurseLog");
log.material.side=DoubleSide;terrain.material.side=DoubleSide;
const board=new Mesh(worldPavingGeometry(walkingRoutes.filter(r=>r.from==="trail")),new MeshBasicMaterial({side:DoubleSide}));
board.position.copy(worldPoint("trail",[0,0,0])).negate(); board.updateMatrixWorld(true);
const down=new Vector3(0,-1,0),up=new Vector3(0,1,0);
const [a,b]=[site.breakEnd,site.rootEnd].map(p=>new Vector3(...p));
const vertex=(m,i)=>m.localToWorld(new Vector3().fromBufferAttribute(m.geometry.attributes.position,i));
const vs=Array.from({length:log.geometry.attributes.position.count},(_,i)=>vertex(log,i));

function gap(p,a,b) {
  const dx=b.x-a.x,dz=b.z-a.z;
  const f=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz||1)));
  return Math.hypot(p.x-a.x-f*dx,p.z-a.z-f*dz);
}
function side(p,a,b){return (b.x-a.x)*(p.z-a.z)-(b.z-a.z)*(p.x-a.x);}
function gapBetween(p,q,t,u){
  if(side(p,t,u)*side(q,t,u)<0 && side(t,p,q)*side(u,p,q)<0)return 0;
  return Math.min(gap(p,t,u),gap(q,t,u),gap(t,p,q),gap(u,p,q));
}

test("the single original windfall batch has a content hash, split wood and living crown within its local allowance",()=>{
  assert.ok(nurseLogSource.endsWith(createHash("sha256").update(bytes).digest("hex").slice(0,16)));
  let draws=0;art.traverse(n=>{if(n.isMesh)draws++});
  assert.equal(draws,1);
  assert.ok(bytes.length<125000 && log.geometry.index.count/3<6000);
  assert.deepEqual(pigment.getSize(),[512,256]);
  assert.ok(new Set(vs.map((_,i)=>log.geometry.attributes.color.getX(i).toFixed(3))).size>=10);
  assert.ok(Math.max(...vs.map(p=>p.y))-Math.min(...vs.map(p=>p.y))>1.7);
});

test("the torn root crown has a recessed lateral root socket",()=>{
  const axis=b.clone().sub(a).setY(0).normalize(),side=axis.clone().cross(down);
  function crownDepth(c,h){
    const eye=b.clone().addScaledVector(axis,1.25).addScaledVector(side,c).addScaledVector(up,h);
    return new Raycaster(eye,axis.clone().negate()).intersectObject(log)[0]?.distance;
  }
  const socket=crownDepth(-.13,.59);
  for(const [c,h] of [[.03,.58],[-.31,.61],[-.13,.35]]){
    assert.ok(socket-crownDepth(c,h)>.080,"the torn lateral root should leave a visible hollow");
  }
});

test("the full projected artwork stays clear of the actual trail tread and every branching boardwalk panel",()=>{
  const radius=Math.max(...vs.map(v=>gap(v,a,b)));
  for(const m of [board,island.getObjectByName("trail_continuous"),island.getObjectByName("bridges_paths_p8")]){
    const idx=m.geometry.index;
    let dist=Infinity;
    for(let i=0;i<idx.count;i+=3){
      const t=[0,1,2].map(k=>vertex(m,idx.getX(i+k)));
      if(t.every(p=>p.x< -13)||t.every(p=>p.x>5)||t.every(p=>p.z<37)||t.every(p=>p.z>54))continue;
      for(let j=0;j<3;j++)dist=Math.min(dist,gapBetween(a,b,t[j],t[(j+1)%3]));
    }
    assert.ok(dist-radius>1.75,`${m.name||"rendered boardwalk"}: ${dist-radius} m clear`);
  }
  for(let i=1;i<=17;i++){
    const p=a.clone().lerp(b,i/19),ground=new Raycaster(p.clone().addScaledVector(up,6),down).intersectObject(terrain)[0].point.y;
    p.y=ground-.25;
    const belly=new Raycaster(p,up).intersectObject(log)[0];
    assert.ok(belly && Math.abs(belly.point.y-ground)<.09,`ground contact at ${i}/19`);
  }
  // Three new toe roots actually enter the sloping bank, including its down-slope side.
  const axis=b.clone().sub(a).setY(0).normalize(), lateral=axis.clone().cross(down);
  for(const [d,c] of [[4.41,.64],[3.26,.63],[4.60,-.59],[4.59,.48]]){
    const foot=a.clone().addScaledVector(axis,d).addScaledVector(lateral,c);
    const groundY=new Raycaster(foot.clone().addScaledVector(up,7),down).intersectObject(terrain)[0].point.y;
    const nearest=vs.filter(v=>Math.hypot(v.x-foot.x,v.z-foot.z)<.064);
    assert.ok(nearest.length && Math.min(...nearest.map(p=>p.y))-groundY<.012);
  }

});

test("both observation lenses stand on actual planks and the windfall leaves both waterfall plates and the forward approach clear",()=>{
  for(const [id,width,height] of [["nurse-log",1280,800],["nurse-log",390,844],["arrival",1280,800],["plate-wide",1280,800],["plate-detail",1280,800]]){
    const base=outThereStop(id),view=width===390?base.portrait:base;
    const eye=new Vector3(...view.position), camera=new PerspectiveCamera(view.fov||55,width/height,.15,700);
    camera.position.copy(eye);camera.lookAt(...view.target);camera.updateMatrixWorld();
    const visible=vs.map(p=>p.clone().project(camera)).filter(p=>Math.abs(p.x)<1&&Math.abs(p.y)<1&&p.z>0&&p.z<1);
    if(id==="nurse-log"){
      assert.equal(visible.length,vs.length);
      for(const dx of [-.18,.18])for(const dz of [-.18,.18]){
        const hit=new Raycaster(eye.clone().add(new Vector3(dx,0,dz)),down).intersectObject(board)[0];
        assert.ok(hit && Math.abs(hit.distance-1.68)<.09);
      }
    } else assert.equal(visible.length,0,id+" stays open");
  }
});
