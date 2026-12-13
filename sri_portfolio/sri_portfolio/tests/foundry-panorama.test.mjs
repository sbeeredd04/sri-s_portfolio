import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { Box3, Matrix4, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "meshoptimizer";
import { foundryTools } from "../app/lib/foundry-tools.mjs";
import { foundryVisitTarget } from "../app/lib/foundry-visit-targets.mjs";
import { madeCampus } from "../app/lib/made-campus-data.mjs";
import { foundryPanorama, foundryPanoramaSource } from "../app/lib/foundry-panorama.mjs";

async function readModel(source) {
  const bytes = await readFile(new URL("../public" + source.split("?")[0], import.meta.url));
  const digest = createHash("sha256").update(bytes).digest("hex").slice(0, 16);
  assert.equal(digest, source.split("?v=")[1]);
  const { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    .parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), "");
  return scene;
}
test("the distant Foundry preserves the current campus extent, exterior finishes and practical lamps", async () => {
  assert.equal(foundryPanoramaSource, madeCampus.source.split("?v=")[1]);
  const [original, panorama] = await Promise.all([readModel(madeCampus.source), readModel(foundryPanorama)]);
  for (const node of [null, "SoDA_Architecture", "Agentex_Architecture", "Agentex_Glazing",
    "Made_NorthStudioWalk", "Made_FilmPlazaPaving", "Made_AlleePlazaJoin", "Agentex_Approach"]) {
    const a = new Box3().setFromObject(node ? original.getObjectByName(node) : original, true);
    const b = new Box3().setFromObject(node ? panorama.getObjectByName(node) : panorama, true);
    assert.ok(a.min.distanceTo(b.min) < .16 && a.max.distanceTo(b.max) < .16, node || "campus skyline");
  }
  function visitTargets(root) {
    const destinations = new Set();
    root.traverse(node => {
      if (node.name === foundryTools.replacedMesh || /^Made_StaticCrew_/.test(node.name)) return;
      const target = node.isMesh && foundryVisitTarget(node);
      if (target) destinations.add(target[1]);
    });
    return [...destinations].sort();
  }
  assert.deepEqual(visitTargets(panorama), visitTargets(original));
  let count = 0, triangles = 0, lamps = 0;
  panorama.traverse(node => {
    if (!node.isMesh) return;
    assert.ok(node.geometry.getAttribute("color"));
    if (/^Made_(Campus|Promenade)Lamp_/.test(node.name)) lamps++;
    count++;
    triangles += node.geometry.index.count / 3;
  });
  assert.ok(lamps > 0);
  assert.ok(count < 60 && triangles < 75000, JSON.stringify({count, triangles}));
});

test("the ride coast batches keep every triangle, the styled walks and the Home flowers", async () => {
  const { homeSite } = await import("../app/lib/home-site.mjs");
  const { afterHoursCoastSource } = await import("../app/lib/authored-island-sites.mjs");
  const { batchCableHomeCoast, batchCableCourtCoast } = await import("../app/lib/cable-coast-batches.mjs");
  function totals(root) {
    let meshes = 0, triangles = 0;
    root.traverse(node => {
      if (!node.isMesh) return;
      meshes++;
      triangles += node.geometry.index.count / 3;
    });
    return { meshes, triangles };
  }
  for (const [url, batch, keep] of [
    [homeSite.landform, batchCableHomeCoast, ["Home_FlowerDrifts", "Home_HarborPromenade", "Home_ContinuousHill", "Home_HarborPierAndStairs"]],
    [afterHoursCoastSource, batchCableCourtCoast, ["AfterHours_WestLandingWalk", "AfterHours_ContinuousCoast"]],
  ]) {
    const scene = await readModel(url);
    // The live transit deck gets its own shader before static geometry is batched.
    const pier = scene.getObjectByName("Home_HarborPierAndStairs");
    if (pier) pier.material = pier.material.clone();
    const before = totals(scene);
    const landmarks = keep.map(name => scene.getObjectByName(name));
    const bounds = new Box3().setFromObject(scene, true);
    batch(scene);
    const after = totals(scene);
    assert.equal(after.triangles, before.triangles);
    assert.ok(after.meshes + 14 <= before.meshes);
    if (pier) assert.equal(scene.getObjectByName("Home_DockApproach"), undefined);
    const batchedBounds = new Box3().setFromObject(scene, true);
    assert.ok(bounds.min.distanceTo(batchedBounds.min) < .001);
    assert.ok(bounds.max.distanceTo(batchedBounds.max) < .001);
    keep.forEach((name, index) => assert.ok(landmarks[index] && scene.getObjectByName(name) === landmarks[index]));
  }
});

