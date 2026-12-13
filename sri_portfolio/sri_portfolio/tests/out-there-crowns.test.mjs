import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Box3, Raycaster, Triangle, Vector3 } from 'three';
import { shippedModel } from './helpers/authored-model.mjs';
import { outThereLiveSource } from '../app/lib/out-there-site.mjs';
import { outThereModelSource } from '../app/lib/out-there-p11-build.mjs';
import { outThereWalks } from '../app/lib/out-there-walk-runtime.mjs';
import { walkingRoutes, pathSample, pathHalfWidth } from '../app/lib/world-paths.mjs';
import { regions, WORLD_RADIUS } from '../app/lib/world-layout.mjs';

const retained = ['redwood2','redwood3','redwood4','pine2','pine3','pine5','pine6','pine9','pine44','pine71','pine_c16','pine_c17','pine_c29','pine_c30','pine_c33','pine_c46','pine_c47','pine_c48'];
const { scene } = await shippedModel(outThereLiveSource.split('?')[0]);
const { scene: original } = await shippedModel(outThereModelSource.split('?')[0]);
function decodeTree(root) {
  const bark=[],foliage=[],crownTriangles=[],woodyTriangles=[];
  let triangles=0,quantizationError=0;
  root.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const p=mesh.geometry.attributes.position,c=mesh.geometry.attributes.color,ix=mesh.geometry.index;
    const scale=new Vector3().setFromMatrixScale(mesh.matrixWorld).divideScalar(1.56);
    const storage=p.array ?? p.data?.array;
    const denominator=p.normalized ? (storage instanceof Int16Array?32767:storage instanceof Uint16Array?65535:storage instanceof Int8Array?127:255) : 1;
    const halfCell=storage instanceof Float32Array?1e-5:scale.length()/(2*denominator);
    quantizationError=Math.max(quantizationError,halfCell);
    assert.ok(c,'Sculpted trees retain their vertex palette');
    const at=i=>new Vector3().fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld).add(new Vector3(0,6,0)).divideScalar(1.56);
    for(let i=0;i<p.count;i++)(c.getY(i)>c.getX(i)?foliage:bark).push(at(i));
    for(let i=0;i<(ix?.count??p.count);i+=3){
      const ids=[0,1,2].map(j=>ix?ix.getX(i+j):i+j);
      const green=ids.map(i=>c.getY(i)>c.getX(i));
      assert.ok(green.every(v=>v===green[0]),'A triangle cannot mix woody roots and foliage');
      (green[0] ? crownTriangles : woodyTriangles).push(new Triangle(...ids.map(at)));
      triangles++;
    }
  });
  const metadata=typeof root.userData.crownCraft==='string'?JSON.parse(root.userData.crownCraft):root.userData.crownCraft;
  return {name:root.name,bark,foliage,crownTriangles,woodyTriangles,triangles,metadata,quantizationError};
}
const trees=[];
scene.traverse(node=>{if(/^(redwood|pine)/.test(node.name))trees.push(decodeTree(node));});

function nearIndex(points,cell=.12){
  const cells=new Map(),key=(x,y,z)=>`${x},${y},${z}`;
  for(const p of points){const k=key(...p.toArray().map(v=>Math.floor(v/cell)));if(!cells.has(k))cells.set(k,[]);cells.get(k).push(p);}
  return p=>{const [x,y,z]=p.toArray().map(v=>Math.floor(v/cell));let best=Infinity;
    for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++)for(let dz=-1;dz<=1;dz++)for(const q of cells.get(key(x+dx,y+dy,z+dz))??[])best=Math.min(best,p.distanceTo(q));
    return best;
  };
}

test('all 44 live trees receive crowns without resurrecting excluded source trees',()=>{
  assert.equal(trees.length,44);
  assert.equal(scene.getObjectByName('redwood1'),undefined,'The intentionally excluded foreground redwood must stay absent');
  assert.equal(scene.getObjectByName('redwood0'),undefined);
  assert.equal(trees.filter(t=>/_grove_/.test(t.name)).length,26);
  assert.deepEqual(trees.filter(t=>!/_grove_/.test(t.name)).map(t=>t.name).sort(),[...retained].sort());
  for(const tree of trees)assert.ok(tree.metadata,`${tree.name} has no exported crown geometry contract`);
});

