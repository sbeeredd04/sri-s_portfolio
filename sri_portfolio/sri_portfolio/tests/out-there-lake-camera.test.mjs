import test from "node:test";
import assert from "node:assert/strict";
import { Box3, DoubleSide, PerspectiveCamera, Raycaster, Vector3 } from "three";
import { shippedModel } from "./helpers/authored-model.mjs";
import { outThereFrame, outThereViews } from "../app/lib/out-there-p11.mjs";
import { outThereArrival, outThereOverview, outThereLiveSource, outThereStop, trailWalkEntrances } from "../app/lib/out-there-site.mjs";
import { source as canopySource } from "../app/lib/out-there-canopy-source.mjs";
import { source as hollowSource } from "../app/lib/out-there-redwood-hollow-source.mjs";
import { shoreGroveSource } from "../app/lib/out-there-shore-growth.mjs";
import { outThereWalks } from "../app/lib/out-there-walk-runtime.mjs";
import { worldPoint } from "../app/lib/world-layout.mjs";

const { scene } = await shippedModel(outThereLiveSource.split("?")[0]);
const { unitsPerMetre, seaLevel } = outThereFrame;
const offset = new Vector3(0, -seaLevel, 0);
const local = (point) => point.clone().add(offset).divideScalar(unitsPerMetre);
const authored = (point) => point.clone().multiplyScalar(unitsPerMetre).sub(offset);
const lake = outThereStop("lake");

function pointsOf(name) {
  const node = scene.getObjectByName(name);
  assert.ok(node, `Missing exported lake subject ${name}`);
  const points = [];
  node.traverse((mesh) => {
    if (!mesh.isMesh) return;
    const positions = mesh.geometry.attributes.position;
    for (let index = 0; index < positions.count; index++) {
      points.push(local(new Vector3().fromBufferAttribute(positions, index).applyMatrix4(mesh.matrixWorld)));
    }
  });
  assert.ok(points.length > 0);
  return points;
}

const cliff = pointsOf("rock");
const falls = pointsOf("waterfall");
const roof = [...pointsOf("lookout_vc"), ...pointsOf("lookout_roof")];
// The open pavilion replaces glazing; sample the actual frame below the eaves.
const pavilion = pointsOf("lookout_vc").filter((point) => point.y > 22.3 && point.y < 25.2);
const boat = pointsOf("lake_skiff_1");

function screenBox(camera, points, width, height) {
  const projected = points.map((point) => worldPoint("trail", point.toArray()).project(camera));
  const box = new Box3().setFromPoints(projected);
  return {
    left: (box.min.x + 1) * width / 2,
    right: (box.max.x + 1) * width / 2,
    top: (1 - box.max.y) * height / 2,
    bottom: (1 - box.min.y) * height / 2,
  };
}

test("lake frame keeps the decoded cliff, lookout, waterfall and foreground skiff in view", () => {
  for (const [width, height, shot] of [[1280, 720, lake], [390, 844, lake.portrait]]) {
    const camera = new PerspectiveCamera(shot.fov, width / height, .1, 600);
    camera.position.copy(worldPoint("trail", shot.position));
    camera.lookAt(worldPoint("trail", shot.target));
    camera.updateMatrixWorld(true);
    const head = screenBox(camera, roof, width, height);
    const rock = screenBox(camera, cliff, width, height);
    const water = screenBox(camera, falls, width, height);
    const skiff = screenBox(camera, boat, width, height);
    const phone = width < height;

    assert.ok(head.top > (phone ? 190 : 82), "Lookout roof should clear the header");
    assert.ok(rock.left > 0 && rock.right < width && head.left > 0 && head.right < width);
    assert.ok(skiff.left > 12 && skiff.right < width - 12);
    assert.ok(skiff.bottom < height - (phone ? 190 : 110), "Skiff should clear the bottom controls");
    assert.ok(skiff.top > water.bottom, "Water and the skiff should read below the falls");
    const waterfallCenter = (water.left + water.right) / (2 * width);
    assert.ok(waterfallCenter > .48 && waterfallCenter < .66, "Waterfall should stay near the visual center");
    assert.ok(water.bottom - water.top > height * .18, "The waterfall should remain the subject");
  }
});

