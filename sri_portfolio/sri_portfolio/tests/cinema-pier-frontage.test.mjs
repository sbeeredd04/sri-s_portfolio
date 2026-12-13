import assert from "node:assert/strict";
import test from "node:test";
import {Box3,BoxGeometry,Group,Mesh,PerspectiveCamera,Raycaster,Vector3} from "three";
import {shippedModel} from "./helpers/authored-model.mjs";
import {stageSource,cutoffLampSource} from "../app/lib/cinema-stage-source.mjs";
import {orbitPierFrontage} from "../app/lib/orbit-coast-sources.mjs";
import {sceneryDistantSource} from "../app/lib/scenic-print-shop-source.mjs";
import {sceneryShop} from "../app/lib/scenery-paint-site.mjs";
import {cinemaOrigin,cinemaPromenade,cinemaGarden,cinemaScreen,cinemaScreenSize,cinemaSeatBack,cinemaSeats} from "../app/lib/entertainment-layout.mjs";
import {afterHoursCoastSource} from "../app/lib/after-hours-coast-source.mjs";
import {pierTicketSource} from "../app/lib/pier-ticket-source.mjs";
import {ticketCarriage} from "../app/lib/pier-ticket-site.mjs";
import {cinemaQuayHardware} from "../app/lib/cinema-quay-source.mjs";
import {MeshBVH,acceleratedRaycast} from "three-mesh-bvh";
import {placeStops} from "../app/lib/place-stops.mjs";
import {raisedContentPoint} from "../app/lib/authored-island-sites.mjs";
import {worldPoint} from "../app/lib/world-layout.mjs";
import optics from "../app/lib/cinema-booth-optics.json" with {type:"json"};

test("the viewing annex casts through its real optical glass and the warm practical meets its actual fixture",async()=>{
  const {scene}=await shippedModel(stageSource.split("?")[0]);
  const lamps=scene.getObjectByName("Cinema_Fanlight");
  const ray=new Raycaster(new Vector3(...optics.lens).add(new Vector3(0,0,.1)), new Vector3(0,0,-1),0,.15);
  const front=ray.intersectObject(lamps)[0];
  assert(front && front.point.distanceTo(new Vector3(...optics.lens))<.002);
  ray.ray.origin.set(...optics.lamp).add(new Vector3(0,0,.1));
  assert(ray.intersectObject(lamps)[0]?.distance<.09,"ceiling luminaire lights the booth");
  const room=scene.getObjectByName("Cinema_Proscenium");
  ray.ray.origin.set(...optics.lens).add(new Vector3(0,0,.003));
  ray.ray.direction.set(0,0,1);ray.far=optics.shaftLength;
  assert.equal(ray.intersectObject(room).length,0,"beam clears the folded screen surround");
});

test("the exhaust hood sits directly on the occupied booth, with two open flues and a visible projector behind glass",async()=>{
  const {scene}=await shippedModel(stageSource.split("?")[0]);
  const alloy=scene.getObjectByName("Cinema_Proscenium");
  const glass=scene.getObjectByName("Cinema_ProjectionGlass");
  const vertical=new Raycaster(new Vector3(),new Vector3(0,-1,0));
  const heights=(x,z)=>{
    vertical.ray.origin.set(x,10,z);
    return vertical.intersectObject(alloy).map(hit=>hit.point.y);
  };
  for(const [x,rim,height] of [[1.20,.167,8.59],[1.91,.13,8.84]]){
    const stack=heights(x+rim,-.80);
    for(const y of [height,8.08,6.64,4.14])assert(stack.some(hit=>Math.abs(hit-y)<.003),"outlet, hood, roof curb and projection floor");
    assert(Math.abs(heights(x,-.80)[0]-8.08)<.003,"open exhaust throat");
  }
  const stop=placeStops.entertainment.find(s=>s.id==="cinema");
  for(const view of [stop,stop.portrait]){
    const eye=new Vector3(...view.position).sub(new Vector3(...cinemaOrigin));
    const reel=new Vector3(.77,5.731,-.306);
    const ray=new Raycaster(eye,reel.clone().sub(eye).normalize());
    const rim=ray.intersectObject(alloy)[0];
    assert(rim.point.distanceTo(reel)<.025,"the front take-up reel clears the canopy and pressure plates");
    assert(ray.intersectObject(glass)[0].distance<rim.distance,"the reel sits behind the actual front pane");
  }
});

test("promenade lighting and facade leave both the screen and marquee visible at both camera positions",async()=>{
  const {scene:stage}=await shippedModel(stageSource.split("?")[0]);
  const {scene:fixture}=await shippedModel(cutoffLampSource.split("?")[0]);
  const height=new Box3().setFromObject(fixture,true);
  assert(height.min.y>=-.006 && height.max.y<.66);
  const lamps=cinemaPromenade.lamps.map(p=>{
    const lamp=fixture.clone(true);
    lamp.position.set(...p).sub(new Vector3(...cinemaOrigin));lamp.updateMatrixWorld(true);
    return lamp;
  });
  const stop=placeStops.entertainment.find(s=>s.id==="cinema");
  for(const view of [stop,stop.portrait])for(const [center,size] of [[cinemaScreen,cinemaScreenSize],[cinemaGarden.marquee.position,cinemaGarden.marquee.size]]){
    const eye=new Vector3(...view.position).sub(new Vector3(...cinemaOrigin));
    for(const u of [-.48,0,.48])for(const v of [-.48,0,.48]){
      const pixel=new Vector3(...center).add(new Vector3(u*size[0],v*size[1],0));
      const ray=new Raycaster(eye,pixel.clone().sub(eye).normalize(),0,eye.distanceTo(pixel)-.012);
      assert.equal(ray.intersectObjects([stage,...lamps],true).length,0);
    }
  }
});

