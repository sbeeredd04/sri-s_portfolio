import test from 'node:test';
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import { Box3, Color, Group, Raycaster, Triangle, Vector3 } from 'three';
import { homeSite } from '../app/lib/home-site.mjs';
import { batchHomeOaks } from '../app/lib/home-oak-batches.mjs';
import { authoredModel } from './helpers/authored-model.mjs';

import { prepareIslandDistanceVariants, selectIslandDistanceVariants } from "../app/lib/island-distance-variants.mjs";
import { outThereArrival } from "../app/lib/out-there-site.mjs";
import { worldPoint } from "../app/lib/world-layout.mjs";

const {scene}=await authoredModel('home-landform');
const terrain=scene.getObjectByName('Home_ContinuousHill');
const plants=homeSite.landscape.forms.map(name=>{const mesh=scene.getObjectByName(name);assert(mesh?.isMesh);return mesh;});
function triangles(mesh){const p=mesh.geometry.attributes.position,idx=mesh.geometry.index,out=[];for(let i=0;i<(idx?.count??p.count);i+=3)out.push([0,1,2].map(j=>new Vector3().fromBufferAttribute(p,idx?idx.getX(i+j):i+j).applyMatrix4(mesh.matrixWorld)));return out;}
const ray=new Raycaster();
test('Home oak batches preserve decoded canopy and trunk positions', () => {
  const original = [];
  scene.traverse((mesh) => {
    if (/^Home_LiveOak_\d{2}$/.test(mesh.name)) original.push(mesh);
  });
  const clone = scene.clone(true);
  const geometries = batchHomeOaks(clone);
  clone.updateMatrixWorld(true);
  const batches = clone.children.filter((mesh) => mesh.name.startsWith('Home_OakGrove_'));
  assert.equal(batches.length, 4);
  assert.equal(geometries.reduce((count, geometry) => count + geometry.index.count, 0),
    original.reduce((count, mesh) => count + mesh.geometry.index.count, 0));
  for (const mesh of original) {
    const center = mesh.getWorldPosition(new Vector3());
    for (const dx of [-2, -1, 0, 1, 2]) for (const dz of [-2, -1, 0, 1, 2]) {
      const origin = center.clone().add(new Vector3(dx, 18, dz));
      const down = new Raycaster(origin, new Vector3(0, -1, 0));
      const before = down.intersectObjects(original)[0];
      const after = down.intersectObjects(batches)[0];
      assert.equal(Boolean(after), Boolean(before));
      if (before) assert.ok(after.point.distanceTo(before.point) < .002);
    }
  }
  geometries.forEach((geometry) => geometry.dispose());
});
function ground(x,z){ray.set(new Vector3(x,75,z),new Vector3(0,-1,0));return ray.intersectObject(terrain)[0]?.point.y;}
function overlaps(a,b){for(const poly of [a,b])for(let i=0;i<poly.length;i++){const p=poly[i],q=poly[(i+1)%poly.length],dx=q[0]-p[0],dz=q[1]-p[1],len=Math.hypot(dx,dz);if(len<1e-8)continue;const project=points=>points.map(v=>(-dz*v[0]+dx*v[1])/len),aa=project(a),bb=project(b);if(Math.min(Math.max(...aa),Math.max(...bb))-Math.max(Math.min(...aa),Math.min(...bb))<=.022)return false;}return true;}

