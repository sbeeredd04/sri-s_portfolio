import test from "node:test";
import assert from "node:assert/strict";
import { Box3, DoubleSide, Mesh, MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera, Raycaster, ShaderLib, Vector3 } from "three";
import { finishPierBollard, madeRoomFixtures, madeRoomPracticals, madeStreetFixtures, pierBollard } from "../app/lib/made-lighting.mjs";
import { madeCampus } from "../app/lib/made-campus-data.mjs";
import { foundryPanorama } from "../app/lib/foundry-panorama.mjs";
import { hallViews, hallWalk, hallWalkWidth } from "../app/lib/calibration-hall.mjs";
import { madeStage } from "../app/lib/made-stage.mjs";
import { madeSites, madeSitePoint } from "../app/lib/made-campus-views.mjs";
import { buildMadeGallery } from "../app/lib/made-gallery.mjs";
import { shippedModel } from "./helpers/authored-model.mjs";

const { scene: campus } = await shippedModel(madeCampus.source.split("?")[0]);
const { scene: aether } = await shippedModel("/models/islands/made-aether.glb");
const v = (point) => new Vector3(...point);

test("all six room points originate immediately below actual emitting geometry", () => {
  assert.deepEqual(madeRoomFixtures.map((f) => f.id), ["aether", "agentex", "gitcue", "mesa", "csdna", "soda"]);
  for (const fixture of madeRoomFixtures) {
    const site = madeSites.find((s) => s.id === fixture.id);
    const geometry = fixture.id === "aether"
      ? aether.getObjectByName("Aether_CeilingLights").geometry
      : buildMadeGallery(site).light;
    const positions = geometry.attributes.position;
    const box = new Box3();
    for (let i = 0; i < positions.count; i++) {
      const point = new Vector3().fromBufferAttribute(positions, i);
      // Aether has three strips; verify the actual central strip only.
      if (fixture.id === "aether" && Math.abs(point.x) > .03) continue;
      box.expandByPoint(v(madeSitePoint(site, point.toArray())));
    }
    assert.ok(box.getCenter(new Vector3()).distanceTo(v(fixture.emitter)) < .003, `${fixture.id} emitter follows the mesh`);
    assert.ok(v(fixture.bulb).distanceTo(box.clampPoint(v(fixture.bulb), new Vector3())) < .05);
    assert.ok(fixture.bulb[1] < box.min.y, `${fixture.id} point must sit below the fixture`);
  }
});

test("room sources sit below the exported ceiling instead of inside a slab", () => {
  const material = new MeshBasicMaterial({ side: DoubleSide });
  for (const fixture of madeRoomFixtures) {
    const site = madeSites.find((s) => s.id === fixture.id);
    const architecture = [];
    const root = fixture.id === "aether" ? aether : campus;
    root.traverse((mesh) => {
      if (!mesh.isMesh || !(fixture.id === "aether" ? mesh.name === "Aether_Architecture"
        : mesh.name.toLowerCase() === `${fixture.id}_architecture`)) return;
      const copy = new Mesh(mesh.geometry, material);
      copy.matrixAutoUpdate = false;
      copy.matrix.copy(mesh.matrixWorld);
      if (fixture.id === "aether") {
        copy.matrix.makeRotationY(site.yaw);
        copy.matrix.setPosition(...site.center);
      }
      copy.updateMatrixWorld(true);
      architecture.push(copy);
    });
    assert.ok(architecture.length > 0, `${fixture.id}: decoded architecture`);
    const ray = new Raycaster(v(fixture.bulb), new Vector3(0, 1, 0), 0, 12);
    const ceiling = ray.intersectObjects(architecture, false)[0];
    assert.ok(ceiling && ceiling.distance > .045 && ceiling.distance < site.size[1],
      `${fixture.id}: point below actual slab, distance=${ceiling?.distance}`);
  }
  material.dispose();
});

test("street points coincide with decoded warm bulb vertices, including relocated southwest lamp", () => {
  assert.equal(madeStreetFixtures.length, 15);
  for (const fixture of madeStreetFixtures) {
    const mesh = campus.getObjectByName(fixture.name);
    assert.ok(mesh?.isMesh);
    const p = mesh.geometry.attributes.position, c = mesh.geometry.attributes.color;
    const bulb = new Box3();
    for (let i = 0; i < p.count; i++) {
      if (c.getX(i) >= .65 && c.getY(i) >= .55 && c.getX(i) - c.getZ(i) >= .18)
        bulb.expandByPoint(new Vector3().fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld));
    }
    assert.ok(!bulb.isEmpty());
    if (fixture.name === pierBollard.name) {
      const hit = new Raycaster(v(fixture.bulb), new Vector3(0,1,0), 0, .04).intersectObject(mesh)[0];
      assert.ok(hit?.point.distanceTo(v(fixture.emitter)) < .001);
      assert.ok(c.getX(hit.face.a) > .65 && c.getY(hit.face.a) > .55, "the practical sits under the real opal");
    } else {
      assert.ok(bulb.getCenter(new Vector3()).distanceTo(v(fixture.bulb)) < .003, fixture.name);
    }
  }
  assert.deepEqual(madeStreetFixtures[2].bulb.slice(0, 1), [-17]);
  assert.equal(madeStreetFixtures[2].bulb[2], 16.4);
});

