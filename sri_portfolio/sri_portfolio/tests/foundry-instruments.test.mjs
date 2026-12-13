import assert from "node:assert/strict";
import test from "node:test";
import {readFile} from "node:fs/promises";
import {Box3,Raycaster,Vector3} from "three";
import {foundryStudies,foundryImprovementStops,instrumentCrossing,instrumentFloorWells,instrumentLineOrigin,linePoint} from "../app/lib/foundry-improvements.mjs";
import {lineSource} from "../app/lib/foundry-improvements-source.mjs";
import {shippedModel} from "./helpers/authored-model.mjs";

const {scene}=await shippedModel(lineSource.split("?")[0],{geometryOnly:true});
scene.position.set(...instrumentLineOrigin);scene.rotation.y=Math.PI;scene.updateMatrixWorld(true);
const catalogue=JSON.parse(await readFile(new URL("../asset-src/authored/world-improvements/jobs.json",import.meta.url)));
const {scene:campus}=await shippedModel("/models/islands/made-campus.glb",{geometryOnly:true});
const all=[];scene.traverse(mesh=>{if(mesh.isMesh)all.push(mesh);});

test("eight instruments, six fitted interfaces and four complete editions use their current source job and a visible camera",()=>{
  assert.deepEqual(Object.keys(foundryImprovementStops).map(Number),[9,10,11,12,13,14,15,16,27,28,29,30,31,32,33,34,35,36]);
  for(const s of foundryStudies){
    const specimen=scene.getObjectByName(s.mesh);assert.ok(specimen?.isMesh,s.id);
    assert.equal(specimen.userData.source_job,catalogue.find(r=>r.id==="foundry-"+String(s.number).padStart(2,"0")).source_job);
    if(s.number>=33) {
      assert.ok(specimen.material.map,s.id+" has a real image");
      const uv=specimen.geometry.attributes.uv;
      assert.deepEqual([...new Set(Array.from({length:uv.count},(_,i)=>Math.round(uv.getX(i))))].sort(),[0,1]);
    }
    for(const shot of [s.view,s.view.portrait]){
      const eye=new Vector3(...shot.position),aim=new Vector3(...shot.target).sub(eye).normalize();
      const positions=specimen.geometry.getAttribute("position");
      const center=new Box3().setFromObject(specimen,true).getCenter(new Vector3());
      const centerHit=new Raycaster(eye,center.clone().sub(eye).normalize(),.018,eye.distanceTo(center)+.2).intersectObjects(all,false)[0];
      let visible=centerHit?.object===specimen && center.clone().sub(eye).angleTo(aim)<shot.fov*Math.PI/360;
      for(let i=0;i<positions.count;i+=Math.max(1,Math.floor(positions.count/140))){
        const point=new Vector3().fromBufferAttribute(positions,i).applyMatrix4(specimen.matrixWorld);
        const direction=point.clone().sub(eye).normalize();
        if(direction.angleTo(aim)>shot.fov*Math.PI/360)continue;
        const first=new Raycaster(eye,direction,.018,eye.distanceTo(point)+.022).intersectObjects(all,false)[0];
        if(first?.object===specimen || first?.object.userData.study===s.number && first.object.material.transparent){visible=true;break;}
      }
      assert.ok(visible,s.id+" must show its own fitted surface");
    }
  }
});

test("every rendered fitting stands outside the entire north service street and the open gate bypass",()=>{
  const street=new Box3().setFromObject(campus.getObjectByName("Made_NorthServiceStrip"),true);
  assert.ok(street.max.z-street.min.z>3.39);
  for(const mesh of all){
    const bounds=new Box3().setFromObject(mesh,true);
    assert.ok(bounds.min.z>street.max.z,mesh.name+" intrudes into the 3.4 m street");
    if(bounds.min.y<2.198){
      const key=mesh.name.includes("Lift") || mesh.name.includes("Sill") ? "landing" : "track";
      const [x,z,w,d,depth]=instrumentFloorWells[key];
      const [cx,floor,cz]=linePoint([x,0,z]);
      assert.ok(bounds.min.y>=floor-depth-.004 && bounds.min.x>=cx-w/2-.012 && bounds.max.x<=cx+w/2+.012 &&
        bounds.min.z>=cz-d/2-.012 && bounds.max.z<=cz+d/2+.012,mesh.name+" must be inside its excavated well");
    }
  }
  const down=new Vector3(0,-1,0);
  for(let x=7.30;x<8.66;x+=.11)for(let z=-.2;z<1.25;z+=.12){
    const start=new Vector3(...linePoint([x,2,z]));
    assert.equal(new Raycaster(start,down,0,1.95).intersectObjects(all,false).length,0,"bypass "+[x,z]);
  }
});


test("transfer top and brackets clear both the laboratory facade and the middle of the lower work bay",async()=>{
  const lab=campus.getObjectByName("Made_Hall_Architecture");
  const counter=scene.getObjectByName("Line_Cantilever");
  const bounds=new Box3().setFromObject(counter,true);
  let facadeSamples=0;
  for(let x=17.9;x<bounds.max.x;x+=.10){
    const hits=new Raycaster(new Vector3(x,2.68,-36.3),new Vector3(0,0,1),0,2.4).intersectObject(lab);
    if(!hits.length)continue;
    facadeSamples++;
    assert.ok(bounds.max.z<hits[0].point.z-.015,"counter enters lab facade at "+x);
  }
  assert.ok(facadeSamples>=8);
  for(let x=-8.17;x< -7.27;x+=.11)for(let z=.87;z<1.35;z+=.08){
    const start=new Vector3(...linePoint([x,.01,z]));
    assert.equal(new Raycaster(start,new Vector3(0,1,0),0,.68).intersectObject(counter).length,0,"empty knee clearance");
  }
});


test("both sides of the crossing meet the rendered floor and the drained sill reaches the lift",()=>{
  const floor=instrumentLineOrigin[1];
  function height(x,z){
    const p=new Vector3(...linePoint([x,.075,z]));
    return new Raycaster(p,new Vector3(0,-1,0),0,.33).intersectObjects([campus,scene],true)[0]?.point.y-floor;
  }
  const [left,right,back,front]=instrumentCrossing;
  assert.ok(right-left>=.95);
  for(let i=0;i<=12;i++){
    const x=left+(right-left)*i/12;
    for(const z of [back,-.19,-.13,-.01,.12,.29,.45,.56,.63,front]){
      const y=height(x,z);
      assert.ok(y>=-.004 && y<.033,"crossing pavement "+[x,z,y]);
      const eye=new Vector3(...linePoint([x,2.06,z]));
      const blocked=new Raycaster(eye,new Vector3(0,-1,0),0,2.01).intersectObjects([campus,scene],true);
      assert.ok(!blocked.length,"crossing headroom "+[x,z,blocked[0]?.object.name]);
    }
  }
  const x=-2.73-.88;
  assert.ok(height(x,.30)>.005 && height(x,.30)<.026,"upper grate surface");
  assert.ok(height(x+.026,.30)<-.06,"open channel between grate bars");
  assert.ok(height(-2.73,.145)<.039 && height(-2.73,.145)>-.003,"flush metal landing lip");
});