test("shipped forest trees do not block the lake subjects from either camera", () => {
  const forest = scene.children.filter((node) => /^(redwood|pine)/.test(node.name));
  assert.ok(forest.length > 12);
  const fallsBox = new Box3().setFromPoints(falls);
  const windowBox = new Box3().setFromPoints(pavilion);
  const boatBox = new Box3().setFromPoints(boat);
  const samples = [];
  for (const [box, offsets] of [[fallsBox, [.16, .5, .84]], [windowBox, [.12, .5, .88]]]) {
    for (const u of offsets) for (const v of [.18, .5, .82]) {
      samples.push(new Vector3(
        box.min.x + (box.max.x - box.min.x) * u,
        box.min.y + (box.max.y - box.min.y) * v,
        box.max.z,
      ));
    }
  }
  samples.push(boatBox.getCenter(new Vector3()));
  const ray = new Raycaster();
  for (const shot of [lake, lake.portrait]) {
    const eye = authored(new Vector3(...shot.position));
    for (const point of samples) {
      const direction = authored(point).sub(eye);
      ray.far = direction.length() - .04;
      ray.set(eye, direction.normalize());
      assert.equal(ray.intersectObjects(forest, true).length, 0,
        `A forest mesh occludes lake subject at ${point.toArray()} from ${shot.position}`);
    }
  }
});

test("the playable shore tread has clear views through the full replacement forest", async () => {
  const forest = await Promise.all([canopySource,hollowSource,shoreGroveSource].map(async url => {
    const { scene } = await shippedModel(url.split("?")[0], {geometryOnly:true});
    scene.traverse(mesh => {
      if (!mesh.isMesh) return;
      for (const material of [].concat(mesh.material)) material.side = DoubleSide;
    });
    return scene;
  }));
  const targets = [];
  for (const [points,us,vs,depth] of [
    [falls,[.24,.5,.76],[.09,.32,.55,.78,.91],1],
    [pointsOf("lookout_roof"),[.3,.5,.7],[.15,.36],.9],
    [cliff,[.15,.28,.72,.86],[.34,.53],.9],
    [boat,[.37,.56],[.65],.5],
  ]) {
    const box = new Box3().setFromPoints(points), size = box.getSize(new Vector3());
    for (const u of us) for (const v of vs)
      targets.push(new Vector3(u,v,depth).multiply(size).add(box.min));
  }
  const tread = new Vector3(...trailWalkEntrances.lake.point);
  assert.ok(outThereWalks.some(route=>route.points.some(p=>tread.distanceTo(new Vector3(...p))<.01)));
  for (const shot of [lake,lake.portrait]) {
    const eye = new Vector3(...shot.position);
    assert.ok(eye.distanceTo(tread.clone().add(new Vector3(0,1.68,0))) < .01);
    for (const subject of targets) {
      const delta = subject.clone().sub(eye);
      const ray = new Raycaster(eye,delta.clone().normalize(),0,delta.length()-.4);
      const hit = ray.intersectObjects(forest,true)[0];
      assert.ok(!hit, `${hit?.object.name} blocks the lake from ${shot.position}`);
    }
  }
});

