import test from "node:test";
import assert from "node:assert/strict";
import {Box3,Mesh,PerspectiveCamera,Raycaster,Triangle,Vector3} from "three";
import {shippedModel} from "./helpers/authored-model.mjs";
import {filmWing,filmRoomView,filmEntryApron,editEntryApron,cinemaOrigin} from "../app/lib/cinema-film-wing.mjs";
import {placeStops} from "../app/lib/place-stops.mjs";
import {filmWingSource,stageSource} from "../app/lib/cinema-stage-source.mjs";
import {orbitPierFrontage} from "../app/lib/orbit-coast-sources.mjs";
import {afterHoursCoastSource} from "../app/lib/after-hours-coast-source.mjs";
import {worldPoint} from "../app/lib/world-layout.mjs";
import {worldPavingGeometry} from "../app/lib/world-paths.mjs";
import {afterHoursArrival, raisedContentPoint} from "../app/lib/authored-island-sites.mjs";
import {pierTicketSource} from "../app/lib/pier-ticket-source.mjs";
import {ticketCarriage} from "../app/lib/pier-ticket-site.mjs";
import {cinemaScreen} from "../app/lib/entertainment-layout.mjs";
import layout from "../asset-src/stats/after-hours-source-layout.json" with {type:"json"};

const load=async src=>(await shippedModel(src.split("?")[0],{geometryOnly:true})).scene;
const [wing,stage,coast,far]=await Promise.all([filmWingSource,stageSource,afterHoursCoastSource,orbitPierFrontage].map(load));
const frame=worldPoint("entertainment",[0,0,0]).sub(worldPoint("court",[0,0,0])).add(new Vector3(...cinemaOrigin));
const shift=frame.clone();shift.y+=2.8;
const down=new Vector3(0,-1,0), at=(x,y,z)=>new Vector3(x,y,z);
const ray=(mesh,from,dir,length)=>new Raycaster(from,dir,0,length).intersectObject(mesh,true)[0];
const surface=coast.getObjectByName("AfterHours_ContinuousCoast");
const halfWidth=.39;

// Composite translucent shell meshes can include openings. Cast through the finished
// mesh rather than testing planned rectangles, including at each change of direction.
function clearWalk(a,b,half=halfWidth){
  const along=b.clone().sub(a),side=at(-along.z,0,along.x).normalize();
  const count=Math.ceil(along.length()/.14);
  for(let i=0;i<=count;i++)for(const lane of [-half,0,half]){
    const floor=a.clone().lerp(b,i/count).addScaledVector(side,lane);
    const point=floor.clone();point.y+=1.98;
    const h=ray(wing,point,down,2.12);
    assert(h && Math.abs(h.point.y-floor.y)<.065,
      'walker at '+floor.toArray()+' meets '+h?.object.name+' at '+h?.point.y);
  }
}

test("both stair flights bear on the landings and connect the public apron, winding room and original projector booth",()=>{
  const [base,first,second]=filmWing.grounds;
  const front=filmWing.stairFront,rear=filmWing.stairRear;
  clearWalk(at(2.45,base-.045,-2.20),at(-1.19,base,-2.20),.38);
  for(const [low,high] of [[base,first],[first,second]]){
    const half=(high-low)/2;
    for(const [x,a,b,bottom] of [[-1.22,front,rear,low],[.12,rear,front,low+half]]){
      for(let step=0;step<12;step++){
        const z=a+(b-a)*(step+.5)/12;
        const h=bottom+half*(step+1)/12;
        for(const dx of [-.39,0,.39]){
          const hit=ray(wing,at(x+dx,h+1.96,z),down,2.02);
          assert(hit && Math.abs(hit.point.y-h)<.012,'tread or headroom at '+[x+dx,h,z]);
        }
      }
    }
    clearWalk(at(-1.22,low+half,rear-.55),at(.12,low+half,rear-.55));
    clearWalk(at(.12,high,-2.18),at(-2.39,high,-2.18));
    clearWalk(at(-2.39,high,-2.18),at(-2.39,high,high===first?-8.75:-9.30));
  }
  clearWalk(at(.12,first,-2.12),at(1.65,first,-2.12),.31);
  const door=at(1.66,first+1.67,-2.09);
  assert.equal(ray(stage,door,at(0,0,1),1.10),undefined,"rear booth glazing has a standing doorway");
  for(const [x,y,z] of filmEntryApron){
    const ground=ray(surface,at(x,8,z).add(frame),down,9);
    assert(ground && Math.abs(ground.point.y-2.8)<.08,"entry touches the plateau");
    assert(y-ground.point.y+2.8<.18);
  }
});

