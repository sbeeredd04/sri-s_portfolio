import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { Box3, Color, Group, PerspectiveCamera, Raycaster, Triangle, Vector3 } from "three";
import { shippedModel } from "./helpers/authored-model.mjs";
import { foundryTechnicianSource } from "../app/lib/foundry-technician-source.mjs";
import { technicianView, setTechnicianPose, technicianMeterLight } from "../app/lib/foundry-technician.mjs";
import { foundryActivities, foundryActivityEnvelope, foundryActivityFloor, advanceFoundryClock } from "../app/lib/foundry-activities.mjs";
import { madeCampus } from "../app/lib/made-campus-data.mjs";

const { scene, bytes } = await shippedModel(foundryTechnicianSource.split("?")[0]);
const { scene: campus } = await shippedModel(madeCampus.source.split("?")[0]);
const actor = foundryActivities.find((a) => a.id === "camera-operator");
const person = new Group();
person.position.set(actor.position[0], foundryActivityFloor, actor.position[1]);
person.rotation.y = actor.yaw;
person.add(scene);
person.updateMatrixWorld(true);
const model = Object.fromEntries(["Head", "Thumb", "Meter"].map((part) => [part.toLowerCase(), scene.getObjectByName("Technician_" + part + "Pivot")]));
const body = scene.getObjectByName("Technician_BodyAndInstrument");
const thumb = scene.getObjectByName("Technician_Thumb");
function positions(mesh) {
  const p = mesh.geometry.attributes.position;
  return Array.from({ length: p.count }, (_, i) => new Vector3().fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld));
}
function local(points) { return points.map((p) => person.worldToLocal(p.clone())); }
const bodyLocal = local(positions(body));

test("the locally painted operator fits the established worker footprint and both boots sit on decoded paving", () => {
  assert.ok(foundryTechnicianSource.endsWith(createHash("sha256").update(bytes).digest("hex").slice(0, 16)));
  assert.ok(bytes.length < 150000);
  let draws=0, triangles=0;
  const bounds = new Box3();
  scene.traverse((o) => {
    if (!o.isMesh) return;
    draws++;
    assert.ok(o.geometry.attributes.color && o.material.vertexColors);
    triangles += o.geometry.index.count / 3;
    for (const v of local(positions(o))) {
      bounds.expandByPoint(v);
      assert.ok(Math.hypot(v.x, v.z) < foundryActivityEnvelope.radius);
    }
  });
  assert.equal(draws,4);
  assert.ok(triangles < 17000);
  assert.ok(bounds.max.y > 1.68 && bounds.max.y < foundryActivityEnvelope.height);
  for (const side of [-1,1]) {
    const sole = bodyLocal.filter((p) => side*p.x > 0 && p.y < .002);
    assert.ok(sole.length >= 6);
    for (const p of sole) {
      const world = person.localToWorld(p.clone());
      const ray = new Raycaster(world.clone().add(new Vector3(0,.06,0)),new Vector3(0,-1,0));
      const hit=ray.intersectObject(campus.getObjectByName("Made_FilmPlazaPaving"),true)[0];
      assert.ok(hit && Math.abs(hit.point.y-world.y)<.004);
    }
  }
});

test("the left fingertips grip the case while the right thumb moves on the dial and the reading responds", () => {
  // Identify the actual engraved case and fingers by their exported vertex pigments.
  const colors=body.geometry.attributes.color;
  const indices=body.geometry.index;
  function paintedTriangles(hex) {
    const wanted=new Color(hex), result=[];
    for(let i=0;i<indices.count;i+=3){
      const a=indices.getX(i), color=new Color().fromBufferAttribute(colors,a);
      if (Math.hypot(color.r-wanted.r,color.g-wanted.g,color.b-wanted.b)>.012) continue;
      result.push(new Triangle(bodyLocal[a],bodyLocal[indices.getX(i+1)],bodyLocal[indices.getX(i+2)]));
    }
    return result;
  }
  const contact = (samples, faces) => Math.min(...samples.map((p) => {
    const foot=new Vector3();
    return Math.min(...faces.map((t)=>t.closestPointToPoint(p,foot).distanceTo(p)));
  }));
  const left=paintedTriangles("#bb8060").flatMap((t)=>[t.a,t.b,t.c])
    .filter((p)=>p.x<0 && p.y>1.03 && p.y<1.12 && p.z>.32);
  const housing=paintedTriangles("#34444a");
  assert.ok(left.length && contact(left,housing)<.006);
  const dial=housing.filter((t)=>t.getMidpoint(new Vector3()).x>.08 && t.getMidpoint(new Vector3()).y>1.101);
  assert.ok(dial.length>5);
  const readings=new Set();
  let elapsed=0;
  for(let i=0;i<160;i++) {
    elapsed=advanceFoundryClock(elapsed,.05,true);
    setTechnicianPose(model,elapsed);person.updateMatrixWorld(true);
    const tips=local(positions(thumb)).filter((p)=>p.z>.331);
    assert.ok(tips.length && contact(tips,dial)<.008);
    readings.add(model.meter.rotation.y.toFixed(2));
  }
  assert.ok(readings.size>15);
  const last=model.meter.rotation.y;
  for(let i=0;i<12;i++)elapsed=advanceFoundryClock(elapsed,.05,false);
  setTechnicianPose(model,elapsed);
  assert.equal(model.meter.rotation.y,last);
});

test("standing close views keep the face, hands and feet in frame on supported plaza paving", () => {
  // Static source crew nodes are hidden by MadeCampusRegion.
  const meshes=[];
  campus.traverse((o) => { if(o.isMesh && !/StaticCrew/.test(o.name)) meshes.push(o); });
  for(const [width,height] of [[1280,800],[390,844],[320,720]]) {
    const shot=width<height?technicianView.portrait:technicianView;
    const camera=new PerspectiveCamera(shot.fov,width/height,.22,600);
    camera.position.set(...shot.position);camera.lookAt(...shot.target);
    if(width<height)camera.setViewOffset(width,height,0,-height*.025,width,height);
    camera.updateMatrixWorld();
    for(const dx of [-.22,0,.22])for(const dz of [-.22,0,.22]){
      const eye=camera.position.clone().add(new Vector3(dx,0,dz));
      const hit=new Raycaster(eye,new Vector3(0,-1,0)).intersectObjects(meshes,false)[0];
      assert.equal(hit?.object.name,"Made_FilmPlazaPaving");
      assert.ok(Math.abs(eye.y-hit.point.y-1.63)<.03);
    }
    const points=[];
    scene.traverse((o)=>{if(o.isMesh)points.push(...positions(o));});
    const frame=new Box3().setFromPoints(points.map((p)=>p.clone().project(camera)));
    assert.ok(frame.min.x>-.83 && frame.max.x<.83 && frame.max.y<.9 && frame.min.y>-.99, width+" "+JSON.stringify(frame));
    for(const target of [[0,1.55,.09],[-.13,1.08,.34],[.12,1.11,.34]]) {
      const dir=person.localToWorld(new Vector3(...target)).sub(camera.position);
      const ray=new Raycaster(camera.position,dir.clone().normalize(),0,dir.length()-.02);
      assert.equal(ray.intersectObjects(meshes,false).length,0);
    }
  }
});


test("the meter fill follows the SF dusk preview and leaves full daylight paint untouched", () => {
  assert.equal(technicianMeterLight(1),0);
  assert.ok(technicianMeterLight(.48)>.8);
  assert.equal(technicianMeterLight(0),1);
});
