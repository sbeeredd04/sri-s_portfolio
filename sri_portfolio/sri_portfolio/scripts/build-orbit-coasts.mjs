// Reduce the actual station meshes at orbital scale. Positions are baked in
// the same district frame used by walking, the atlas camera and the shoreline.
import {createHash} from "node:crypto";
import {readFile,writeFile} from "node:fs/promises";
import {Accessor,Document,NodeIO} from "@gltf-transform/core";
import {ALL_EXTENSIONS} from "@gltf-transform/extensions";
import {dequantize,meshopt,weld} from "@gltf-transform/functions";
import {MeshoptDecoder,MeshoptEncoder,MeshoptSimplifier} from "meshoptimizer";
import {Matrix3,Matrix4,Quaternion,Vector3} from "three";
import {homeSite} from "../app/lib/home-site.mjs";
import {outThereFrame} from "../app/lib/out-there-p11.mjs";
import {outThereLiveSource} from "../app/lib/out-there-site.mjs";
import {fieldnotesCoastSource} from "../app/lib/fieldnotes-coast-site.mjs";
import {afterHoursCoastSource,raisedContentPoint} from "../app/lib/authored-island-sites.mjs";
import {stageSource,filmWingDistantSource} from "../app/lib/cinema-stage-source.mjs";
import {cinemaOrigin} from "../app/lib/entertainment-layout.mjs";
import {sceneryDistantSource} from "../app/lib/scenic-print-shop-source.mjs";
import {sceneryShop} from "../app/lib/scenery-paint-site.mjs";
import {worldPoint} from "../app/lib/world-layout.mjs";
import {foundryPanorama} from "../app/lib/foundry-panorama.mjs";
import {sampleQuayPanorama} from "../app/lib/foundry-sample-quay-source.mjs";
import {foundryRunFloorPanorama} from "../app/lib/foundry-run-floor-source.mjs";
import {projectExchangePanorama} from "../app/lib/foundry-project-exchange-source.mjs";
import {projectExchange} from "../app/lib/foundry-project-exchange.mjs";
import {aetherSite} from "../app/lib/made-stage.mjs";
import {aetherAsset} from "../app/lib/made-aether-asset.mjs";
import {homeWindingDistantSource} from "../app/lib/home-winding-source.mjs";
import {homeDispatchSource} from "../app/lib/home-dispatch-source.mjs";
import {surveyLodge} from "../app/lib/out-there-survey-lodge.mjs";
import {surveyLodgeSource} from "../app/lib/out-there-survey-lodge-source.mjs";

import {paperMill} from "../app/lib/paper-maker-site.mjs";
import {paperMillSource} from "../app/lib/fieldnotes-paper-mill-source.mjs";

import {sceneryLoftSource} from "../app/lib/scenery-loft-source.mjs";
import {orbitPigment} from "./orbit-pigment.mjs";
import {source as graniteShore} from "../app/lib/out-there-granite-shore-source.mjs";
import {distantShoreGrove} from "../app/lib/out-there-shore-growth.mjs";
import {groveDistant} from "../app/lib/out-there-grove-distant.mjs";
import {silhouette} from "./island-silhouette.mjs";
import {quayGeometry} from "../app/lib/calibration-quay.mjs";
import {hallCenter} from "../app/lib/calibration-hall.mjs";
import {hallDistantSource} from "../app/lib/calibration-hall-source.mjs";
const measurements={};
const units=outThereFrame.unitsPerMetre;
const courtOrigin=worldPoint("court",[0,0,0]);
const onPier=point=>worldPoint("entertainment",raisedContentPoint("entertainment",point)).sub(courtOrigin).toArray();
const pierBuildings=[
  [stageSource,{position:onPier(cinemaOrigin),omit:"VelvetCurtain"}],
  [filmWingDistantSource,{position:onPier(cinemaOrigin),maxDeviation:.11}],
  [sceneryDistantSource,{position:onPier(sceneryShop.position),yaw:sceneryShop.yaw,alreadyReduced:true}],
];
const millExterior=[paperMillSource,{...paperMill,maxDeviation:.059,omit:"PulpWater|MouldAndHands|BrushedVat"}];
const sources={
  pier:pierBuildings,
  mill:[millExterior],
  studio:[
    [homeSite.landform,{omit:"^Home_(BranchedShrubs|CoastalUnderstory|SlopeLeafMats|FlowerDrifts)$"}],
    [homeSite.architecture,{omit:"CraftAndInteriors"}],
    [homeWindingDistantSource,{}],
    [homeDispatchSource,{omit:"DockAgent|Courier|Receiver|FixedPracticals|ReleaseLens"}],
  ],
  projects:[[foundryPanorama,{}],[sampleQuayPanorama,{}],[foundryRunFloorPanorama,{}],
    [projectExchangePanorama,{position:projectExchange.center,yaw:projectExchange.yaw}],
    [aetherAsset,{position:aetherSite.center,yaw:aetherSite.yaw}]],
  court:[[afterHoursCoastSource,{omit:"Mannequin|Resident"}],
    [sceneryLoftSource,{omit:"Workshop|LiftLines|PaintedDrop",maxDeviation:.15}]],
  trail:[[outThereLiveSource,{position:[0,-outThereFrame.seaLevel/units,0],scale:1/units,
    omit:"^human|^sky_card|^ocean|^mist|^falls_foam|^redwood|^pine"}],[surveyLodgeSource,surveyLodge],[graniteShore,{omit:"ShelteredGrasses"}]],
  future:[[fieldnotesCoastSource,{omit:"SignalBlade|AmberSlot"}],
    millExterior],
};