test("cinema visitors stand on the real quay and see the whole picture above the club seats, with the exhaust clear of the header",async()=>{
  const [coast,stage,cart,hardware]=await Promise.all([afterHoursCoastSource,stageSource,pierTicketSource,cinemaQuayHardware].map(async src=>(await shippedModel(src.split("?")[0],{geometryOnly:true})).scene));
  const shift=worldPoint("entertainment",raisedContentPoint("entertainment",cinemaOrigin)).sub(worldPoint("court",[0,0,0]));
  coast.position.copy(shift).multiplyScalar(-1);coast.updateMatrixWorld(true);
  hardware.position.copy(coast.position);hardware.updateMatrixWorld(true);
  for(const site of [coast,hardware])site.traverse(node=>{
    if(node.isMesh && !node.isInstancedMesh){
      node.geometry.boundsTree=new MeshBVH(node.geometry);
      node.raycast=acceleratedRaycast;
    }
  });
  cart.position.set(...ticketCarriage.position);cart.rotation.y=ticketCarriage.yaw;cart.updateMatrixWorld(true);
  const backs=cinemaSeats.map(seat=>{
    const root=new Group(),frame=new Group();
    root.position.set(...seat.position);root.rotation.y=seat.yaw;
    frame.position.set(...cinemaSeatBack.position);frame.rotation.x=cinemaSeatBack.rotationX;
    root.add(frame);frame.add(new Mesh(new BoxGeometry(...cinemaSeatBack.shell)));
    const upholstery=new Mesh(new BoxGeometry(...cinemaSeatBack.pad));upholstery.position.z=.09;frame.add(upholstery);
    root.updateMatrixWorld(true);return root;
  });
  const stop=placeStops.entertainment.find(s=>s.id==="cinema");
  for(const [view,w,h,header] of [[stop,1280,780,.135],[stop.portrait,390,844,.35],[stop.portrait,375,812,.35]]){
    const cam=new PerspectiveCamera(view.fov,w/h,.1,300);
    const eye=new Vector3(...view.position).sub(new Vector3(...cinemaOrigin));
    cam.position.copy(eye);cam.lookAt(new Vector3(...view.target).sub(new Vector3(...cinemaOrigin)));cam.updateMatrixWorld();
    const floor=new Raycaster(eye,new Vector3(0,-1,0)).intersectObject(coast.getObjectByName("AfterHours_QuayPromenade"))[0];
    assert(floor && floor.distance>1.66 && floor.distance<1.99);
    for(let i=0;i<7;i++)for(let j=0;j<5;j++){
      const pixel=new Vector3(...cinemaScreen).add(new Vector3((i/6-.5)*cinemaScreenSize[0],(j/4-.5)*cinemaScreenSize[1],0));
      const ray=new Raycaster(eye,pixel.clone().sub(eye).normalize(),0,eye.distanceTo(pixel)-.003);
      assert.equal(ray.intersectObjects([...backs,stage,cart,coast,hardware],true).length,0,"screen visible over the actual seats and ticket visor");
    }
    for(const [point,width,height] of [[cinemaGarden.marquee.position,3.48,.36],[optics.lens,.72,.34],[[1.48,7.60,0],1.62,.83],[[1.91,8.57,-.8],.37,.34]]){
      for(const u of [-.5,-.25,0,.25,.5])for(const v of [-.5,0,.5]){
        const target=new Vector3(...point).add(new Vector3(width*u,height*v,0)),dir=target.clone().sub(eye);
        const ray=new Raycaster(eye,dir.clone().normalize(),0,dir.length()-.02);
        assert.equal(ray.intersectObjects([coast,hardware,cart,...backs],true).length,0,"no palm trunk, frond, visor or quay fixture across the booth and crown");
      }
    }
    const alloy=stage.getObjectByName("Cinema_Proscenium"), pos=alloy.geometry.attributes.position;
    for(let i=0;i<pos.count;i++){
      const vertex=new Vector3().fromBufferAttribute(pos,i).applyMatrix4(alloy.matrixWorld);
      if(vertex.y<7.9)continue;
      const ndc=vertex.project(cam);assert((1-ndc.y)/2>header && Math.abs(ndc.x)<.96,"crown clears the top controls");
    }
  }
});

test("the neighboring-shore cinema and print shop occupy their playable footprints and roof heights",async()=>{
  const {scene:far,bytes}=await shippedModel(orbitPierFrontage.split("?")[0]);
  assert(bytes.length<24*1024);
  for(const [source,site,yaw] of [[stageSource,cinemaOrigin,0],[sceneryDistantSource,sceneryShop.position,sceneryShop.yaw]]){
    const {scene}=await shippedModel(source.split("?")[0],{geometryOnly:true});
    scene.rotation.y=yaw;
    scene.position.copy(worldPoint("entertainment",raisedContentPoint("entertainment",site)).sub(worldPoint("court",[0,0,0])));
    scene.updateMatrixWorld(true);
    const box=new Box3().setFromObject(scene,true);
    let visible=0,matching=0;
    for(let x=box.min.x+.1;x<box.max.x;x+=.16)for(let z=box.min.z+.1;z<box.max.z;z+=.16){
      const ray=new Raycaster(new Vector3(x,22,z),new Vector3(0,-1,0));
      const height=ray.intersectObject(scene,true)[0]?.point.y;
      if(height===undefined)continue;
      visible++;
      const cap=ray.intersectObject(far,true)[0]?.point.y;
      if(cap!==undefined && Math.abs(height-cap)<.26)matching++;
    }
    assert(visible>80 && matching/visible>.90,source+" "+matching+"/"+visible+" measured roof samples");
  }
});
