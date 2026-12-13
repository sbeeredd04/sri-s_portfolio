import assert from "node:assert/strict";
import test from "node:test";
import {createHash} from "node:crypto";
import {DoubleSide,Raycaster,Vector3} from "three";
import {surveyLodge,surveyLodgeView,surveyLodgePractical} from "../app/lib/out-there-survey-lodge.mjs";
import {surveyLodgeSource} from "../app/lib/out-there-survey-lodge-source.mjs";
import {outThereLiveSource,outThereStop} from "../app/lib/out-there-site.mjs";
import {outThereWalks} from "../app/lib/out-there-walk-runtime.mjs";
import {outThereFrame} from "../app/lib/out-there-p11.mjs";
import {worldPoint} from "../app/lib/world-layout.mjs";
import {walkingRoutes,pathHalfWidth,pathPose} from "../app/lib/world-paths.mjs";
import {shippedModel} from "./helpers/authored-model.mjs";
import lodgeLighting from "../app/lib/survey-lodge-lighting.json" with {type:"json"};

const [model,island]=await Promise.all([surveyLodgeSource,outThereLiveSource].map(u=>shippedModel(u.split("?")[0],{geometryOnly:true})));
const root=model.scene;
root.position.set(...surveyLodge.position);root.rotation.y=surveyLodge.yaw;root.updateMatrixWorld(true);
const {unitsPerMetre:k,seaLevel}=outThereFrame;
const base=island.scene.getObjectByName("terrain"),trail=island.scene.getObjectByName("trail_continuous");
const cast=new Raycaster(new Vector3(),new Vector3(0,-1,0));
function terrain(x,z,surface=base){
  cast.ray.origin.set(x*k,80,z*k);
  const raw=cast.intersectObject(surface,false)[0]?.point.y;
  return raw==null?null:(raw-seaLevel)/k;
}
function renderedHeight(x,z,mesh,top=20){
  cast.ray.origin.set(x,top,z);
  return cast.intersectObject(mesh,false)[0]?.point.y;
}
function world(x,y,z){return root.localToWorld(new Vector3(x,y,z));}
const list=[];
root.traverse(o=>{if(o.isMesh){o.material.side=DoubleSide;list.push(o);}});
test("the shipped print lodge includes an independent press and a rooted understory within one small download",()=>{
  assert(surveyLodgeSource.endsWith(createHash("sha256").update(model.bytes).digest("hex").slice(0,16)));
  assert.equal(list.length,8);
  assert(root.getObjectByName("Lodge_StandingSeamRoof").material.metalness > .6);
  assert(root.getObjectByName("Lodge_ObservationWindow").material.transparent);
  assert.equal(root.getObjectByName("Lodge_FieldWorkers"),undefined);assert(model.bytes.length<=515000);
  const total=list.reduce((n,o)=>n+o.geometry.index.count/3,0);
  assert(total<26000);
  const surface = root.getObjectByName("Lodge_Shelter");
  assert(surface.geometry.hasAttribute("uv") && surface.material.map, "One UV atlas supplies the actual timber and granite");
  assert(root.getObjectByName("Trail_RealUnderstory").geometry.index.count/3>9000);
  for(const key of ["Lodge_FernProof","Lodge_Shelter","Trail_LodgeApproach","Lodge_PressAndDryingRack"])
    assert(root.getObjectByName(key).geometry.hasAttribute("color"));
  const lever=root.getObjectByName("Lodge_Lever");
  assert(lever.children.includes(root.getObjectByName("Lodge_PressHandle")));
  const paper=root.getObjectByName("Lodge_FernProof"),tips=paper.getWorldPosition(new Vector3());
  lever.rotation.x=lever.userData.strokeRadians;root.updateMatrixWorld(true);
  assert(tips.distanceTo(paper.getWorldPosition(new Vector3()))<1e-6);
  lever.rotation.x=0;root.updateMatrixWorld(true);
});
test("the public lenses stand on the delivered tread, footings enter the bank and the spur meets the public soil",()=>{
  assert.equal(outThereStop("survey-lodge"),surveyLodgeView);
  for(const view of [surveyLodgeView,surveyLodgeView.portrait]){
    const [x,y,z]=view.position;
    for(const a of [-.14,0,.14])for(const b of [-.14,0,.14])assert(Math.abs(y-terrain(x+a,z+b,trail)-1.68)<.06);
  }
  const foundation=root.getObjectByName("Lodge_Shelter");
  for(const x of [-2.53,0,2.53])for(const z of [-1.36,1.32]){
    const p=world(x,0,z),soil=terrain(p.x,p.z);
    cast.ray.set(new Vector3(p.x,soil-2,p.z),new Vector3(0,1,0));
    const y=cast.intersectObject(foundation,false)[0]?.point.y;
    assert(y<=soil+.008,"buried timber foundation "+x+","+z);
    cast.ray.direction.set(0,-1,0);
  }
  const apron=root.getObjectByName("Trail_LodgeApproach");
  // The enclosed observation bay carries continuous masonry, including
  // the joints between its split-granite blocks and the return at the jamb.
  for(const [a,b] of [[[.66,1.30],[2.59,1.30]],[[2.59,1.30],[2.59,-1.35]]]){
    const direction=world(b[1]-a[1],0,a[0]-b[0]).sub(world(0,0,0)).normalize();
    for(let i=1;i<=35;i++){
      const t=i/36, p=world(a[0]+(b[0]-a[0])*t,0,a[1]+(b[1]-a[1])*t);
      const soil=terrain(p.x,p.z);
      for(let y=soil+.025;y<p.y-.015;y+=.043){
        cast.ray.origin.copy(p).addScaledVector(direction,-.30);cast.ray.origin.y=y;
        cast.ray.direction.copy(direction);
        assert(cast.intersectObject(foundation,false).some(hit=>hit.distance<.32),
          "continuous filled plinth from the visible ground to the sill");
      }
      cast.ray.direction.set(0,-1,0);
    }
  }
  const [lx,,lz]=surveyLodge.position;
  for(const x of [lx+2.72,lx+3.05,lx+3.9,lx+4.75,lx+5.05]){
    for(const offset of [-.5,0,.5]){
      const z=lz+.22+(x-lx-2.69)/2.38*.16+offset;
      const top=renderedHeight(x,z,apron),soil=terrain(x,z);
      assert(top!=null && soil!=null && top>=soil-.025 && top-soil<.29,"supported tread");
    }
  }
  const x=lx+5.05,z=lz+.38,outer=renderedHeight(x,z,apron),tread=terrain(x,z,trail);
  assert(tread!=null&&Math.abs(outer-tread)<.07,`spur-to-trail seam ${outer} ${tread}`);
});
test("decoded architecture and every grass and fern blade stay outside full widths of every public trail and connecting boardwalk",()=>{
  const grid=new Map(), spacing=3;
  function cells(x,z){return [Math.floor(x/spacing),Math.floor(z/spacing)];}
  function add([x,,z,w]){
    const [a,b]=cells(x,z);
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
      const key=(a+i)+"/"+(b+j);if(!grid.has(key))grid.set(key,[]);
      grid.get(key).push([x,z,w]);
    }
  }
  for(const route of outThereWalks)route.points.forEach(add);
  const origin=worldPoint("trail",[0,0,0]);
  for(const route of walkingRoutes.filter(r=>r.from==="trail"))for(let t=0;t<=1;t+=.001){
    const p=pathPose(route,t).position.sub(origin);add([p.x,0,p.z,pathHalfWidth(route,t)]);
  }
  const p=new Vector3();let clearance=Infinity;
  for(const o of list.filter(o=>o.name!=="Trail_LodgeApproach")){
    const v=o.geometry.attributes.position;
    for(let i=0;i<v.count;i++){
      p.fromBufferAttribute(v,i).applyMatrix4(o.matrixWorld);
      const [a,b]=cells(p.x,p.z);
      for(const [x,z,r] of grid.get(a+"/"+b)||[])clearance=Math.min(clearance,Math.hypot(p.x-x,p.z-z)-r);
    }
  }
  assert(clearance>.055,`smallest measured shoulder margin ${clearance}`);
});

