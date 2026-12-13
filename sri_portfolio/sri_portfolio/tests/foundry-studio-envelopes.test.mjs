import assert from "node:assert/strict";
import test from "node:test";
import {Box3,Color,Vector3} from "three";
import {madeCampus} from "../app/lib/made-campus-data.mjs";
import {aetherAsset} from "../app/lib/made-aether-asset.mjs";
import {madeSites} from "../app/lib/made-campus-views.mjs";
import {shippedModel} from "./helpers/authored-model.mjs";

const [campus,aether]=await Promise.all([madeCampus.source,aetherAsset].map(u=>shippedModel(u.split("?")[0])));
const pigments=["#214F77","#DFD9BD","#65B1AB"].map(rgb=>new Color(rgb));
test("every working studio ships dimensional ceramic architecture in its existing opaque draw groups",()=>{
  for(const site of madeSites.filter(s=>s.id!=="world")){
    const scene=site.id==="aether"?aether.scene:campus.scene;
    const name={aether:"Aether",agentex:"Agentex",gitcue:"GitCue",mesa:"Mesa",csdna:"csDNA",soda:"SoDA"}[site.id];
    const bounds=new Box3(),p=new Vector3(),rgb=new Color();
    const floor=site.id==="aether"?0:site.center[1];
    let high=0, frontage=0;
    for(const suffix of ["Architecture","MetalDetails","RoofKit","SedumHVAC"]){
      const obj=scene.getObjectByName(name+"_"+suffix);
      if(!obj)continue;
      const col=obj.geometry.attributes.color,pos=obj.geometry.attributes.position;
      for(let i=0;i<col.count;i++){
        rgb.fromBufferAttribute(col,i);
        if(!pigments.some(t=>Math.max(Math.abs(rgb.r-t.r),Math.abs(rgb.g-t.g),Math.abs(rgb.b-t.b))<.019))continue;
        p.fromBufferAttribute(pos,i).applyMatrix4(obj.matrixWorld);
        bounds.expandByPoint(p);
        if(p.y-floor>site.size[1]*.8)high++;
        if(p.y-floor>1&&p.y-floor<site.size[1]*.75)frontage++;
      }
    }
    const size=bounds.getSize(new Vector3());
    assert(high>12 && frontage>10,`${name} needs an upper silhouette and a street-visible register: ${high} ${frontage}`);
    assert(Math.max(size.x,size.z)>site.size[0]*.39&&size.y>.9,name+" shaped shell");
  }
});

test("the six exterior visits lead to their own rendered construction and gallery", async()=>{
  const {studioFronts,studioPlateStops}=await import("../app/lib/foundry-studio-fronts.mjs");
  const {plateModelHref}=await import("../app/lib/island-model-visit.mjs");
  const {scene}=await shippedModel("/models/islands/foundry-sample-quay.glb",{geometryOnly:true});
  for(const [plate,id] of Object.entries(studioPlateStops)){
    const view=studioFronts[id],close=studioFronts[view.close];
    assert.equal(new URL(plateModelHref("foundry",+plate),"http://localhost").searchParams.get("stop"),id);
    const profile=scene.getObjectByName(close.mesh);
    assert.ok(scene.getObjectByName(view.mesh)?.isMesh,view.mesh);
    assert.ok(profile?.isMesh,view.mesh);
    assert.equal(close.studio,view.studio);
    for(const camera of [close,close.portrait]){
      const eye=new Vector3(...camera.position),target=new Vector3(...camera.target);
      assert.ok(new Box3().setFromObject(profile,true).distanceToPoint(target)<1.5,id+" focus leaves the construction");
      assert.ok(eye.distanceTo(target)>2.5,id+" eye inside the detail");
    }
  }
});

test("new studio profiles leave the full width of rendered walk surfaces clear", async()=>{
  const {readFile}=await import("node:fs/promises");
  const {Mesh}=await import("three");
  const {worldPoint}=await import("../app/lib/world-layout.mjs");
  const {worldPavingGeometry}=await import("../app/lib/world-paths.mjs");
  const {scene:north}=await shippedModel("/models/islands/foundry-sample-quay.glb",{geometryOnly:true});
  const stats=JSON.parse(await readFile(new URL("../asset-src/stats/made-campus.json",import.meta.url)));
  function triangles(mesh,offset,visit){
    const g=mesh.geometry,p=g.attributes.position,ix=g.index;
    for(let i=0;i<(ix?.count??p.count);i+=3){
      visit([0,1,2].map(j=>new Vector3().fromBufferAttribute(p,ix?ix.getX(i+j):i+j).applyMatrix4(mesh.matrixWorld).sub(offset)));
    }
  }
  const zero=new Vector3(), surfaces=[];
  function collect(mesh,offset){
    triangles(mesh,offset,t=>{
      const [a,b,c]=t,normal=b.clone().sub(a).cross(c.clone().sub(a));
      if(normal.y<.00001)return;
      const box=new Box3().setFromPoints(t);box.min.y+=.045;box.max.y+=2.03;
      surfaces.push({t,box,normal,name:mesh.name});
    });
  }
  for(const path of stats.renderedPaving.filter(p=>!p.reservationOnly)){
    campus.scene.getObjectByName(path.name).traverse(n=>{if(n.isMesh)collect(n,zero);});
  }
  const roads=new Mesh(worldPavingGeometry());roads.name="connecting road";
  collect(roads,worldPoint("projects",[0,0,0]));
  function clip(points,signed){
    const out=[];
    for(let i=0;i<points.length;i++){
      const a=points[i],b=points[(i+1)%points.length],da=signed(a),db=signed(b);
      if(da>=0)out.push(a);
      if((da<0)!==(db<0))out.push(a.clone().lerp(b,da/(da-db)));
    }
    return out;
  }
  north.traverse(mesh=>{
    if(!mesh.isMesh || !/^FS0[2-7]_/.test(mesh.name))return;
    const region=new Box3().setFromObject(mesh,true);
    const possible=surfaces.filter(s=>s.box.intersectsBox(region));
    if(!possible.length)return;
    triangles(mesh,zero,triangle=>{
      const bounds=new Box3().setFromPoints(triangle);
      for(const {box,t,normal,name} of possible){
        if(!bounds.intersectsBox(box))continue;
        let overlap=triangle;
        for(let i=0;i<3 && overlap.length;i++){
          const a=t[i],b=t[(i+1)%3],dx=b.x-a.x,dz=b.z-a.z;
          overlap=clip(overlap,p=>(p.x-a.x)*dz-(p.z-a.z)*dx-.001*Math.hypot(dx,dz));
        }
        const height=p=>normal.dot(p.clone().sub(t[0]))/normal.y;
        overlap=clip(overlap,p=>height(p)-.045);
        overlap=clip(overlap,p=>2.03-height(p));
        assert.equal(overlap.length,0,mesh.name+" blocks "+name+" at "+overlap[0]?.toArray());
      }
    });
  });
});
