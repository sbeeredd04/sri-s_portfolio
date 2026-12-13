import test from "node:test";
import assert from "node:assert/strict";
import { Matrix4, MeshStandardMaterial, ShaderLib, Vector3 } from "three";
import { outThereFrame } from "../app/lib/out-there-p11.mjs";
import { outThereLiveSource } from "../app/lib/out-there-site.mjs";
import {
  outThereFall,
  outThereFallImpactNative,
  outThereFallRole,
  prepareOutThereWater,
} from "../app/lib/out-there-water.mjs";
import { shippedModel } from "./helpers/authored-model.mjs";

test("refined fall roles and splash datum match the shipped sheet, creek join and impact", async () => {
  const { scene } = await shippedModel(outThereLiveSource.split("?")[0]);
  const points = (name) => {
    const node = scene.getObjectByName(name);
    const mesh = node.isMesh ? node : node.children.find((child) => child.isMesh);
    assert.equal(mesh.material.name, "PT_Falls");
    const { position } = mesh.geometry.attributes;
    return Array.from({ length: position.count }, (_, i) =>
      new Vector3().fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld));
  };
  const toNative = ([x, y, z]) => new Vector3(
    x * outThereFrame.unitsPerMetre,
    y * outThereFrame.unitsPerMetre + outThereFrame.seaLevel,
    z * outThereFrame.unitsPerMetre,
  );
  const nearest = (list, p) => Math.min(...list.map((v) => v.distanceTo(p)));
  assert.deepEqual(Object.keys(outThereFallRole).sort(), ["falls_foam", "falls_lip", "waterfall"]);
  assert.ok(nearest(points("waterfall"), toNative(outThereFall.lip)) < 0.06);
  assert.ok(nearest(points("falls_lip"), toNative(outThereFall.lip)) < 0.06);
  const impact = new Vector3(...outThereFallImpactNative);
  assert.ok(nearest(points("waterfall"), impact) < 0.06);
  assert.ok(nearest(points("falls_foam"), impact) < 0.65);
});

