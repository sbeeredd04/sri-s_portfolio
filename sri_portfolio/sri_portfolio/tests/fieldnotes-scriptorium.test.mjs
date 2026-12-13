import test from "node:test";
import assert from "node:assert/strict";
import { Box3, DoubleSide, Mesh, MeshBasicMaterial, PerspectiveCamera, Raycaster, Vector3 } from "three";
import { binderyPressPose, bookPress, fieldnotesBellSite, pressView } from "../app/lib/fieldnotes-bindery-site.mjs";
import { fieldnotesDeckHeight, fieldnotesPaths } from "../app/lib/fieldnotes-layout.mjs";
import { buildFieldnotesGeometry, triangleCount } from "../app/lib/fieldnotes-geometry.mjs";
import { fieldnotesCoastSource } from "../app/lib/fieldnotes-coast-site.mjs";
import { applyAdultPose, createAdultModel } from "../app/lib/soft-human-rig.mjs";
import { buildBinderPortrait } from "../app/lib/bridge-resident-detail.mjs";
import { shippedModel } from "./helpers/authored-model.mjs";

const built = buildFieldnotesGeometry();
const material = new MeshBasicMaterial({side: DoubleSide});
const mesh = name => new Mesh(built[name], material);
const hall = mesh("timber");
const { x, z, floor, handle, operator } = bookPress;
const ray = (origin, direction, near, far) => new Raycaster(new Vector3(...origin), new Vector3(...direction).normalize(), near, far);
const { scene: coast } = await shippedModel(fieldnotesCoastSource.split("?")[0]);

test("the actual fog bell footing crosses the coastal terrain and the hanging bell has an open chamber", () => {
  const land = coast.getObjectByName("Fieldnotes_LandSurface");
  for(const dx of [-1.32, 0, 1.32]) for(const dz of [-1.05, 0, 1.05]) {
    const cast = ray([fieldnotesBellSite.x+dx, 17, fieldnotesBellSite.z+dz], [0,-1,0], 0, 20);
    const ground = cast.intersectObject(land)[0]?.point.y;
    assert.ok(ground > .98 && ground < 2.78, `stone footing spans actual ground at ${dx},${dz}: ${ground}`);
  }
  const {x: tx, z: tz} = fieldnotesBellSite;
  const centre = ray([tx+.20,9.15,tz-3],[0,0,1],0,6).intersectObject(hall);
  assert.ok(centre.length && centre[0].point.z > tz-.6, "the actual bronze bell is visible between the posts");
  assert.equal(ray([tx+.57,9.52,tz-3],[0,0,1],0,6).intersectObject(hall).length,0,"see the sky past the bell");
});

test("both press cameras see the book, binder's face, hand and drying proofs past the actual arcade", () => {
  for(const [width,height,view] of [[1280,800,pressView],[390,844,pressView.portrait]]) {
    const camera = new PerspectiveCamera(view.fov,width/height,.05,400);
    camera.position.set(...view.position); camera.lookAt(...view.target); camera.updateMatrixWorld();
    // Use the visible shelf edge below the crosshead, each separate proof and the complete stroke.
    const points = [[x,.875,z-.13],[operator[0],1.61,operator[2]-.06],
      ...[.66,1.15,1.64].map(px => [px,1.7,1.715]),
      ...Array.from({length:17},(_,i)=>binderyPressPose(i*3.8/16).grasp)];
    for(const point of points) {
      const v = new Vector3(...point), towards = v.clone().sub(camera.position);
      const hit = ray(view.position, towards.toArray(), .04, towards.length()-.075).intersectObject(hall)[0];
      assert.ok(!hit, `arcade hides ${point} at ${width} behind ${hit?.point.toArray()}`);
      const screen = v.project(camera);
      assert.ok(Math.abs(screen.x)<.96 && screen.y>-.64 && screen.y<.59, `${point} leaves the useful frame at ${width}`);
    }
  }
});

test("working bay and arcade clear the full width and body height of all eight rendered garden walks", () => {
  const geometry = [hall,mesh("pressFrame"),mesh("pressBar"),mesh("pressShoe")];
  const start = fieldnotesDeckHeight()+.10;
  for(const [a,b,width] of fieldnotesPaths) {
    const dx=b[0]-a[0], dz=b[1]-a[1], length=Math.hypot(dx,dz), steps=Math.ceil(length/.14);
    for(let i=0;i<=steps;i++) for(let lane=0;lane<=10;lane++) {
      const side=(lane/10-.5)*width;
      const pt=[a[0]+dx*i/steps-dz/length*side,start,a[1]+dz*i/steps+dx/length*side];
      assert.equal(ray(pt,[0,1,0],0,1.93).intersectObjects(geometry).length,0,`walk blocked at ${pt}`);
    }
  }
});

test("the operator grips the moving handle with the actual weighted hand and the book receives full pressure", async () => {
  const {scene} = await shippedModel("/models/characters/soft-human.glb");
  const person = createAdultModel(scene,5,"#ddcda9");
  const near = buildBinderPortrait(person.body,5);
  assert.equal(near.groups.length,0,"the fitted apron and portrait share the worker body draw");
  person.body.geometry = near;
  const handIDs = [];
  const handIndex=person.body.skeleton.bones.indexOf(person.bones.Hand_L);
  for(let i=0;i<near.attributes.skinIndex.count;i++)
    if(near.attributes.skinIndex.getX(i)===handIndex&&near.attributes.skinWeight.getX(i)>.55) handIDs.push(i);
  assert.ok(handIDs.length>=5);
  // The rig faces the bench along -Z; grasp is authored in island coordinates.
  const toWorld=({x:px,y:py,z:pz})=>new Vector3(operator[0]-px,operator[1]+py,operator[2]-pz);
  for(let frame=0;frame<=76;frame++) {
    const {grasp,pose,drop}=binderyPressPose(frame*.1);
    applyAdultPose(person.root,person.bones,{pose});
    person.root.updateMatrixWorld(true);
    const grip = new Vector3(...grasp);
    const wrist = toWorld(person.bones.Hand_L.getWorldPosition(new Vector3()));
    assert.ok(wrist.distanceTo(grip)<.0005, `wrist leaves grip by ${wrist.distanceTo(grip)}`);
    const gripCenter = grip.clone(); gripCenter.y -= .019;
    const distance = Math.min(...handIDs.map(i=>toWorld(person.body.getVertexPosition(i,new Vector3())).distanceTo(gripCenter)));
    assert.ok(distance<.040,`hand surface misses the grip by ${distance}`);
    assert.ok(handle-drop-.030>1.216,"lever remains above the fixed crosshead and nut");
  }
  const frameBounds = new Box3().setFromBufferAttribute(built.pressFrame.attributes.position);
  const bottom = new Box3().setFromBufferAttribute(built.pressShoe.attributes.position).min.y;
  const bookHit=ray([x,.91,z],[0,-1,0],0,.1).intersectObject(mesh("pressFrame"))[0];
  const gap = bottom-binderyPressPose(3.8).drop-bookHit.point.y;
  assert.ok(gap>=0 && gap<.002,`pressed signatures meet platen within two millimetres: ${gap}`);
  assert.ok(Math.abs(frameBounds.min.y-floor)<.00001,"timber bench feet meet the actual workshop floor");
  assert.ok(triangleCount(near)<3400 && triangleCount(built.pressBar)<1300 && triangleCount(built.pressShoe)<140);
  near.dispose(); person.dispose();
});