test("every distant rail and guard post retains its full-size silhouette and footing", async () => {
  const { timberMemberGeometry } = await import("../app/lib/timber-joinery.mjs");
  for (const post of [false, true]) {
    const near = timberMemberGeometry(post), distant = timberMemberGeometry(post, true);
    assert.ok(near.boundingBox.equals(distant.boundingBox));
    assert.ok(distant.attributes.position.count <= near.attributes.position.count * .5);
    for (const attr of ["position", "color", "uv", "normal"]) assert.ok(distant.attributes[attr]);
  }
});

test("frozen distant robots keep every part and illuminated lens in their original pose", async () => {
  const { foundryRobots, foundryRobotAt, buildFoundryRobot, buildPanoramicRobot } = await import("../app/lib/foundry-robots.mjs");
  for (const robot of foundryRobots) {
    const model = buildFoundryRobot(robot.kind);
    const pose = foundryRobotAt(robot, 4), remote = buildPanoramicRobot(model, pose);
    const original = model.parts.reduce((sum, p) => sum + p.geometry.attributes.position.count, 0);
    assert.equal(remote.body.attributes.position.count + remote.optics.attributes.position.count, original);
    assert.ok(remote.body.attributes.color && remote.optics.attributes.position.count > 0);
    const world = new Vector3(), expected = new Box3(), actual = new Box3();
    for (const { part, geometry } of model.parts) {
      const local = new Matrix4();
      if (part === "head") local.makeRotationY(pose.headYaw).setPosition(...model.pivots.head);
      if (part === "arm") local.makeRotationZ(pose.armAngle).setPosition(...model.pivots.arm);
      if (part === "case") local.makeTranslation(0, 0, pose.caseOffset);
      if (part === "rail") local.makeScale(1, 1, pose.railLength);
      const position = geometry.attributes.position;
      for (let i = 0; i < position.count; i++) expected.expandByPoint(world.fromBufferAttribute(position, i).applyMatrix4(local));
    }
    for (const g of [remote.body, remote.optics]) {
      g.computeBoundingBox();
      actual.union(g.boundingBox);
    }
    assert.ok(actual.min.distanceTo(expected.min) < .00001 && actual.max.distanceTo(expected.max) < .00001);
    remote.dispose();
    model.dispose();
  }
});

test("bridge instances keep every frustum-intersecting support throughout both passenger views", async () => {
  const { Color, Frustum, InstancedMesh, MeshBasicMaterial, PerspectiveCamera } = await import("three");
  const { walkwayPlacements } = await import("../app/lib/world-paths.mjs");
  const { bridgeInstanceCells } = await import("../app/lib/bridge-instance-culling.mjs");
  const { timberMemberGeometry } = await import("../app/lib/timber-joinery.mjs");
  const { cableWindowView, newCablePose, sampleCableCar, summitLaneIndex } = await import("../app/lib/home-cables.mjs");
  const paths = walkwayPlacements(), post = paths.guards.filter(g => g.guard === "post");
  const beam = [...paths.trestles, ...paths.guards.filter(g => g.guard !== "post")];
  const camera = new PerspectiveCamera(74, 390/844, .22, 1500);
  const target = new Vector3(), frustum = new Frustum();
  const matrix = new Matrix4(), clip = new Matrix4(), pose = newCablePose();
  for (const [isPost, placements] of [[true, post], [false, beam]]) {
    const mesh = new InstancedMesh(timberMemberGeometry(isPost, true), new MeshBasicMaterial(), placements.length);
    const boxes = placements.map(({ position, right, up, forward, size }, index) => {
      matrix.makeBasis(right, up, forward).scale(new Vector3(...size)).setPosition(position);
      mesh.setMatrixAt(index, matrix);
      mesh.setColorAt(index, new Color(index, 0, 0));
      return mesh.geometry.boundingBox.clone().applyMatrix4(matrix);
    });
    const select = bridgeInstanceCells(mesh);
    for (const view of ["city", "line"]) {
      let skipped = 0;
      for (let time = 0; time < 82; time += .5) {
        sampleCableCar(summitLaneIndex, time, 5, pose);
        cableWindowView(pose, view, camera.position, target);
        camera.lookAt(target);
        camera.updateMatrixWorld();
        frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
        select(camera);
        const indices = new Set();
        for (let i = 0; i < mesh.count; i++) indices.add(mesh.instanceColor.getX(i));
        boxes.forEach((box, index) => {
          if (frustum.intersectsBox(box)) assert.ok(indices.has(index), "omitted visible member");
        });
        skipped += placements.length - mesh.count;
      }
      assert.ok(skipped > placements.length * 20);
    }
  }
});

