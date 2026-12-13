import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3, DoubleSide, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import {instrumentFloorWells,linePoint} from '../app/lib/foundry-improvements.mjs';
import { madeCampus } from '../app/lib/made-campus-data.mjs';
import { hallBridge, hallWalk, hallWalkWidth } from '../app/lib/calibration-hall.mjs';
import { shippedModel } from './helpers/authored-model.mjs';

const {scene}=await shippedModel(madeCampus.source.split('?')[0]);
const verticesPerPlant={Groundcover:132,FlowerDrifts:276,WoodyShrubs:660};
const forms=Object.keys(verticesPerPlant);
const batches=forms.map(form=>{
  const group=scene.getObjectByName(`Made_Garden${form}`);
  assert(group?.children.length>1,`Garden form should be split into independently culled batches: ${form}`);
  assert(group.children.every(child=>child.isMesh));
  return group.children;
});
const mesh=name=>{const obj=scene.getObjectByName(name);assert(obj?.isMesh,`${name} must be rendered geometry`);return obj;};
function triangles(obj){
  const p=obj.geometry.attributes.position,idx=obj.geometry.index,result=[];
  for(let i=0;i<(idx?.count??p.count);i+=3)result.push([0,1,2].map(j=>new Vector3().fromBufferAttribute(p,idx?idx.getX(i+j):i+j).applyMatrix4(obj.matrixWorld)));
  return result;
}
const soil=mesh('Made_GalleryGardenSoil'),ground=mesh('Made_CampusGroundTop'),plaza=mesh('Made_FilmPlazaPaving');
const area=tri=>Math.abs((tri[1].x-tri[0].x)*(tri[2].z-tri[0].z)-(tri[1].z-tri[0].z)*(tri[2].x-tri[0].x))/2;
const material=new MeshBasicMaterial({side:DoubleSide});
for(const obj of [soil,ground,plaza])obj.material=material;
const ray=new Raycaster();
function topAt(objects,x,z){ray.set(new Vector3(x,10,z),new Vector3(0,-1,0));ray.far=11;return ray.intersectObjects(objects,false);}
function penetration(a,b){
  for(const polygon of [a,b])for(let i=0;i<polygon.length;i++){
    const p=polygon[i],q=polygon[(i+1)%polygon.length],dx=q[0]-p[0],dz=q[1]-p[1],length=Math.hypot(dx,dz);if(length<1e-7)continue;
    const project=points=>points.map(v=>(-dz*v[0]+dx*v[1])/length),aa=project(a),bb=project(b);
    if(Math.min(Math.max(...aa),Math.max(...bb))-Math.max(Math.min(...aa),Math.min(...bb))<=.025)return false;
  }
  return true;
}

test('continuous beds replace ground rather than sitting on a duplicate surface',()=>{
  const soilTriangles=triangles(soil),bedArea=soilTriangles.reduce((a,t)=>a+area(t),0);
  assert(bedArea>1700&&bedArea<2000,`Full garden composition, measured in shipped mesh: ${bedArea}m²`);
  assert(Math.abs(bedArea-madeCampus.landscape.bedAreaMetres2)<1,'metadata describes actual exported bed area');
  // The ground mesh also contains the cast bars, sump walls and buried duct.
  // Count the horizontal yard outside its surveyed 340 × 920 mm cutout.
  const terrace=triangles(ground).filter(t=>{
    if(!t.every(p=>Math.abs(p.y-madeCampus.landscape.groundDatum)<.0016))return false;
    const center=t[0].clone().add(t[1]).add(t[2]).multiplyScalar(1/3);
    return Math.abs(center.x+42.72)>=.17 || Math.abs(center.z+28.35)>=.46;
  });
  const total=bedArea+terrace.reduce((sum,t)=>sum+area(t),0);
  const wells=Object.values(instrumentFloorWells).map(([x,z,width,depth,drop])=>({center:linePoint([x,0,z]),width,depth,drop}));
  const expected=7453.5-.34*.92-wells.reduce((sum,w)=>sum+w.width*w.depth,0);
  assert(Math.abs(total-expected)<.25,`Continuous garden and yard outside the catchpit: ${total}m², expected ${expected}`);
  let probes=0;
  for(let x=-40.137;x<40;x+=3.01)for(let z=-34.193;z<34;z+=3.13){
    const hits=topAt([soil,ground],x,z);
    assert.equal(hits.length,1,`Campus ground hole/overlap at ${x},${z}`);
    const well=wells.find(w=>Math.abs(x-w.center[0])<w.width/2 && Math.abs(z-w.center[2])<w.depth/2);
    assert(Math.abs(hits[0].point.y-madeCampus.landscape.groundDatum+(well?.drop || 0))<.005,'ground and excavated bedding meet their datums');probes++;
  }
  assert(probes>500);
});

