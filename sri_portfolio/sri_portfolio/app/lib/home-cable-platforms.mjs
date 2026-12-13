import { BufferGeometry, Color, Float32BufferAttribute, Vector3 } from "three";
import { newCablePose, sampleCableCar, summitLaneIndex, homeCableLanes } from "./home-cables.mjs";
import { regions } from "./world-layout.mjs";

const palette=Object.fromEntries(Object.entries({enamel:"#315665",edge:"#b88054",steel:"#57656a",board:"#996e50",pale:"#b99b75",dark:"#514c49",tread:"#aaa79c"}).map(([k,color])=>[k,new Color(color).toArray()]));
const home=regions.find(r=>r.id==="studio").offset;
const point=(x,y,z)=>new Vector3(x,y,z);
const up=point(0,1,0);
const lane=homeCableLanes[summitLaneIndex];
function stopped(at) {
  const phase=at==="harbor"?1:.5;
  return sampleCableCar(summitLaneIndex,(phase-lane.phase)*lane.period,0,newCablePose());
}
export function cableDoorLanding(at) {
  const pose=stopped(at);
  const dir=pose.tangent.clone().setY(0).normalize().multiplyScalar(at==="harbor"?-1:1);
  const head=pose.position.clone().addScaledVector(dir,1.157);head.y+=.181;
  return {head,dir};
}