test("both edges of the lodge's 1.3 m entry and every step have a supported tread and two metres of headroom",()=>{
  const group=root.getObjectByName("Lodge_Shelter");
  const normals=new Vector3(0,-1,0);
  for(const [z,height] of [[.94,0],[1.13,0],[1.34,0],[1.52,0],[1.70,-.14],[1.97,-.29],[2.26,-.44],[2.56,-.58]]){
    for(let i=0;i<=10;i++){
      let supported=false;
      // A sole spans the actual 9 mm drainage seams between cedar boards.
      // Also check the seam itself for overhead intrusions.
      for(const lateral of [-.018,0,.018]){
        const point=world(-.87+1.30*i/10+lateral,height,z);
        cast.ray.set(point.clone().add(new Vector3(0,2.02,0)),normals);
        const first=cast.intersectObjects(list,false)[0];
        if(!first)continue;
        assert(first.point.y-point.y<.025,`entry obstruction at ${i}, ${z}`);
        if(first.object===group && Math.abs(first.point.y-point.y)<.025)supported=true;
      }
      assert(supported,`unsupported tread at ${i}, ${z}`);
    }
  }
});


test("the night practical shares the real lamp chimney on the press side of the doorway",()=>{
  const source=new Vector3(...surveyLodgePractical[0]);
  const shell=root.getObjectByName("Lodge_Shelter");
  for(const v of [[1,0,0],[-1,0,0],[0,0,1],[0,0,-1]]){
    cast.ray.set(source,new Vector3(...v));
    const hit=cast.intersectObject(shell,false)[0];
    assert(hit && hit.distance>.068 && hit.distance<.10,"lamp source inside its 168 mm chimney");
  }
  cast.ray.direction.set(0,-1,0);
});