test('every reserved tree has a newly constructed root flare, trunk and scaffold from its surveyed site', async()=>{
  const sites=JSON.parse(await readFile(new URL('../scripts/blender/outthere_conifer_sites.json',import.meta.url)));
  assert.equal(sites.length,44);
  const families=new Set();
  const terrain=scene.getObjectByName('terrain');
  const groundRay=new Raycaster();
  for(const tree of trees){
    const site=sites.find((s)=>s.node===tree.name), m=tree.metadata;
    assert.equal(m.construction,'field-station-conifers/v1');
    families.add(m.species);
    assert.ok(Math.hypot(m.root[0]-site.rootXZ[0],m.root[2]-site.rootXZ[1])<.001);
    assert.equal(m.canopyTop,site.top);
    assert.equal(m.radius,site.radius);
    assert.ok(m.rootTips.length>=4 && m.branches>=18);
    const nearBark=nearIndex(tree.bark);
    for(const tip of m.rootTips){
      const toe=new Vector3(...tip);
      assert.ok(nearBark(toe)<.19,tree.name+' root toe must be present in the exported surface');
      groundRay.set(new Vector3(toe.x*1.56,(toe.y+2)*1.56-6,toe.z*1.56),new Vector3(0,-1,0));
      const ground=groundRay.intersectObject(terrain,true)[0];
      assert.ok(ground && Math.abs((ground.point.y+6)/1.56-toe.y-.045)<.04,
        tree.name+' buttress must descend into the decoded slope');

    }
    if(retained.includes(tree.name)){
      const old=decodeTree(original.getObjectByName(tree.name));
      const nearOld=nearIndex(old.bark);
      const distinct=tree.bark.filter(p=>nearOld(p)>.105);
      assert.ok(distinct.length>tree.bark.length*.72,tree.name+' must not recycle the original bole or branches');
    }
  }
  assert.deepEqual([...families].sort(),['coast redwood','silver fir','windswept pine']);
});

test('actual sculpted foliage respects each prior crown envelope and stays finite',()=>{
  for(const tree of trees){
    const {root,canopyBottom,canopyTop,radius}=tree.metadata;
    assert.ok(Number.isFinite(radius)&&radius>0 && canopyTop>canopyBottom);
    assert.ok(tree.foliage.length>100);
    for(const p of tree.foliage){
      assert.ok(p.toArray().every(Number.isFinite));
      assert.ok(p.y>=canopyBottom-.03 && p.y<=canopyTop+.03,`${tree.name} exceeds its vertical crown envelope`);
      assert.ok(Math.hypot(p.x-root[0],p.z-root[2])<=radius+.04,`${tree.name} expands beyond its cleared planting radius`);
    }
    const top=Math.max(...tree.foliage.map(v=>v.y));
    assert.ok(Math.abs(top-canopyTop)<.05,`${tree.name} loses its authored tip height`);
  }
});

test('crowns are closed volumes with varied silhouettes and a bounded geometry cost',()=>{
  const signatures=new Set();let cost=0;
  for(const tree of trees){
    const edges=new Map(),key=p=>p.toArray().map(v=>Math.round(v*1000)).join(',');
    for(const triangle of tree.crownTriangles){
      const points=[triangle.a,triangle.b,triangle.c];
      for(let i=0;i<3;i++){const a=key(points[i]),b=key(points[(i+1)%3]);assert.notEqual(a,b,'A crown triangle collapsed during export');const edge=[a,b].sort().join('|');edges.set(edge,(edges.get(edge)??0)+1);}
    }
    for(const count of edges.values())assert.equal(count,2,`${tree.name} has an open or nonmanifold crown edge`);
    assert.ok(tree.crownTriangles.length>=250 && tree.crownTriangles.length<=2150,'Crown craft stays within its per-tree geometry budget');
    cost+=tree.crownTriangles.length;
    const {root,radius,canopyBottom,canopyTop}=tree.metadata;
    const shape=tree.foliage.map(p=>[Math.round(Math.hypot(p.x-root[0],p.z-root[2])/radius*50),Math.round((p.y-canopyBottom)/(canopyTop-canopyBottom)*50)].join(':')).sort();
    signatures.add([...new Set(shape)].join('|'));
  }
  assert.ok(signatures.size>=16,'The forest must not repeat one normalized crown silhouette');
  assert.ok(cost<=82000,'Crown replacement must not grow into unbounded foliage geometry');
});

