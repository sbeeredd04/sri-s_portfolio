import test from "node:test";
import assert from "node:assert/strict";
import { Box3, DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from "three";
import { buildPierListeningRoom } from "../app/lib/pier-listening-room.mjs";
import { batchDistantTrail } from "../app/lib/after-hours-distant-coast.mjs";
import { outThereLiveSource } from "../app/lib/out-there-site.mjs";
import { shippedModel } from "./helpers/authored-model.mjs";

test("pier furniture keeps the hi-fi, piano and table in the room's real coordinates", () => {
  const {fixtures,records}=buildPierListeningRoom();
  const material = new MeshBasicMaterial({side:DoubleSide});
  const fromAbove = (geo,x,z) => new Raycaster(new Vector3(x,4,z),new Vector3(0,-1,0)).intersectObject(new Mesh(geo,material))[0]?.point.y;
  for(const [x,z,y] of [[-2.13,-2.55,1.185],[-.56,1,.83]])assert.ok(Math.abs(fromAbove(records,x,z)-y)<.012);
  for(const [x,z,y] of [[-3.65,-2.6,1.68],[1.65,1.95,1.12]])assert.ok(Math.abs(fromAbove(fixtures,x,z)-y)<.02);
  assert.ok(fixtures.index.count/3+records.index.count/3<=1400);
  assert.equal(fixtures.groups.length,0);assert.equal(records.groups.length,0);
  fixtures.dispose();records.dispose();material.dispose();
});

test("the original remote shoreline envelopes, journal targets and animated assets survive batching", async () => {
  const {scene,animations}=await shippedModel(outThereLiveSource.split("?")[0]);
  const before=new Box3().setFromObject(scene,true);
  const count=()=>{let n=0;scene.traverse(o=>{if(o.isMesh)n++;});return n;};
  const orig=count(), parts=batchDistantTrail(scene);
  assert.ok(parts.length>=2 && count()<orig);
  const after=new Box3().setFromObject(scene,true);
  assert.ok(before.min.distanceTo(after.min)<.04 && before.max.distanceTo(after.max)<.04);
  for(const name of ["dock_boats","lake_skiff_1","lake_skiff_2","terrain","rock","trail_continuous","bridges_paths_p8","waterfall","pool"])assert.ok(scene.getObjectByName(name),name);
  assert.ok(scene.getObjectByName("lookout_roof")||scene.getObjectByName("Pier_Lookout_0")?.userData.islandFeature==="lookout");
  for(const clip of animations)for(const track of clip.tracks)assert.ok(scene.getObjectByName(track.name.split(".")[0]));
  for(const geo of parts)geo.dispose();
});

test("the repeated cinema chairs retain each original part, material, position and facing", async () => {
  const {Group,BoxGeometry,CylinderGeometry,InstancedMesh,Matrix4,Object3D}=await import("three");
  const {instancePierSeats}=await import("../app/lib/instance-pier-seats.mjs");
  const {cinemaSeats}=await import("../app/lib/entertainment-layout.mjs");
  const root=new Group(),trial=new Group(),back=new Group(),mat=new MeshBasicMaterial();
  root.position.set(42,2,13);root.rotation.y=.6;root.add(trial);
  const cushion=new Mesh(new BoxGeometry(.87,.095,.87),mat);cushion.position.set(0,.54,.03);
  const arms=new InstancedMesh(new CylinderGeometry(.024,.024,.67),mat,2);
  arms.setMatrixAt(0,new Matrix4().makeTranslation(.4,.38,-.30));
  arms.setMatrixAt(1,new Matrix4().makeTranslation(.4,.38,.31));
  back.rotation.x=-.1;back.add(arms);trial.add(cushion,back);
  const row=instancePierSeats(trial,cinemaSeats),matrix=new Matrix4(),arm=new Matrix4();
  assert.equal(row.children.length,2);assert.equal(row.children[0].count,3);assert.equal(row.children[1].count,6);
  for(const [i,seat] of cinemaSeats.entries()) {
    const anchor=new Object3D();anchor.position.set(...seat.position);anchor.rotation.y=seat.yaw;anchor.updateMatrix();
    const expected=anchor.matrix.clone().multiply(cushion.matrix);
    row.children[0].getMatrixAt(i,matrix);
    assert.ok(matrix.elements.every((number,j)=>Math.abs(number-expected.elements[j])<1e-6));
    for(const k of [0,1]){
      arms.getMatrixAt(k,arm);
      const expectedArm=anchor.matrix.clone().multiply(back.matrix).multiply(arms.matrix).multiply(arm);
      row.children[1].getMatrixAt(i*2+k,matrix);
      assert.ok(matrix.elements.every((number,j)=>Math.abs(number-expectedArm.elements[j])<1e-6));
    }
  }
  assert.equal(row.children[0].material,cushion.material);
  assert.equal(row.children[0].geometry,cushion.geometry);
});

test("the distant windows keep every original pane, storey coordinate and house-target ray", async () => {
  const {homeSite}=await import("../app/lib/home-site.mjs");
  const {batchPierWindows}=await import("../app/lib/pier-skyline.mjs");
  const {scene}=await shippedModel(homeSite.architecture.split("?")[0]);
  const panes=[];
  scene.traverse(mesh=>{if(mesh.isMesh&&/^Rowhouse_\d\d_Glazing$/.test(mesh.name))panes.push(mesh);});
  const indexCount=panes.reduce((n,mesh)=>n+mesh.geometry.index.count,0);
  const [geo]=batchPierWindows(scene,true);
  const batch=scene.getObjectByName("Home_PierSkylineWindows");
  assert.equal(panes.length,15);assert.equal(geo.index.count,indexCount);
  assert.notEqual(batch.material,panes[0].material);
  assert.ok(panes.every(pane=>!pane.visible && pane.parent?.getObjectByName(pane.name)));
  let j=0;
  for(const pane of panes){
    const attrs=pane.geometry.attributes,id=Number(pane.name.slice(9,11));
    for(let i=0;i<attrs.position.count;i++,j++){
      const at=new Vector3().fromBufferAttribute(attrs.position,i);
      const local=at.clone().applyMatrix4(pane.matrix);
      assert.ok(at.applyMatrix4(pane.matrixWorld).distanceTo(new Vector3().fromBufferAttribute(geo.attributes.position,j))<.00002);
      assert.ok(local.distanceTo(new Vector3().fromBufferAttribute(geo.attributes.housePane,j))<.00002);
      assert.equal(geo.attributes.housePane.getW(j),id);
    }
  }
  // Test that the full and folded views can coexist in the GLTF cache.
  assert.equal(panes[0].material.emissiveIntensity,1);
  geo.dispose();
});

test("ground-truth campus triangles in the frustum survive each pier camera turn and the original draw range returns", async () => {
  const {foundryPanorama}=await import("../app/lib/foundry-panorama.mjs");
  const {cullPierCampus}=await import("../app/lib/pier-skyline.mjs");
  const {PerspectiveCamera,Frustum,Matrix4}=await import("three");
  const {scene}=await shippedModel(foundryPanorama.split("?")[0]);
  const release=cullPierCampus(scene);
  const camera=new PerspectiveCamera(55,1.6,.22,1200);
  camera.position.set(146,5,-62);
  let culled=0, visible=0;
  for(const target of [[100,4,-64],[15,2,8],[120,12,-110],[150,3,-61]]){
    camera.lookAt(...target);camera.updateMatrixWorld();
    scene.traverse(mesh=>{
      if(!mesh.isMesh)return;
      const g=mesh.geometry,prior={...g.drawRange};
      mesh.onBeforeRender(null,scene,camera,g);
      if(g.drawRange.count===0){
        culled++;
        const m=new Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(mesh.matrixWorld);
        const f=new Frustum().setFromProjectionMatrix(m);
        const vertices=g.attributes.position,flags=new Uint8Array(vertices.count),point=new Vector3();
        for(let i=0;i<vertices.count;i++){
          point.fromBufferAttribute(vertices,i);
          f.planes.forEach((plane,j)=>{if(plane.distanceToPoint(point)<0)flags[i]|=1<<j;});
        }
        for(let j=0;j<g.index.count;j+=3)
          assert.ok(flags[g.index.getX(j)]&flags[g.index.getX(j+1)]&flags[g.index.getX(j+2)],mesh.name);
      }else visible++;
      mesh.onAfterRender(null,scene,camera,g);
      assert.deepEqual(g.drawRange,prior,mesh.name);
    });
  }
  assert.ok(culled>0 && visible>0);
  release();
});