test("the lodge observation sash bears on a shingled wall and granite sill alongside the public entry",()=>{
  const shell=root.getObjectByName("Lodge_Shelter"), glass=root.getObjectByName("Lodge_ObservationWindow");
  const through=world(0,0,-1).sub(world(0,0,0)).normalize();
  function probe(mesh,x,y){
    cast.ray.set(world(x,y,1.66),through);
    return cast.intersectObject(mesh)[0];
  }
  for(const x of [.83,1.39,1.89,2.31]){
    for(const y of [-.30,.10,.31,.53,.74,.875]){
      const hit=probe(shell,x,y);
      assert(hit && hit.distance>.19 && hit.distance<.53,"masonry, lapped courses and sill bear below the glazing");
    }
    const clear=probe(glass,x,1.54);
    assert(clear && Math.abs(clear.distance-.38)<.008,"clear observation glass inside its cedar reveal");
    const opaque=probe(shell,x,1.54);
    assert(!opaque || opaque.distance>clear.distance,"furnishings recessed from the window");
  }
  const {bulb,length,target}=lodgeLighting.counter;
  const down=new Vector3(0,-1,0);
  for(const dx of [-.49,0,.49]){
    cast.ray.set(world(bulb[0]+dx*length,bulb[1]-.08,bulb[2]),new Vector3(0,1,0));
    const light=cast.intersectObject(shell)[0];
    assert(light && Math.abs(light.distance-.071)<.007,"light source sits inside the opal strip");
  }
  cast.ray.set(world(target[0],target[1]+.26,target[2]),down);
  assert(Math.abs(cast.intersectObject(shell)[0].distance-.26)<.012,"field paper lies on the illuminated drafting counter");
  cast.ray.direction.set(0,-1,0);
});

test("the independent proof carries the edition-33 blue and white fern at its square aspect on cream paper",async()=>{
  const {NodeIO}=await import("@gltf-transform/core");
  const {ALL_EXTENSIONS}=await import("@gltf-transform/extensions");
  const {MeshoptDecoder}=await import("meshoptimizer");
  const {default:sharp}=await import("sharp");
  const doc=await new NodeIO().registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({"meshopt.decoder":MeshoptDecoder}).readBinary(model.bytes);
  const proof=doc.getRoot().listNodes().find(n=>n.getName()==="Lodge_FernProof").getMesh().listPrimitives()[0];
  const image=proof.getMaterial().getBaseColorTexture().getImage();
  const {data,info}=await sharp(image).extract({left:0,top:0,width:384,height:227})
    .removeAlpha().raw().toBuffer({resolveWithObject:true});
  assert(Math.abs(info.width/info.height-.88/.52)<.015);
  let blue=0,white=0,cream=0,left=0;
  for(let y=0;y<info.height;y++)for(let x=0;x<info.width;x++){
    const i=(y*info.width+x)*info.channels,[r,g,b]=data.subarray(i,i+3);
    if(x<info.width*.18){left++;cream+=Number(r>g && g>b && r>175);}
    if(x<info.width*.25||x>info.width*.75)continue;
    if(b>r*1.33 && b>g*1.04)blue++;
    if(r>165 && g>180 && b>185)white++;
  }
  assert(blue>info.width*info.height*.25 && white>info.width*info.height*.012 && cream>left*.93);
  const matrix=await sharp(image).extract({left:396,top:12,width:203,height:203})
    .flop().removeAlpha().raw().toBuffer();
  let paperBlue=0,ink=0,paperLight=0,cut=0;
  for(let y=3;y<200;y++)for(let x=3;x<200;x++){
    const pos=((12+y)*info.width+90+x)*3,die=(y*203+x)*3;
    if(data[pos]<45 && data[pos+2]>data[pos]+50){
      paperBlue++;if(matrix[die+2]>matrix[die]+30)ink++;
    }
    if(data[pos]>160){
      paperLight++;if(matrix[die]>matrix[die+2]+45)cut++;
    }
  }
  assert(ink>paperBlue*.94 && cut>paperLight*.91,"blue ink and amber cutouts reproduce the source in reverse");
});

