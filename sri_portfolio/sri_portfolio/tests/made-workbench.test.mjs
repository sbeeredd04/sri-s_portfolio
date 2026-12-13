import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3, Euler, Group, Mesh, MeshBasicMaterial, DoubleSide, PerspectiveCamera, Quaternion, Raycaster, Spherical, Triangle, Vector3 } from 'three';
import { shippedModel } from './helpers/authored-model.mjs';
import { madeCampus } from '../app/lib/made-campus-data.mjs';
import { madeStop } from '../app/lib/made-campus-views.mjs';
import { madeWorkbench, buildMadeWorkbench, workbenchOrbitLimits } from '../app/lib/made-workbench.mjs';

const { scene } = await shippedModel(madeCampus.source.split('?')[0]);
const material = new MeshBasicMaterial({ side: DoubleSide });
const architecture = new Group();
// Include the full exported campus: eaves, piers, rails and nearby buildings
// must participate in clearance, not just the convenient table bounding box.
scene.traverse(node => {
  if (!node.isMesh) return;
  const mesh = new Mesh(node.geometry, material);
  mesh.name = node.name;
  mesh.matrix.copy(node.matrixWorld);
  mesh.matrixAutoUpdate = false;
  architecture.add(mesh);
});
architecture.updateMatrixWorld(true);
const props = buildMadeWorkbench();
const room = new Group();
room.add(architecture);
for (const [name, geometry] of Object.entries(props.geometry)) {
  const mesh = new Mesh(geometry, material); mesh.name = `workbench ${name}`; room.add(mesh);
}
for (const book of props.books) for (const part of ['binding','pages']) {
  const mesh = new Mesh(book[part],material); mesh.name = `${book.id} ${part}`; room.add(mesh);
}
room.updateMatrixWorld(true);
const triangles = [];
room.traverse(mesh => {
  if (!mesh.isMesh) return;
  const p = mesh.geometry.attributes.position, indices = mesh.geometry.index;
  for (let i = 0; i < (indices?.count ?? p.count); i += 3) {
    const points = [0,1,2].map(j => new Vector3().fromBufferAttribute(p,indices ? indices.getX(i+j) : i+j).applyMatrix4(mesh.matrixWorld));
    triangles.push({name:mesh.name,shape:new Triangle(...points),bounds:new Box3().setFromPoints(points)});
  }
});
const point = p => new Vector3(...p);
test('all three actual notebook bindings fit portrait and desktop framing',()=>{
  for (const [view,aspect] of [[madeWorkbench.view,1440/900],[madeWorkbench.view.portrait,390/844]]) {
    const camera=new PerspectiveCamera(view.fov,aspect,.05,100);
    camera.position.copy(point(view.position));camera.lookAt(point(view.target));camera.updateMatrixWorld(true);
    for(const book of props.books) {
      const p=book.binding.attributes.position;
      for(let i=0;i<p.count;i++) {
        const screen=new Vector3().fromBufferAttribute(p,i).project(camera);
        assert.ok(Math.abs(screen.x)<.93 && Math.abs(screen.y)<.8,`${book.id} cropped at aspect ${aspect}`);
      }
    }
  }
});
function clearBox(box,label) {
  const hits = triangles.filter(t => box.intersectsBox(t.bounds) && box.intersectsTriangle(t.shape));
  assert.equal(hits.length,0,`${label} intersects ${[...new Set(hits.map(h=>h.name))]}`);
}
function visible(eye,target,label,objects=room) {
  const delta=target.clone().sub(eye);
  const hits=new Raycaster(eye,delta.clone().normalize(),.025,delta.length()-.006).intersectObject(objects,true);
  assert.equal(hits.length,0,`${label} obscured by ${[...new Set(hits.map(h=>h.object.name))]}`);
}
function rayDown(position,objects=architecture) {
  return new Raycaster(point(position),new Vector3(0,-1,0),.0001,20).intersectObject(objects,true);
}

test('workbench floor and table datums agree with the shipped house surfaces',()=>{
  for(const [x,z] of [[30,49.9],[29,48],[31,50],[27.2,47.5]]) {
    const hits=rayDown([x,madeWorkbench.floor+.15,z]);
    assert.ok(hits.length,`Missing floor ${x},${z}`);
    assert.ok(Math.abs(hits[0].point.y-madeWorkbench.floor)<.012);
  }
  const {center,size}=madeWorkbench.table;
  for(const x of [center[0]-size[0]/2+.06,center[0],center[0]+size[0]/2-.06])
    for(const z of [center[2]-size[2]/2+.06,center[2],center[2]+size[2]/2-.06]) {
      const hit=rayDown([x,madeWorkbench.tableTop+.1,z])[0];
      assert.ok(hit && Math.abs(hit.point.y-madeWorkbench.tableTop)<.012,`Table support ${x},${z}`);
    }
});