test("the launch batches preserve glazing, individual studio hits and restored campus meshes", async () => {
  const { Raycaster } = await import("three");
  const { batchLaunchWorkrooms } = await import("../app/lib/foundry-launch-batches.mjs");
  const campus = await readModel(foundryPanorama);
  campus.updateMatrixWorld(true);
  const source = [];
  campus.traverseVisible(o => { if (o.isMesh) source.push(o); });
  const target = campus.getObjectByName("GitCue_Architecture");
  const p = target.geometry.attributes.position, ix = target.geometry.index;
  const points = [0, 1, 2].map(i => target.localToWorld(new Vector3().fromBufferAttribute(p, ix.getX(i))));
  const center = points.reduce((sum, v) => sum.add(v), new Vector3()).multiplyScalar(1 / 3);
  const outward = points[1].clone().sub(points[0]).cross(points[2].clone().sub(points[0])).normalize();
  const ray = new Raycaster(center.clone().addScaledVector(outward, .012), outward.negate(), 0, .025);
  const hit = () => foundryVisitTarget(ray.intersectObject(campus, true)[0].object)?.[1];
  assert.equal(hit(), "gitcue");

  const restore = batchLaunchWorkrooms(campus);
  const groups = [];
  campus.traverseVisible(o => { if (o.isBatchedMesh) groups.push(o); });
  const hidden = source.filter(mesh => !mesh.visible);
  assert.equal(groups.length, 2);
  assert.ok(hidden.length - groups.length >= 16);
  assert.equal(hidden.reduce((n, mesh) => n + mesh.geometry.index.count, 0),
    groups.reduce((n, mesh) => n + mesh.geometry.index.count, 0));
  assert.ok(source.filter(mesh => mesh.material.transparent || /Paving|_Approach$/.test(mesh.name)).every(mesh => mesh.visible));
  assert.equal(hit(), "gitcue");
  restore();
  assert.ok(source.every(mesh => mesh.visible));
  assert.ok(groups.every(mesh => mesh.parent === null));
  assert.equal(hit(), "gitcue");
});

test("only the measured buried furniture leaves the two fixed overview frusta and every piece returns when the camera moves",async()=>{
  const {Group,PerspectiveCamera}=await import("three");
  const {madeStop}=await import("../app/lib/made-campus-views.mjs");
  const {worldPoint}=await import("../app/lib/world-layout.mjs");
  const {overviewInteriorVisibility}=await import("../app/lib/foundry-overview-interiors.mjs");
  const room=new Group(),names=["MadeWorkbenchContents","GalleryExhibit_soda","GalleryExhibit_mesa","GalleryExhibit_csdna","GalleryExhibit_agentex","GalleryExhibit_gitcue","GalleryFurniture_soda"];
  for(const name of names){let n=new Group();n.name=name;room.add(n);}
  const view=madeStop("foundry-overlook"),check=overviewInteriorVisibility(room);
  for(const [v,ratio,hidden] of [[view,1.6,4],[view.portrait,390/844,5]]){
    const camera=new PerspectiveCamera(v.fov,ratio,.1,400);
    camera.position.copy(worldPoint("projects",v.position));camera.lookAt(worldPoint("projects",v.target));
    check.update(camera);assert.equal(room.children.filter(n=>!n.visible).length,hidden);
    assert(room.getObjectByName("GalleryFurniture_soda").visible);
    assert(room.getObjectByName("GalleryExhibit_gitcue").visible);
    camera.position.z+=.4;
    check.update(camera);
    assert(room.children.every(n=>n.visible),"free orbit and traversal restore the working rooms");
  }
});