test('Home plants root into the actual hillside and include distinct full-scale forms',()=>{
  let roots=0;
  const counts={};
  for(const mesh of plants){
    const p=mesh.geometry.attributes.position,vertexCells=new Map();
    const key=v=>`${Math.floor(v.x/.12)},${Math.floor(v.z/.12)}`;
    for(let i=0;i<p.count;i++){const v=new Vector3().fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld),k=key(v);if(!vertexCells.has(k))vertexCells.set(k,[]);vertexCells.get(k).push(v);}
    counts[mesh.name]=mesh.userData.plantRoots.length;
    for(const point of mesh.userData.plantRoots){
      const root=new Vector3(...point),height=ground(root.x,root.z);
      assert(height!==undefined&&Math.abs(root.y-height-.015)<.025,`${mesh.name}: root misses actual terrain ${point}`);
      // Ensure these metadata points actually describe the visible plant,
      // not decorative anchors with no geometry rooted there.
      let nearest=Infinity;for(const dx of [-.12,0,.12])for(const dz of [-.12,0,.12])for(const v of vertexCells.get(key(root.clone().add(new Vector3(dx,0,dz))))??[])nearest=Math.min(nearest,v.distanceTo(root));
      assert(nearest<.037,`${mesh.name}: declared root has no visible stem/leaf contact (${nearest})`);
      roots++;
    }
  }
  assert.equal(roots,homeSite.landscape.plants);
  assert(roots>1800,'connected hillside colonies should materially replace the sparse old scrub');
  assert(counts.Home_FlowerDrifts>350&&counts.Home_BranchedShrubs>350&&counts.Home_CoastalUnderstory>900);
});

const nearAndFar = ["Home_BranchedShrubs","Home_CoastalUnderstory"].map((name) => [
  scene.getObjectByName(name),
  scene.getObjectByName(`${name}_Distant`),
]);
test("the panoramic shrub and leaf models keep the authored silhouettes inside a 16k budget", () => {
  let total=0;
  for (const [near,far] of nearAndFar) {
    assert(far.isMesh && near.material === far.material, "LOD preserves the authored palette material");
    const nearBound=new Box3().setFromObject(near,true),farBound=new Box3().setFromObject(far,true);
    assert(nearBound.clone().expandByScalar(.65).containsBox(farBound));
    assert(farBound.clone().expandByScalar(.65).containsBox(nearBound));
    const {position,color}=far.geometry.attributes;
    const colors=new Set();
    let grounded=0, probes=0;
    for(let i=0;i<position.count;i+=17){
      const p=new Vector3().fromBufferAttribute(position,i).applyMatrix4(far.matrixWorld);
      const g=ground(p.x,p.z);
      assert(g!==undefined && p.y>g-.03);
      if(Math.abs(g-p.y)<.04)grounded++;
      probes++;
      colors.add([color.getX(i),color.getY(i),color.getZ(i)].map((x)=>x.toFixed(3)).join(","));
    }
    assert(probes>120 && grounded>probes*.15,"sampled foliage retains ground-level contact");
    assert(colors.size>=3,"the distant material retains foliage hue variation");
    total+=far.geometry.index.count/3;
  }
  assert(total>12000 && total<16000);
});

test("Home planting restores local detail at the actual coast before a district change", () => {
  const root=scene.clone(true);
  const variants=prepareIslandDistanceVariants(root,nearAndFar.map((pair)=>pair.map(({name})=>name)));
  assert.equal(variants.length,2);
  const region=new Group();
  region.position.copy(worldPoint("studio",[0,0,0]));
  region.add(root);
  for(const view of [outThereArrival,outThereArrival.portrait]) {
    selectIslandDistanceVariants(root,variants,worldPoint("trail",view.position),false,18);
    assert(variants.every(({near,far})=>!near.visible && far.visible));
  }
  // A camera just outside the measured seaward bounds is still far from
  // the island centre, but it must see and pick against full geometry.
  for(const { bounds,near,far } of variants) {
    const approach=bounds.getCenter(new Vector3());
    approach.set(approach.x,bounds.min.y+3,bounds.max.z+12);
    assert(approach.length()>30);
    selectIslandDistanceVariants(root,variants,root.localToWorld(approach),false,18);
    assert(near.visible && !far.visible);
  }
  selectIslandDistanceVariants(root,variants,worldPoint("studio",[55,75,90]),true,18);
  assert(variants.every(({near,far})=>near.visible && !far.visible));
});