function clip(poly,outline){let result=poly;for(let i=0;i<outline.length&&result.length;i++){
  const a=outline[i],b=outline[(i+1)%outline.length],side=p=>(b[0]-a[0])*(p[2]-a[2])-(b[2]-a[2])*(p[0]-a[0]),input=result;result=[];
  for(let j=0;j<input.length;j++){const p=input[j],q=input[(j+1)%input.length],sp=side(p),sq=side(q);if(sp>=-1e-9)result.push(p);if((sp>=0)!==(sq>=0)){const t=sp/(sp-sq);result.push(p.map((v,k)=>v+(q[k]-v)*t));}}
}return result;}

test('rendered trunks, roots, limbs and crowns clear the full width and adult headroom of enabled trails and external approaches',async()=>{
  const audit=JSON.parse(await readFile(new URL('../app/lib/out-there-original-walk-profiles.json',import.meta.url)));
  const enabled=new Set(outThereWalks.map(w=>w.id));
  const routes=audit.profiles.filter(p=>enabled.has(p.id)).map(p=>({id:p.id,points:p.points.map(q=>[...q.position,q.rawPavingHalfWidth??q.halfWidth+.3])}));
  assert.equal(routes.length,enabled.size,'Every enabled internal route needs an exported profile');
  const region=regions.find(r=>r.id==='trail');
  for(const route of walkingRoutes.filter(r=>r.from==='trail'||r.to==='trail')){
    const points=[],n=Math.ceil(route.length/.2);
    for(let i=0;i<=n;i++){const t=i/n,p=pathSample(route,t,0,.115).position,x=p.x-region.offset[0],z=p.z-region.offset[2];
      if(x>=-55&&x<=75&&z>=-55&&z<=72)points.push([x,p.y-WORLD_RADIUS,z,pathHalfWidth(route,t)+.15]);}
    routes.push({id:`external ${route.id}`,points});
  }
  const cells=new Map(),size=4;
  for(const tree of trees)for(const triangle of [...tree.crownTriangles,...tree.woodyTriangles]){
    const q={name:tree.name,triangle,box:new Box3().setFromPoints([triangle.a,triangle.b,triangle.c])};
    for(let x=Math.floor(q.box.min.x/size);x<=Math.floor(q.box.max.x/size);x++)for(let z=Math.floor(q.box.min.z/size);z<=Math.floor(q.box.max.z/size);z++){
      const k=`${x},${z}`;if(!cells.has(k))cells.set(k,[]);cells.get(k).push(q);
    }
  }
  let sections=0;
  for(const {id,points} of routes)for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],dx=b[0]-a[0],dz=b[2]-a[2],length=Math.hypot(dx,dz);if(length<1e-7)continue;
    assert.ok(a[1]!==null&&b[1]!==null,'Enabled trail lacks real floor samples');
    const nx=-dz/length,nz=dx/length,half=Math.max(a[3],b[3]);
    const outline=[[a[0]+nx*half,0,a[2]+nz*half],[a[0]-nx*half,0,a[2]-nz*half],[b[0]-nx*half,0,b[2]-nz*half],[b[0]+nx*half,0,b[2]+nz*half]];
    const minX=Math.min(...outline.map(p=>p[0])),maxX=Math.max(...outline.map(p=>p[0])),minZ=Math.min(...outline.map(p=>p[2])),maxZ=Math.max(...outline.map(p=>p[2]));
    const candidates=new Set();
    for(let x=Math.floor(minX/size);x<=Math.floor(maxX/size);x++)for(let z=Math.floor(minZ/size);z<=Math.floor(maxZ/size);z++)for(const q of cells.get(`${x},${z}`)??[])candidates.add(q);
    for(const q of candidates){
      if(q.box.max.y<Math.min(a[1],b[1])+.23 || q.box.min.y>Math.max(a[1],b[1])+2.1)continue;
      const polygon=clip([q.triangle.a.toArray(),q.triangle.b.toArray(),q.triangle.c.toArray()],outline);if(!polygon.length)continue;
      const offsets=polygon.map(p=>p[1]-(a[1]+(b[1]-a[1])*((p[0]-a[0])*dx+(p[2]-a[2])*dz)/(length*length)));
      assert.ok(!(Math.max(...offsets)>.23&&Math.min(...offsets)<2.1),`${q.name} enters full-width ${id} at ${a.slice(0,3)}→${b.slice(0,3)}`);
    }
    sections++;
  }
  const expected=routes.reduce((sum,r)=>sum+r.points.slice(1).filter((p,i)=>Math.hypot(p[0]-r.points[i][0],p[2]-r.points[i][2])>=1e-7).length,0);
  assert.equal(sections,expected);assert.ok(sections>500);
});