test("film store footings meet actual terrain and its outer walls clear all paving and coastal roads",()=>{
  const [left,right,north,south]=filmWing.main;
  for(const x of [left+.45,right-.45])for(const z of [north+.48,south-.48]){
    const g=ray(surface,at(x,5,z).add(frame),down,7);
    assert(g && g.point.y>2.6 && g.point.y<2.94,"footing straddles the terrain");
  }
  const lots=layout.obstacles.filter(o=>["CinemaFilmStore","CinemaFilmStair","CinemaBoothLink"].includes(o.name));
  assert.equal(lots.length,3);
  const road=new Mesh(worldPavingGeometry());
  const courtOrigin=worldPoint("court",[0,0,0]);
  const groundRoad=road.geometry;
  for(const lot of lots){
    const box=new Box3();
    for(const [x,z] of lot.polygon){box.expandByPoint(at(x,2.8,z));box.expandByPoint(at(x,6.4,z));}
    const tri=new Triangle();
    for(let i=0;i<groundRoad.index.count;i+=3){
      for(const [k,p] of [tri.a,tri.b,tri.c].entries())
        p.fromBufferAttribute(groundRoad.attributes.position,groundRoad.index.getX(i+k)).sub(courtOrigin);
      assert(!box.intersectsTriangle(tri),"shared road crosses "+lot.name);
    }
    for(const paving of layout.paving.filter(p=>p.name!=="WindingRoomEntry")){
      const poly=paving.polygon;
      for(let i=1;i<poly.length-1;i++){
        const triangle=new Triangle(...[poly[0],poly[i],poly[i+1]].map(([x,z])=>at(x,3,z)));
        assert(!box.intersectsTriangle(triangle),"paving overlaps "+lot.name+" "+paving.name);
      }
    }
  }
});

test("the cue monitor and both film hubs are visible from the physical winding-room cameras",()=>{
  const [tx,fy,tz]=filmWing.inspectionTable;
  const monitor=filmWing.monitor;
  for(const camera of [filmRoomView,filmRoomView.portrait]){
    const eye=new Vector3(...camera.position).sub(new Vector3(...cinemaOrigin));
    for(const p of [at(tx-.78,fy+1.34,tz+.15),at(tx+.77,fy+1.34,tz+.15),
      ...[-.43,.43].flatMap(x=>[-.20,.20].map(y=>new Vector3(...monitor.position).add(at(x,y,0))))]){
      const vector=p.clone().sub(eye);
      assert.equal(ray(wing,eye,vector.clone().normalize(),vector.length()-.045),undefined,"unobstructed cue and reel");
    }
    const floor=ray(wing,eye,down,2);
    assert(floor && Math.abs(floor.point.y-(fy+.015))<.012);
  }
});

test("the finishing rooms have a dry foundation, an accessible apron and a passage back to the working film store",()=>{
  const {colour,sound,bridge,soundDoor,entrance}=filmWing.editRooms;
  const [x0,x1]=entrance, doorX=(x0+x1)/2;
  for(const u of [.06,.5,.94]){
    const outer=at(...editEntryApron[3]).lerp(at(...editEntryApron[2]),u);
    const inner=at(...editEntryApron[0]).lerp(at(...editEntryApron[1]),u);
    clearWalk(outer.clone().lerp(inner,.002),inner,0);
  }
  clearWalk(at(doorX,.14,colour[3]),at(doorX,.14,colour[3]-1.7),.46);
  for(const [y,x,z] of [[4.14,colour[0],(bridge[0]+bridge[1])/2],
                           ...[.14,4.14,7.46].map(y=>[y,sound[0],(soundDoor[0]+soundDoor[1])/2])]){
    clearWalk(at(x-.68,y,z),at(x+.65,y,z),.40);
    for(const dz of [-.39,0,.39])for(const h of [.48,1.67]){
      assert.equal(ray(wing,at(x-.63,y+h,z+dz),at(1,0,0),1.25),undefined,"no wall through the door");
    }
  }
  const groundRoad=worldPavingGeometry(), court=worldPoint("court",[0,0,0]);
  for(const lot of [colour,sound]){
    const [lx,rx,rz,fz]=lot;
    const bounds=new Box3(at(lx-.10,-.20,rz-.10).add(shift),at(rx+.10,15,fz+.11).add(shift));
    for(let i=0;i<groundRoad.index.count;i+=3){
      const t=new Triangle(...[0,1,2].map(j=>new Vector3().fromBufferAttribute(groundRoad.attributes.position,groundRoad.index.getX(i+j)).sub(court)));
      assert(!bounds.intersectsTriangle(t),"road clears the actual roof overhang");
    }
    for(const x of [lx+.35,(rx+lx)/2,rx-.35])for(const z of [rz+.35,(fz+rz)/2,fz-.35]){
      const g=ray(surface,at(x,9,z).add(frame),down,12);
      assert(Math.abs(g.point.y-2.8)<.09,"ground meets the embedded footing");
    }
  }
  groundRoad.dispose();
});