test('every exported leaf and stem clears full rendered roads, doors, houses and benches',()=>{
  const reserved=[...homeSite.landscape.reservations];
  // Derive all route polygons from decoded rendered geometry. This includes
  // the 9m harbour promenade, alley ramps, every stoop and summit trail.
  for(const walk of homeSite.walks)for(const tri of triangles(scene.getObjectByName(walk.name)))reserved.push(tri.map(p=>[p.x,p.z]));
  const grid=new Map(),cell=4;
  function visit(poly,fn){const xs=poly.map(p=>p[0]),zs=poly.map(p=>p[1]);for(let x=Math.floor(Math.min(...xs)/cell);x<=Math.floor(Math.max(...xs)/cell);x++)for(let z=Math.floor(Math.min(...zs)/cell);z<=Math.floor(Math.max(...zs)/cell);z++)fn(`${x},${z}`);}
  for(const poly of reserved)visit(poly,key=>{if(!grid.has(key))grid.set(key,[]);grid.get(key).push(poly);});
  let checked=0;
  for(const mesh of [...plants,...nearAndFar.map(([,far])=>far)])for(const tri of triangles(mesh)){
    const footprint=tri.map(v=>[v.x,v.z]),candidates=new Set();visit(footprint,key=>(grid.get(key)??[]).forEach(p=>candidates.add(p)));
    for(const polygon of candidates)assert(!overlaps(footprint,polygon),`${mesh.name}: foliage crosses a usable route/building footprint`);
    checked++;
  }
  assert(checked>140000,'audit must include the entire visible planting');
});

test('planting makes the trail and eastern hillside fuller without changing island bounds',()=>{
  const all=plants.flatMap(mesh=>mesh.userData.plantRoots);
  assert(all.filter(([x,,z])=>x>20&&x<51&&z>-27&&z<12).length>400,'eastern bald wedge needs a connected planted mass');
  const trail=homeSite.walks.find(p=>p.name==='Home_SummitTrail');
  const trailSide=all.filter(([x,,z])=>trail.points.some(([px,,pz])=>Math.hypot(x-px,z-pz)<5));
  assert(trailSide.length>130,'walking view should have foreground plant detail along the trail');
  const box=new Box3().setFromObject(scene);
  for(const [actual,expected] of [[box.min.toArray(),[-67.135994,-.900029,-67.488996]],[box.max.toArray(),[67,29.638636,71.300003]]])assert(actual.every((v,i)=>Math.abs(v-expected[i])<.01),'island footprint and height must stay stable');
});

test('plant colonies fill the central bank and remaining stair-side gardens without crop-row alignment',async()=>{
  const roots=plants.flatMap(mesh=>mesh.userData.plantRoots);
  assert(roots.filter(([x,,z])=>x>-18&&x<20&&z>-8&&z<.5).length>180,'steep central bank must not be excluded from planting');
  const {reservations}=JSON.parse(await readFile(new URL('../asset-src/stats/home-architecture.json',import.meta.url),'utf8'));
  let ordinaryPlants=0,ordinaryLots=0;
  for(const {name,boundsXZ,annexXZ,photoApron} of reservations.filter(plot=>plot.row==='front')) {
    const [left,,right]=boundsXZ;
    const plantsAtLot=roots.filter(([x,,z])=>left<x&&x<right&&z>36.08&&z<39.8);
    assert(plantsAtLot.length >= (photoApron ? 12 : annexXZ ? 16 : 27), `visible gardens at ${name} must remain planted`);
    if (!annexXZ) {ordinaryLots++;ordinaryPlants+=plantsAtLot.length;}
    if (photoApron) assert(plantsAtLot.every(([x,,z]) => Math.abs(x-photoApron.centerX)>photoApron.width/2 ||
      z<photoApron.start || z>photoApron.end), 'plants must stay outside public photo paving');
    if(annexXZ)assert(plantsAtLot.every(([x,,z])=>x<annexXZ[0]||x>annexXZ[2]||z>annexXZ[3]),
      `plants must stay clear of ${name} work bay`);
  }
  assert(ordinaryPlants >= ordinaryLots * 29, 'normal lots keep their original average garden coverage');
  // The previous regular lattice strongly concentrated positions modulo its
  //1.08m/1.04m spacing. Test both axes, independently of plant count.
  for(const [axis,period] of [[0,1.08],[2,1.04]]){
    const phase=roots.reduce((a,p)=>[a[0]+Math.cos(p[axis]/period*Math.PI*2),a[1]+Math.sin(p[axis]/period*Math.PI*2)],[0,0]);
    assert(Math.hypot(...phase)/roots.length<.07,'plant positions must not resolve into regular rows');
  }
});

