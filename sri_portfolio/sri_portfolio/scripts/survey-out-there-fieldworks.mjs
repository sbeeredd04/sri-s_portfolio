// Sample walk clearances and bearing heights against the same terrain meshes used by the renderer.
import { readFile, writeFile } from "node:fs/promises";
import { DoubleSide, Raycaster, Triangle, Vector3 } from "three";
import { acceleratedRaycast, MeshBVH } from "three-mesh-bvh";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "meshoptimizer";
import { outThereWalks } from "../app/lib/out-there-walk-runtime.mjs";
import { outThereFrame } from "../app/lib/out-there-p11.mjs";
import { outThereCamp, outThereLiveSource } from "../app/lib/out-there-site.mjs";
import { surveyLodge } from "../app/lib/out-there-survey-lodge.mjs";
import { surveyCameraSite } from "../app/lib/out-there-photo.mjs";
import { pathHalfWidth, pathPose, walkingRoutes, worldPavingGeometry } from "../app/lib/world-paths.mjs";
import { worldPoint } from "../app/lib/world-layout.mjs";

const app = new URL("../",import.meta.url);
const bytes = await readFile(new URL("public"+outThereLiveSource.split("?")[0], app));
await MeshoptDecoder.ready;
const {scene} = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),"");
scene.updateMatrixWorld(true);
const unit = outThereFrame.unitsPerMetre, sea = outThereFrame.seaLevel;
const down = new Raycaster(new Vector3(),new Vector3(0,-1,0));
down.firstHitOnly=true;
const terrain = scene.getObjectByName("terrain");
const cliff = scene.getObjectByName("rock");
const pool = scene.getObjectByName("pool");
const pathMeshes = ["trail_continuous","bridges_paths_p8","dock_boats"].map(s=>scene.getObjectByName(s)).filter(Boolean);
for(const object of [terrain,cliff,pool,...pathMeshes].filter(Boolean)){
  object.geometry.boundsTree = new MeshBVH(object.geometry);
  object.raycast = acceleratedRaycast;
  object.material.side = DoubleSide;
}
function surface(x,z,meshes) {
  down.ray.origin.set(x*unit,120,z*unit);
  const hit=down.intersectObjects(meshes,false)[0];
  return hit ? (hit.point.y-sea)/unit : -10;
}
const ground = (x,z) => surface(x,z,[terrain,cliff].filter(Boolean));
const water = (x,z) => surface(x,z,[pool]);
const origin = worldPoint("trail",[0,0,0]);
const routes = outThereWalks.flatMap(r=>r.points.map(([x,,z,w])=>({x,z,w})));
for(const r of walkingRoutes.filter(r=>r.from==="trail")) for(let t=0;t<=1;t+=.001){
  const p=pathPose(r,t).position.sub(origin);routes.push({x:p.x,z:p.z,w:pathHalfWidth(r,t)});
}
const stems = JSON.parse(await readFile(new URL("scripts/blender/outthere_conifer_sites.json",app)));
const sites=[];
const tile = 8, spatial = new Map();
for (const point of routes) {
  const key=Math.floor(point.x/tile)+","+Math.floor(point.z/tile);
  if (!spatial.has(key)) spatial.set(key,[]);
  spatial.get(key).push(point);
}
function gap(x,z) {
  let nearest=tile;
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
    const nearby=spatial.get((Math.floor(x/tile)+i)+","+(Math.floor(z/tile)+j));
    if(nearby)for(const p of nearby)nearest=Math.min(nearest,Math.sqrt((x-p.x)**2+(z-p.z)**2)-p.w);
  }
  return nearest;
}
function support(c,x,z){
  const a=c.yaw,cs=Math.cos(a),sn=Math.sin(a);
  return [c.x+x*cs+z*sn,c.z-x*sn+z*cs];
}
function surveySpring(site) {
  // The source is on the crest, the outfall enters the rendered lake polygon.
  // Survey across the whole bed so its bank edges can be buried individually.
  const bands=[-1,-.70,-.36,-.24,0,.24,.36,.70,1];
  const path=t=>[-1.15+2.15*t+.10*Math.sin(2*Math.PI*t),.97-.98*t+.10*Math.sin(1.5*Math.PI*t)];
  const stations=[];
  for(let i=0;i<=26;i++){
    const t=i*.03,[u,v]=path(t),[nu,nv]=path(t+.001);
    const length=Math.hypot(nu-u,nv-v), normal=[(v-nv)/length,(nu-u)/length];
    const radius=.22+.30*Math.sin(Math.PI*i/32)**.80;
    const bed=bands.map(k=>{
      const half=radius*(k<0?1+.13*Math.sin(12*t):.89+.10*Math.cos(16*t));
      const a=u+k*half*normal[0],b=v+k*half*normal[1],[x,z]=support(site,a,b);
      if(gap(x,z)<.60 || surface(x,z,pathMeshes)>ground(x,z)-.10)throw Error("Spring reaches trail at "+[x,z]);
      return {a,b,ground:ground(x,z)-site.base,lake:water(x,z)-site.base};
    });
    stations.push({bed});
  }
  const lakeY=stations.at(-1).bed[4].lake;
  if(lakeY+site.base<0)throw Error("Spring misses the lake");
  let previous=Infinity;
  for(const {bed} of stations){
    const channel=bed.slice(3,6);
    // Ease below the real water plane once every part of the outfall is in the lake.
    const floor=channel.every(p=>p.lake+site.base>0)?lakeY-.015:lakeY+.007;
    const stage=Math.min(previous, Math.max(floor,...channel.map(p=>p.ground+.027)));
    for(const p of bed)p.stage=stage;
    previous=stage;
  }
  return stations.map(({bed})=>bed.map(({a,b,ground,stage})=>[a,ground,b,stage]));
}
async function writeSpring(site){
  const rows=surveySpring(site);
  await writeFile(new URL("scripts/blender/outthere-spring-bed.json",app),
    JSON.stringify(rows,(key,n)=>typeof n==="number"?Number(n.toFixed(5)):n)+"\n");
  console.log("Surveyed spring cross sections",rows.length);
}
if(process.argv.includes("--spring")){
  const layout=JSON.parse(await readFile(new URL("scripts/blender/outthere-fieldwork-layout.json",app)));
  await writeSpring(layout.sites.find(s=>s.id==="seep"));
  process.exit(0);
}
function survey(site, [w,d], kind, excludeTrees=true) {
  const heights=[], wet=[], clearances=[];
  for(let i=0;i<=Math.ceil(w/.25);i++)for(let j=0;j<=Math.ceil(d/.25);j++){
    const u=w*(i/Math.ceil(w/.25)-.5),v=d*(j/Math.ceil(d/.25)-.5);
    const [x,z]=support(site,u,v);const h=ground(x,z),waterY=water(x,z);
    if(excludeTrees&&stems.some(s=>Math.hypot(x-s.rootXZ[0],z-s.rootXZ[1])<Math.max(.48,s.radius*.14)))return null;
    if(Math.abs(x-surveyLodge.position[0])<2.8&&Math.abs(z-surveyLodge.position[2])<3.7)return null;
    if(Math.hypot(x-outThereCamp.x,z-outThereCamp.z)<outThereCamp.radius+.3||Math.hypot(x-surveyCameraSite.site[0],z-surveyCameraSite.site[2])<1.9)return null;
    const g=gap(x,z);
    if(g<.16||surface(x,z,pathMeshes)>h-.10)return null;
    heights.push(h);wet.push(waterY>h+.02);clearances.push(g);
  }
  const range=Math.max(...heights)-Math.min(...heights),wetRatio=wet.filter(Boolean).length/wet.length;
  if(kind==="bank" && wetRatio>.14||kind==="water" && wetRatio<.18||range>(kind==="bank"?1.5:3.5))return null;
  return {...site,base:Math.max(...heights,kind==="water"?3.92:-10)+.04,range,wetRatio,clearance:Math.min(...clearances),width:w,depth:d};
}
function findSite(spec) {
  let best=null;
  for(let i=0;i<280;i++){
    const a=i*2.39996,r=i===0?0:Math.sqrt(i/280)*spec.radius;
    const x=spec.at[0]+r*Math.cos(a),z=spec.at[1]+r*Math.sin(a);
    const closest=routes.reduce((p,c)=>Math.hypot(c.x-x,c.z-z)<Math.hypot(p.x-x,p.z-z)?c:p);
    const yaw=spec.yaw??Math.atan2(closest.x-x,closest.z-z);
    if(gap(x,z)<Math.min(...spec.size)*.47)continue;
    if(sites.some(s=>Math.hypot(s.x-x,s.z-z)<Math.hypot(s.width,s.depth)/2+Math.hypot(...spec.size)/2+.24))continue;
    const candidate=survey({x,z,yaw},spec.size,spec.kind,spec.avoidTrees!==false);
    if(!candidate)continue;
    if(["cable","shake-lodge"].includes(spec.id)){
      // Reserve a turnout for the descending flight on this unusually steep bluff.
      let clearApron=true;
      for(let i=0;i<=12;i++)for(let j=0;j<=6;j++){
        const [u,v]=support(candidate,(i/12-.50)*spec.size[0],spec.size[1]*.5+j*.158);
        if(surface(u,v,pathMeshes)>-9.99||gap(u,v)<.16)clearApron=false;
      }
      if(!clearApron)continue;
    }
    const score=r+.5*Math.abs(candidate.clearance-(spec.kind==="water"?1.4:.5))+candidate.range*.7;
    if(!best||score<best.score)best={...candidate,score};
  }
  if(!best)throw Error("No grounded clear footprint for "+spec.id);
  const site={id:spec.id,...best};
  const footing=[];
  for (const x of [-.5,0,.5]) for(const z of [-.5,0,.5]){const p=support(site,x*site.width,z*site.depth);footing.push(Number(ground(...p).toFixed(4)))}
  site.footing=footing;sites.push(site);
}
const specs=[
 {id:"shake-lodge",at:[.9,40],size:[3.8,3.65],kind:"bank",radius:6.8},
 {id:"storm",at:[16.7,32.7],size:[3.8,3.2],kind:"bank",radius:7.5},
 {id:"blind",at:[-15.6,34.7],size:[3.3,2.65],kind:"bank",radius:7},
 {id:"gauge",at:[-7,32.7],size:[2.35,2.4],kind:"water",radius:7},
 {id:"jetty",at:[-23.25,16.15],size:[2.05,4.7],kind:"water",radius:8.0,yaw:.29},
 {id:"boardwalk",at:[-25.6,16.05],size:[1.28,4.15],kind:"water",radius:8.0,yaw:.29},
 {id:"cable",at:[-34.1,3.0],size:[3.7,3.2],kind:"bank",radius:9.5},
 {id:"warming",at:[23,29.3],size:[3.7,3.4],kind:"bank",radius:8.5},
 {id:"seep",at:[-2.2,31.5],size:[2.1,1.7],kind:"water",radius:8},
 {id:"fallen",at:[12.8,35.9],size:[.95,3.57],kind:"bank",radius:7.0,yaw:1.1},
];
for(const spec of specs)findSite(spec);
// A narrow, low gangway is oriented between the shore tread and the floating jetty.
const jetty = sites.find(s=>s.id==="jetty");
const crossing = sites.find(s=>s.id==="boardwalk");
const shore = outThereWalks.find(r=>r.id==="L3__J4").points;
const bank = shore.reduce((p,q)=>Math.hypot(q[0]-crossing.x,q[2]-crossing.z)<Math.hypot(p[0]-crossing.x,p[2]-crossing.z)?q:p);
const far = support(jetty,-jetty.width*.5,jetty.depth*.32);
const length=Math.hypot(far[0]-bank[0],far[1]-bank[2]);
const near=[bank[0]+(far[0]-bank[0])*bank[3]/length,bank[2]+(far[1]-bank[2])*bank[3]/length];
crossing.link=[near,far];
crossing.linkFloor=[bank[1]+.04,jetty.base+.27];
const treeSites=[];
for(const s of stems){
  const tree=scene.getObjectByName(s.node);
  if(!tree)continue;
  const [x,z]=s.rootXZ; const base=ground(x,z);const roots=[];
  for(let k=0;k<8;k++){
    const a=k*Math.PI/4,r=Math.min(2.35,Math.max(.35,s.radius*.29));
    roots.push(ground(x+Math.cos(a)*r,z+Math.sin(a)*r));
  }
  treeSites.push({...s,base,roots,trailDistance:gap(x,z)});
}
// Preserve the real irregular bank under each contact patch, down to 25 cm.
const floorStudies = treeSites.filter(t => ["pine_grove_12","redwood_grove_19","pine_grove_20"].includes(t.node)).map(tree => {
  const [x,z]=tree.rootXZ, size=Math.min(3.65,tree.trailDistance-.65);
  const divisions=40, bands=14, rings=[];
  for(let b=0;b<=bands;b++){
    const ring=[];
    for(let j=0;j<divisions;j++){
      const a=2*Math.PI*j/divisions;
      const edge=.88+.13*Math.sin(3*a+.8)+.07*Math.cos(7*a)+.035*Math.sin(13*a);
      const t=b/bands,r=size*t*edge;
      const px=x+r*Math.cos(a),pz=z+r*.86*Math.sin(a);
      ring.push([px,ground(px,pz)+(b===bands?-.018:.018),pz]);
    }
    rings.push(ring);
  }
  return {node:tree.node,rings};
});
// Measure each approach against the rendered tread, including its extra bank beyond the walkable profile.
for (const id of ["gauge","cable","warming","shake-lodge","storm"]){
  const site=sites.find(s=>s.id===id),width=Math.min(site.id==="cable"?.84:1.07,(site.width-.46)*.43);
  const [x,z]=support(site,-(site.width-.46)*.153,(site.depth-.48)*.5+.05);
  const near=[x,site.base+(id==="gauge"?.22:.16),z];
  const sorted=routes.filter((_,i)=>i%4===0)
    .map(p=>({point:p,dist:Math.hypot(p.x-x,p.z-z)})).sort((a,b)=>a.dist-b.dist);
  let best=null;
  // Compare both sides of the approach if the nearest trail turns at this doorway.
  for(const {point:center,dist} of sorted.filter(q=>q.dist<sorted[0].dist+5.6)){
    const dx=(center.x-x)/dist,dz=(center.z-z)/dist;
    const step=.04;
    function treadHeight(px,pz){return surface(px,pz,pathMeshes);}
    function clear(cx,cz,nx,nz){
      for(let j=-6;j<=6;j++)
        if(treadHeight(cx+nx*width*j/12,cz+nz*width*j/12)>-9.99)return false;
      return true;
    }
    let run=0;
    for(let d=0;d<dist;d+=step){if(!clear(x+dx*d,z+dz*d,-dz,dx))break;run=d;}
    if(run<.32 || run>dist-step)continue;
    run=Math.max(.20,run-.065);
    const end=[x+dx*run,ground(x+dx*run,z+dz*run)+.012,z+dz*run];
    // Match the height of the existing trail where the two treads meet.
    const track=treadHeight(x+dx*(run+.16),z+dz*(run+.16));
    if(track>0 && Math.abs(track-end[1])<.75)end[1]=track;
    const drop=near[1]-end[1];
    function pathIsClear(points) {
      for(let i=0;i<points.length-1;i++){
        const a=points[i],b=points[i+1],distance=Math.hypot(b[0]-a[0],b[2]-a[2]);
        const nx=-(b[2]-a[2])/distance,nz=(b[0]-a[0])/distance;
        for(let j=0;j<=Math.ceil(distance/.09);j++){
          const t=j/Math.ceil(distance/.09);
          const cx=a[0]+(b[0]-a[0])*t,cz=a[2]+(b[2]-a[2])*t;
          if(!clear(cx,cz,nx,nz))return false;
          for(const edge of [-.49,0,.49]){
            const ex=cx+edge*nx*width-site.x,ez=cz+edge*nz*width-site.z;
            const u=ex*Math.cos(site.yaw)-ez*Math.sin(site.yaw),w=ex*Math.sin(site.yaw)+ez*Math.cos(site.yaw);
            if(Math.abs(u)<(site.width-.46)*.5+.04 && w<(site.depth-.48)*.5+.018)return false;
          }
        }
      }
      return true;
    }
    const variations=[[near,end]];
    for(const apron of [.29,.41,.54,.71]){
      const [lx,lz]=support(site,-(site.width-.46)*.153,(site.depth-.48)*.5+apron);
      variations.push([near,[lx,near[1],lz],end]);
    }
    if(drop/run>.53){
      const wall=(site.depth-.48)*.5,door=-(site.width-.46)*.153;
      for(const sign of [-1,1])for(const span of [.9,1.3,1.65,2.03,2.38])for(const apron of [.41,.59,.75]){
        const [mx,mz]=support(site,door+span*sign,wall+apron);
        const [lx,lz]=support(site,door,wall+apron);
        const startRun=Math.hypot(mx-lx,mz-lz),toeRun=Math.hypot(end[0]-mx,end[2]-mz);
        const mid=[mx,near[1]-drop*startRun/(startRun+toeRun),mz];
        variations.push([near,[lx,near[1],lz],mid,end]);
      }
    }
    for(const path of variations){
      if(!pathIsClear(path))continue;
      const length=path.slice(1).reduce((sum,p,i)=>sum+Math.hypot(p[0]-path[i][0],p[2]-path[i][2]),0);
      const slope=Math.max(...path.slice(1).map((p,i)=>(path[i][1]-p[1])/Math.max(.001,Math.hypot(p[0]-path[i][0],p[2]-path[i][2]))));
      // Prefer a walkable flight, then the shortest safe way to the same tread.
      const score=Math.max(0,slope-.59)*45+Math.max(0,-slope-.2)*20+length*.27+
        Math.max(0,Math.abs(dx*Math.cos(site.yaw)-dz*Math.sin(site.yaw))-.48)*3+(path.length-2)*.15;
      if(!best||score<best.score)best={score,near,far:end,path,run:length,drop,slope};
    }
  }
  if(!best)throw Error("No path-clear approach for "+site.id);
  site.approach=best;
}
// On the sheltered banks the mature trees have room for younger conifers.
// Survey the entire root plate against land, water and the actual rendered walks.
function pavingTriangles() {
  const paving=[];
  for(const mesh of pathMeshes) {
    const g=mesh.geometry,v=g.attributes.position;
    for(let i=0;i<(g.index?.count??v.count);i+=3){
      const tri=new Triangle(...[0,1,2].map(j=>{
        const p=new Vector3().fromBufferAttribute(v,g.index?g.index.getX(i+j):i+j).applyMatrix4(mesh.matrixWorld);
        return new Vector3(p.x/unit,0,p.z/unit);
      }));
      if(tri.getArea()>1e-8)paving.push(tri);
    }
  }
  return paving;
}
async function surveyShoreGrove() {
  const samples=[], chosen=[], paving=pavingTriangles(), centre=new Vector3(), closest=new Vector3();
  // Include inbound roads too. Their exported vertices already carry the
  // constructed width, camber and railside widening of each bay crossing.
  const roads=worldPavingGeometry(), roadPositions=roads.attributes.position;
  for(let i=0;i<roads.index.count;i+=3){
    const points=[0,1,2].map(k=>{
      const p=new Vector3().fromBufferAttribute(roadPositions,roads.index.getX(i+k)).sub(origin);
      return new Vector3(p.x,0,p.z);
    });
    if (points.every(p=>p.x < -64) || points.every(p=>p.x > 64) ||
        points.every(p=>p.z < -72) || points.every(p=>p.z > 72)) continue;
    const tri=new Triangle(...points);
    if(tri.getArea()>1e-8)paving.push(tri);
  }
  roads.dispose();
  const forms=["pine6","pine_c17","pine_c33","redwood_grove_5"];
  const headlands=[[-20,25],[24,35],[-24,-2],[27,-11],[8,-25],[-34,-15],[7,25],[33,8],
    [-36,23],[-32,40],[20,-18],[11,44],[43,44],[45,-1],[-22,43],[-10,-30]];
  const reserved=[...sites.map(s=>[s.x,s.z,.5*Math.hypot(s.width,s.depth)+2]),
    [surveyLodge.position[0],surveyLodge.position[2],6.3],[surveyCameraSite.site[0],surveyCameraSite.site[2],4.1],
    [outThereCamp.x,outThereCamp.z,outThereCamp.radius+2.0],[-5.0,46.3,4.1]];
  for (let index=0;index<3200;index++) {
    const [cx,cz]=headlands[index%headlands.length];
    const ring=Math.floor(index/headlands.length);
    const a=ring*2.399963+index%headlands.length*.71,r=Math.sqrt(ring+.5)*1.36;
    const x=cx+r*Math.cos(a),z=cz+r*Math.sin(a);
    const proto=treeSites.find(t=>t.node===forms[(ring+Math.floor(index*0.618034))%forms.length]);
    const scale=.55+.40*(.5+.5*Math.sin(index*47.37));
    const radius=proto.radius*scale, reach=.32*radius;
    if (gap(x,z)<radius+.65 || reserved.some(([px,pz,d])=>Math.hypot(x-px,z-pz)<d+radius)) continue;
    if (treeSites.some(t=>Math.hypot(x-t.rootXZ[0],z-t.rootXZ[1])<t.radius*.67+radius*.74)) continue;
    centre.set(x,0,z);
    if(paving.some(tri=>tri.closestPointToPoint(centre,closest).distanceTo(centre)<radius*1.26+.4))continue;
    const base=ground(x,z);
    if(base<1.2||base>23)continue;
    const feet=Array.from({length:12},(_,i)=>{
      const angle=Math.PI*i/6,px=x+reach*Math.cos(angle),pz=z+reach*Math.sin(angle);
      const h=ground(px,pz);
      return {h,wet:water(px,pz)>=h-.06,road:surface(px,pz,pathMeshes)>h-.15};
    });
    if(feet.some(q=>q.wet||q.road||Math.abs(q.h-base)>.47))continue;
    samples.push({x,z,base,prototype:proto.node,scale,radius,yaw:index*2.399963%(2*Math.PI),
      sourceRoot:[proto.rootXZ[0],proto.base,proto.rootXZ[1]]});
  }
  for(const tree of samples){
    if(chosen.some(p=>Math.hypot(p.x-tree.x,p.z-tree.z)<(tree.radius+p.radius)*.81))continue;
    chosen.push(tree);
    if(chosen.length===52)break;
  }
  // Younger, shade-tolerant cohorts occupy pockets beside mature trees. Their
  // crowns can touch above head height. Their roots never spill onto a tread.
  const outcrops=JSON.parse(await readFile(new URL("scripts/blender/outthere-ridge.json",app)));
  const coast=JSON.parse(await readFile(new URL("app/lib/out-there-granite-sites.json",app)));
  const pockets=[[-6,51],[8,51],[22,45],[-24,37],[-37,23],[32,14],
    [-32,-7],[-24,-17],[-12,-29],[3,-30],[14,-16],[26,-22],[31,-7],[19,10],
    // Sheltered benches either side of the waterfall, above its rocky lip.
    [-11,7],[9,4],[-15,-1],[5,-10]];
  for(const [bank,[cx,cz]] of pockets.entries()){
    let planted=0;
    for(let i=0;i<175 && planted<3;i++){
      const angle=i*2.399963+bank*.79, distance=.90*Math.sqrt(i);
      const x=cx+distance*Math.cos(angle),z=cz+distance*Math.sin(angle);
      const proto=treeSites.find(t=>t.node===forms[(i+bank)%forms.length]);
      const scale=.39+.28*(.5+.5*Math.sin(i*15.4+bank*1.7)),radius=proto.radius*scale;
      const buffer=radius*1.32+.32,base=ground(x,z);
      if(base<2 || base>31 || water(x,z)>base-.5 || gap(x,z)<buffer ||
        reserved.some(([a,b,r])=>Math.hypot(x-a,z-b)<r+buffer) ||
        treeSites.some(t=>Math.hypot(x-t.rootXZ[0],z-t.rootXZ[1])<Math.max(.85,t.radius*.28)+radius*.76) ||
        chosen.some(t=>Math.hypot(x-t.x,z-t.z)<(t.radius+radius)*.78) ||
        outcrops.some(t=>Math.hypot(x-t.x,z-t.z)<Math.hypot(t.width,t.depth)/2+radius*.43) ||
        coast.some(t=>Math.hypot(x-t.x,z-t.z)<t.width/2+radius*.43) ||
        Math.hypot(x-1,z+1)<8)continue;
      centre.set(x,0,z);
      if(paving.some(t=>t.closestPointToPoint(centre,closest).distanceTo(centre)<buffer))continue;
      let supported=true;
      for(let j=0;j<12;j++){
        const a=j*Math.PI/6, r=radius*.37;
        const px=x+r*Math.cos(a),pz=z+r*Math.sin(a),floor=ground(px,pz);
        if(Math.abs(floor-base)>.52 || water(px,pz)>=floor-.10 ||
          surface(px,pz,pathMeshes)>floor-.15){supported=false;break;}
      }
      if(!supported)continue;
      chosen.push({x,z,base,prototype:proto.node,scale,radius,yaw:angle%(2*Math.PI),
        sourceRoot:[proto.rootXZ[0],proto.base,proto.rootXZ[1]]});
      planted++;
    }
  }
  return chosen;
}
// Each granite spur starts in the bank and descends through the actual bay
// surface. Find its root on the original terrain even after the foam moves.
function surveyGraniteShore() {
  const paving=pavingTriangles(), query=new Vector3(), nearest=new Vector3();
  function waterline(degrees) {
    const a=degrees*Math.PI/180,dx=Math.cos(a),dz=Math.sin(a);
    let dry=0,wet=110;
    for(let i=0;i<16;i++){
      const r=(dry+wet)/2;
      if(ground(5+dx*r,5+dz*r)>0)dry=r;
      else wet=r;
    }
    return [5+dx*dry,5+dz*dry];
  }
  // Bearing, strike width, seaward reach and high point in metres.
  const spurs=[[12,8.2,2.4,1.0],[32,10.6,3.1,1.5],[52,6.9,2.3,1.12],
    [67,9.8,4.1,1.6],[88,12,3.9,1.8],[103,6.4,2.8,1.16],
    [122,10.7,3.25,1.45],[144,8.4,2.70,1.26],[164,7.0,2.25,1.02]];
  const records=[];
  for(const [heading,width,reach,high] of spurs) for(const offset of [0,-3,3,-6,6]) {
    const bearing=heading+offset;
    const [x,z]=waterline(bearing), [ax,az]=waterline(bearing-2), [bx,bz]=waterline(bearing+2);
    const length=Math.hypot(bx-ax,bz-az), tx=(bx-ax)/length,tz=(bz-az)/length;
    const radius=Math.hypot(width*.52,Math.max(reach*1.2,3.2));
    query.set(x,0,z);
    const nearby=paving.filter(t=>t.closestPointToPoint(query,nearest).distanceTo(query)<radius+.9);
    let clear=true;
    for(let u=-width*.52;clear && u<=width*.52+.4;u+=.4){
      for(let v=-2.6;v<=reach*1.10+.4;v+=.4){
        const px=x+u*tx+v*tz,pz=z+u*tz-v*tx;
        query.set(px,0,pz);
        if(gap(px,pz)<.48 || nearby.some(t=>t.closestPointToPoint(query,nearest).distanceTo(query)<.48)){
          clear=false;break;
        }
      }
    }
    if(!clear || records.some(s=>Math.hypot(s.x-x,s.z-z)<(s.width+width)/2+.85))continue;
    const back=ground(x-2.25*tz,z+2.25*tx);
    if(back<.15)continue;
    // Salt-scoured toes stay bare. Only root plants where the upper bank
    // carries soil, and keep the whole crown clear of the paths and buildings.
    const planting=[];
    for(const depth of [3.6,4.6,6.0,7.8])for(const edge of [-.45,-.24,.11,.30,.47]){
      const px=x+edge*width*tx-depth*tz, pz=z+edge*width*tz+depth*tx;
      const h=ground(px,pz), radius=.42+.16*Math.abs(Math.sin(px*3.1+pz*2.4));
      if(h<1.9 || h>11 || water(px,pz)>h-.25 || gap(px,pz)<radius+.50)continue;
      if(planting.some(p=>Math.hypot(p.x-px,p.z-pz)<radius*1.75))continue;
      if(treeSites.some(t=>Math.hypot(t.rootXZ[0]-px,t.rootXZ[1]-pz)<1.2))continue;
      if(sites.some(s=>Math.hypot(s.x-px,s.z-pz)<.5*Math.hypot(s.width,s.depth)+radius+.4))continue;
      query.set(px,0,pz);
      if(paving.some(t=>t.closestPointToPoint(query,nearest).distanceTo(query)<radius+.5))continue;
      const footing=[0,1,2,3,4,5,6,7].map(i=>ground(px+radius*.38*Math.cos(i*Math.PI/4),pz+radius*.38*Math.sin(i*Math.PI/4)));
      if(footing.some(y=>Math.abs(y-h)>.16))continue;
      if(planting.length<5)planting.push({x:px,y:h,z:pz,radius,fern:depth>4.5 && planting.length%3===1});
    }
    records.push({x,z,tx,tz,width,reach,high,back,bearing,planting});
    break;
  }
  return records;
}
// Strike follows the contour. The downhill edge exposes a fractured face and the
// weathered back disappears into the bank. Sample the entire footprint against
// the actual trail mesh, including the upper switchbacks absent from the walk graph.
function surveyRidge(young) {
  const paving=pavingTriangles(), query=new Vector3(), nearest=new Vector3();
  const trees=[...stems.map(t=>[...t.rootXZ, Math.max(.5,t.radius*.23)]),
    ...young.map(t=>[t.x,t.z,Math.max(.4,t.radius*.22)])];
  const groups=[[-12,-35,12],[-3,-37,10],[6,-28,9],[17,-18,9],[22,-9,8],
    [31,-17,8],[26,-32,7],[11,-4,8],[-18,-23,8],[-31,-6,9],[-35,8,7],[23,-22,5.8]];
  const result=[];
  for(const [cx,cz,w] of groups){
    const trailCut=w===5.8;
    for(let i=0;i<(trailCut?2600:280);i++){
      const r=Math.sqrt(i)*(trailCut?.40:.54), a=i*2.399963;
      const x=cx+r*Math.cos(a),z=cz+r*Math.sin(a);
      const gx=ground(x+1,z)-ground(x-1,z),gz=ground(x,z+1)-ground(x,z-1);
      const gradient=Math.hypot(gx,gz)/2;
      if(gradient<.28||gradient>1.45||ground(x,z)<6)continue;
      const dx=-gx/(2*gradient), dz=-gz/(2*gradient);
      const width=w*(1-.18*(i%4)/3),depth=trailCut?2.2:2.5+.16*width;
      const px=(u,v)=>x+u*dz+v*dx, pz=(u,v)=>z-u*dx+v*dz;
      // Bound the whole broken stone outcrop, including the buried shoulders.
      query.set(x,0,z);
      const local=paving.filter(t=>t.closestPointToPoint(query,nearest).distanceTo(query)<Math.hypot(width/2,depth/2)+1);
      const columns=[];
      let clear=true;
      for(let j=0;j<=16&&clear;j++) {
        const u=(j/16-.5)*width, envelope=.32+.68*Math.sin(Math.PI*j/16)**.65;
        const column=[];
        for(let k=0;k<=8;k++){
          const v=(k/8-.5)*depth*envelope,xp=px(u,v),zp=pz(u,v),h=ground(xp,zp);
          query.set(xp,0,zp);
          if(h<4||water(xp,zp)>h-.3||gap(xp,zp)<.55||
            local.some(t=>t.closestPointToPoint(query,nearest).distanceTo(query)<.70)||
            trees.some(([tx,tz,radius])=>Math.hypot(tx-xp,tz-zp)<radius+.35)||
            sites.some(t=>Math.hypot(t.x-xp,t.z-zp)<Math.hypot(t.width,t.depth)/2+.55)||
            Math.hypot(xp-1,zp+1)<7.0||
            result.some(t=>Math.hypot(t.x-xp,t.z-zp)<t.width*.54+.55)){
            clear=false;break;
          }
          column.push([xp,h,zp]);
        }
        columns.push(column);
      }
      if(!clear)continue;
      let viewpoint;
      if(trailCut){
        // From a real tread, look obliquely along a cut just above the bend.
        // Do not put the camera on the loose shoulder or inside the hillside.
        for(const side of [-1,1])for(const lateral of [1.8,2.4,3.2])for(const distance of [2.7,3.4,4.1,4.7]){
          if(viewpoint)continue;
          const ex=px(side*lateral,distance),ez=pz(side*lateral,distance);
          const floor=surface(ex,ez,[pathMeshes[0]]);
          if(floor<4||Math.abs(floor-ground(ex,ez))>.68||
              [[.31,0],[-.31,0],[0,.31],[0,-.31]].some(([ox,oz])=>Math.abs(surface(ex+ox,ez+oz,[pathMeshes[0]])-floor)>.40))continue;
          if(trees.some(([tx,tz,radius])=>Math.hypot(tx-ex,tz-ez)<radius+.8))continue;
          const aim=columns[8][4],eyeY=floor+1.68;
          const browY=aim[1]+Math.min(2.6,Math.max(1.2,(columns[8][0][1]-columns[8][8][1])*.68+.72))*.88;
          if(Math.abs(browY-eyeY)>1.8)continue;
          viewpoint={position:[ex,eyeY,ez],target:[aim[0],browY-.12,aim[2]],fov:63,
            portrait:{position:[ex,eyeY,ez],target:[aim[0],browY-.1,aim[2]],fov:78}};
        }
        if(!viewpoint)continue;
      }
      result.push({x,z,width,depth,dx,dz,columns,viewpoint});
      break;
    }
  }
  return result;
}
if(process.argv.includes("--ridge")){
  const young=JSON.parse(await readFile(new URL("scripts/blender/outthere-shore-growth.json",app),"utf8"));
  const ridge=surveyRidge(young);
  const camera=ridge.find(s=>s.viewpoint)?.viewpoint;
  if(!camera || ridge.length<6)throw Error("Missing a path-supported view of the ridge");
  await writeFile(new URL("app/lib/out-there-ridge-view.json",app),JSON.stringify(camera,(k,v)=>typeof v==="number"?Number(v.toFixed(3)):v,2)+"\n");
  await writeFile(new URL("scripts/blender/outthere-ridge.json",app),JSON.stringify(ridge,(k,v)=>typeof v==="number"?Number(v.toFixed(3)):v)+"\n");
  console.log(ridge.map(({x,z,width})=>[x,z,width].map(v=>v.toFixed(1)).join(" ")));
  process.exit(0);
}
if(process.argv.includes("--granite-shore")){
  const shore=surveyGraniteShore();
  await writeFile(new URL("app/lib/out-there-granite-sites.json",app),
    JSON.stringify(shore,(k,v)=>typeof v==="number"?Number(v.toFixed(4)):v,2)+"\n");
  console.log("Supported coastal spurs",shore.map(s=>s.bearing));
  process.exit(0);
} else if (process.argv.includes("--shore-grove")) {
  const shoreTrees=await surveyShoreGrove();
  await writeFile(new URL("scripts/blender/outthere-shore-growth.json",app),JSON.stringify(shoreTrees,(k,v)=>typeof v==="number"?Number(v.toFixed(4)):v,2)+"\n");
  console.log("Young conifers with supported roots and clear trail widths:",shoreTrees.length);
  process.exit(0);
}
const out=process.env.WOODLAND_SURVEY_OUT || new URL("scripts/blender/outthere-fieldwork-layout.json",app);
await writeFile(out,JSON.stringify({sites,trees:treeSites,floorStudies},(k,v)=>typeof v==="number"?Number(v.toFixed(4)):v,2)+"\n");
if(!process.env.WOODLAND_SURVEY_OUT){
  await writeSpring(sites.find(s=>s.id==="seep"));
  const rail=support(jetty,0,jetty.depth*.5-.72);
  const deck=support(jetty,0,jetty.depth*.32);
  const fieldRoute={width:1.50,points:[[bank[0],bank[1],bank[2]],[near[0],crossing.linkFloor[0],near[1]],
    [far[0],crossing.linkFloor[1],far[1]],[deck[0],crossing.linkFloor[1],deck[1]],[rail[0],crossing.linkFloor[1],rail[1]]]};
  await writeFile(new URL("app/lib/out-there-jetty-path.json",app),JSON.stringify(fieldRoute,(k,v)=>typeof v==="number"?Number(v.toFixed(4)):v,2)+"\n");
}
console.log(sites.map(s=>({id:s.id,x:s.x,z:s.z,h:s.base,wet:s.wetRatio,clear:s.clearance})),treeSites.length,"trees");
