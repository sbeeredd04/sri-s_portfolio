import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3,Triangle,Vector3,Mesh,MeshBasicMaterial,DoubleSide,Raycaster,Matrix4,Quaternion,Euler,BoxGeometry,SphereGeometry} from 'three';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {studioSurfaces,studioDeskFrame,studioSri,apartmentOrigin,APARTMENT_YAW,summitPendantBulb,studioFloorLamp,workspaceLift} from '../app/lib/studio-layout.mjs';
import {buildStudioSofa} from '../app/lib/studio-sofa.mjs';
import {buildHomePlanter,homePlanters} from '../app/lib/home-planters.mjs';
import {authoredModel} from './helpers/authored-model.mjs';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'meshoptimizer';
import {homeCirculation as plan,homeInteriorRoutes,homeInteriorPoint,homeStairHeight} from '../app/lib/home-circulation.mjs';
import {makeWalkNetwork,walkStart,advanceWalker} from '../app/lib/walk-network.mjs';
import {worldPoint,regions} from '../app/lib/world-layout.mjs';
const {scene}=await authoredModel('home-architecture');
const root=scene.getObjectByName('Summit_Root'),inverse=root.matrixWorld.clone().invert();
const triangles=[],meshes=[];
const material=new MeshBasicMaterial({side:DoubleSide});
function geometryTriangles(geometry,matrix,name,destination){
  const p=geometry.attributes.position,index=geometry.index;
  for(let k=0;k<(index?.count||p.count);k+=3){
    const t=new Triangle(...[0,1,2].map(j=>new Vector3().fromBufferAttribute(p,index?index.getX(k+j):k+j).applyMatrix4(matrix)));
    destination.push({name,t,bounds:new Box3().setFromPoints([t.a,t.b,t.c])});
  }
}
root.traverse(m=>{
  if(!m.isMesh||/Water|Beacon/.test(m.name))return;
  const mesh=new Mesh(m.geometry,material);mesh.name=m.name;mesh.matrixAutoUpdate=false;mesh.matrixWorld.copy(m.matrixWorld);meshes.push(mesh);
  const p=m.geometry.attributes.position,index=m.geometry.index;
  for(let k=0;k<(index?.count||p.count);k+=3){
    const t=new Triangle(...[0,1,2].map(j=>new Vector3().fromBufferAttribute(p,index?index.getX(k+j):k+j).applyMatrix4(m.matrixWorld).applyMatrix4(inverse)));
    triangles.push({name:m.name,t,bounds:new Box3().setFromPoints([t.a,t.b,t.c])});
  }
});
// Workspace is mounted separately from the authored shell. Include its real
// shipped meshes and shared furniture dimensions, in the actual apartment
// transform, so a clear architectural drawing cannot hide an occupied route.
const runtimeTriangles=[];
const source=await readFile(new URL('../app/components/personal/BiomeScenes.jsx',import.meta.url),'utf8');
const workspace=source.slice(source.indexOf('export function Workspace'),source.indexOf('function TrailSign'));
assert.match(workspace,/<group position=\{\[0, workspaceLift, 0\]\}/,'update the audit when Workspace mounting changes');
const workspaceMatrix=new Matrix4().compose(
  new Vector3(...apartmentOrigin).sub(new Vector3(...plan.origin)).add(new Vector3(0,workspaceLift,0)),
  new Quaternion().setFromEuler(new Euler(0,APARTMENT_YAW,0)),new Vector3(1,1,1));
function fixtureMatrix(position,rotation=0,scale=1){
  return workspaceMatrix.clone().multiply(new Matrix4().compose(new Vector3(...position),new Quaternion().setFromEuler(new Euler(0,rotation,0)),Array.isArray(scale)?new Vector3(...scale):new Vector3(scale,scale,scale)));
}
function fixtureBox(name,{position,size}){
  geometryTriangles(new BoxGeometry(...size),fixtureMatrix(position),name,runtimeTriangles);
}
for(const name of ['rug','desk','coffeeTable','keyboard','chairSeat','chairBack'])fixtureBox(name,studioSurfaces[name]);
studioDeskFrame.forEach((box,i)=>fixtureBox(`desk frame ${i}`,box));
for(const match of workspace.matchAll(/<Box\s+position=\{(\[[\d.,\s-]+\])\}\s+size=\{(\[[\d.,\s-]+\])\}/g))
  fixtureBox('Workspace joinery',{position:JSON.parse(match[1]),size:JSON.parse(match[2])});