test("sheet, feeder and foam use independent shader programs on the same water clock", () => {
  const uniforms = {
    time: { value: 2.5 }, wind: { value: 0.2 }, inverse: { value: new Matrix4() },
  };
  const shaders = new Map();
  const cacheKeys = new Set();
  for (const kind of Object.values(outThereFallRole)) {
    const material = new MeshStandardMaterial();
    const shader = { vertexShader: ShaderLib.standard.vertexShader,
      fragmentShader: ShaderLib.standard.fragmentShader, uniforms: {} };
    prepareOutThereWater(material, kind, uniforms);
    material.onBeforeCompile(shader);
    cacheKeys.add(material.customProgramCacheKey());
    assert.equal(shader.uniforms.uP11Time, uniforms.time);
    assert.equal(shader.uniforms.uP11Inverse, uniforms.inverse);
    assert.equal(shader.uniforms.uP11Time.value, 2.5);
    shaders.set(kind, shader.fragmentShader);
    material.dispose();
  }
  assert.equal(cacheKeys.size, 3);
  const sheet = shaders.get("sheet");
  assert.match(sheet, /uniform mat4 uP11Inverse;/, "fragment-stage fall normals need the island transform");
  assert.match(sheet, /sqrt\([^\n]+drop\)/);
  assert.match(sheet, /fallAge-uP11Time/);
  assert.match(sheet, /fallNoise\(threads\).*fallNoise\(grains\)/);
  assert.match(sheet, /diffuseColor\.a\*=edge/);
  assert.match(shaders.get("feeder"), /fallNoise\(vec2\(vP11\.x\*10\.\+drift,vP11\.z\*3\.1-uP11Time/);
  assert.match(shaders.get("foam"), /r\*7\.-uP11Time/);
  assert.doesNotMatch(shaders.get("foam"), /fallAge/);
});

test("the flowing crest has a continuous granite bed from the original cliff into the falling sheet", async()=>{
  const {Raycaster, DoubleSide}=await import("three");
  const {spillwayMeshes}=await import("../app/lib/out-there-spillway.mjs");
  const {scene}=await shippedModel(outThereLiveSource.split("?")[0],{geometryOnly:true});
  const material=new MeshStandardMaterial({side:DoubleSide});
  const [shelf,current]=spillwayMeshes(material,material);
  const cliff=scene.getObjectByName("rock"),sheet=scene.getObjectByName("waterfall");
  const {unitsPerMetre:s,seaLevel}=outThereFrame;
  const ray=new Raycaster(), down=new Vector3(0,-1,0);
  function height(object,x,z){
    ray.set(new Vector3(x*s,40,z*s),down);
    return ((ray.intersectObject(object,true)[0]?.point.y??-Infinity)-seaLevel)/s;
  }
  assert.ok(height(cliff,-.45,6.25)>height(shelf,-.45,6.25),"the rear of the sill is inside real granite");
  assert.ok(height(cliff,-.45,8.55)<10,"the old feeder had no rock under it");
  let last=Infinity;
  for(let z=6.48;z<=8.89;z+=.08){
    const center=height(current,-.45,z);
    assert.ok(center<=last+.001,"water flows downhill");last=center;
    for(const x of [-.97,-.45,.02]){
      const depth=height(current,x,z)-height(shelf,x,z);
      assert.ok(depth>.04 && depth<.24,"continuous shallow bed at "+[x,z,depth]);
    }
  }
  assert.ok(height(shelf,-2.49,7.6)>height(current,-.45,7.6),"rock rises through the water at the bank");
  const position=sheet.geometry.attributes.position, lip=current.geometry.attributes.position;
  for(let i=lip.count-25;i<lip.count;i++){
    const vertex=new Vector3().fromBufferAttribute(lip,i);
    let nearest=Infinity;
    for(let j=0;j<position.count;j++){
      const p=new Vector3().fromBufferAttribute(position,j).applyMatrix4(sheet.matrixWorld);
      nearest=Math.min(nearest,vertex.distanceTo(p));
    }
    assert.ok(nearest/s<.025,"the complete width of the stream joins the curtain");
  }
  shelf.geometry.dispose();current.geometry.dispose();material.dispose();
});

test("adjacent cliff facets share their granite shading normal without moving the surface",async()=>{
  const {cliffShadingGeometry}=await import("../app/lib/out-there-spillway.mjs");
  const {scene}=await shippedModel(outThereLiveSource.split("?")[0],{geometryOnly:true});
  const original=scene.getObjectByName("rock").geometry;
  const shaded=cliffShadingGeometry(original);
  assert.deepEqual(shaded.index.array,original.index.array);
  const p=shaded.attributes.position, n=shaded.attributes.normal, old=original.attributes.normal;
  const seams=new Map(), result=new Vector3(), previous=new Vector3();
  let hardSeams=0;
  for(let i=0;i<p.count;i++){
    assert.ok(new Vector3().fromBufferAttribute(p,i).equals(new Vector3().fromBufferAttribute(original.attributes.position,i)));
    const key=[p.getX(i),p.getY(i),p.getZ(i)].join(",");
    result.fromBufferAttribute(n,i);
    assert.ok(result.lengthSq()>.99);
    if(seams.has(key)){
      const first=seams.get(key);
      previous.fromBufferAttribute(n,first);
      assert.ok(previous.distanceToSquared(result)<1e-9);
      if(new Vector3().fromBufferAttribute(old,first).dot(new Vector3().fromBufferAttribute(old,i))<.8)hardSeams++;
    }else seams.set(key,i);
  }
  assert.ok(hardSeams>40,"the welded surface covers the GLB's original hard painted seams");
  shaded.dispose();
});

test("the fern rhizomes sit on the spillway and lakeshore banks and clear the water, trail and roads",async()=>{
  const {DoubleSide,Raycaster,Triangle}=await import("three");
  const {spillwayMeshes,cascadeBankFerns}=await import("../app/lib/out-there-spillway.mjs");
  const {source}=await import("../app/lib/out-there-fieldworks-source.mjs");
  const {worldPavingGeometry}=await import("../app/lib/world-paths.mjs");
  const {worldPoint}=await import("../app/lib/world-layout.mjs");
  const [{scene},{scene:plants}]=await Promise.all([outThereLiveSource,source].map(url=>
    shippedModel(url.split("?")[0],{geometryOnly:true})));
  const fern=plants.getObjectByName("SwordFern_Blades"), lod=cascadeBankFerns(fern);
  lod.updateMatrixWorld(true);
  const inst=lod.levels[0].object,material=new MeshStandardMaterial({side:DoubleSide});
  const [sill,stream]=spillwayMeshes(material,material);
  const ray=new Raycaster(),down=new Vector3(0,-1,0);
  const m=new Matrix4(),triangle=new Triangle(), v=new Vector3();
  const path=scene.getObjectByName("trail_continuous"), road=worldPavingGeometry();
  const {unitsPerMetre:s,seaLevel}=outThereFrame, district=worldPoint("trail",[0,0,0]);
  for(let i=0;i<inst.count;i++){
    inst.getMatrixAt(i,m);m.premultiply(inst.matrixWorld);
    for(let j=0;j<4;j++){
      const p=v.set(-.34+.046*(j%2),-.045,.82+.089*j).applyMatrix4(fern.matrix.clone().invert()).applyMatrix4(m);
      ray.set(new Vector3(p.x*s,35,p.z*s),down);
      const ground=ray.intersectObjects([scene.getObjectByName("rock"),scene.getObjectByName("terrain"),sill],true)[0];
      assert.ok(Math.abs((ground.point.y-seaLevel)/s-p.y)<.095,`fern ${i}/${j}: root ${p.toArray()} ground ${(ground.point.y-seaLevel)/s}`);
    }
    fern.geometry.computeBoundingBox();
    const box=fern.geometry.boundingBox.clone().applyMatrix4(m);
    for(const [mesh,world] of [[stream,false],[path,false],[{geometry:road},true]]){
      const g=mesh.geometry;
      for(let k=0;k<g.index.count;k+=3){
        for(const [j,p] of [triangle.a,triangle.b,triangle.c].entries()){
          p.fromBufferAttribute(g.attributes.position,g.index.getX(k+j));
          if(world)p.sub(district);
          else {p.applyMatrix4(mesh.matrixWorld);p.y-=seaLevel;p.divideScalar(s);}
        }
        assert.ok(!box.intersectsTriangle(triangle),"fern footprint crosses a walking or water surface");
      }
    }
  }
  inst.dispose();sill.geometry.dispose();stream.geometry.dispose();road.dispose();material.dispose();
});
