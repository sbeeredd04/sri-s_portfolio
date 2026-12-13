import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {Box3,DoubleSide,Raycaster,Triangle,Vector3} from "three";
import {authoredModel,shippedModel} from "./helpers/authored-model.mjs";
import {homeSite} from "../app/lib/home-site.mjs";
import {homeWindingSource} from "../app/lib/home-winding-source.mjs";
import {windingHouseView,windingDrive,setWindingDrive} from "../app/lib/home-winding.mjs";
import {homeCableLanes,sampleCableCar,newCablePose} from "../app/lib/home-cables.mjs";
import {bayCraftSource} from "../app/lib/bay-craft-source.mjs";
import layout from "../app/lib/home-winding-layout.json" with {type:"json"};

const {scene,bytes}=await shippedModel(homeWindingSource.split("?")[0]);
const fixed=scene.getObjectByName("Ridge_Exchange_and_headframe");
const parts={wheel:scene.getObjectByName("Ridge_Headwheel"),cage:scene.getObjectByName("Ridge_Inspection_Cage"),weight:scene.getObjectByName("Ridge_Counterweight")};
const terrain=(await authoredModel("home-landform")).scene.getObjectByName("Home_ContinuousHill");
fixed.material.side=DoubleSide;
const down=new Vector3(0,-1,0),up=new Vector3(0,1,0);
const site=scene.getObjectByName("Home_RidgeExchange");
const [ox,,oz]=layout.origin;

test("the published four-body cable model has its own exact version and measured envelope",()=>{
  assert.equal(createHash("sha256").update(bytes).digest("hex").slice(0,16),homeWindingSource.split("v=")[1]);
  const meshes=[];
  scene.traverse(o=>{if(o.isMesh)meshes.push(o);});
  assert.equal(meshes.length,4);
  assert.ok(meshes.every(m=>m.geometry.attributes.color && m.material.vertexColors));
  const triangles=meshes.reduce((n,m)=>n+m.geometry.index.count/3,0);
  assert.ok(triangles<=11000 && bytes.length<140000,`${triangles} triangles, ${bytes.length} bytes`);
  const box=new Box3().setFromObject(site,true);
  assert.ok(box.max.y>49 && box.max.y<50 && box.max.x< -14);
});

test("the rope ends stay on the headwheel and the opposing cage balances at both platforms and mid-travel",()=>{
  const home=site.getWorldPosition(new Vector3());
  for(const t of [0,6,14,22,31,38,51,65,75]){
    const f=windingDrive(t);setWindingDrive(parts,f);scene.updateMatrixWorld(true);
    assert.ok(f>=0 && f<=1);
    assert.ok(Math.abs(parts.wheel.parent.rotation.z*layout.radius+f*layout.counterweightTravel)<.0001);
    assert.ok(Math.abs(parts.cage.parent.position.y+parts.weight.parent.position.y-(layout.lowerLanding+layout.upperLanding+.86))<.001);
    for(const [mesh,side] of [[parts.cage,-1],[parts.weight,1]]){
      const position=mesh.geometry.attributes.position;
      const top=new Vector3(0,-Infinity,0),p=new Vector3();
      for(let i=0;i<position.count;i++){
        mesh.localToWorld(mesh.getVertexPosition(i,p)).sub(home);
        if(p.y>top.y)top.copy(p);
      }
      assert.ok(Math.abs(top.y-layout.wheel[1])<.015,`unseated rope at ${t}: ${top.y}`);
      assert.ok(Math.abs(top.x-layout.wheel[0]-side*layout.radius)<.06);
      assert.ok(Math.abs(top.z-layout.wheel[2])<.06);
    }
  }
  for(const f of [0,1]){
    setWindingDrive(parts,f);scene.updateMatrixWorld(true);
    const level=f?layout.upperLanding:layout.lowerLanding;
    const x=ox+layout.wheel[0]-layout.radius;
    for(const [z,node] of [[.24,parts.cage],[.04,fixed]]){
      const hits=new Raycaster(new Vector3(x,level+.35,oz+z),down,0,.48).intersectObject(node);
      assert.ok(hits.some(h=>Math.abs(h.point.y-level)<.025),"lift deck and landing align across the threshold");
    }
  }
  setWindingDrive(parts,0);scene.updateMatrixWorld(true);
});

