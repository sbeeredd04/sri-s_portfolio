import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3, Ray, Raycaster, Triangle, Vector3 } from 'three';
import { shippedModel } from './helpers/authored-model.mjs';
import { outThereFrame, outThereNode, outThereViews } from '../app/lib/out-there-p11.mjs';
import { outThereLiveSource, outThereStop } from '../app/lib/out-there-site.mjs';
import { outThereModelSource } from '../app/lib/out-there-p11-build.mjs';
import { summitStoneGroups } from '../app/lib/out-there-spillway.mjs';

const { scene, animations } = await shippedModel(outThereLiveSource.split('?')[0]);
const { animations: originalAnimations } = await shippedModel(outThereModelSource.split('?')[0]);
const door = outThereNode('DOOR');
const floor = door[1];
const names = ['lookout_vc', 'lookout_roof', 'lookout_metal', 'lookout_glow'];
const triangles = [];
const meshes = [];
for (const name of names) {
  const root = scene.getObjectByName(name);
  assert.ok(root, `Missing shipped lookout component: ${name}`);
  root.traverse((mesh) => {
    if (!mesh.isMesh) return;
    meshes.push(mesh);
    const p = mesh.geometry.attributes.position;
    const index = mesh.geometry.index;
    const vertex = (i) => {
      const point = new Vector3().fromBufferAttribute(p, index ? index.getX(i) : i).applyMatrix4(mesh.matrixWorld);
      point.y -= outThereFrame.seaLevel;
      return point.divideScalar(outThereFrame.unitsPerMetre);
    };
    for (let i = 0; i < (index?.count ?? p.count); i += 3) {
      triangles.push({ name, shape: new Triangle(vertex(i), vertex(i + 1), vertex(i + 2)) });
    }
  });
}

function hits(origin, target) {
  const direction = target.clone().sub(origin);
  const distance = direction.length();
  const ray = new Ray(origin, direction.normalize());
  const results = [];
  for (const { name, shape } of triangles) {
    const hit = ray.intersectTriangle(shape.a, shape.b, shape.c, false, new Vector3());
    if (hit && hit.distanceTo(origin) < distance - .005) results.push({ name, point: hit });
  }
  return results;
}

// The footprint is checked against every exported landmark triangle, including
// the roof, braces, rails, lanterns and telescope, rather than only its posts.
function assertClearVolume(box, label) {
  for (const { name, shape } of triangles) {
    assert.ok(!box.intersectsTriangle(shape), `${label} intersects ${name}`);
  }
}

test('the saved interior vista clears all exported gazebo surfaces', () => {
  for (const shot of [outThereViews.lookout, outThereStop("overlook").portrait]) {
  const eye = new Vector3(...shot.position);
  const target = new Vector3(...shot.target);
  // A small eye box catches a camera touching a post or fascia even when one
  // exact center ray happens to pass through a crack.
  for (const dx of [-.06, 0, .06]) for (const dy of [-.06, 0, .06]) {
    const origin = eye.clone().add(new Vector3(dx, dy, 0));
    assert.deepEqual(hits(origin, target), [], `Saved vista clipped at eye offset ${dx},${dy}`);
  }
  }
});

test('the arrival opening and interior corridor have full body clearance', () => {
  // Three metres of the actual north opening are usable at adult head height.
  assertClearVolume(new Box3(
    new Vector3(door[0] - 1.5, floor + .08, -3.2),
    new Vector3(door[0] + 1.5, floor + 2.05, -2.1),
  ), 'North entrance');
  // The interior walking corridor has a 1.8m full width, not just a clear center.
  assertClearVolume(new Box3(
    new Vector3(door[0] - .9, floor + .08, door[2]),
    new Vector3(door[0] + .9, floor + 2.05, 1.675),
  ), 'Door-to-interior corridor');
});

test('the entire interior corridor is supported by the exported deck at the door datum', () => {
  // External STAIR_TOP -> DOOR remains separately certified by the walk profile;
  // this test intentionally begins at the real door hook, inside the new deck.
  for (let z = door[2]; z <= 1.675; z += .18) {
    for (let x = door[0] - .9; x <= door[0] + .901; x += .15) {
      const ray = new Ray(new Vector3(x, floor + .12, z), new Vector3(0, -1, 0));
      const supports = triangles.flatMap(({ name, shape }) => {
        if (name !== 'lookout_vc') return [];
        const point = ray.intersectTriangle(shape.a, shape.b, shape.c, false, new Vector3());
        return point && Math.abs(point.y - floor) < .025 ? [point] : [];
      });
      assert.ok(supports.length, `Missing deck support at ${x.toFixed(2)},${z.toFixed(2)}`);
    }
  }
});