async function fixtureModel(src,position,rotation=0,scale=1){
  // Decode the shipped geometry; texture pixels do not affect solid clearance.
  const bytes=await readFile(new URL(`../public${src}`,import.meta.url));
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  loader.register(parser=>{
    parser.loadTextureImage=()=>Promise.resolve(null);
    return {name:'clearance-only'};
  });
  const {scene}=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
  scene.updateMatrixWorld(true);
  const lods=scene.children.filter(child=>/_LOD\d$/.test(child.name));
  const selected=lods.length?[lods.find(child=>child.name.endsWith('_LOD0'))||lods[0]]:[scene];
  for(const lod of selected){
    const matrix=fixtureMatrix(position,rotation,scale).multiply(lod.matrixWorld.clone().invert());
    lod.traverse(mesh=>{if(mesh.isMesh)geometryTriangles(mesh.geometry,matrix.clone().multiply(mesh.matrixWorld),src,runtimeTriangles);});
  }
}
for(const match of workspace.matchAll(/<Model\s+src="([^"]+)"\s+position=\{(\[[\d.,\s-]+\])\}\s+rotation=\{([\d.-]+)\}/g))
  await fixtureModel(match[1],JSON.parse(match[2]),Number(match[3]));
// Test the same generated polygon assets that the live Workspace mounts.
for(const g of Object.values(buildStudioSofa().geometries)) {
  geometryTriangles(g,workspaceMatrix,'reading sofa',runtimeTriangles);g.dispose();
}
for(const plant of homePlanters)for(const g of Object.values(buildHomePlanter(plant.kind).geometries)) {
  geometryTriangles(g,fixtureMatrix(plant.position,plant.rotation),`${plant.kind} planter`,runtimeTriangles);g.dispose();
}
const chairSource=await readFile(new URL('../app/components/personal/StudioChair.jsx',import.meta.url),'utf8');
assert.match(chairSource,/position=\{\[x, 0, z \+ 0\.01\]\}/);
assert.match(chairSource,/rotation=\{Math\.PI\}/);
assert.match(chairSource,/const scale = \[1\.15, lift, 1\.12\]/);
const chair=studioSurfaces.chairSeat;
await fixtureModel('/models/office-chair.glb',[chair.position[0],0,chair.position[2]+.01],Math.PI,[1.15,(chair.position[1]+chair.size[1]/2)/.44,1.12]);
test('the live Home task chair embeds only the original station fabric', async () => {
  const url = chairSource.match(/src="(\/models\/office-chair\.glb\?v=[a-f0-9]+)"/)?.[1];
  assert.ok(url, 'The shipped chair needs a content-versioned runtime URL');
  const [src, version] = url.split('?v=');
  const bytes = await readFile(new URL(`../public${src}`, import.meta.url));
  assert.equal(createHash('sha256').update(bytes).digest('hex').slice(0, version.length), version);
  const gltf = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)));
  assert.deepEqual(gltf.images.map(image => image.name).sort(),
    ['station-linen-arm', 'station-linen-color', 'station-linen-normal']);
  assert.ok(gltf.images.every(image => image.mimeType === 'image/webp' && !image.uri));
  const cloth = gltf.materials.filter(material => ['chair_fabric', 'chair_mesh'].includes(material.name));
  assert.equal(cloth.length, 2);
  assert.ok(cloth.every(material => material.normalTexture && material.pbrMetallicRoughness.baseColorTexture));
});