test("standalone cable view keeps the parked carriage and suspension clear of trees", () => {
  const shot = outThereViews.cable;
  const carriage = pointsOf("trail_observation_car");
  const extremes = new Box3().setFromPoints(carriage);
  const aim = new Vector3(...shot.target);
  const blockers = [];
  scene.traverse(node => {
    if (node.isMesh && /^(redwood|pine|terrain|rock)/.test(node.name))
      blockers.push(node);
  });
  for (const [width,height] of [[1280,800],[390,844]]) {
    const portrait = height > width;
    const eye = new Vector3(...shot.position);
    if (portrait) eye.sub(aim).multiplyScalar(1.25).add(aim);
    const camera = new PerspectiveCamera(portrait ? Math.max(48,shot.fov) : shot.fov,width/height,.1,1800);
    camera.position.copy(eye);
    camera.lookAt(aim);
    camera.updateMatrixWorld();
    for (const fraction of [.18,.52,.88]) {
      const subject = extremes.getCenter(new Vector3());
      subject.y = extremes.min.y + (extremes.max.y-extremes.min.y)*fraction;
      const projected = subject.clone().project(camera);
      assert.ok(Math.abs(projected.x)<.88 && Math.abs(projected.y)<.88);
      const delta=authored(subject).sub(authored(eye));
      const ray=new Raycaster(authored(eye),delta.clone().normalize(),0,delta.length()-.03);
      assert.equal(ray.intersectObjects(blockers).length,0);
    }
  }
});

test("arrival stands on the full ENTRY tread and frames the summit and waterfall", () => {
  const meshes = [];
  scene.traverse(node => {
    if (!node.isMesh) return;
    for (const mat of Array.isArray(node.material) ? node.material : [node.material]) mat.side = DoubleSide;
    meshes.push(node);
  });
  const down = new Vector3(0,-1,0);
  const eye = new Vector3(...outThereArrival.position);
  for (const dx of [-.20,0,.20]) for (const dz of [-.20,0,.20]) {
    const start = authored(eye.clone().add(new Vector3(dx,.32,dz)));
    const hits = new Raycaster(start,down,0,2.3*unitsPerMetre).intersectObjects(meshes,false);
    assert.ok(hits.length && ["trail_continuous","terrain"].includes(hits[0].object.name));
    assert.ok(Math.abs(local(hits[0].point).y - eye.y + 1.68) < .07);
  }
  const [roof, fall] = ["lookout_roof","waterfall"].map(name=>new Box3().setFromPoints(pointsOf(name)).getCenter(new Vector3()));
  for (const [w,h,shot] of [[1280,800,outThereArrival],[390,844,outThereArrival.portrait]]) {
    const camera=new PerspectiveCamera(shot.fov,w/h,.22,900);
    camera.position.copy(eye); camera.lookAt(...shot.target); camera.updateMatrixWorld();
    for(const [target,subject] of [[roof,"lookout_roof"],[fall,"waterfall"]]) {
      const view=target.clone().project(camera);
      assert(Math.abs(view.x)<.96 && Math.abs(view.y)<.78,subject+" must be in the frame");
      const delta=authored(target).sub(authored(eye));
      const hit=new Raycaster(authored(eye),delta.clone().normalize(),0,delta.length()+2).intersectObjects(meshes,false)[0];
      if (subject === "lookout_roof") assert.match(hit?.object.name || "", /^lookout_/);
      else assert.equal(hit?.object.name,subject);
    }
  }
  assert.equal(outThereStop("island-overview"),outThereOverview);
});

test("the optional aerial frames the whole model at phone and desktop widths", () => {
  const island = new Box3();
  for (const [w,h,shot] of [[320,844,outThereOverview.portrait],[390,844,outThereOverview.portrait],[1280,800,outThereOverview]]) {
    const camera = new PerspectiveCamera(shot.fov,w/h,.22,1200);
    camera.position.set(...shot.position);
    camera.lookAt(...shot.target);
    camera.updateMatrixWorld();
    island.makeEmpty();
    scene.traverse(mesh => {
      if (!mesh.isMesh) return;
      const positions = mesh.geometry.attributes.position;
      for (let i=0;i<positions.count;i++)
        island.expandByPoint(local(new Vector3().fromBufferAttribute(positions,i).applyMatrix4(mesh.matrixWorld)).project(camera));
    });
    assert(island.min.x > -.98 && island.max.x < .98, "keep both ends of the visible coast inside "+w+"px");
    assert(island.min.y > -.98 && island.max.y < .98, "keep the coast and tree tips in view");
  }
});
