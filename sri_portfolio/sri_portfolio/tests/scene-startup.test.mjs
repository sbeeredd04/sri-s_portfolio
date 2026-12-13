import test from "node:test";
import assert from "node:assert/strict";
import { sampleSceneStartup } from "../app/lib/scene-startup.mjs";
const sample = (state, now, changes = {}) =>
  sampleSceneStartup(state, {
    now,
    pending: false,
    surface: true,
    lighting: true,
    ...changes,
  });
test("a few frames cannot reveal a scene before terrain, lighting and pending assets settle", () => {
  for (const missing of [
    { pending: true },
    { surface: false },
    { lighting: false },
  ]) {
    let state;
    for (let now = 0; now < 10000; now += 16)
      state = sample(state, now, missing);
    assert.equal(state.ready, false);
    state = sample(state, 10000);
    assert.equal(state.ready, false);
    for (let now = 10016; now <= 10600; now += 16) state = sample(state, now);
    assert.equal(state.ready, true);
  }
});
test("a late asset or shader hitch restarts the quiet window", () => {
  let state;
  for (let now = 0; now <= 400; now += 16) state = sample(state, now);
  state = sample(state, 416, { pending: true });
  for (let now = 432; now <= 800; now += 16) state = sample(state, now);
  assert.equal(state.ready, false);
  state = sample(state, 1050);
  assert.equal(state.ready, false);
  for (let now = 1066; now < 1580; now += 16) state = sample(state, now);
  assert.equal(state.ready, true);
});
test("a consistently slow GPU does not wait forever for fast frames", () => {
  let state;
  for (let now = 0; now <= 3200; now += 200) state = sample(state, now);
  assert.equal(state.ready, true);
});

test("a returning Home or cable deep link requires the selected authored scenery in a completed camera frame", async () => {
  const { destinationFramePainted }=await import("../app/lib/scene-startup.mjs");
  const {Group,Mesh}=await import("three");
  const studio=new Group(),ground=new Group(),architecture=new Group(),cabin=new Group(),person=new Mesh();
  ground.name="Home_LandformRoot";architecture.name="HomeArchitecture_Root";cabin.name="Gondola_Root";
  const groundMesh=new Mesh(),carMesh=new Mesh();
  ground.add(groundMesh);cabin.add(carMesh);studio.add(person);
  const drawn=(objects)=>({opaque:objects.map(object=>({object})),transparent:[],transmissive:[]});
  const ready=(stop,objects)=>destinationFramePainted("studio",stop,drawn(objects),{studio});
  assert.equal(ready("arrival",[person]),false);
  studio.add(ground,architecture);
  assert.equal(ready("arrival",[person]),false);
  assert.equal(ready("arrival",[groundMesh]),true);
  const lot = new Group(), facade = new Mesh();
  lot.name = "Rowhouse_07_Root";
  architecture.add(lot);
  lot.add(facade);
  assert.equal(ready("quay-studio",[groundMesh]),false);
  assert.equal(ready("quay-studio",[facade]),true);
  assert.equal(ready("cable-car",[groundMesh]),false);
  assert.equal(ready("cable-car",[groundMesh,carMesh]),true);
  const worker = new Mesh(), sheet = new Mesh();
  worker.name = "Home_Printmaker_WorkingProof"; sheet.name = "Home_ReadyPickupPrint";
  assert.equal(ready("print-window",[groundMesh,worker]),false);
  assert.equal(ready("print-window",[groundMesh,sheet]),false);
  assert.equal(ready("print-window",[groundMesh,worker,sheet]),true);
});

