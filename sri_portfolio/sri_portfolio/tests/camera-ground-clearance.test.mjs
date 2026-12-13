import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import CameraControlsPackage from 'camera-controls';
import { shippedModel } from './helpers/authored-model.mjs';
import { createCameraGroundIndex, isCameraGroundMesh, keepCameraAboveGround, exteriorOrbitMaxPolar, orbitGroundClearance, orbitCameraFootprint } from '../app/lib/camera-ground-clearance.mjs';
import { worldPoint, regions, safeCameraPoint, planetRadiusAt } from '../app/lib/world-layout.mjs';
import { homeSite } from '../app/lib/home-site.mjs';
import { homeDockArrival } from '../app/lib/home-waterfront.mjs';
import { madeCampus } from '../app/lib/made-campus-data.mjs';
import { madeStop } from '../app/lib/made-campus-views.mjs';
import { afterHoursCoastSource, afterHoursArrival, raisedContentPoint } from '../app/lib/authored-island-sites.mjs';
import { fieldnotesCoastSource } from '../app/lib/fieldnotes-coast-site.mjs';
import { fieldnotesArrival } from '../app/lib/fieldnotes-layout.mjs';
import { outThereLiveSource, outThereArrival } from '../app/lib/out-there-site.mjs';
import { outThereFrame } from '../app/lib/out-there-p11.mjs';

const CameraControls = CameraControlsPackage.default || CameraControlsPackage;
CameraControls.install({ THREE });
globalThis.DOMRect ||= class { constructor(x=0,y=0,width=0,height=0) { Object.assign(this,{x,y,width,height}); } };
const world = new THREE.Group();
const sources = [ ['studio',homeSite.landform,homeDockArrival], ['court',afterHoursCoastSource,afterHoursArrival],
  ['projects',madeCampus.source,madeStop('arrival')], ['future',fieldnotesCoastSource,fieldnotesArrival],
  ['trail',outThereLiveSource,outThereArrival] ];
const models = [];
for (const [id,source,shot] of sources) {
  const {scene} = await shippedModel(source.split('?')[0]);
  const group = new THREE.Group(), region = regions.find(r=>r.id===id);
  group.position.copy(region.center); group.quaternion.copy(region.rotation);
  if(id==='trail') { scene.scale.setScalar(1/outThereFrame.unitsPerMetre); scene.position.y=-outThereFrame.seaLevel/outThereFrame.unitsPerMetre; }
  group.add(scene); world.add(group); models.push({id,group,shot});
}
world.updateMatrixWorld(true);
const ground = createCameraGroundIndex(world);
const ray = new THREE.Raycaster(), down = new THREE.Vector3(0,-1,0);
const rayMeshes = [];
const material = new THREE.MeshBasicMaterial({side:THREE.DoubleSide});
world.traverse(mesh=> {
  if(!isCameraGroundMesh(mesh))return;
  const copy=new THREE.Mesh(mesh.geometry,material);copy.matrixAutoUpdate=false;copy.matrixWorld.copy(mesh.matrixWorld);
  for(let owner=mesh;owner;owner=owner.parent)if(/^(pool|tarn|plunge|creek)$/.test(owner.name))copy.userData.waveCrest=.025;
  rayMeshes.push(copy);
});
function actualHeight(x,z) {
  ray.set(new THREE.Vector3(x,1000,z),down);
  const hit=ray.intersectObjects(rayMeshes,false)[0];
  return hit ? hit.point.y+(hit.object.userData.waveCrest||0) : -Infinity;
}
function footprintClear(point,label) {
  const normal=point.clone().normalize();
  assert(point.length()>=planetRadiusAt(normal)+orbitGroundClearance-1e-6,`${label} below curved sea`);
  for(let i=-1;i<8;i++) {
    const dx=i<0?0:orbitCameraFootprint*Math.cos(i*Math.PI/4),dz=i<0?0:orbitCameraFootprint*Math.sin(i*Math.PI/4);
    assert(point.y>=actualHeight(point.x+dx,point.z+dz)+orbitGroundClearance-1e-5,`${label} near-camera footprint intersects shipped ground`);
  }
}
function rig(id,shot,phone) {
  const view=phone?shot.portrait:shot;
  const camera=new THREE.PerspectiveCamera(view.fov,phone?390/844:1440/900,.22,2400);
  const controls=new CameraControls(camera);
  controls.setLookAt(...worldPoint(id,raisedContentPoint(id,view.position)),...worldPoint(id,raisedContentPoint(id,view.target)),false);
  controls.update(0);
  return {camera,controls};
}