test('film plaza has real planted side pockets and a continuous usable production floor',()=>{
  for(const x of [-15.5,15.5]){
    assert.equal(topAt([plaza],x,7).length,0,'plaza slab must actually stop at planted pocket');
    assert.equal(topAt([ground],x,7).length,0,'ordinary paved campus ground must also be removed');
    assert.equal(topAt([soil],x,7).length,1,'pocket has supported planted soil');
  }
  const plazaArea=triangles(plaza).reduce((a,t)=>a+area(t),0);
  assert(plazaArea<850&&plazaArea>800,`Plaza should be sculpted below old884m² slab: ${plazaArea}`);
  for(const [x,z] of [[0,6],[4,11],[6,11],[-8,7],[13,4],[0,-5],[0,16]]){
    assert(topAt([plaza],x+.037,z+.019).length>=1,`Working film stage/crew contact lost at ${x},${z}`);
  }
});

test('groundcover, flower drifts and branched shrubs have distinct human-scale geometry',()=>{
  const heights=batches.map((meshes,index)=>{
    const form=forms[index], bounds=new Box3();
    let vertices=0;
    for(const obj of meshes){
      const box=new Box3().setFromObject(obj);
      const size=box.getSize(new Vector3());
      assert(size.x<18&&size.z<18,`${obj.name} exceeds one 16 m cell plus plant overhang`);
      assert(Math.abs(box.min.y-2.21)<.025,`${obj.name} starts at soil`);
      vertices+=obj.geometry.index?.count??obj.geometry.attributes.position.count;
      bounds.union(box);
    }
    assert.equal(vertices,madeCampus.landscape.forms[form]*verticesPerPlant[form],`${form} partition preserves every plant triangle`);
    return bounds.max.y-2.2;
  });
  assert(heights[0]>.25&&heights[0]<.4,`folded low groundcover:${heights[0]}`);
  assert(heights[1]>.9&&heights[1]<1.1,`flower spikes:${heights[1]}`);
  assert(heights[2]>1.1&&heights[2]<1.45,`woody shrub branches:${heights[2]}`);
  assert.equal(scene.getObjectByName('Made_GalleryGardenLeavesFlowers').isMesh,undefined,'old repeated rosettes are not duplicated');
});

test('every rendered planted triangle clears complete paths, studio approaches, props and crew',()=>{
  const cells=new Map(),cell=4;
  function visit(poly,fn){const xs=poly.map(p=>p[0]),zs=poly.map(p=>p[1]);for(let x=Math.floor(Math.min(...xs)/cell);x<=Math.floor(Math.max(...xs)/cell);x++)for(let z=Math.floor(Math.min(...zs)/cell);z<=Math.floor(Math.max(...zs)/cell);z++)fn(`${x},${z}`);}
  for(const polygon of madeCampus.landscape.reservations)visit(polygon,key=>{if(!cells.has(key))cells.set(key,[]);cells.get(key).push(polygon);});
  let count=0;
  for(const obj of [soil,mesh('Made_ReceivingQuayGarden'),...batches.flat()])for(const tri of triangles(obj)){
    const poly=tri.map(p=>[p.x,p.z]),candidates=new Set();visit(poly,key=>(cells.get(key)??[]).forEach(p=>candidates.add(p)));
    for(const reserved of candidates)assert.equal(penetration(poly,reserved),false,`${obj.name}: actual foliage/soil intrudes reserved footprint ${JSON.stringify(poly)}`);
    count++;
  }
  assert(count>120000,'test must inspect whole exported planting, not sample centres');
});

test('the entire edged receiving garden clears the calibration bridge and its approach',()=>{
  const {west,east,north,south}=hallBridge;
  const reserved=[[[west,north],[east,north],[east,south],[west,south]]];
  for(let i=1;i<hallWalk.length;i++){
    const [a,b]=hallWalk.slice(i-1,i+1);
    const dx=b[0]-a[0],dz=b[2]-a[2],half=hallWalkWidth/(2*Math.hypot(dx,dz));
    reserved.push([[a[0]-dz*half,a[2]+dx*half],[b[0]-dz*half,b[2]+dx*half],
      [b[0]+dz*half,b[2]-dx*half],[a[0]+dz*half,a[2]-dx*half]]);
  }
  for(const tri of triangles(mesh('Made_ReceivingQuayGarden'))){
    const footprint=tri.map(p=>[p.x,p.z]);
    for(const p of reserved)assert.equal(penetration(footprint,p),false);
  }
});

test('plaza facets stay at stone scale with restrained warm colour variation',()=>{
  const surfaces=triangles(plaza).filter(t=>area(t)>.0001);
  const longest=surfaces.map(t=>Math.max(t[0].distanceTo(t[1]),t[1].distanceTo(t[2]),t[2].distanceTo(t[0]))).sort((a,b)=>a-b);
  assert(longest.at(-1)<1.15,`No oversized edge fans: maximum stone diagonal ${longest.at(-1)}m`);
  assert(longest[Math.floor(longest.length*.95)]<1.05,'95% of surface triangles fit a one-metre stone diagonal');
  const color=plaza.geometry.attributes.color;
  for(const component of ['getX','getY','getZ']){
    const values=Array.from({length:color.count},(_,i)=>color[component](i));
    assert(Math.max(...values)-Math.min(...values)<.015,'Limestone variations must not read as a high-contrast patchwork');
  }
});
