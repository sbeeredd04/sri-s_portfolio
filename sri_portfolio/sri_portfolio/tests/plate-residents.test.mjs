import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder } from "meshoptimizer";
import { additionalCrew, residentVisits, residentCamera, residentInteriorDepth, residentStop } from "../app/lib/resident-visits.mjs";
import { destinationFramePainted } from "../app/lib/scene-startup.mjs";

const app = new URL("../", import.meta.url);
const sources = JSON.parse(await readFile(new URL("app/lib/plate-resident-sources.json",app)));
const jobs = JSON.parse(await readFile(new URL("asset-src/authored/district-library/jobs.json",app)));
const outfits = JSON.parse(await readFile(new URL("asset-src/authored/world-improvements/jobs.json", app)));
const younger = {home:13, foundry:10, "after-hours":11, "out-there":11, fieldnotes:10};
const base = jobs.filter(j => j.kind === "character" || j.district === "shared" && [15,16].includes(j.number));
const more = outfits.filter(study => study.district!=="shared" && /-0[234]$/.test(study.id)).map(s=>({
  district:s.district,number:Number(s.id.slice(-2)),job_id:s.source_job}));
const transit=outfits.filter(s=>s.district==="shared" && /-0[12]$/.test(s.id)).map(s=>({district:s.district,number:Number(s.id.slice(-2)),job_id:s.source_job}));
const cast=[...base,...more,...transit];
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({"meshopt.decoder":MeshoptDecoder});

test("every cast study loads a clothed mesh, moving hands and its occupation implement at two distances", async () => {
  assert.equal(base.length,42);
  assert.equal(cast.length,59);
  assert.equal(Object.keys(sources).length,59);
  for (const actor of cast) {
    const key=actor.district+"/"+String(actor.number).padStart(2,"0");
    const [href,version]=sources[key].split("?v=");
    const counts=[];
    for (const suffix of [".glb","-far.glb"]) {
      const bytes=await readFile(new URL("public"+href.replace(".glb",suffix),app));
      if(suffix===".glb")assert.equal(createHash("sha256").update(bytes).digest("hex").slice(0,12),version);
      const doc=await io.readBinary(bytes), root=doc.getRoot();
      const person=root.listNodes().find(n=>n.getExtras().higgsfieldJob===actor.job_id);
      assert.ok(person,key);
      if (younger[actor.district] === actor.number) {
        const fit=outfits.find(record=>record.id===actor.district+"-01");
        assert.ok(fit?.source_job || fit?.job_id);
        assert.equal(JSON.parse(person.getExtras().constructionStudies)[fit.id],fit.source_job || fit.job_id);
      }
      assert.equal(root.listTextures().length,1,key);
      const meshes=root.listMeshes();
      assert.equal(meshes.length,3,key);
      let triangles=0;
      for (const prefix of ["Costume_","Forearms_","Implement_"]) {
        const mesh=meshes.find(m=>m.getName().startsWith(prefix));
        assert.ok(mesh,key+" "+prefix);
        for(const p of mesh.listPrimitives()){
          triangles+=p.getIndices().getCount()/3;
          for(const attr of ["POSITION","NORMAL","TEXCOORD_0","COLOR_0"])assert.ok(p.getAttribute(attr),key+" "+attr);
        }
      }
      assert.ok(triangles>400 && triangles<46000,key+" "+triangles);
      counts.push(triangles);
    }
    assert.ok(counts[1]<counts[0]*.59,key+" keeps a lighter distant silhouette");
  }
});


test("portrait links use the worker's real transform and wait until that occupation draws", () => {
  const list = name=>({opaque:[{object:{name}}],transmissive:[],transparent:[]});
  for (const worker of Object.values(residentVisits)) {
    const camera=residentCamera(worker.world,worker.id,false);
    assert.deepEqual(camera.position,residentStop(worker.id).position);
    assert.ok(Math.hypot(...camera.position.map((x,i)=>x-camera.target[i]))<2);
    assert.ok(residentCamera(worker.world,worker.id,true).fov>camera.fov);
    assert.equal(residentCamera("other",worker.id,false),null);
    assert.equal(destinationFramePainted(worker.world,worker.id,list("Someone_else"),{}),false);
    assert.equal(destinationFramePainted(worker.world,worker.id,list((worker.paintedPart || "Costume")+"_"+worker.district+"-"+String(worker.number).padStart(2,"0")),{}),true);
  }
});

test("low portrait depth stops at a studio wall and preserves the distant trail and workshop return",()=>{
  for(const person of additionalCrew) {
    assert.equal(residentInteriorDepth(person.world,person.id),person.world==="trail" || person.district==="shared"?null:16);
    assert.equal(residentInteriorDepth(person.world,person.workshop),null);
  }
  assert.equal(residentInteriorDepth("studio","lantern-row-13"),16);
  assert.equal(residentInteriorDepth("studio","lantern-row"),null);
  assert.equal(residentInteriorDepth("trail","meet-ranger"),null);
});

test("all twenty apparel studies are fitted to their documented worker and carry their source job into the export",async()=>{
  const fits={
    home:{13:[5,6,7,8]},foundry:{10:[6,7,8],15:[5]},
    "after-hours":{2:[5,8],11:[6,7]},"out-there":{11:[5,6,7,8]},fieldnotes:{10:[5,7],12:[6],2:[8]},
  };
  let count=0;
  for(const [district,owners] of Object.entries(fits))for(const [n,slots] of Object.entries(owners)){
    const url=sources[district+"/"+n.padStart(2,"0")].split("?")[0];
    const root=(await io.readBinary(await readFile(new URL("public"+url,app)))).getRoot();
    const construction=JSON.parse(root.listNodes().find(node=>node.getExtras().higgsfieldJob).getExtras().constructionStudies);
    const mapped=new Set();
    for(const mesh of root.listMeshes())for(const primitive of mesh.listPrimitives()){
      const uv=primitive.getAttribute("TEXCOORD_0");
      for(let i=0;i<uv.getCount();i++){
        const [u,v]=uv.getElement(i,[]), x=u*768,y=v*512;
        if(x>=514 && x<762 && y>=257 && y<506) mapped.add(5+Number(x>=640)+2*Number(y>=383));
      }
    }
    for(const slot of slots){
      const id=district+"-"+String(slot).padStart(2,"0");
      assert.equal(construction[id],outfits.find(s=>s.id===id).source_job,id);
      assert.ok(mapped.has(slot),id+" has real geometry mapped to the study's cloth or hardware cell");
      count++;
    }
  }
  assert.equal(count,20);
});