// The lower cantilever crosses the promenade at 2.8 m of headroom. Its two
// knees, stair and maintenance feet land on the surveyed seaward shoulder.
export function buildHomeCablePlatforms() {
  const positions=[],colors=[];
  function tri(a,b,c,tone){
    positions.push(...a.toArray(),...b.toArray(),...c.toArray());
    colors.push(...palette[tone],...palette[tone],...palette[tone]);
  }
  function quad(a,b,c,d,tone){tri(a,b,c,tone);tri(a,c,d,tone);}
  function plate(a,b,width,thickness,tone,edge){
    const axis=b.clone().sub(a);const side=point(-axis.z,0,axis.x).normalize().multiplyScalar(width/2);
    const corners=[a.clone().sub(side),a.clone().add(side),b.clone().add(side),b.clone().sub(side)];
    const lower=corners.map(p=>p.clone().addScaledVector(up,-thickness));
    quad(...corners,tone);quad(...[...lower].reverse(),edge);
    for(let i=0;i<4;i++){const j=(i+1)%4;quad(corners[i],corners[j],lower[j],lower[i],edge);}
  }
  function tube(a,b,r,tone,sides=7){
    const axis=b.clone().sub(a).normalize();
    const u=axis.clone().cross(Math.abs(axis.y)>.8?point(0,0,1):up).normalize();
    const v=axis.clone().cross(u).normalize();
    const rim=(p,j)=>p.clone().addScaledVector(u,r*Math.cos(j*2*Math.PI/sides)).addScaledVector(v,r*Math.sin(j*2*Math.PI/sides));
    for(let j=0;j<sides;j++)quad(rim(a,j),rim(a,j+1),rim(b,j+1),rim(b,j),tone);
  }
  function rail(a,b,lo=true) {
    const high=p=>p.clone().addScaledVector(up,.955);
    tube(high(a),high(b),.027,"edge");
    if(lo)tube(a.clone().addScaledVector(up,.49),b.clone().addScaledVector(up,.49),.014,"steel");
    const count=Math.ceil(a.distanceTo(b)/1.35);
    for(let j=0;j<=count;j++){const p=a.clone().lerp(b,j/count);tube(p,high(p),.025,"enamel");}
  }
  function promenade(points,width,guarded=true){
    // Intersect successive offset edges at each bend. The guard follows
    // that mitre, leaving the whole bend open between the two handrails.
    const headings=points.slice(1).map((p,i)=>p.clone().sub(points[i]).setY(0).normalize());
    const sides=headings.map(h=>point(-h.z,0,h.x));
    const section=points.map((p,i)=>{
      const before=sides[Math.max(0,i-1)],after=sides[Math.min(i,sides.length-1)];
      const miter=before.clone().add(after).normalize();
      miter.multiplyScalar(width*.5/miter.dot(before));
      return [p.clone().sub(miter),p.clone().add(miter)];
    });
    for(let i=1;i<section.length;i++){
      const [l,r]=section[i-1],[l2,r2]=section[i];
      const length=points[i].distanceTo(points[i-1]);
      const n=Math.ceil(length/.185);
      for(let j=0;j<n;j++){
        const u=j/n,v=(j+1)/n;
        const a=l.clone().lerp(l2,u),b=r.clone().lerp(r2,u),c=r.clone().lerp(r2,v),d=l.clone().lerp(l2,v);
        quad(a,b,c,d,j%6===2?"pale":"board");
        if(j)quad(a,b,b.clone().lerp(c,.028),a.clone().lerp(d,.028),"dark");
      }
      const low=p=>p.clone().addScaledVector(up,-.12);
      quad(l,l2,low(l2),low(l),"enamel");quad(r2,r,low(r),low(r2),"enamel");
      quad(low(l2),low(r2),low(r),low(l),"dark");
      if(guarded){rail(l,l2);rail(r,r2);}
    }
  }
  const G=(x,y,z)=>point(home[0]+x,y,home[2]+z);
  function stairs(top,foot,width,n){
    const axis=foot.clone().sub(top);const side=point(-axis.z,0,axis.x).normalize();
    for(let j=0;j<n;j++){
      const a=top.clone().lerp(foot,j/n);const b=top.clone().lerp(foot,(j+1)/n);a.y=b.y;
      plate(a,b,width,.12,"tread","enamel");
      const lip=a.clone().lerp(b,.15);
      plate(a.clone().addScaledVector(up,.003),lip.addScaledVector(up,.003),width-.035,.012,"pale","edge");
    }
    for(const hand of [-1,1]){
      const a=top.clone().addScaledVector(side,hand*(width/2-.032));
      const b=foot.clone().addScaledVector(side,hand*(width/2-.032));
      rail(a,b);
      tube(a.clone().addScaledVector(up,-.14),b.clone().addScaledVector(up,-.14),.074,"enamel",6);
    }
  }
  const heel=(top,floor)=>{const base=top.clone();base.y=floor-.24;tube(base,top,.114,"enamel",8);};
  const harbor=cableDoorLanding("harbor");
  const harborGate=harbor.head.clone(), landingY=harborGate.y;
  const pier=G(-48.42,landingY,49.72);
  // A mitred turning landing keeps the full walkway width through the bend.
  const turn=G(-47.36,landingY,49.72);
  promenade([harborGate,pier,turn],1.28);
  const foot=G(-42.55,2.61,49.72);
  stairs(turn,foot,1.28,18);
  // A level return lands exactly on the south edge of the 9 m promenade.
  promenade([foot,G(-41.79,2.61,49.72),G(-41.79,2.605,48.807)],1.28,false);
  for(const x of [-48.27,-47.47]){
    for(const z of [49.17,50.24]){
      const shoe=G(x,landingY-.10,z);heel(shoe,z>50?-.63:1.65);
    }
  }
  for(const dx of [-.43,.43]){
    tube(G(-48.21+dx,4.91,49.82),harborGate.clone().lerp(pier,.18).add(point(dx,-.13,0)),.115,"steel",6);
  }
  const summit=cableDoorLanding("summit");const topY=summit.head.y;
  const back=G(14,topY,-16.50);
  const elbow=G(16.45,topY,-16.50);
  const top=G(16.45,topY,-17.25);
  promenade([summit.head,back,elbow,top],1.28);stairs(top,G(16.45,24.80,-23.59),1.28,25);
  for(const [x,z,base] of [[13.48,-16.04,25.45],[14.48,-16.04,25.23],[16.48,-16.05,24.62],[16.48,-17.0,24.67],[13.48,-18.4,25.60]]){
    heel(G(x,topY-.08,z),base);
  }
  const geometry=new BufferGeometry();
  geometry.setAttribute("position",new Float32BufferAttribute(positions,3));
  geometry.setAttribute("color",new Float32BufferAttribute(colors,3));geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}