test("a late loading neighbor does not gate a rendered destination", async () => {
  const {destinationFramePainted}=await import("../app/lib/scene-startup.mjs");
  const {Group,Mesh}=await import("three");
  const projects=new Group(),asset=new Group(),mesh=new Mesh();asset.name="Made_CampusRoot";
  projects.add(asset);asset.add(mesh);
  const list={opaque:[{object:mesh}],transparent:[],transmissive:[]};
  assert.equal(destinationFramePainted("projects","agentex",list,{projects}),true);
  const shell=new Mesh(), sample=new Mesh(), skyline=new Mesh();
  shell.name="GaugeHall_Structure";sample.name="GaugeHall_Specimen";skyline.name="GaugeHall_CanopyAndGauge";
  projects.add(shell,sample,skyline);
  for (const stop of ["arrival","run-floor"]) {
    assert.equal(destinationFramePainted("projects",stop,list,{projects}),false);
    list.opaque.push({object:shell});
    assert.equal(destinationFramePainted("projects",stop,list,{projects}),false);
    list.opaque.push({object:sample});
    assert.equal(destinationFramePainted("projects",stop,list,{projects}),true);
    list.opaque.splice(1);
  }
  assert.equal(destinationFramePainted("projects","foundry-overlook",list,{projects}),false);
  list.opaque.push({object:skyline});
  assert.equal(destinationFramePainted("projects","foundry-overlook",list,{projects}),true);
  assert.equal(destinationFramePainted("court","arrival",list,{projects}),false);
});

test("cold timber terminal links prepare the receiving shore and wait for its actual model to draw", async () => {
  const { destinationFramePainted, entranceDistricts } = await import("../app/lib/scene-startup.mjs");
  const { streetRoutes } = await import("../app/lib/street-view.mjs");
  const { Group, Mesh } = await import("three");
  const districts = { trail: new Group(), projects: new Group(), future: new Group() };
  const feature = new Mesh();
  feature.userData.islandFeature = true;
  districts.trail.add(feature);
  for (const [destination, name] of [["projects", "Made_CampusRoot"], ["future", "FieldnotesCoast_Root"]]) {
    const stop = "street:" + streetRoutes.trail.findIndex(step => step.boardwalkDestination === destination && step.atLanding);
    const shore = new Group(), facade = new Mesh(), visitor = new Mesh();
    shore.name = name;
    shore.add(facade);
    districts[destination].add(shore, visitor);
    assert.deepEqual(entranceDistricts("trail", stop), ["trail", destination]);
    for (const [world, at] of [["trail", stop], [destination, "boardwalk-landing"]]) {
      const visible = (...objects) => destinationFramePainted(world, at, {
        opaque: objects.map(object => ({ object })), transparent: [], transmissive: [],
      }, districts);
      assert.equal(visible(feature, visitor), false);
      assert.equal(visible(facade), true);
    }
  }
});

test("guided midspan links require the rendered walking surface, even when the source shore is behind the camera", async () => {
  const { destinationFramePainted } = await import("../app/lib/scene-startup.mjs");
  const { streetRoutes } = await import("../app/lib/street-view.mjs");
  const { Mesh, Group, Float32BufferAttribute } = await import("three");
  const deck = new Mesh(), scenery = new Mesh(), partial = new Mesh();
  const attribute = new Float32BufferAttribute([0], 1);
  deck.geometry.setAttribute("deckLane", attribute);
  deck.geometry.setAttribute("deckFinish", new Float32BufferAttribute([0, 0, 0, 0], 4));
  partial.geometry.setAttribute("deckLane", attribute);
  for (const world of ["studio", "projects", "trail"]) {
    const district = new Group();
    district.add(scenery);
    scenery.userData.islandFeature = true;
    for (const [index, step] of streetRoutes[world].entries()) {
      if (!step.crossing || step.atLanding) continue;
      const ready = object => destinationFramePainted(world, "street:" + index, {
        opaque: [{ object }], transparent: [], transmissive: [],
      }, { [world]: district });
      assert.equal(ready(scenery), false);
      assert.equal(ready(partial), false);
      assert.equal(ready(deck), true);
    }
  }
});

test("the record pier overview first paints its coast, cinema and print shop together", async () => {
  const {entranceDistricts,destinationFramePainted}=await import("../app/lib/scene-startup.mjs");
  assert.deepEqual(entranceDistricts("court","pier-overlook"),["court","entertainment"]);
  const names=["AfterHours_ContinuousCoast","Cinema_Proscenium","Scenery_StreetRoof"];
  const visible=selected=>destinationFramePainted("court","pier-overlook",{
    opaque:selected.map(name=>({object:{name}})),transmissive:[],transparent:[],
  },{court:{}});
  for(const omitted of names) assert.equal(visible(names.filter(n=>n!==omitted)),false);
  assert.equal(visible(names),true);
});