test("upper path, full trail widths and stair approaches remain clear at standing height",()=>{
  const standing=new Vector3(...windingHouseView.position);standing.y-=1.68;
  const trail=homeSite.walks.find(w=>w.name==="Home_SummitTrail");
  assert.ok(trail.points.some(p=>standing.distanceTo(new Vector3(...p))<.001));
  const ray=new Raycaster(undefined,up,.03,2.55);
  let points=0;
  for(const walk of homeSite.walks){
    for(let i=1;i<walk.points.length;i++){
      const a=new Vector3(...walk.points[i-1]),b=new Vector3(...walk.points[i]);
      if(Math.min(a.x,b.x)>-12 || Math.max(a.x,b.x)<-36 || Math.min(a.z,b.z)>-8 || Math.max(a.z,b.z)<-33)continue;
      const delta=b.clone().sub(a),normal=new Vector3(-delta.z,0,delta.x).normalize();
      const n=Math.ceil(delta.length()/.20);
      for(let j=0;j<=n;j++)for(let k=0;k<=8;k++){
        ray.ray.origin.copy(a).addScaledVector(delta,j/n).addScaledVector(normal,(k/8-.5)*walk.width);
        const hit=ray.intersectObject(fixed)[0];
        assert.ok(!hit,`${walk.name} obstruction at ${ray.ray.origin.toArray()} y=${hit?.point.y}`);
        points++;
      }
    }
  }
  assert.ok(points>1100);
});

test("shaft footings are planted in the actual hillside terrain",()=>{
  const feet=[[-6.12,-.61],[-6.12,1.56],[3.72,-.61],[3.72,1.56],[-7.42,5.36],[-2.40,5.36],[3.28,-4.18],[-10.52,1.55],[5.71,.57]];
  for(const [x,z] of feet){
    const ground=new Raycaster(new Vector3(ox+x,55,oz+z),down,0,60).intersectObject(terrain)[0];
    assert.ok(ground);
    const hits=new Raycaster(ground.point.clone().addScaledVector(up,1),down,0,16).intersectObject(fixed);
    assert.ok(hits.some(h=>h.point.y<=ground.point.y+.01),`unfounded pier ${x}, ${z}`);
  }
});

test("the actual gondola body clears the exchange across every running lane",async()=>{
  const {scene:boats}=await shippedModel(bayCraftSource.split("?")[0]);
  const cabin=boats.getObjectByName("Gondola_Root").clone(true);
  const geometry=fixed.geometry,positions=geometry.attributes.position,index=geometry.index;
  const p=i=>new Vector3().fromBufferAttribute(positions,index.getX(i)).applyMatrix4(fixed.matrixWorld);
  const triangles=[];
  for(let i=0;i<index.count;i+=3)triangles.push(new Triangle(p(i),p(i+1),p(i+2)));
  const envelope=new Box3().setFromObject(site,true),box=new Box3(),pose=newCablePose();
  for(let lane=0;lane<homeCableLanes.length;lane++)for(let i=0;i<=480;i++){
    sampleCableCar(lane,homeCableLanes[lane].period*i/480,0,pose);
    cabin.position.copy(pose.position);cabin.position.z+=88;
    cabin.quaternion.copy(pose.rotation);cabin.updateMatrixWorld(true);box.setFromObject(cabin,true);
    if(!box.intersectsBox(envelope))continue;
    assert.ok(!triangles.some(t=>box.intersectsTriangle(t)),`line ${lane}, sweep ${i}/480 meets municipal exchange`);
  }
});

