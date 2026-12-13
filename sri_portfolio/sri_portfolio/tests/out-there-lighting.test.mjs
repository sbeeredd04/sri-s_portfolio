import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3, Color, Ray, Triangle, Vector3 } from 'three';
import { shippedModel } from './helpers/authored-model.mjs';
import { outThereLiveSource, outThereCamp } from '../app/lib/out-there-site.mjs';
import { outThereNode } from '../app/lib/out-there-p11.mjs';
import { outThereLanterns, outTherePracticals } from '../app/lib/out-there-lighting.mjs';

const { scene }=await shippedModel(outThereLiveSource.split('?')[0]);
const geometry={};
for(const name of ['lookout_vc','lookout_roof','lookout_metal','lookout_glow']){
  const root=scene.getObjectByName(name);assert.ok(root,`Missing exported ${name}`);
  const triangles=[];
  root.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const p=mesh.geometry.attributes.position,ix=mesh.geometry.index;
    const get=i=>new Vector3().fromBufferAttribute(p,ix?ix.getX(i):i).applyMatrix4(mesh.matrixWorld).add(new Vector3(0,6,0)).divideScalar(1.56);
    for(let i=0;i<(ix?.count??p.count);i+=3)triangles.push(new Triangle(get(i),get(i+1),get(i+2)));
  });
  geometry[name]=triangles;
}
const timber=[...geometry.lookout_vc,...geometry.lookout_roof];
const opaque=[...timber,...geometry.lookout_metal];
const floor=outThereNode('DOOR')[1];
const vec=p=>new Vector3(...p);
function cast(origin,direction,triangles,far=Infinity){
  const ray=new Ray(origin,direction.clone().normalize()),hits=[];
  for(const t of triangles){const p=ray.intersectTriangle(t.a,t.b,t.c,false,new Vector3());
    if(p){const distance=p.distanceTo(origin);if(distance>.0002&&distance<far)hits.push({point:p,distance});}}
  return hits.sort((a,b)=>a.distance-b.distance);
}

test('each practical lantern emits from inside an actual closed luminous housing',()=>{
  assert.equal(outThereLanterns.length,5);
  for(const lamp of outThereLanterns){
    const center=vec(lamp.bulb);
    // Interior points must encounter both opposing walls. This catches a light
    // hovering outside the visible fixture despite sharing its nominal height.
    for(const direction of [[1,0,0],[-1,0,0],[0,0,1],[0,0,-1],[0,1,0],[0,-1,0]]){
      const hits=cast(center,vec(direction),geometry.lookout_glow,.5);
      assert.ok(hits.length,`${lamp.id} has no luminous enclosure in ${direction}`);
      const expected=direction[1]?lamp.height/2:lamp.radius*.86;
      assert.ok(Math.abs(hits[0].distance-expected)<.018,`${lamp.id} bulb is outside or off-center in its housing`);
    }
  }
});

test('lantern glass is clear of opaque timber and its inward light reaches the occupied floor',()=>{
  for(const lamp of outThereLanterns){
    const center=vec(lamp.bulb);
    const glass=new Box3(center.clone().add(new Vector3(-lamp.radius*.80,-lamp.height*.47,-lamp.radius*.80)),center.clone().add(new Vector3(lamp.radius*.80,lamp.height*.47,lamp.radius*.80)));
    for(const t of timber)assert.ok(!glass.intersectsTriangle(t),`${lamp.id} glass intersects opaque timber`);
    // The former fixture was wholly inside a post. Boundary-box intersection
    // alone misses that case; a ray toward the occupied room must also be clear.
    const roomCenter=new Vector3(2.051282,lamp.bulb[1],.575);
    const direction=roomCenter.clone().sub(center);
    if(direction.length()>.1)assert.equal(cast(center,direction,timber,direction.length()).length,0,`${lamp.id} is buried in its post`);
    const floorTarget=new Vector3(2.051282,floor+.035,1.0);
    const down=floorTarget.clone().sub(center);
    // Timber must not occlude the practical's contribution to the deck. The
    // metal cap legitimately shades the lens and is tested separately below.
    assert.equal(cast(center,down,timber,down.length()-.01).length,0,`${lamp.id} cannot illuminate the occupied deck`);
  }
});