test("the two waterfront rooflines and occupied windows frame the cinema on the desktop and phone",()=>{
  const stop=placeStops.entertainment.find(s=>s.id==="cinema");
  for(const [view,aspect] of [[stop,1.6],[stop.portrait,390/844]]){
    const camera=new PerspectiveCamera(view.fov,aspect,.1,350);
    const eye=new Vector3(...view.position).sub(new Vector3(...cinemaOrigin));
    camera.position.copy(eye);camera.lookAt(new Vector3(...view.target).sub(new Vector3(...cinemaOrigin)));camera.updateMatrixWorld();
    const [x,,z]=filmWing.editRooms.colour;
    const upper=at(x+.6,9.7,z+6);
    const upperView=upper.clone().project(camera),picture=new Vector3(...cinemaScreen).project(camera);
    assert(upperView.x>picture.x && upperView.x<.99 && upperView.y<.95);
    const heading=upper.clone().sub(eye);
    assert(ray(wing.getObjectByName("Cinema_LanternGlass"),eye,heading.normalize(),eye.distanceTo(upper)),"room glazing in the camera's upper sightline");
    const beam=new Vector3(...cinemaScreen).sub(eye);
    assert.equal(ray(wing,eye,beam.clone().normalize(),beam.length()),undefined);
  }
  for(const [x,z,h] of [[3.02,-12.5,10.83],[7.44,-15.43,14.13],[7.44,-17.42,14.88]]){
    assert(Math.abs(ray(wing,at(x,20,z),down,22).point.y-h)<.02,"street, upper stage and plant room have distinct roof heights");
  }
});

test("the survey includes the winding-room roof on the neighboring-shore building at its playable elevation",()=>{
  let total=0,match=0;
  for(let x=-4.4;x<2;x+=.29)for(let z=-13;z< -1.51;z+=.29){
    const start=at(x,20,z),actual=ray(wing,start,down,24);
    if(!actual || actual.point.y<4.1)continue;
    const cap=ray(far,start.clone().add(shift),down,24);
    total++;
    if(cap && Math.abs(cap.point.y-(actual.point.y+shift.y))<.22)match++;
  }
  assert(total>500 && match/total>.90,match+"/"+total+" measured roof heights");
});

test("both promenade arrivals stand on paving and frame the screen and lantern clear of the ticket carriage",async()=>{
  const cart=await load(pierTicketSource);
  cart.position.set(...ticketCarriage.position).add(shift);
  cart.rotation.y=ticketCarriage.yaw;
  cart.updateMatrixWorld(true);
  const promenade=coast.getObjectByName("AfterHours_QuayPromenade");
  for(const [view,aspect] of [[afterHoursArrival,1.6],[afterHoursArrival.portrait,390/844]]){
    const eye=new Vector3(...raisedContentPoint("court",view.position));
    assert(ray(promenade,eye,down,1.80),"arrival eye stands on the public quay paving");
    const camera=new PerspectiveCamera(view.fov,aspect,.1,300);
    camera.position.copy(eye);camera.lookAt(...raisedContentPoint("court",view.target));camera.updateMatrixWorld();
    for(const local of [cinemaScreen,[-2.1,10.6,-10.6]]){
      const subject=new Vector3(...local).add(shift),ndc=subject.clone().project(camera);
      assert(Math.abs(ndc.x)<.91 && Math.abs(ndc.y)<.91,"cinema features fit inside the viewport");
      const to=subject.clone().sub(eye);
      assert.equal(ray(cart,eye,to.clone().normalize(),to.length()),undefined,"carriage roof clears the cinema");
    }
  }
});