test('the granite terrace bears on the surveyed hillside all around its downhill perimeter',()=>{
  const hillside=['terrain','rock'].map(name=>scene.getObjectByName(name));
  const coasts=new Raycaster(new Vector3(),new Vector3(0,-1,0));
  const wall=triangles.filter(t=>t.name==='lookout_vc');
  const ring=Array.from({length:8},(_,i)=>{
    const a=-Math.PI/2+Math.PI/8+i*Math.PI/4;
    return new Vector3(3.2/1.56+5.76*Math.cos(a),0,.575+4.176*Math.sin(a));
  });
  let exposed=0;
  for(let i=0;i<ring.length;i++)for(let j=0;j<9;j++){
    const p=ring[i].clone().lerp(ring[(i+1)%8],(j+.5)/9);
    coasts.ray.origin.set(p.x*outThereFrame.unitsPerMetre,90,p.z*outThereFrame.unitsPerMetre);
    const grade=(coasts.intersectObjects(hillside)[0].point.y-outThereFrame.seaLevel)/outThereFrame.unitsPerMetre;
    if(grade>floor-.45)continue;
    const ray=new Ray(new Vector3(p.x,grade-2,p.z),new Vector3(0,1,0));
    const levels=wall.flatMap(({shape})=>{
      const hit=ray.intersectTriangle(shape.a,shape.b,shape.c,false,new Vector3());
      return hit?[hit.y]:[];
    });
    assert.ok(Math.min(...levels)<grade+.08,'the bottom course meets the native hillside at '+p.toArray());
    assert.ok(levels.some(y=>Math.abs(y-(floor-.241))<.02),'top course meets the deck soffit');
    exposed++;
  }
  assert.ok(exposed>25,'audited the exposed sides of the terrace');
});

test('the granite skirt meets the cliff and keeps the walking deck and wood posts clear', () => {
  const shell=scene.getObjectByName('lookout_vc'), geometry=summitStoneGroups(shell);
  const [wood,stone]=geometry.groups;
  assert.equal(wood.count+stone.count,shell.geometry.index.count);
  const heights=[];
  const vertex=new Vector3();
  for(let i=stone.start;i<stone.start+stone.count;i++){
    vertex.fromBufferAttribute(geometry.attributes.position,geometry.index.getX(i)).applyMatrix4(shell.matrixWorld);
    heights.push((vertex.y-outThereFrame.seaLevel)/outThereFrame.unitsPerMetre);
  }
  assert.ok(Math.min(...heights)<floor-2 && Math.max(...heights)<=floor+.004);
  assert.ok(heights.some(y=>Math.abs(y-floor)<.004),'include the outside lip along the deck');
  const woodHeights=[];
  for(let i=wood.start;i<wood.start+wood.count;i++){
    vertex.fromBufferAttribute(geometry.attributes.position,geometry.index.getX(i)).applyMatrix4(shell.matrixWorld);
    woodHeights.push((vertex.y-outThereFrame.seaLevel)/outThereFrame.unitsPerMetre);
  }
  assert.ok(Math.min(...woodHeights)>=floor-.22 && Math.max(...woodHeights)>floor+2,
    'the frame and the walking surface keep the original carpentry finish');
  geometry.dispose();
});

test('the lookout is an open pavilion without the original glazed cylinder', () => {
  assert.equal(scene.getObjectByName('lookout_glass'), undefined);
  for (const mesh of meshes) {
    for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      assert.ok(!/PT_Glass/.test(material.name), 'A broad glazed lookout material was retained');
    }
  }
  // An open cross-section through the usable center catches opaque walls under
  // new names as well as glazing. Side columns/rails remain outside this view.
  for (const x of [door[0] - .5, door[0], door[0] + .5]) {
    for (const y of [floor + 1.35, floor + 1.8]) {
      assert.deepEqual(hits(new Vector3(x,y,-3.3),new Vector3(x,y,4.5)), [],
        'The pavilion should be open to the view across its center');
    }
  }
});

test('the authored wildlife and observation car use independent animation tracks', () => {
  const names = animations.map(clip => clip.name).sort();
  assert.deepEqual(names, ['Gull_lake_circuit', 'Observation_car_return',
    'gull_in_flight_port_rotation_euler', 'gull_in_flight_starboard_rotation_euler']);
  const previous = new Set(originalAnimations.map(clip => clip.name));
  for (const clip of animations) {
    assert.ok(!previous.has(clip.name));
    assert.ok(clip.duration > 1 && clip.tracks.length > 0);
  }
});
