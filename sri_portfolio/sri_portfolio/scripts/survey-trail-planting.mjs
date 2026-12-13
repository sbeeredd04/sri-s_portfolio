import {readFile} from "node:fs/promises";
import {Box3, DoubleSide, Raycaster, Texture, Vector3} from "three";
import {MeshBVH, acceleratedRaycast} from "three-mesh-bvh";
import {source as hollowSource} from "../app/lib/out-there-redwood-hollow-source.mjs";
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
import {MeshoptDecoder} from "meshoptimizer";
import {outThereWalks} from "../app/lib/out-there-walk-runtime.mjs";
import {outThereFrame} from "../app/lib/out-there-p11.mjs";
import {outThereCamp,outThereLiveSource} from "../app/lib/out-there-site.mjs";
import {surveyLodge} from "../app/lib/out-there-survey-lodge.mjs";
import {surveyCameraSite} from "../app/lib/out-there-photo.mjs";
import {pathHalfWidth,pathPose,walkingRoutes} from "../app/lib/world-paths.mjs";
import {worldPoint} from "../app/lib/world-layout.mjs";

// The original island is covered by a second, authored layer of forest duff,
// moss and buttresses here. Its vertices are already in region metres.
async function lodgeForestFloor(){
  const bytes=await readFile(new URL("../public"+hollowSource.split("?")[0],import.meta.url));
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).register(parser=>{
    parser.loadTextureImage=()=>Promise.resolve(new Texture());
    return {name:"forest_ground_survey"};
  });
  const {scene}=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),"");
  scene.updateMatrixWorld(true);
  const soil=[],obstacles=[];
  scene.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const layer=/ContinuousNeedleLitter|MossAndLiverwortHummocks|GradedEarthShoulders/.test(mesh.name);
    if(!layer && !/BolesAndButtresses|CompactedMineralTread|DownedLimbwood|LichenBoulders|YoungRedwoodStems/.test(mesh.name))return;
    mesh.geometry.boundsTree=new MeshBVH(mesh.geometry);
    if(layer){
      mesh.material.side=DoubleSide;
      mesh.raycast=acceleratedRaycast;
      soil.push(mesh);
    }else{
      obstacles.push([mesh.geometry.boundsTree,mesh.matrixWorld.clone().invert()]);
    }
  });
  const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0));
  ray.firstHitOnly=true;
  return {
    height(x,z,base){
      ray.ray.origin.set(x,45,z);
      return Math.max(base,ray.intersectObjects(soil,false)[0]?.point.y??base);
    },
    clear(x,y,z,radius){
      const box=new Box3(new Vector3(x-radius,y-.04,z-radius),new Vector3(x+radius,y+.92,z+radius));
      return obstacles.every(([tree,intoMesh])=>!tree.intersectsBox(box,intoMesh));
    },
  };
}