test('every notebook and its rest contact the actual table and remain within its footprint',()=>{
  const rests=new Mesh(props.geometry.walnut,material);rests.updateMatrixWorld(true);
  const {center,size}=madeWorkbench.table;
  for(const book of props.books) {
    book.binding.computeBoundingBox();
    const box=book.binding.boundingBox;
    assert.ok(box.min.x>center[0]-size[0]/2 && box.max.x<center[0]+size[0]/2);
    assert.ok(box.min.z>center[2]-size[2]/2 && box.max.z<center[2]+size[2]/2);
    assert.ok(box.min.y>=madeWorkbench.tableTop && box.min.y<madeWorkbench.tableTop+.035);
    const p=book.binding.attributes.position;
    let feet=0;
    for(let i=0;i<p.count;i++) {
      const v=new Vector3().fromBufferAttribute(p,i);
      if(v.y>box.min.y+.001)continue;
      const hits=new Raycaster(v.clone().add(new Vector3(0,.004,0)),new Vector3(0,-1,0),0,.018).intersectObject(rests,true);
      assert.ok(hits.length,`${book.id} binding floats beyond its walnut rest`);feet++;
    }
    assert.ok(feet>0);
  }
  const p=props.geometry.walnut.attributes.position;
  for(let i=0;i<p.count;i++) {
    const v=new Vector3().fromBufferAttribute(p,i);
    if(v.y>madeWorkbench.tableTop+.001)continue;
    const hit=rayDown([v.x,madeWorkbench.tableTop+.04,v.z])[0];
    assert.ok(hit && Math.abs(hit.point.y-madeWorkbench.tableTop)<.012,'Walnut rest overhangs table support');
  }
});

test('warm lamps attach to real beams and their light origins lie inside the luminous lenses',()=>{
  const lens=new Mesh(props.geometry.glow,material);lens.updateMatrixWorld(true);
  for(const {mount,bulb} of madeWorkbench.lamps) {
    const up=new Raycaster(point(mount).add(new Vector3(0,-.08,0)),new Vector3(0,1,0),0,.12).intersectObject(architecture,true);
    assert.ok(up.length && Math.abs(up[0].point.y-mount[1])<.012,'Lamp mount is not touching its actual eave beam');
    const hit=new Raycaster(point(bulb),new Vector3(0,-1,0),0,.02).intersectObject(lens,true);
    assert.ok(hit.length && hit[0].distance<.012,'Light origin is detached from luminous lens');
  }
});

test('desktop, phone and all orbit extremes clear the room and every notebook cover',()=>{
  assert.deepEqual(madeStop('workbench'),madeWorkbench.view,'The actual selected stop must use the certified interior views');
  for(const view of [madeWorkbench.view,madeWorkbench.view.portrait]) {
    const target=point(view.target);
    const eyes=[point(view.position)];
    const bounds=workbenchOrbitLimits(3.6,target.y);
    for(const distance of [bounds.minDistance,3.7,bounds.maxDistance]) {
      const limit=workbenchOrbitLimits(distance,target.y);
      for(const polar of [limit.minPolar,(limit.minPolar+limit.maxPolar)/2,limit.maxPolar])
        for(const azimuth of [limit.minAzimuth,0,limit.maxAzimuth])
          eyes.push(new Vector3().setFromSpherical(new Spherical(distance,polar,azimuth)).add(target));
    }
    for(const eye of eyes) {
      clearBox(new Box3(eye.clone().addScalar(-.2),eye.clone().addScalar(.2)),'Workbench camera');
      // The focus deliberately falls on the middle notebook: its cover is the
      // subject, not an occluder. Architecture must still clear that focus;
      // every printed cover sample below checks all props and other books.
      visible(eye,target,'Workbench focus',architecture);
      for(const book of props.books) {
        const rotation=new Quaternion().setFromEuler(new Euler(...book.rotation));
        for(const x of [-.12,0,.12]) for(const y of [-.17,0,.17]) {
          const surface=new Vector3(x,y,0).applyQuaternion(rotation).add(point(book.coverPosition));
          visible(eye,surface,`${book.id} cover`);
        }
      }
    }
  }
});

test('the north entrance has a supported full-width route around the actual table to the reading side',()=>{
  // Actual approach is from the north. A straight center line would cross the
  // worktable; use the west aisle and inspect its complete .9m swept width.
  const route=[[30,44.15],[27.2,44.9],[27.2,48],[30,49.8]];
  for(let i=0;i<route.length-1;i++) {
    const a=route[i],b=route[i+1],length=Math.hypot(b[0]-a[0],b[1]-a[1]);
    for(let j=0;j<=Math.ceil(length/.12);j++) {
      const t=Math.min(1,j/Math.ceil(length/.12)),x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t;
      clearBox(new Box3(new Vector3(x-.45,madeWorkbench.floor+.05,z-.45),new Vector3(x+.45,madeWorkbench.floor+1.95,z+.45)),'Full-width approach');
      for(const dx of [-.45,0,.45])for(const dz of[-.45,0,.45]) {
        const hit=rayDown([x+dx,madeWorkbench.floor+.1,z+dz])[0];
        assert.ok(hit && Math.abs(hit.point.y-madeWorkbench.floor)<.18,'Approach lacks deck support');
      }
    }
  }
});
