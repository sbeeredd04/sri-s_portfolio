import assert from "node:assert/strict";
import test from "node:test";
import {Box2, DoubleSide, PerspectiveCamera, Raycaster, Vector2, Vector3} from "three";
import {isSurveyPressHit, setSurveyPress, surveyLodge, surveyLodgeView, surveyPressView} from "../app/lib/out-there-survey-lodge.mjs";
import {surveyLodgeSource} from "../app/lib/out-there-survey-lodge-source.mjs";
import {outThereStop, trailWalkEntrances} from "../app/lib/out-there-site.mjs";
import {placeStops} from "../app/lib/place-stops.mjs";
import {woodlandWorkers} from "../app/lib/out-there-fieldworks.mjs";
import residentSources from "../app/lib/plate-resident-sources.json" with {type:"json"};
import {shippedModel} from "./helpers/authored-model.mjs";

const {scene} = await shippedModel(surveyLodgeSource.split("?")[0], {geometryOnly:true});
scene.position.set(...surveyLodge.position);
scene.rotation.y = surveyLodge.yaw;
scene.updateMatrixWorld(true);
scene.traverse(object => { if (object.isMesh) object.material.side = DoubleSide; });
const proof = scene.getObjectByName("Lodge_FernProof");
const handle = scene.getObjectByName("Lodge_PressHandle");
const lever = scene.getObjectByName("Lodge_Lever");
const pressAndRack = scene.getObjectByName("Lodge_PressAndDryingRack");

function screenBounds(mesh, camera) {
  const bounds = new Box2(), point = new Vector3();
  const vertices = mesh.geometry.attributes.position;
  for (let i = 0; i < vertices.count; i++) {
    point.fromBufferAttribute(vertices, i).applyMatrix4(mesh.matrixWorld).project(camera);
    bounds.expandByPoint(new Vector2(point.x, point.y));
  }
  return bounds;
}

test("the phone arrival frames both eaves and clears the foreground trail botanist", async () => {
  const {position, target, fov} = surveyLodgeView.portrait;
  const roof = scene.getObjectByName("Lodge_StandingSeamRoof");
  const botanist = woodlandWorkers.find(worker => worker.number === 13);
  const {scene: person} = await shippedModel(residentSources["out-there/13"].split("?")[0], {geometryOnly:true});
  person.position.set(...botanist.position);
  person.rotation.y = botanist.yaw;
  person.updateMatrixWorld(true);
  for (const [width,height] of [[360,800],[390,844]]) {
    const camera = new PerspectiveCamera(fov,width/height,.22,100);
    camera.position.set(...position);
    camera.lookAt(...target);
    camera.updateMatrixWorld();
    const visible = screenBounds(roof,camera);
    assert(visible.min.x >= -.97 && visible.max.x <= .97, "both eave returns fit inside the side edges");
    assert(visible.max.y < .46 && visible.min.y > -.46, "roof and drainage clear the controls");
    person.traverse(mesh => {
      if (mesh.isMesh) assert(screenBounds(mesh,camera).min.x > 1, "nearby botanist stays outside the right frame");
    });
  }
});

test("both work lenses stand on the cedar tread and frame the proof and the operating handle through its stroke", () => {
  assert.equal(outThereStop("fern-press"), surveyPressView);
  assert(placeStops.trail.some(stop => stop.id === "fern-press"));
  const entrance = trailWalkEntrances["fern-press"];
  const floor = new Raycaster(new Vector3(...surveyPressView.position), new Vector3(0,-1,0))
    .intersectObject(scene, true)[0];
  assert.equal(floor.object.name, "Lodge_Shelter");
  assert(Math.abs(floor.point.y - entrance.point[1]) < .05);
  for (const [view, width, height] of [[surveyPressView,1440,900],[surveyPressView.portrait,390,844],
      [surveyPressView.portrait,360,800]]) {
    const camera = new PerspectiveCamera(view.fov, width/height, .22, 100);
    camera.position.set(...view.position);
    camera.lookAt(...view.target);
    camera.updateMatrixWorld();
    const sheet = screenBounds(proof, camera);
    assert((sheet.max.x-sheet.min.x)*width/2 > 200, "print must be readable at the bench");
    assert((sheet.max.y-sheet.min.y)*height/2 > 90, "visible paper depth");
    for (const angle of [0,lever.userData.strokeRadians/2,lever.userData.strokeRadians]) {
      lever.rotation.x = angle;
      scene.updateMatrixWorld(true);
      for (const bounds of [sheet,screenBounds(handle,camera)]) {
        assert(bounds.min.x > -.99 && bounds.max.x < .99, "print and handle clear both edges");
        assert(bounds.min.y > -.66 && bounds.max.y < .83, "controls and header clear the print");
      }
    }
    setSurveyPress(lever,proof,true,1);
    scene.updateMatrixWorld(true);
    for (const [x,z] of [[.20,.18],[.94,.18],[.20,.61],[.94,.61],[.59,.40]]) {
      const point = scene.localToWorld(new Vector3(x,1.064,z));
      const direction = point.clone().sub(camera.position).normalize();
      const first = new Raycaster(camera.position,direction).intersectObject(scene,true)[0];
      assert.equal(first.object, proof, "clear sightline to each paper corner and its impression");
    }
    lever.rotation.x = 0;
    scene.updateMatrixWorld(true);
  }
});