test('new stair-side gardens clear actual decoded architecture, including all projecting steps',async()=>{
  const architecture=(await authoredModel('home-architecture')).scene;
  const grid=new Map(),cell=3;
  function keys(box,fn){for(let x=Math.floor(box.min.x/cell);x<=Math.floor(box.max.x/cell);x++)for(let z=Math.floor(box.min.z/cell);z<=Math.floor(box.max.z/cell);z++)fn(`${x},${z}`);}
  architecture.traverse(mesh=>{
    if(!mesh.isMesh)return;
    for(const vertices of triangles(mesh)){
      const bounds=new Box3().setFromPoints(vertices);
      if(bounds.max.z<13||bounds.min.z>40||bounds.min.y>8)continue;
      const value={triangle:new Triangle(...vertices),bounds,name:mesh.name};
      keys(bounds,key=>{if(!grid.has(key))grid.set(key,[]);grid.get(key).push(value);});
    }
  });
  let count=0;
  for(const mesh of plants)for(const vertices of triangles(mesh)){
    const box=new Box3().setFromPoints(vertices);
    if(box.max.z<13||box.min.z>40||box.min.y>8)continue;
    const candidates=new Set();keys(box,key=>(grid.get(key)??[]).forEach(t=>candidates.add(t)));
    for(const candidate of candidates)if(box.intersectsBox(candidate.bounds))assert(!box.intersectsTriangle(candidate.triangle),`${mesh.name} meets actual ${candidate.name} masonry/glazing at ${box.min.toArray()}`);
    count++;
  }
  assert(count>30000,'check the complete new low garden geometry against real architecture');
});

test('steep hillside foliage stays low instead of stretching into upright stalks',()=>{
  const mat=scene.getObjectByName('Home_SlopeLeafMats');assert(mat?.isMesh);
  const spans=triangles(mat).map(t=>Math.max(...t.map(v=>v.y))-Math.min(...t.map(v=>v.y))).sort((a,b)=>a-b);
  assert(spans[Math.floor(spans.length*.99)]<.25,'99% of terrain-following mat faces must stay below a25cm vertical span');
  assert(spans.at(-1)<1,'terrain facets must never stretch individual leaves into metre-tall stalks');
  assert(mat.userData.plantRoots.length>1000,'steep banks retain substantial low mat coverage');
});

function clipToWalk(vertices, walk){
  const side=(a,b,p)=>(b.x-a.x)*(p.z-a.z)-(b.z-a.z)*(p.x-a.x);
  const direction=Math.sign(side(...walk));
  let polygon=vertices;
  for(let i=0;i<3;i++){
    const a=walk[i],b=walk[(i+1)%3],next=[];
    for(let j=0;j<polygon.length;j++){
      const p=polygon[j],q=polygon[(j+1)%polygon.length];
      const d=side(a,b,p)*direction,e=side(a,b,q)*direction;
      if(d>=0)next.push(p);
      if((d>=0)!==(e>=0))next.push(p.clone().lerp(q,d/(d-e)));
    }
    polygon=next;
  }
  return polygon;
}

