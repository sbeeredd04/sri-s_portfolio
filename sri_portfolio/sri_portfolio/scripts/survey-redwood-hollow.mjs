// Measure the near grove against the actual island, bridge, tread and field station footprints.
import {readFile, writeFile} from "node:fs/promises";
import {DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3} from "three";
import {MeshBVH, acceleratedRaycast} from "three-mesh-bvh";
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
import {MeshoptDecoder} from "meshoptimizer";
import {outThereFrame} from "../app/lib/out-there-p11.mjs";
import {outThereLiveSource} from "../app/lib/out-there-site.mjs";
import {walkingRoutes, worldPavingGeometry} from "../app/lib/world-paths.mjs";
import {worldPoint} from "../app/lib/world-layout.mjs";
import {outThereWalks} from "../app/lib/out-there-walk-runtime.mjs";
import layout from "./blender/outthere-fieldwork-layout.json" with {type:"json"};
const app=new URL("../",import.meta.url);
const bytes=await readFile(new URL("public"+outThereLiveSource.split("?")[0],app));
await MeshoptDecoder.ready;
const {scene}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),"");
const {seaLevel,unitsPerMetre}=outThereFrame;
scene.position.y=-seaLevel/unitsPerMetre;scene.scale.setScalar(1/unitsPerMetre);scene.updateMatrixWorld(true);
const worldRoad=new Mesh(worldPavingGeometry(walkingRoutes.filter(route=>route.from==="trail")),new MeshBasicMaterial({side:DoubleSide}));
worldRoad.position.copy(worldPoint("trail",[0,0,0])).negate();worldRoad.updateMatrixWorld(true);
const [terrain,rock,water,tread,bridge,dock]=["terrain","rock","pool","trail_continuous","bridges_paths_p8","dock_boats"].map(name=>scene.getObjectByName(name));
for(const mesh of [terrain,rock,water,tread,bridge,dock,worldRoad].filter(Boolean)){
  mesh.geometry.boundsTree=new MeshBVH(mesh.geometry);mesh.raycast=acceleratedRaycast;mesh.material.side=DoubleSide;
}
const down=new Raycaster(new Vector3(),new Vector3(0,-1,0));down.firstHitOnly=true;
const ground=[],admissible=[],path=[], xMin=-8,zMin=21,nx=81,nz=71,spacing=.5;
const publicPoints=outThereWalks.flatMap(route=>route.points);
const read=(x,z,objs)=>{down.ray.origin.set(x,90,z);return down.intersectObjects(objs.filter(Boolean))[0]?.point.y??-99;};
for(let iz=0;iz<nz;iz++)for(let ix=0;ix<nx;ix++){
 const x=xMin+ix*spacing,z=zMin+iz*spacing,h=read(x,z,[terrain,rock]);
 const paved=read(x,z,[tread,dock,bridge,worldRoad])>h-.18,wet=read(x,z,[water])>h-.03;
 const occupied=layout.sites.some(s=>{const u=(x-s.x)*Math.cos(s.yaw)-(z-s.z)*Math.sin(s.yaw),v=(x-s.x)*Math.sin(s.yaw)+(z-s.z)*Math.cos(s.yaw);return Math.abs(u)<s.width/2+.22&&Math.abs(v)<s.depth/2+.22;});
 const reserved=(x>3.05&&x<7.14&&z>36.0&&z<42.6)||(x>6.5&&x<8.12&&z>38.47&&z<40.55)||Math.hypot(x-32,z-34)<4||Math.hypot(x-10.79,z-35.07)<1||Math.hypot(x-14.2,z-40.46)<.61;
 const dist=publicPoints.reduce((g,p)=>Math.min(g,Math.hypot(x-p[0],z-p[2])-p[3]),20);
 ground.push(Math.round(h*1000));path.push(Math.round(Math.min(dist,paved?0:20)*100));
 admissible.push(Number(!paved&&!wet&&!occupied&&!reserved&&h>0&&dist>.15));
}
function surveyedFaces(mesh){
 const faces=[];
 const attr=mesh.geometry.attributes.position,index=mesh.geometry.index;
 const vertex=i=>mesh.localToWorld(new Vector3().fromBufferAttribute(attr,index?index.getX(i):i)).toArray().map(c=>Math.round(c*1000)/1000);
 for(let i=0;i<(index?.count??attr.count);i+=3){
   const face=[vertex(i),vertex(i+1),vertex(i+2)];
   if(face.every(([x,,z])=>x>xMin&&x<xMin+nx*spacing&&z>zMin&&z<zMin+nz*spacing))faces.push(face);
 }
 return faces;
}
const file=new URL("scripts/blender/redwood-hollow-survey.json",app);
await writeFile(file,JSON.stringify({xMin,zMin,nx,nz,spacing,ground,admissible,path,trailFaces:surveyedFaces(tread),terrainFaces:surveyedFaces(terrain)}));