test("the relief block meets the paper across its entire inked area, transfers the fern and lifts clear",()=>{
  assert(lever.userData.strokeRadians>1.4 && lever.userData.strokeRadians<1.5);
  const up=new Vector3(0,1,0);
  for(const [pulled,phase,contact,printed] of [[false,1,false,false],[true,0,false,false],
        [true,.43,true,false],[true,.53,true,true],[true,1,false,true],[false,1,false,false]]){
    setSurveyPress(lever,proof,pulled,phase);
    scene.updateMatrixWorld(true);
    assert.equal(proof.visible,printed);
    for(const x of [.18,.373,.59,.807,1.00])for(const z of [.18,.40,.62]){
      const ray=new Raycaster(scene.localToWorld(new Vector3(x,1.01,z)),up,0,.074);
      const hit=ray.intersectObject(handle,false)[0];
      if(!contact){ assert(!hit,"released platen clears the paper"); continue; }
      if(x<.35 || x>.83)assert(hit.distance>.056,"uninked paper margins clear the mounting board");
      else {
        assert(Math.abs(hit.distance-.052)<.002,"inked relief face bears on the impression");
        assert(hit.face.normal.clone().transformDirection(handle.matrixWorld).dot(up)<-.999,
          "working face points down into the paper");
      }
    }
  }
});

test("the matrix and print register across both axes and the inked working face is visible when open",()=>{
  assert.equal(handle.material.map,proof.material.map,"one atlas serves the edition and its matrix");
  assert.equal(handle.material,proof.material,"the carved face remains in the existing hardware draw");
  const rays=[];
  setSurveyPress(lever,proof,true,.50);
  scene.updateMatrixWorld(true);
  for(const x of [.38,.49,.68,.80])for(const z of [.19,.35,.58]){
    const block=new Raycaster(scene.localToWorld(new Vector3(x,1.01,z)),new Vector3(0,1,0)).intersectObject(handle)[0];
    const paper=new Raycaster(scene.localToWorld(new Vector3(x,1.10,z)),new Vector3(0,-1,0)).intersectObject(proof)[0];
    // The stored matrix is mirrored left-to-right. Each point on that face
    // must meet the corresponding point on the original sheet, within a pixel.
    assert(Math.abs((block.uv.x+paper.uv.x)*608-(396+203+90))<.5);
    assert(Math.abs((block.uv.y-paper.uv.y)*240)<.5);
    assert(Math.abs(block.point.y-paper.point.y)<.003);
    rays.push(handle.worldToLocal(block.point.clone()));
  }
  setSurveyPress(lever,proof,true,1);
  scene.updateMatrixWorld(true);
  for(const sample of rays){
    const at=handle.localToWorld(sample);
    const eye=new Vector3(...surveyPressView.position);
    const direction=at.clone().sub(eye).normalize();
    const first=new Raycaster(eye,direction).intersectObject(scene,true)[0];
    assert.equal(first.object,handle);
    assert(first.point.distanceTo(at)<.003,"the matrix is exposed to the visitor when the frame rises");
  }
});

test("the shared drying-rack batch responds only where its exported press is operable", () => {
  for (const [x,y,z,hot] of [[.59,1.02,.40,true],[.59,1.49,.46,true],[-.8,1.50,-1.22,false],
      [-2.05,1.50,-1.22,false],[.59,.94,.35,false]]) {
    assert.equal(isSurveyPressHit(pressAndRack.name, new Vector3(x,y,z)), hot);
  }
  assert(isSurveyPressHit(handle.name, new Vector3()));
  assert(isSurveyPressHit(proof.name, new Vector3()));
  assert(!isSurveyPressHit("Lodge_Shelter",new Vector3(.59,1.49,.46)));
});