test("the far ridge retains its open wheel and both city tiers in one versioned draw",async()=>{
  const {homeWindingDistantSource}=await import("../app/lib/home-winding-source.mjs");
  const far=await shippedModel(homeWindingDistantSource.split("?")[0]);
  const mesh=far.scene.getObjectByName("Ridge_Exchange_Silhouette");
  assert.ok(mesh?.isMesh && mesh.material.vertexColors);
  assert.ok(mesh.geometry.index.count/3<1600 && far.bytes.length<21000);
  assert.equal(createHash("sha256").update(far.bytes).digest("hex").slice(0,16),homeWindingDistantSource.split("v=")[1]);
  const farBounds=new Box3().setFromObject(mesh,true);
  const detailBounds=new Box3().setFromObject(fixed,true);
  assert.ok(Math.abs(farBounds.max.y-detailBounds.max.y)<.05);
  assert.ok(Math.abs(farBounds.min.x-detailBounds.min.x)<.3);
  mesh.material.side=DoubleSide;
  const p=new Vector3(ox+layout.wheel[0]+.67,layout.wheel[1]+1.53,oz+3.3);
  const through=new Raycaster(p,new Vector3(0,0,-1),0,2.40);
  assert.equal(through.intersectObject(mesh).length,0);
  assert.equal(through.intersectObject(parts.wheel).length,0);
  // A continuous roof drains toward the bay and clears the whole moving rim,
  // including the outer carriage planes on either side of the grooved tread.
  const [cx,cy,cz]=layout.wheel;
  for (const envelope of [mesh, fixed]) {
    for (const offsetX of [-3.6,0,3.6]) {
      let lastHeight=Infinity;
      for (const offsetZ of [-.33,0,.33]) {
        const crown=new Vector3(ox+cx+offsetX,cy+layout.radius,oz+cz+offsetZ);
        const hit=new Raycaster(crown,up,0,.72).intersectObject(envelope)[0];
        assert.ok(hit && hit.distance>.18 && hit.point.y<lastHeight, "sloping canopy above sheave envelope");
        lastHeight=hit.point.y;
      }
    }
  }
});

test("ridge cells cover every original planting triangle and retain its materials and positions",async()=>{
  const {batchRidgePlanting}=await import("../app/lib/home-ridge-planting.mjs");
  const land=(await authoredModel("home-landform")).scene.clone(true);
  const names=["Home_BranchedShrubs","Home_CoastalUnderstory","Home_SlopeLeafMats","Home_FlowerDrifts"];
  const originals=names.map(n=>land.getObjectByName(n));
  const emitted=batchRidgePlanting(land);
  for(const mesh of originals) {
    const cells=land.getObjectByName(mesh.name);
    assert.ok(cells.isGroup && cells.children.length>5);
    const actual=new Set();
    for(const cell of cells.children){
      assert.equal(cell.material,mesh.material);
      const geometry=cell.geometry,pose=geometry.attributes.position;
      assert.equal(pose,mesh.geometry.attributes.position);
      const p=new Vector3();
      for(let i=0;i<geometry.index.count;i+=3){
        const ids=[0,1,2].map(offset=>geometry.index.getX(i+offset));
        actual.add(ids.join(","));
        for(const id of ids)assert.ok(geometry.boundingBox.containsPoint(p.fromBufferAttribute(pose,id)));
      }
    }
    const index=mesh.geometry.index;
    for(let i=0;i<index.count;i+=3){
      assert.ok(actual.has([index.getX(i),index.getX(i+1),index.getX(i+2)].join(",")));
    }
    assert.equal(cells.children.reduce((n,c)=>n+c.geometry.index.count,0),index.count);
  }
  emitted.forEach(g=>g.dispose());
});

test("the operator and electrician stand on their actual floors through the whole lift travel",async()=>{
  const {default:wardrobe}=await import("../app/lib/plate-resident-sources.json",{with:{type:"json"}});
  for(const placement of layout.crew) {
    const anchor=scene.getObjectByName(placement.anchor);
    assert.equal(anchor.parent.name,placement.parent);
    const {scene:worker}=await shippedModel(wardrobe["home/"+placement.plate].split("?")[0],{geometryOnly:true});
    anchor.add(worker);
    const costume=worker.getObjectByName("Costume_home-"+placement.plate);
    const floor=placement.parent==="Ridge_Lift_Guide"?parts.cage:fixed;
    floor.material.side=DoubleSide;
    for(const f of [0,.5,1]) {
      setWindingDrive(parts,f);scene.updateMatrixWorld(true);
      const base=anchor.getWorldPosition(new Vector3()),counts=[0,0];
      for(let i=0;i<costume.geometry.attributes.position.count;i++) {
        const p=new Vector3().fromBufferAttribute(costume.geometry.attributes.position,i).applyMatrix4(costume.matrixWorld);
        if(p.y>base.y+.017) continue;
        const hit=new Raycaster(p.clone().addScaledVector(up,.055),down,0,.1).intersectObject(floor)[0];
        assert(hit&&Math.abs(hit.point.y-p.y)<.020,`${placement.anchor} at ${p.toArray()} floor ${hit?.point.y}`);
        counts[Number(anchor.worldToLocal(p.clone()).x>0)]++;
      }
      assert(counts.every(n=>n>5),String(counts));
    }
    anchor.remove(worker);
  }
});