export async function surveyTrailPlanting(){
  const path=outThereLiveSource.split("?")[0];
  const bytes=await readFile(new URL("../public"+path,import.meta.url));
  await MeshoptDecoder.ready;
  const {scene}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),"");
  scene.updateMatrixWorld(true);
  const bed=scene.getObjectByName("terrain"), water=scene.getObjectByName("pool");
  bed.material.side=DoubleSide;
  const scale=outThereFrame.unitsPerMetre, sea=outThereFrame.seaLevel;
  const [lx,,lz]=surveyLodge.position;
  const bridge=[],origin=worldPoint("trail",[0,0,0]);
  for(const route of walkingRoutes.filter(r=>r.from==="trail"))for(let t=0;t<.999;t+=.0015){
    const p=pathPose(route,t).position.sub(origin);
    bridge.push([p.x,0,p.z,pathHalfWidth(route,t)]);
  }
  const clear=[...outThereWalks.flatMap(r=>r.points),...bridge];
  const cast=new Raycaster(new Vector3(),new Vector3(0,-1,0));
  function ground(x,z){
    cast.ray.origin.set(x*scale,80,z*scale);
    const h=cast.intersectObject(bed,false)[0]?.point.y;
    const w=water&&cast.intersectObject(water,true)[0]?.point.y;
    return h!=null&&!(w>h-.12)?(h-sea)/scale:null;
  }
  // Feather a dirt spur into the actual entry ribbon. Sample both shoulders
  // and the crown separately so the bank is supported throughout its width.
  const apron=[];
  for(let i=0;i<=18;i++){
    const t=i/18,x=lx+2.69+2.38*t,z=lz+.22+.16*t;
    const row=[];
    for(let j=-3;j<=3;j++){
      const b=z+j/3*(.63+.085*Math.sin(t*3.08)),h=ground(x,b);
      const floor=Math.max(h+.011,4.022+.043*t-.028*Math.abs(j/3));
      row.push([x,floor,b,h-.012]);
    }
    apron.push(row);
  }
  const plants=[];
  for(const [group,route] of outThereWalks.entries()){
    if(!["ENTRY__J1","J1__L1","L1__L2","J1__T1","L2__BRIDGE","L2__DOCK","CAMP__T1"].includes(route.id))continue;
    const points=route.points;
    let travelled=0,target=.5,serial=0;
    for(let i=1;i<points.length;i++){
      const [x,,z,w]=points[i],previous=points[i-1],dx=x-previous[0],dz=z-previous[2],length=Math.hypot(dx,dz);
      travelled+=length;
      if(travelled<target||!length)continue;
      target+=.97+.42*Math.cos(serial*1.71+group);
      const side=(serial++%5<2?-1:1),off=side*(w+1.10+.42*Math.sin(serial*2.21));
      const a=x-dz/length*off,b=z+dx/length*off;
      if(clear.some(([cx,,cz,cw])=>Math.hypot(a-cx,b-cz)<cw+.60))continue;
      if((a>lx+2.42&&a<lx+5.42&&Math.abs(b-(lz+.33))<1.23)||Math.abs(a-lx)<3.42&&Math.abs(b-lz)<3.15||Math.hypot(a-outThereCamp.x,b-outThereCamp.z)<outThereCamp.radius+.8||Math.hypot(a-surveyCameraSite.site[0],b-surveyCameraSite.site[2])<2.26)continue;
      if(plants.some(p=>Math.hypot(a-p[0],b-p[2])<.89))continue;
      const h=ground(a,b),others=[ground(a+.13,b),ground(a-.13,b),ground(a,b+.13),ground(a,b-.13)];
      if(h==null||others.some(q=>q==null||Math.abs(h-q)>.22))continue;
      plants.push([a,h-.021,b,serial+group*977,(serial+group)%4===0?"fern":"fescue"]);
    }
  }
  // Two fern banks frame the lodge entry. These offsets follow the exposed
  // ground at the porch toe, beside the flue and along its uphill shoulder.
  const forest=await lodgeForestFloor();
  function soil(x,z){
    const base=ground(x,z);
    return base==null?null:forest.height(x,z,base);
  }
  const lodgeFerns = [
    [4.07,-1.80], [2.85,-2.63], [1.32,-4.07], [.37,-3.83], [2.66,2.03],
  ];
  const crownRadius=.72;
  const distanceToBox=(x,z,[a,b,c,d])=>Math.hypot(Math.max(a-x,0,x-c),Math.max(b-z,0,z-d));
  // Bounding rectangles include the actual porch, stair, drying bay and flue.
  const buildings=[
    [lx-2.55,lz-2.83,lx+1.76,lz+2.64], [lx-2.56,lz+2.39,lx+1.32,lz+4.28],
    [lx+.96,lz+2.72,lx+1.99,lz+3.66], [lx+1.59,lz-.48,lx+2.77,lz+1.02],
  ];
  const publicBank=apron.flatMap(row=>[row[0],row.at(-1)]);
  const crowns=[];
  for(const [i,[dx,dz]] of lodgeFerns.entries()){
    const x=lx+dx,z=lz+dz;
    if(buildings.some(b=>distanceToBox(x,z,b)<crownRadius+.03))continue;
    if(publicBank.some(([u,,v])=>Math.hypot(x-u,z-v)<crownRadius+.08))continue;
    if(clear.some(([u,,v,width])=>Math.hypot(x-u,z-v)<width+crownRadius+.08))continue;
    const h=soil(x,z);
    if(h==null || !forest.clear(x,h,z,.705) || [0,1,2,3,4,5,6,7].some(j=>{
      const a=j*Math.PI/4,edge=soil(x+.30*Math.cos(a),z+.30*Math.sin(a));
      return edge==null || Math.abs(edge-h)>.25;
    }))continue;
    const gradeX=(soil(x+.30,z)-soil(x-.30,z))/.60;
    const gradeZ=(soil(x,z+.30)-soil(x,z-.30))/.60;
    crowns.push([x,h-.012,z,6513+i*19,"sword",gradeX,gradeZ]);
  }
  // Keep the surrounding upright sedges as a lower layer. Existing plants
  // under a new crown are removed to give the sword fern room to spread.
  const rooted=[];
  for(const plant of plants){
    const [x,,z]=plant;
    if(crowns.some(([u,,v])=>Math.hypot(x-u,z-v)<=.83))continue;
    if(plant[4]==="fescue" && Math.hypot(x-lx,z-lz)<10){
      const h=soil(x,z);
      if(h==null || !forest.clear(x,h,z,.34))continue;
      plant[1]=h-.014;
      plant[4]="sedge";
    }
    rooted.push(plant);
  }
  return {roots:rooted.concat(crowns),apron};
}