test('all five shipped ground models are indexed in their actual world/metre transforms',()=> {
  for(const {id,group} of models) {
    let samples=0;
    group.traverse(mesh=> {
      if(!isCameraGroundMesh(mesh)) return;
      const p=mesh.geometry.attributes.position, ix=mesh.geometry.index, count=ix?.count??p.count;
      for(let i=0;i<count;i+=Math.max(3,Math.floor(count/30/3)*3)) {
        if(i+2>=count)break;
        const triangle=[0,1,2].map(j=>new THREE.Vector3().fromBufferAttribute(p,ix?ix.getX(i+j):i+j).applyMatrix4(mesh.matrixWorld));
        if(Math.abs(new THREE.Triangle(...triangle).getNormal(new THREE.Vector3()).y)<.2)continue;
        const at=triangle.reduce((sum,v)=>sum.add(v),new THREE.Vector3()).multiplyScalar(1/3);
        const actual=actualHeight(at.x,at.z);
        assert(Number.isFinite(actual),`${id} actual triangle has ray support`);
        assert(Math.abs(ground.heightAt(at.x,at.z)-actual)<.0001,`${id} indexed height differs from actual rendered ray`);
        samples++;
      }
    });
    assert(samples>10,`${id} has substantial real ground coverage`);
  }
});

test('After-hours downward orbit reproduces old below-terrain camera and new footprint clears it',()=> {
  // Preserve the failing drag from the former cinema aisle even as the landing moves.
  const aisle={position:[14.05,1.72,49.69],target:[7.30,4.25,39.6],fov:74};
  const {camera,controls}=rig('court',aisle,false);
  controls.dollyTo(18,false);controls.rotateTo(0,2.3,false);controls.update(0);
  const old=safeCameraPoint(camera.position.clone());
  assert(old.y<actualHeight(old.x,old.z),'old globe-only safety genuinely sits underneath the shipped After-hours coast');
  const fixed=keepCameraAboveGround(old.clone(),ground);
  footprintClear(fixed,'After-hours regression');
  controls.dispose();
});

test('desktop and phone orbit, zoom, and translated targets clear actual ground and sea on every island',()=> {
  for(const {id,shot} of models)for(const phone of [false,true]) {
    const {camera,controls}=rig(id,shot,phone);
    controls.maxPolarAngle=exteriorOrbitMaxPolar;
    controls.minDistance=3.2;controls.maxDistance=400;
    for(const distance of [3.2,12,40,120])for(const azimuth of [0,Math.PI/2,Math.PI,Math.PI*1.5]) {
      controls.dollyTo(distance,false);controls.rotateTo(azimuth,Math.PI-.04,false);controls.update(0);
      assert(controls.polarAngle<=exteriorOrbitMaxPolar+1e-8,'drag end remains above horizon');
      const safe=keepCameraAboveGround(camera.position.clone(),ground);
      controls.setPosition(...safe,false);controls.update(0);
      footprintClear(camera.position,`${id} ${phone?'phone':'desktop'} radius${distance}`);
    }
    // Pan is disabled in the actual UI. A translated controller target must
    // nevertheless not bypass safety (programmatic focus and future gestures).
    controls.moveTo(...worldPoint(id,[7,-8,4]),false);controls.update(0);
    const safe=keepCameraAboveGround(camera.position.clone(),ground);
    controls.setPosition(...safe,false);controls.update(0);
    footprintClear(camera.position,`${id} translated target`);
    controls.dispose();
  }
});

