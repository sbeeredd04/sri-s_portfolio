import test from "node:test";
import assert from "node:assert/strict";
import { Box3, DoubleSide, Mesh, PerspectiveCamera, Raycaster, Vector3 } from "three";
import { shippedModel } from "./helpers/authored-model.mjs";
import { foundryQuayWalk } from "../app/lib/foundry-quay-walk.mjs";
import { outThereBoardwalkLanding } from "../app/lib/out-there-site.mjs";
import { aetherPoint, aetherSite } from "../app/lib/made-stage.mjs";
import { shoreWalks } from "../app/lib/shore-walks.mjs";
import { worldPoint } from "../app/lib/world-layout.mjs";
import { worldPavingGeometry } from "../app/lib/world-paths.mjs";

const campus = (await shippedModel("/models/islands/made-campus.glb")).scene;
const studio = (await shippedModel("/models/islands/made-aether.glb")).scene;
studio.position.set(...aetherSite.center);
studio.rotation.y = aetherSite.yaw;
studio.updateMatrixWorld(true);
const center = worldPoint("projects", [0,0,0]);
const terminal = new Vector3(...outThereBoardwalkLanding("projects").worldPosition).sub(center);
const deck = new Mesh(worldPavingGeometry([outThereBoardwalkLanding("projects").crossing]));
deck.position.copy(center).multiplyScalar(-1);
deck.updateMatrixWorld();
deck.name = "Timber deck";
const meshes = [];
for (const root of [campus, studio, deck]) root.traverse(mesh => {
  if (!mesh.isMesh) return;
  for (const material of [].concat(mesh.material)) material.side = DoubleSide;
  meshes.push({mesh, box: new Box3().setFromObject(mesh)});
});
const down = new Vector3(0,-1,0);
const paving = /^(Timber deck|Made_(CampusGroundTop|NorthLandingJoin|OliveAllee|AlleePlazaJoin|AetherToPlaza|PlazaRing_W|FilmPlazaPaving|Platform95x80_SeawallCoping)|Aether_Approach)$/;
test("the whole 1.5m walking strip has solid support and 2.05m clear headroom from the last timber tread to the folding doors", () => {
  const points = [terminal, ...foundryQuayWalk.map(({local}) => new Vector3(...local))];
  const ray = new Raycaster();
  for (let i=1; i<points.length; i++) {
    const from = points[i-1], to = points[i], v = to.clone().sub(from);
    const normal = new Vector3(-v.z,0,v.x).normalize();
    const count = Math.ceil(v.length()/.12);
    for (let j=0; j<=count; j++) for (let k=-5; k<=5; k++) {
      const p = from.clone().lerp(to,j/count).addScaledVector(normal,k*.15);
      ray.set(p.clone().addScaledVector(down,-2.05),down);
      ray.far=2.13;
      const nearby = meshes.filter(({box}) => box.min.x<=p.x && p.x<=box.max.x && box.min.z<=p.z && p.z<=box.max.z && box.min.y<=ray.ray.origin.y && box.max.y>=p.y-.08);
      const hit = ray.intersectObjects(nearby.map(item=>item.mesh),false)[0];
      const where = [i,p.x.toFixed(2),p.z.toFixed(2),hit?.object.name,hit?.point.y].join(" ");
      assert.ok(hit && paving.test(hit.object.name),where);
      assert.ok(Math.abs(hit.point.y-p.y)<.067,where);
    }
  }
});

test("the olive allée sightline reaches the proof bench through the actual rear glass", () => {
  const {local,stop} = foundryQuayWalk.find(({stop})=>stop?.id==="quay-proof-window");
  const eye=new Vector3(...local); eye.y+=1.68;
  const target=new Vector3(...stop.look); target.y+=1.68;
  const delta=target.clone().sub(eye);
  const ray=new Raycaster(eye,delta.clone().normalize(),0,delta.length()+.45);
  const hits=[...new Set(ray.intersectObjects([campus,studio],true).map(hit=>hit.object.name))];
  assert.deepEqual(hits, ["Aether_FixedGlazing", "Aether_Interior"]);
});

test("the olive passage looks down the clear next street and breaks up the longest walking leg", () => {
  const points = foundryQuayWalk.filter(({stop}) => stop);
  assert.deepEqual(points.map(({stop}) => stop.id), [
    "quay-proof-window", "quay-olive-passage", "quay-shop-window", "quay-aether-door",
  ]);
  let distance = 0, last = terminal;
  for (const { local, stop } of foundryQuayWalk) {
    const current = new Vector3(...local);
    distance += current.distanceTo(last);
    if (stop) {
      assert.ok(distance < 27, stop.id + " leg " + distance);
      distance = 0;
    }
    last = current;
  }
  const {local,stop} = points[1];
  const eye = new Vector3(...local); eye.y += 1.68;
  const target = new Vector3(...stop.look); target.y += 1.68;
  const delta = target.clone().sub(eye);
  const ray = new Raycaster(eye, delta.clone().normalize(), 0, delta.length());
  assert.deepEqual(ray.intersectObjects([campus,studio], true).map(hit=>hit.object.name), []);
});

test("a 1.5m turning circle fits on the ramp at the closed folding door", () => {
  const {local} = foundryQuayWalk.at(-1);
  const apron = campus.getObjectByName("Aether_Approach");
  for (let i=0; i<48; i++) {
    const angle = i*Math.PI/24;
    const p = new Vector3(...local).add(new Vector3(.75*Math.cos(angle),2.05,.75*Math.sin(angle)));
    const ray = new Raycaster(p,down,0,2.12);
    const first = ray.intersectObjects([apron,studio],true)[0];
    assert.equal(first?.object.name,apron.name);
    assert.ok(Math.abs(first.distance-2.05) < .034);
  }
});

test("the visitor sees both modeled door pulls above the controls at the end of the quay", () => {
  const door = shoreWalks.projects.stops.at(-1);
  const eye = new Vector3(...door.worldPosition).sub(center);
  const aim = new Vector3(...door.worldLook).sub(center);
  eye.y += 1.68;
  aim.y += 1.68;
  for (const [width, height, fov] of [[320,720,door.portraitFov], [390,844,door.portraitFov], [1280,800,door.fov]]) {
    const camera = new PerspectiveCamera(fov, width / height, .22, 1500);
    camera.position.copy(eye);
    camera.lookAt(aim);
    camera.updateMatrixWorld();
    for (const [x, side] of [[-.12,"L"], [.12,"R"]]) {
      const point = y => new Vector3(...aetherPoint([x,y,5.355]));
      const ray = new Raycaster(eye, point(1.43).sub(eye).normalize(), 0, 1.6);
      assert.equal(ray.intersectObjects([studio,campus], true)[0]?.object.name, `Aether_Panel_${side}Inner_Frame`);
      for (const end of [1.23,1.63]) {
        const clip = point(end).project(camera);
        assert.ok(Math.abs(clip.x) < .94 && Math.abs(clip.y) < .62, `${width}px ${side} pull`);
      }
    }
  }
});