await Promise.all([MeshoptDecoder.ready,MeshoptEncoder.ready,MeshoptSimplifier.ready]);
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({"meshopt.decoder":MeshoptDecoder,"meshopt.encoder":MeshoptEncoder});
const finished={};
const local=path=>new URL("../public"+path.split("?")[0],import.meta.url);
const sourceRevisions={};
for (const [district,inputs] of Object.entries(sources)) {
  const doc=new Document(), buffer=doc.createBuffer(), scene=doc.createScene(district), mesh=doc.createMesh(district);
  scene.addChild(doc.createNode("Orbit_"+district).setMesh(mesh));
  const buckets=new Map();
  function bucket(key) {
    if (!buckets.has(key)) buckets.set(key,{points:[],normals:[],colors:[],indices:[]});
    return buckets.get(key);
  }
  let before=0;
  sourceRevisions[district]=[];
  for (const [source,settings] of inputs) {
    const bytes=await readFile(local(source));
    sourceRevisions[district].push([source.split("?")[0],createHash("sha256").update(bytes).digest("hex").slice(0,16)]);
    const input=await io.readBinary(bytes);
    await input.transform(dequantize(),weld());
    const swatches=new Map();
    const omit=settings.omit?new RegExp(settings.omit):null;
    const frame=new Matrix4().makeRotationY(settings.yaw??0).scale(new Vector3().setScalar(settings.scale??1));
    frame.setPosition(...(settings.position??[0,0,0]));
    for (const node of input.getRoot().listNodes()) {
      const model=node.getMesh();
      if (!model) continue;
      let omitted=false;
      for (let parent=node;parent;parent=parent.getParentNode()) if(omit?.test(parent.getName())) omitted=true;
      if (omitted) continue;
      const matrix=frame.clone().multiply(new Matrix4().fromArray(node.getWorldMatrix()));
      const normalMat=new Matrix3().getNormalMatrix(matrix);
      for (const primitive of model.listPrimitives()) {
        if (primitive.getMode()!==4) continue;
        const positions=primitive.getAttribute("POSITION"), normals=primitive.getAttribute("NORMAL"), colors=primitive.getAttribute("COLOR_0");
        const n=positions.getCount();
        const points=new Float32Array(n*3), pigment=new Float32Array(n*3);
        const material=primitive.getMaterial(), base=material?.getBaseColorFactor()??[1,1,1];
        const glass=/Glazing|Glass|Clerestory/.test(node.getName())||/Glass/i.test(material?.getName()??"");
        const lamp=district==="pier" && /Fanlight|LanternLight|Practical/i.test(node.getName());
        const batch=bucket(lamp?"PierFixtures":glass?"Glazing":"Coast");
        const sample=await orbitPigment(primitive,swatches);
        const texel=[1,1,1];
        const v=new Vector3(), temp=[], rgba=[];
        for(let i=0;i<n;i++) {
          v.fromArray(positions.getElement(i,temp)).applyMatrix4(matrix).toArray(points,i*3);
          if(sample) sample(i,texel);
          const c=colors?colors.getElement(i,rgba):[1,1,1];
          for(let k=0;k<3;k++) pigment[i*3+k]=Math.min(1,c[k]*base[k]*texel[k]*(glass?[.47,.64,.66][k]:1));
        }
        const src=primitive.getIndices();
        const indices=src?Uint32Array.from(src.getArray()):Uint32Array.from({length:n},(_,i)=>i);
        before+=indices.length/3;
        const budget=Math.max(6,Math.floor(indices.length*.14/3)*3);
        let reduced = indices;
        if (node.getName() === "Fieldnotes_Cypress") {
          // At globe scale a spray of overlapping branchlets covers a pixel.
          // Merge adjacent sprays spatially using their original vertex colours.
          const canopyBudget = 900 * 3;
          const relativeError = .72 / MeshoptSimplifier.getScale(points, 3);
          [reduced] = MeshoptSimplifier.simplifySloppy(indices, points, 3, null, canopyBudget, relativeError);
        } else if (indices.length > 48 && !settings.alreadyReduced) {
          [reduced] = MeshoptSimplifier.simplifyWithAttributes(indices, points, 3, pigment, 3,
            [.10,.14,.095], null, budget, settings.maxDeviation ?? .31, ["ErrorAbsolute","Permissive"]);
        }
        const vertices=new Map();
        for(const original of reduced){
          let to=vertices.get(original);
          if (to===undefined){
            to=batch.points.length/3;vertices.set(original,to);
            for(let k=0;k<3;k++){batch.points.push(points[original*3+k]);batch.colors.push(Math.round(pigment[original*3+k]*255));}
            if(normals)v.fromArray(normals.getElement(original,temp)).applyNormalMatrix(normalMat);
            else v.set(0,1,0);
            batch.normals.push(v.x,v.y,v.z);
          }
          batch.indices.push(to);
        }
      }
    }
  }
  const measured=Array.from(buckets.values()).flatMap(group=>group.points);
  if(district==="court")for(const point of measurements.pier)measured.push(...point);
  if(district==="projects"){
    // The globe streams the separate hall at its real quay address. Include its
    // full extent in the survey without drawing the building a second time.
    const pier=quayGeometry();
    for(const value of pier.attributes.position.array) measured.push(value);
    pier.dispose();
  }
  const measuredExtras=district==="projects" ? [[hallDistantSource,hallCenter]] :
    district==="trail" ? [[groveDistant,[0,0,0]],[distantShoreGrove,[0,0,0]]] : [];
  for(const [source,center] of measuredExtras){
    const extra=await io.readBinary(await readFile(local(source)));
    for(const node of extra.getRoot().listNodes()){
      const matrix=new Matrix4().fromArray(node.getWorldMatrix());
      const batch=node.getExtension("EXT_mesh_gpu_instancing");
      const matrices=[];
      if(batch){
        const translation=batch.getAttribute("TRANSLATION"), rotation=batch.getAttribute("ROTATION"), scale=batch.getAttribute("SCALE");
        const count=batch.listAttributes()[0].getCount();
        for(let i=0;i<count;i++){
          const pos=new Vector3(),quat=new Quaternion(),size=new Vector3(1,1,1);
          if(translation)pos.fromArray(translation.getElement(i,[]));
          if(rotation)quat.fromArray(rotation.getElement(i,[]));
          if(scale)size.fromArray(scale.getElement(i,[]));
          matrices.push(matrix.clone().multiply(new Matrix4().compose(pos,quat,size)));
        }
      }else matrices.push(matrix);
      for(const part of node.getMesh()?.listPrimitives() || []){
        const position=part.getAttribute("POSITION"), v=new Vector3(), a=[];
        for(const transform of matrices)for(let i=0;i<position.getCount();i++){
          v.fromArray(position.getElement(i,a)).applyMatrix4(transform);
          measured.push(v.x+center[0],v.y+center[1],v.z+center[2]);
        }
      }
    }
  }
  measurements[district]=silhouette(measured);
  let triangles=0;
  for (const [kind,batch] of buckets) {
    const acc=(array,type,normalized=false)=>doc.createAccessor().setType(type).setArray(array).setNormalized(normalized).setBuffer(buffer);
    const mat=doc.createMaterial(kind).setMetallicFactor(kind==="Glazing"?.12:.015).setRoughnessFactor(kind==="Glazing"?.32:.85).setDoubleSided(true);
    mesh.addPrimitive(doc.createPrimitive().setMaterial(mat)
      .setAttribute("POSITION",acc(new Float32Array(batch.points),Accessor.Type.VEC3))
      .setAttribute("NORMAL",acc(new Float32Array(batch.normals),Accessor.Type.VEC3))
      .setAttribute("COLOR_0",acc(new Uint8Array(batch.colors),Accessor.Type.VEC3,true))
      .setIndices(acc(new Uint32Array(batch.indices),Accessor.Type.SCALAR)));
    triangles+=batch.indices.length/3;
  }
  await doc.transform(weld(),meshopt({encoder:MeshoptEncoder,level:"medium",quantizePosition:15}));
  const bytes=await io.writeBinary(doc), hash=createHash("sha256").update(bytes).digest("hex").slice(0,16);
  const path="/models/islands/orbit-"+district+".glb";
  await writeFile(local(path),bytes);
  finished[district]=path+"?v="+hash;
  console.log(district,before,"to",triangles,"triangles",bytes.length,"bytes");
}
const {pier:frontage,mill:wetRoom,...coasts}=finished;
const coastInputs={...sourceRevisions};
coastInputs.court.push(...coastInputs.pier);
delete coastInputs.pier;
delete coastInputs.mill;
delete measurements.pier;
delete measurements.mill;
await writeFile(new URL("../app/lib/orbit-coast-sources.mjs",import.meta.url),
  "// Generated from the playable district sources by scripts/build-orbit-coasts.mjs.\nexport const orbitPierFrontage="+JSON.stringify(frontage)+";\nexport const orbitWetRoom="+JSON.stringify(wetRoom)+";\nexport const orbitCoasts="+JSON.stringify(coasts,null,2)+";\nexport const orbitInputs="+JSON.stringify(coastInputs,null,2)+";\n");

await writeFile(new URL("../app/lib/island-silhouettes.json",import.meta.url),JSON.stringify(measurements)+"\n");