// The seated resident and floor lamp stay outside the corridor too. Use their
// full swept envelopes rather than ignore narrow stems or animated hands.
fixtureBox('seated resident',{position:[studioSri.position[0],.72,studioSri.position[2]],size:[.85,1.44,.8]});
const lampSource=await readFile(new URL('../app/components/personal/StudioLamp.jsx',import.meta.url),'utf8');
assert.match(lampSource,/position=\{studioFloorLamp.position\}/);
const lampOrigin=studioFloorLamp.position;
fixtureBox('floor lamp envelope',{position:[lampOrigin[0],lampOrigin[1]+1.5,lampOrigin[2]],size:[.74,3,.74]});
// Actual pendant sphere, including its drop below the mount (not its pivot).
assert.match(workspace, /position=\{summit \? summitPendantMount :/,
  'pendant uses the shared mount audited by geometry');
geometryTriangles(new SphereGeometry(.386,24,16),fixtureMatrix(summitPendantBulb,0,[1,.98,1]),'paper pendant',runtimeTriangles);
const ray=new Raycaster();
function support(x,y,z){
  ray.set(root.localToWorld(new Vector3(x,y+.025,z)),new Vector3(0,-1,0));ray.near=0;ray.far=.065;
  return ray.intersectObjects(meshes,false)[0];
}
function blocked(box){return triangles.find(({t,bounds})=>box.intersectsBox(bounds)&&box.intersectsTriangle(t));}
function eachPoint(route,visit){
  for(let i=1;i<route.points.length;i++){
    const a=new Vector3(...route.points[i-1]),b=new Vector3(...route.points[i]),count=Math.ceil(a.distanceTo(b)/.12);
    for(let j=0;j<=count;j++)visit(a.clone().lerp(b,j/count),i);
  }
}

test('all three floor routes have full-width support and body clearance against the entire decoded Summit, including glass',()=>{
  assert.deepEqual(root.getWorldPosition(new Vector3()).toArray(),plan.origin);
  const radius=plan.width/2;
  for(const route of homeInteriorRoutes().filter(r=>!r.stair))eachPoint(route,p=>{
    const box=new Box3(new Vector3(p.x-radius,p.y+.04,p.z-radius),new Vector3(p.x+radius,p.y+1.85,p.z+radius));
    const obstruction=blocked(box);
    assert(!obstruction,`${route.id} ${p.toArray()}: ${obstruction?.name}`);
    for(let x=-radius;x<=radius+.001;x+=radius/3)for(let z=-radius;z<=radius+.001;z+=radius/3)
      assert(support(p.x+x,p.y,p.z+z),`${route.id}: unsupported full route width at ${[p.x+x,p.y,p.z+z]}`);
  });
});

test('both shifted stair entries, treads and exits clear their full transverse width',()=>{
  const s=plan.stair,r=plan.width/2;
  for(const level of s.levels)for(let z=s.bottomZ;z<s.topZ;z+=.037){
    if(Math.abs(((z-(s.firstZ-s.depth/2))/s.run)-Math.round((z-(s.firstZ-s.depth/2))/s.run))<.024)continue; // Separate tread-edge probes cover mesh quantization; do not sample on a riser.
    const y=homeStairHeight(z,level);
    for(let dx=-r;dx<=r+.001;dx+=r/4){
      const hit=support(s.x+dx,y,z);
      assert(hit,`stair support ${[s.x+dx,y,z]}`);
      assert(Math.abs(hit.point.y-plan.origin[1]-y)<.015,'tread datum');
    }
    const obstruction=blocked(new Box3(new Vector3(s.x-r,y+.04,z-.001),new Vector3(s.x+r,y+1.85,z+.001)));
    assert(!obstruction,`stair body ${[s.x,y,z]}: ${obstruction?.name}`);
  }
});

test('full-width studio circulation clears the separately rendered furniture, plants and hanging pendant',()=>{
  const r=plan.width/2;
  for(const route of homeInteriorRoutes().filter(r=>!r.stair&&r.level===3.6))eachPoint(route,p=>{
    const box=new Box3(new Vector3(p.x-r,p.y+.04,p.z-r),new Vector3(p.x+r,p.y+1.85,p.z+r));
    const obstruction=runtimeTriangles.find(({t,bounds})=>box.intersectsBox(bounds)&&box.intersectsTriangle(t));
    assert(!obstruction,`${route.id} ${p.toArray()}: ${obstruction?.name}`);
  });
});

const network=makeWalkNetwork(true),region=regions.find(r=>r.id==='studio');
function walkTo(state,local){
  const target=worldPoint('studio',homeInteriorPoint(local));
  let biggest=0;
  for(let i=0;i<1500&&state.position.distanceTo(target)>.065;i++){
    const before=state.position.clone();
    advanceWalker(state,target.clone().sub(state.position).normalize(),1/60,network,1.55);
    biggest=Math.max(biggest,Math.abs(state.position.clone().sub(before).dot(region.normal)));
  }
  assert(state.position.distanceTo(target)<.1,`unreachable ${local}; missed ${state.position.distanceTo(target)}`);
  assert(biggest<.195,`floor teleport ${biggest}`);
}
test('a visitor walks continuously up and down both flights and reaches furnished rooms without floor teleportation',()=>{
  const state=walkStart('studio',true);
  const routes=homeInteriorRoutes(),middle=routes.find(r=>r.id==='studio-return'),stairs1=routes.find(r=>r.id==='stairs-0'),stairs2=routes.find(r=>r.id==='stairs-3.6');
  // Start at the desk floor; find ground-floor kitchen/lounge, then bedroom.
  for(const p of [...middle.points.slice(0,3)].reverse())walkTo(state,p);
  for(const p of [...stairs1.points].reverse())walkTo(state,p);
  const living=routes.find(r=>r.id==='living-spine');for(const p of living.points)walkTo(state,p);
  // Exercise the actual kitchen and lounge branches, not just the spine.
  for(const p of [...living.points].reverse().slice(0,3))walkTo(state,p);
  const kitchen=routes.find(r=>r.id==='kitchen');for(const p of kitchen.points)walkTo(state,p);
  for(const p of [...kitchen.points].reverse())walkTo(state,p);
  const lounge=routes.find(r=>r.id==='lounge');for(const p of lounge.points)walkTo(state,p);
  for(const p of [...lounge.points].reverse())walkTo(state,p);
  for(const p of living.points.slice(4))walkTo(state,p);
  for(const p of [...living.points].reverse())walkTo(state,p);
  for(const p of stairs1.points)walkTo(state,p);
  for(const p of middle.points)walkTo(state,p);
  for(const p of stairs2.points)walkTo(state,p);
  const bedroom=routes.find(r=>r.id==='bedroom-reading');for(const p of bedroom.points)walkTo(state,p);
  for(const p of [...bedroom.points].reverse())walkTo(state,p);
  for(const p of [...stairs2.points].reverse())walkTo(state,p);
  for(const p of [...middle.points].reverse())walkTo(state,p);
  for(const p of stairs1.points.slice().reverse())walkTo(state,p);
});

test('pushing against a stacked floor cannot select another level without taking its stairs',()=>{
  for(const route of homeInteriorRoutes().filter(r=>!r.stair)){
    const p=route.points.at(-1),state=walkStart('studio',true);
    state.position.copy(worldPoint('studio',homeInteriorPoint(p)));
    for(let i=0;i<120;i++){
      // Vertical wishes are removed by the floor tangent, including when the
      // projection of another storey is directly overhead.
      advanceWalker(state,region.normal.clone().multiplyScalar(i<60?1:-1),1/60,network,1.55);
      const localHeight=state.position.clone().sub(region.center).dot(region.normal)-plan.origin[1]-.007;
      assert(Math.abs(localHeight-route.level)<.015,`${route.id}: changed floor without a stair`);
    }
  }
});

test('indoor arrival looks along the library aisle with its whole camera boom inside glazing',()=>{
  const state=walkStart('studio',true),region=regions.find(r=>r.id==='studio');
  const heading=new Vector3(state.forward.dot(region.east),state.forward.dot(region.normal),state.forward.dot(region.north));
  const target=new Vector3(...plan.spawn).add(new Vector3(0,1.057,0));
  const eye=target.clone().addScaledVector(heading,-3).add(new Vector3(0,1.38,0));
  const hits=[];
  for(let i=5;i<=40;i++){
    const point=target.clone().lerp(eye,i/40);
    const body=new Box3(point.clone().addScalar(-.12),point.clone().addScalar(.12));
    for(const entry of [...triangles,...runtimeTriangles])
      if(body.intersectsBox(entry.bounds)&&body.intersectsTriangle(entry.t))hits.push(entry.name);
  }
  assert.deepEqual([...new Set(hits)],[],'initial camera corridor crosses rendered architecture, glass or furniture');
  assert(heading.x<-.99,'walking forward starts down the usable library aisle');
});
