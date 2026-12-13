import test from 'node:test';
import assert from 'node:assert/strict';
import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { authoredModel } from './helpers/authored-model.mjs';
import { homeCirculation } from '../app/lib/home-circulation.mjs';

const {scene}=await authoredModel('home-architecture');
const summit=scene.getObjectByName('Summit_Root');
const floorHeight=summit.getWorldPosition(new Vector3()).y;
const meshes=[];
const material=new MeshBasicMaterial({side:DoubleSide});
summit.traverse(mesh=> {
  if(!mesh.isMesh || /Glazing|Water|Glow/.test(mesh.name))return;
  const copy=new Mesh(mesh.geometry,material);copy.name=mesh.name;
  copy.matrixAutoUpdate=false;copy.matrixWorld.copy(mesh.matrixWorld);meshes.push(copy);
});
const ray=new Raycaster();
function hits(local,direction,far,objects=meshes) {
  ray.set(summit.localToWorld(new Vector3(...local)),new Vector3(...direction));
  ray.near=0;ray.far=far;
  return ray.intersectObjects(objects,false);
}

test('both complete stair flights have rendered tread support and 2.1 m full-width headroom',()=> {
  let samples=0;
  for(const level of [0,3.6])for(let tread=0;tread<20;tread++) {
    const height=level+(tread+1)*.18;
    // A 1 m clear walking width within the 1.2 m treads, inside the rail.
    // Probe both sides and centre of every tread, at front/middle/back.
    for(const offset of [-.5,-.25,0,.25,.5])for(const along of [-.10,0,.10]) {
      const local=[4.8+offset,height+.025,homeCirculation.stair.firstZ+tread*.25+along];
      const support=hits(local,[0,-1,0],.06)[0];
      assert(support,`flight ${level/3.6+1}, tread ${tread+1}: missing full-width support`);
      assert(Math.abs(support.point.y-(floorHeight+height))<.004,'tread top matches authored rise');
      const foot=summit.worldToLocal(support.point.clone());
      const obstruction=hits([foot.x,foot.y+.015,foot.z],[0,1,0],2.1-.015)[0];
      assert(!obstruction,`flight ${level/3.6+1}, tread ${tread+1}, width ${offset}, along ${along}: ${obstruction?.object.name} blocks headroom`);
      samples++;
    }
  }
  assert.equal(samples,600);
});

test('timber finish leaves the entire shared slab aperture open on both upper floors',()=> {
  // Contract in local metres; inspect the shipping model, without build-only stats.
  const [x0,x1,z0,z1]=homeCirculation.stair.aperture;
  const finish=meshes.filter(mesh=>mesh.name==='Summit_CraftAndInteriors');
  for(const level of [3.6,7.2])for(let ix=0;ix<=14;ix++)for(let iz=0;iz<=51;iz++) {
    const x=x0+.004+(x1-x0-.008)*ix/14,z=z0+.004+(z1-z0-.008)*iz/51;
    const blocking=hits([x,level+.018,z],[0,-1,0],.016,finish).filter(hit=> {
      // A sloped stair stringer crosses this height band legitimately; test
      // the horizontal finished floor itself, using all three face vertices.
      const p=hit.object.geometry.attributes.position;
      return [hit.face.a,hit.face.b,hit.face.c].every(index=> {
        const vertex=new Vector3().fromBufferAttribute(p,index).applyMatrix4(hit.object.matrixWorld);
        return Math.abs(vertex.y-(floorHeight+level+.006))<.002;
      });
    });
    assert.equal(blocking.length,0,`floor finish covers stair slot at ${x},${level},${z}`);
  }
});

test('slot clipping preserves lower floor and upper landing support around all four sides',()=> {
  for(const level of [0,3.6,7.2]) {
    const positions=level===0?[[4.8,-5.35],[4.8,.9]]:
      [[4.8,-5.35],[4.8,.9],[3.9,-3],[5.7,-3]];
    for(const [x,z]of positions) {
      const support=hits([x,level+.025,z],[0,-1,0],.06)[0];
      assert(support,`landing remains supported at ${x},${level},${z}`);
      // Finished oak is 12 mm above the structural slab; allow mesh quantization.
      assert(support.point.y >= floorHeight+level-.003 && support.point.y <= floorHeight+level+.018);
    }
  }
});

test('upper reading chair rests on solid floor and has a clear approach toward the glazing',()=> {
  const [x,y,z]=[3.3,7.2,.2];
  const back=hits([x,y+.9,z-.5],[0,0,1],.4)[0];
  assert(back,'chair back is north of the seat, facing the south glazing');
  // Check the four actual leg locations and the complete 80 cm wide approach.
  for(const dx of [-.2,.2])for(const dz of [-.2,.2]) {
    const support=hits([x+dx,y+.004,z+dz],[0,-1,0],.025)[0];
    assert(support,'reading chair leg is supported by the floor');
  }
  for(let ix=0;ix<=8;ix++)for(let iz=0;iz<=8;iz++) {
    const px=x-.4+ix*.1,pz=z+.4+iz*.1;
    const support=hits([px,y+.035,pz],[0,-1,0],.065)[0];
    assert(support,'full chair approach stays on solid flooring');
    const local=summit.worldToLocal(support.point.clone());
    assert(!hits([local.x,local.y+.025,local.z],[0,1,0],2.075)[0],
      'chair approach clears furniture and architecture at human height');
  }
});