test('decoded live oaks have broad crowns, grounded trunk flares and clear walking headroom',()=>{
  const oaks=[];
  scene.traverse(mesh=>{if(mesh.isMesh&&mesh.name.startsWith('Home_LiveOak_'))oaks.push(mesh);});
  assert.equal(oaks.length,32);
  const routes=homeSite.walks.flatMap(({name})=>triangles(scene.getObjectByName(name)).map(vertices=>({
    name, vertices,
    footprint:vertices.map(({x,z})=>[x,z]),
    low:Math.min(...vertices.map(({y})=>y)),
    high:Math.max(...vertices.map(({y})=>y))+2.1,
  })));
  let centralOaks=0;
  const leafTones=['#596544','#798653','#87935e'].map(hex=>new Color(hex));
  for(const oak of oaks){
    const crown=new Box3(),whole=new Box3().setFromObject(oak,true);
    const {position,color}=oak.geometry.attributes;
    const roots=[];
    for(let i=0;i<position.count;i++){
      const point=new Vector3().fromBufferAttribute(position,i).applyMatrix4(oak.matrixWorld);
      if(leafTones.some(tone=>Math.hypot(tone.r-color.getX(i),tone.g-color.getY(i),tone.b-color.getZ(i))<.005)){
        crown.expandByPoint(point);
      }else if(point.y<whole.min.y+1.6){
        const terrain=ground(point.x,point.z);
        if(terrain!==undefined&&terrain-point.y>.05&&terrain-point.y<.10)roots.push(point);
      }
    }
    assert.ok(roots.length>=9,`${oak.name} must have a grounded, flared trunk ring`);
    const root=new Box3().setFromPoints(roots).getCenter(new Vector3());
    const size=crown.getSize(new Vector3()), height=whole.max.y-root.y;
    assert.ok(Math.max(size.x,size.z)>height*.73&&size.y>height*.36,
      `${oak.name} crown is narrow or shallow at ${size.toArray()}/${height}`);
    if(root.x>-17&&root.x<15&&root.z>-14&&root.z<-2)centralOaks++;
    for(const vertices of triangles(oak)){
      const low=Math.min(...vertices.map(({y})=>y));
      const high=Math.max(...vertices.map(({y})=>y));
      const footprint=vertices.map(({x,z})=>[x,z]);
      for(const route of routes){
        if(low>=route.high||high<=route.low)continue;
        if(!overlaps(footprint,route.footprint))continue;
        const [origin,a,b]=route.vertices;
        const normal=a.clone().sub(origin).cross(b.clone().sub(origin));
        const heights=clipToWalk(vertices,route.vertices).map(point=>
          point.clone().sub(origin).dot(normal)/normal.y);
        assert.ok(Math.min(...heights)>=2.1||Math.max(...heights)<=0,
          `${oak.name} crosses ${route.name} within standing headroom: ${heights}`);
      }
    }
  }
  assert.ok(centralOaks>=4,'substantial oaks frame the bank below Summit House');
});

test('stoop gardens combine raised evergreen structure with low flowering edges',()=>{
  const shrubs=scene.getObjectByName('Home_BranchedShrubs');
  const flowers=scene.getObjectByName('Home_FlowerDrifts');
  for(const [nearFacade,towardWalk] of [[[36.65,38.9],[38.9,39.8]],[[14.65,16.9],[16.9,17.6]]]){
    const inBand=([a,b])=>([,,z])=>z>a&&z<b;
    assert.ok(shrubs.userData.plantRoots.filter(inBand(nearFacade)).length>35);
    assert.ok(flowers.userData.plantRoots.filter(inBand(towardWalk)).length>18);
  }
});

test('eight above-water chert exposures rise from the hillside and share its single submitted surface', () => {
  const {bluffExtents,bluffExposures,bluffTriangles}=terrain.userData;
  assert.equal(bluffExposures,8);
  assert.equal(bluffExtents.length,bluffExposures*4);
  assert.ok(bluffTriangles<5000 && !Array.isArray(terrain.material));
  const down=new Raycaster(undefined,new Vector3(0,-1,0),0,80);
  for(let i=0;i<bluffExtents.length;i+=4){
    const [west,north,east,south]=bluffExtents.slice(i,i+4);
    let samples=0,peak=0;
    for(let x=west+.17;x<east;x+=.57)for(let z=north+.13;z<south;z+=.57){
      down.ray.origin.set(x,65,z);
      const hits=down.intersectObject(terrain);
      if(hits.length<2)continue;
      const top=hits[0].point.y;
      const soil=hits[hits.length-1].point.y;
      if(top-soil<.12)continue;
      assert.ok(soil>.65,'planted rock stays above the unchanged shoreline');
      assert.ok(top-soil<1.95,'the raised face remains a low natural ledge');
      samples++;
      peak=Math.max(peak,top-soil);
    }
    assert.ok(samples>=5 && peak>.39,`missing physical exposure at ${west}, ${north}`);
  }
});