test("the shielded pier fitting keeps its mounting, downward lens and clear arrival at both levels", async () => {
  const {scene:far} = await shippedModel(foundryPanorama.split("?")[0]);
  const arrival = hallViews["calibration-hall"];
  for (const scene of [campus,far]) {
    const mesh = scene.getObjectByName(pierBollard.name);
    const lamps = scene.getObjectsByProperty("isMesh",true)
      .filter(o => /Made_(?:CampusLamp|PromenadeLamp|PierTurnBollard)/.test(o.name));
    const box = new Box3().setFromObject(mesh,true);
    assert.ok(box.getSize(new Vector3()).distanceTo(v([.3,.961,.3])) < .002);
    const oldHead = new Raycaster(v([pierBollard.x,7,pierBollard.z]),v([0,-1,0]),0,7-box.max.y-.003);
    assert.equal(oldHead.intersectObjects(lamps,false).length,0,"no tall predecessor in either lamp batch");
    for (const dx of [-.108,.108]) for (const dz of [-.108,.108]) {
      const footing = new Raycaster(v([pierBollard.x+dx,madeStage.level+.15,pierBollard.z+dz]),v([0,-1,0]),0,.18)
        .intersectObject(scene,true).find(hit => hit.object !== mesh);
      assert.ok(footing && footing.point.y >= box.min.y-.003 && footing.point.y <= box.min.y+.02);
    }
    const {index,attributes:{position,color}}=mesh.geometry;
    let opalFaces=0;
    for (let i=0;i<index.count;i+=3) {
      const ids=[index.getX(i),index.getX(i+1),index.getX(i+2)];
      if (!ids.every(id => color.getX(id)>.65 && color.getY(id)>.55)) continue;
      const [a,b,c]=ids.map(id => new Vector3().fromBufferAttribute(position,id).applyMatrix4(mesh.matrixWorld));
      assert.ok(b.sub(a).cross(c.sub(a)).normalize().y < -.70,"opal throws below the hood");
      opalFaces++;
    }
    assert.ok(opalFaces >= 10);
    for (const [view,aspect] of [[arrival,1.6],[arrival.portrait,.46]]) {
      const camera=new PerspectiveCamera(view.fov,aspect,.1,100);
      camera.position.set(...view.position);
      camera.lookAt(...view.target);
      camera.updateMatrixWorld();
      const projected=new Box3();
      for (let i=0;i<position.count;i++) projected.expandByPoint(new Vector3()
        .fromBufferAttribute(position,i).applyMatrix4(mesh.matrixWorld).project(camera));
      assert.ok(projected.max.x < -.32 && projected.max.y < 0, "hood stays below eye level and left of the portal");
    }
    assert.ok(box.min.z - Math.max(...hallWalk.map(p=>p[2])) > hallWalkWidth/2,
      "the whole footing clears the approach even at its turning radius");
  }
});

test("each pier fitting uses its own live light level and only the opal emits", () => {
  for (const value of [.19,1.65]) {
    const material=new MeshStandardMaterial(), level={value};
    finishPierBollard(material,level);
    const shader={uniforms:{},fragmentShader:ShaderLib.standard.fragmentShader};
    material.onBeforeCompile(shader);
    assert.equal(shader.uniforms.pierPractical,level);
    assert.match(shader.fragmentShader,/metalnessFactor \*= 1.0 - pierOpal/);
    assert.match(shader.fragmentShader,/pierOpal\*pierPractical/);
    material.dispose();
  }
});

test("fixed six-room pool covers primary exhibits with bounded warm practicals", () => {
  assert.equal(madeRoomPracticals.length, 6);
  for (let i = 0; i < madeRoomFixtures.length; i++) {
    const fixture = madeRoomFixtures[i];
    const site = madeSites.find((s) => s.id === fixture.id);
    const exhibit = v(madeSitePoint(site, [0, 1.2, -2.1]));
    assert.ok(exhibit.distanceTo(v(fixture.bulb)) < fixture.reach * .5);
    assert.ok(fixture.power >= 30 && fixture.power <= 45);
    assert.equal(madeRoomPracticals[i][0], fixture.bulb);
    assert.equal(madeRoomPracticals[i][5], "projects");
  }
});