test("the drying bay fits between the original timber footbridge and the split-shake station",async()=>{
  const {Box3,Matrix4,Triangle}=await import("three");
  const {source:fieldworks}=await import("../app/lib/out-there-fieldworks-source.mjs");
  const {source:canopy}=await import("../app/lib/out-there-canopy-source.mjs");
  const {source:hollow}=await import("../app/lib/out-there-redwood-hollow-source.mjs");
  const {worldPavingGeometry}=await import("../app/lib/world-paths.mjs");
  const {Mesh}=await import("three");
  const roads=new Mesh(worldPavingGeometry());
  roads.position.copy(worldPoint("trail",[0,0,0])).negate();
  roads.updateMatrixWorld(true);
  // Lodge coordinates include the folded eaves as well as the chimney cap.
  const bay=new Box3(new Vector3(-4.25,-.05,-2.53),new Vector3(-2.39,4.52,1.30));
  const flue=new Box3(new Vector3(-3.64,-.08,.98),new Vector3(-2.74,5.46,1.96));
  const triangle=new Triangle(), intoLodge=root.matrixWorld.clone().invert();
  function clearMesh(mesh,transform){
    const {position}=mesh.geometry.attributes,index=mesh.geometry.index;
    const read=(v,i)=>v.fromBufferAttribute(position,index?index.getX(i):i).applyMatrix4(transform);
    for(let i=0;i<(index?.count??position.count);i+=3){
      read(triangle.a,i);read(triangle.b,i+1);read(triangle.c,i+2);
      assert(!bay.intersectsTriangle(triangle)&&!flue.intersectsTriangle(triangle),
        'drying room intersects '+mesh.name);
    }
  }
  for(const src of [fieldworks,canopy,hollow]){
    const {scene}=await shippedModel(src.split("?")[0],{geometryOnly:true});
    scene.updateMatrixWorld(true);
    scene.traverse(n=>{if(n.isMesh)clearMesh(n,new Matrix4().multiplyMatrices(intoLodge,n.matrixWorld));});
  }
  clearMesh(roads,new Matrix4().multiplyMatrices(intoLodge,roads.matrixWorld));
  roads.geometry.dispose();roads.material.dispose();
  for(const name of ["trail_continuous","bridges_paths_p8","dock_boats"]){
    const mesh=island.scene.getObjectByName(name);
    if(!mesh)continue;
    const local=new Matrix4().makeTranslation(0,-seaLevel/k,0)
      .multiply(new Matrix4().makeScale(1/k,1/k,1/k)).multiply(mesh.matrixWorld);
    clearMesh(mesh,new Matrix4().multiplyMatrices(intoLodge,local));
  }
  // A visitor crosses the actual break in the old side wall. Sample the
  // opening at ankle through head height, and check the masonry foundation.
  const shell=root.getObjectByName("Lodge_Shelter");
  for(const v of [.05,.30,.60,.84]){
    for(const h of [.18,.70,1.28,1.95]){
      const p=world(-2.30,h,v);
      cast.ray.set(p,new Vector3(0,0,1));
      assert(!cast.intersectObject(shell,false).some(hit=>hit.distance<.58),"drying-room passage");
    }
  }
  for(const u of [-2.69,-3.88])for(const v of [.94,-2.16]){
    cast.ray.direction.set(0,-1,0);
    const p=world(u,0,v),ground=terrain(p.x,p.z);
    cast.ray.set(new Vector3(p.x,ground-2,p.z),new Vector3(0,1,0));
    assert(cast.intersectObject(shell,false)[0]?.point.y<=ground+.012,`bearing ${u} ${v} soil ${ground} sole ${cast.intersectObject(shell,false)[0]?.point.y}`);
  }
  cast.ray.direction.set(0,-1,0);
});