test('coast oak bark, shaded pads and all six foliage sprays survive compression in one surface', async () => {
  const sharp=(await import('sharp')).default;
  const atlas=await sharp(new URL('../public/materials/home-oak-leaves.webp',import.meta.url).pathname)
    .ensureAlpha().raw().toBuffer({resolveWithObject:true});
  assert.equal(atlas.info.width,512);
  assert.equal(atlas.info.height,256);
  for(let slot=0;slot<6;slot++){
    let transparent=0,leaves=0;
    for(let y=0;y<128;y++)for(let x=0;x<128;x++){
      const px=128*(slot%3)+x,py=128*Math.floor(slot/3)+y;
      const alpha=atlas.data[(py*512+px)*4+3];
      if(alpha<90)transparent++;
      if(alpha>200)leaves++;
    }
    assert.ok(transparent>4500 && leaves>3400,'leaf outline contains both sky and solid growth');
  }
  const tip=new Vector3(),woodPoint=new Vector3();
  for(let n=0;n<32;n++){
    const oak=scene.getObjectByName('Home_LiveOak_'+String(n).padStart(2,'0'));
    const {position,uv}=oak.geometry.attributes;
    assert.equal(oak.userData.terminalTufts,9);
    assert.equal(oak.material.name,'Home_CoastOakBarkAndLeaf');
    assert.ok(oak.geometry.index.count/3<=725);
    const occupied=new Set(),wood=[],leaf=[];
    const bounds=new Box3().setFromObject(oak,true);
    for(let i=0;i<uv.count;i++){
      const x=Math.min(3,Math.floor(4*uv.getX(i))),y=Math.min(1,Math.floor(2*uv.getY(i)));
      occupied.add(x+4*y);
      const p=tip.fromBufferAttribute(position,i).applyMatrix4(oak.matrixWorld).clone();
      if(x===3 && y===1)wood.push(p);else leaf.push(p);
    }
    assert.equal(occupied.size,8,'all crown, shaded core and bark UV charts are used');
    const threshold=bounds.min.y+.60*(bounds.max.y-bounds.min.y);
    const tips=new Set();
    for(const p of wood){
      if(p.y<threshold || !leaf.some(q=>q.distanceToSquared(p)<.25**2))continue;
      tips.add(woodPoint.copy(p).multiplyScalar(5).floor().toArray().join(','));
    }
    assert.ok(tips.size>=9,`inner foliage must meet real upper limbs on ${oak.name}`);
  }
});

test("the planting beside the quay studio steps is coastal grass", async () => {
  const mesh = scene.getObjectByName("Home_FlowerDrifts");
  const {reservations} = JSON.parse(await readFile(new URL("../asset-src/stats/home-architecture.json", import.meta.url)));
  const [west,,east,stoop] = reservations.find(row => row.name === "Rowhouse_07").boundsXZ;
  const {position, color} = mesh.geometry.attributes;
  const p = new Vector3(), rgb = new Color();
  const colors = ["879a70", "405f43", "70834f"].map(hex => new Color("#" + hex));
  const counts = [0, 0, 0];
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
    if (p.x < west+.74 || p.x > east-.74 || p.z < stoop-.97 || p.z > stoop+1.28) continue;
    rgb.fromBufferAttribute(color, i);
    const tone = colors.findIndex(c => Math.hypot(c.r-rgb.r, c.g-rgb.g, c.b-rgb.b) < .009);
    assert.ok(tone >= 0, "no poppy cups or lavender cones at this entrance");
    counts[tone]++;
  }
  assert.ok(counts.every(n => n > 35), "all three blade planes are present in the planted strip");
});