test('lantern brackets attach to real timber and join their hoods without a floating gap',()=>{
  for(const lamp of outThereLanterns){
    const mount=vec(lamp.mount),center=vec(lamp.bulb);
    const direction=lamp.id==='pendant'?new Vector3(0,1,0):center.clone().sub(mount).setY(0).normalize();
    const wood=cast(mount,direction,timber,.25);
    assert.ok(wood.length,`${lamp.id} mounting point has no real timber attachment`);
    // Probe the hood's actual upper face and the hanger above it. A 2cm gap
    // previously separated the central pendant's stem from its bronze cap.
    const roofY=center.y+lamp.height/2+.12;
    const fromAbove=new Vector3(center.x,roofY+.004,center.z);
    const below=cast(fromAbove,new Vector3(0,-1,0),geometry.lookout_metal,.08);
    assert.ok(below.length && below[0].distance<.012,`${lamp.id} has no bronze hood at its hanger joint`);
    const joint=new Vector3(center.x,roofY+.006,center.z);
    const crossSection=[[1,0,0],[-1,0,0],[0,0,1],[0,0,-1]].map(d=>cast(joint,vec(d),geometry.lookout_metal,.08));
    assert.ok(crossSection.some(hits=>hits.length&&hits[0].distance<.04),`${lamp.id} hanger floats above its hood`);
    // Check actual metal close to the mount, not just the JSON position.
    const nearMount=new Box3(mount.clone().addScalar(-.04),mount.clone().addScalar(.04));
    assert.ok(geometry.lookout_metal.some(t=>nearMount.intersectsTriangle(t)),`${lamp.id} has no physical bracket at its mount`);
  }
});

test('all lantern housings and suspended supports clear adult heads and the full entrance',()=>{
  const fixtures=[...geometry.lookout_metal,...geometry.lookout_glow];
  for(const lamp of outThereLanterns){
    const nearby=fixtures.filter(t=>[t.a,t.b,t.c].every(p=>Math.hypot(p.x-lamp.bulb[0],p.z-lamp.bulb[2])<.56));
    assert.ok(nearby.length>25,`${lamp.id} fixture geometry missing`);
    for(const t of nearby)assert.ok(Math.min(t.a.y,t.b.y,t.c.y)-floor>=2.10,`${lamp.id} hangs in adult head space`);
  }
  const door=outThereNode('DOOR');
  const approach=new Box3(new Vector3(door[0]-1.5,floor+.08,-3.2),new Vector3(door[0]+1.5,floor+2.05,-2.1));
  for(const t of opaque)assert.ok(!approach.intersectsTriangle(t),'Lighting obstructs the full north arrival opening');
});

test('runtime lights correspond to the physical fixtures within the permanent six-light budget',()=>{
  assert.equal(outTherePracticals.length,6);
  assert.equal(new Set(outTherePracticals.map(p=>p[0].join(','))).size,6,'Practical lights must not duplicate at one source');
  for(const lamp of outThereLanterns){
    const matches=outTherePracticals.filter(p=>vec(p[0]).distanceTo(vec(lamp.bulb))<.001);
    assert.equal(matches.length,1,`${lamp.id} has no matching runtime emitter`);
    const [position,color,power,reach,kind,world]=matches[0];
    assert.ok(position.every(Number.isFinite)&&Number.isFinite(power)&&Number.isFinite(reach));
    assert.ok(power>0&&power<=60&&reach>1&&reach<=20,'Practical exceeds the local lighting budget');
    assert.equal(kind,'exterior');assert.equal(world,'trail');
    const c=new Color(color);assert.ok(c.r>c.g&&c.g>c.b,'Lookout lamps should use warm light');
  }
  const camp=outTherePracticals.filter(p=>p[4]==='fire');
  assert.equal(camp.length,1);
  assert.ok(vec(camp[0][0]).distanceTo(new Vector3(outThereCamp.x,outThereCamp.y+.7,outThereCamp.z))<.001);
  assert.ok(outTherePracticals.reduce((sum,p)=>sum+p[2],0)<=100,'Total practical output exceeds the bounded six-light design');
});