test('disabled pointer raycasts and progressive terrain mounting cannot bypass ground safety',()=> {
  const progressive=new THREE.Group(),index=createCameraGroundIndex(progressive);
  assert.equal(index.surfaceCount,0);
  const source=models.find(m=>m.id==='future').group;
  const copy=source.clone(true);copy.traverse(mesh=>{if(mesh.isMesh)mesh.raycast=()=>{};});
  progressive.add(copy);progressive.updateMatrixWorld(true);index.refresh();
  assert(index.surfaceCount>0);
  const eye=worldPoint('future',[0,-4,0]);
  keepCameraAboveGround(eye,index);footprintClear(eye,'mounted Fieldnotes');
  const before=index.heightAt(eye.x,eye.z);
  copy.position.y+=2;copy.updateMatrixWorld(true);index.refresh();
  assert(Math.abs(index.heightAt(eye.x,eye.z)-before-2)<1e-6,'changed mounted transforms refresh');
  progressive.remove(copy);index.refresh();assert.equal(index.surfaceCount,0);
});

test('curved ocean clearance stays valid outside the flat bay and below the equator',()=> {
  for(const direction of [[1,.9,0],[1,.55,1],[0,-1,0],[0,1,0]]) {
    const eye=new THREE.Vector3(...direction).normalize().multiplyScalar(440);
    keepCameraAboveGround(eye,ground);
    assert(eye.length()>=planetRadiusAt(eye.clone().normalize())+orbitGroundClearance-1e-7);
  }
});


test('the camera footprint clears a raised edge even when its centre is outside the mesh',()=> {
  const scene=new THREE.Group();
  const ledge=new THREE.Mesh(new THREE.PlaneGeometry(1,2),material);
  ledge.name='AfterHours_ContinuousCoast';ledge.rotation.x=-Math.PI/2;
  ledge.position.set(.8,454,0);scene.add(ledge);scene.updateMatrixWorld(true);
  const index=createCameraGroundIndex(scene),eye=new THREE.Vector3(.2,451.3,0);
  assert.equal(index.heightAt(eye.x,eye.z),-Infinity,'centre-only probe would miss this edge');
  keepCameraAboveGround(eye,index);
  assert(eye.y>=454+orbitGroundClearance,'near clip footprint is lifted above the edge');
});

test('damped drag and wheel endpoints remain safe throughout controller interpolation',()=> {
  const {camera,controls}=rig('court',afterHoursArrival,true);
  controls.maxPolarAngle=exteriorOrbitMaxPolar;
  controls.minDistance=3.2;controls.maxDistance=400;
  controls.rotateTo(Math.PI*.75,Math.PI-.04,true);controls.dollyTo(3.2,true);
  for(let frame=0;frame<80;frame++) {
    controls.update(1/60);
    const safe=keepCameraAboveGround(camera.position.clone(),ground);
    if(safe.distanceToSquared(camera.position)>1e-10){controls.setPosition(...safe,false);controls.update(0);}
    footprintClear(camera.position,`damped drag/wheel frame ${frame}`);
  }
  controls.dispose();
});


test('inland lake triangles protect the camera above water rather than only the lakebed',()=> {
  const pool=models.find(model=>model.id==='trail').group.getObjectByName('pool');
  assert(pool,'shipped lake surface exists');
  let checked=0;
  pool.traverse(mesh=> {
    if(!mesh.isMesh)return;
    const p=mesh.geometry.attributes.position,index=mesh.geometry.index;
    for(let i=0;i<(index?.count??p.count);i+=3) {
      const vertices=[0,1,2].map(j=>new THREE.Vector3().fromBufferAttribute(p,index?index.getX(i+j):i+j).applyMatrix4(mesh.matrixWorld));
      const normal=new THREE.Triangle(...vertices).getNormal(new THREE.Vector3());
      if(Math.abs(normal.y)<.95)continue;
      const at=vertices.reduce((sum,v)=>sum.add(v),new THREE.Vector3()).multiplyScalar(1/3);
      const eye=at.clone();eye.y-=2;
      keepCameraAboveGround(eye,ground);
      assert(eye.y>=at.y+.021+orbitGroundClearance,'camera clears actual lake plus strongest authored shader crest');
      checked++;if(checked>=20)break;
    }
  });
  assert(checked>0,'actual level water triangles exercised');
});
