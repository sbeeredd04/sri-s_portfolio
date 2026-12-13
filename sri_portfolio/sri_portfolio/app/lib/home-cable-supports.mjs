import { BufferGeometry, Color, Float32BufferAttribute, Line3, Vector3 } from "three";
import { homeCableLanes, homeCableSupports } from "./home-cables.mjs";

const vertical = new Vector3(0,1,0);
const paint = Object.fromEntries(Object.entries({
  concrete:"#958d7c", base:"#444e51", steel:"#526e70", flange:"#74908b",
  wheel:"#665d52", brass:"#b28d59", bolts:"#a19f90", bearing:"#94624a",
}).map(([key,color])=>[key,new Color(color).toArray()]));

function cableAt(line,offset,u) {
  const tangent=line.getTangentAt(u);
  return line.getPointAt(u).addScaledVector(new Vector3(tangent.z,0,-tangent.x).normalize(),offset);
}

function sectionAt(line,offset,u) {
  const center=cableAt(line,offset,u),tangent=line.getTangentAt(u);
  const sideways=new Vector3(tangent.z,0,-tangent.x).normalize();
  const normal=tangent.clone().cross(sideways).normalize();
  return {center,tangent,sideways,normal,contact:center.clone().addScaledVector(normal,.026)};
}

function anchorProgress(line,point) {
  let nearest=0;
  for(let i=1;i<=96;i++)
    if(line.getPointAt(i/96).distanceToSquared(point)<line.getPointAt(nearest).distanceToSquared(point)) nearest=i/96;
  if(nearest===0 || nearest===1)return nearest;
  let lo=nearest-1/96,hi=nearest+1/96;
  for(let i=0;i<22;i++){
    const a=(2*lo+hi)/3,b=(lo+2*hi)/3;
    if(line.getPointAt(a).distanceToSquared(point)<line.getPointAt(b).distanceToSquared(point))hi=b;
    else lo=a;
  }
  return (lo+hi)/2;
}

// Work in the actual ride's arc-length parameter. Extra rings go where the
// summit rounds a corner; surveyed supports always receive an exact ring.
export function homeCableWireGeometry(line,offset) {
  const stations=line===homeCableLanes[2].line?homeCableSupports.slice(1):[homeCableSupports[0]];
  const knots=[...new Set([0,...stations.map(s=>anchorProgress(line,s.point)),1])].sort((a,b)=>a-b);
  const rings=[0];
  function subdivide(a,b) {
    const chord=new Line3(cableAt(line,offset,a),cableAt(line,offset,b));
    const curved=[.25,.5,.75].some(f=>{
      const p=cableAt(line,offset,a+(b-a)*f);
      return chord.closestPointToPoint(p,true,new Vector3()).distanceToSquared(p)>.0016**2;
    });
    if(curved || chord.distance()>2.3){
      const mid=(a+b)/2;
      subdivide(a,mid);subdivide(mid,b);
    } else rings.push(b);
  }
  for(let i=1;i<knots.length;i++)subdivide(knots[i-1],knots[i]);
  const position=[],normals=[],indices=[],sections=[];
  for(const [i,u] of rings.entries()){
    const section=sectionAt(line,offset,u);
    const {center,sideways,normal}=section;
    sections.push(section);
    for(let j=0;j<6;j++){
      const a=j*Math.PI/3,radial=normal.clone().multiplyScalar(Math.cos(a)).addScaledVector(sideways,Math.sin(a));
      normals.push(...radial.toArray());position.push(...center.clone().addScaledVector(radial,.026).toArray());
      if(i){const c=i*6+j,d=i*6+(j+1)%6;indices.push(c-6,c,d,d-6,c-6,d);}
    }
  }
  const wire=new BufferGeometry();
  wire.setAttribute("position",new Float32BufferAttribute(position,3));
  wire.setAttribute("normal",new Float32BufferAttribute(normals,3));
  wire.setIndex(indices);wire.userData.sections=sections;
  return wire;
}

export function buildHomeCableSupports() {
  const positions=[],colors=[],supports=[];
  function tri(a,b,c,tone){
    positions.push(...a.toArray(),...b.toArray(),...c.toArray());
    colors.push(...paint[tone],...paint[tone],...paint[tone]);
  }
  function face(a,b,c,d,tone){tri(a,b,c,tone);tri(a,c,d,tone);}
  function prism(a,b,cross,width,deep,tone){
    const axis=b.clone().sub(a).normalize();
    const w=cross.clone().addScaledVector(axis,-axis.dot(cross)).normalize().multiplyScalar(width/2);
    const d=axis.clone().cross(w).normalize().multiplyScalar(deep/2);
    const corners=p=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,y])=>p.clone().addScaledVector(w,x).addScaledVector(d,y));
    const lo=corners(a),hi=corners(b);
    face(lo[3],lo[2],lo[1],lo[0],tone);face(...hi,tone);
    for(let i=0;i<4;i++){const j=(i+1)%4;face(lo[i],lo[j],hi[j],hi[i],tone);}
  }
  function cylinder(center,axis,radial,radius,thickness,tone,sides=12) {
    const around=axis.clone().cross(radial).normalize();
    const rim=(j,k)=>center.clone().addScaledVector(axis,k*thickness/2)
      .addScaledVector(radial,radius*Math.cos(j*2*Math.PI/sides))
      .addScaledVector(around,radius*Math.sin(j*2*Math.PI/sides));
    const left=center.clone().addScaledVector(axis,-thickness/2);
    const right=center.clone().addScaledVector(axis,thickness/2);
    for(let j=0;j<sides;j++){
      const a=rim(j,-1),b=rim(j+1,-1),c=rim(j+1,1),d=rim(j,1);
      face(a,b,c,d,tone);tri(left,b,a,tone);tri(right,d,c,tone);
    }
  }
  for(const [index,station] of homeCableSupports.entries()){
    const first=positions.length/3;
    const lanes=index===0?homeCableLanes.slice(0,2):homeCableLanes.slice(2);
    const bearings=lanes.map(({line,offset})=>sectionAt(line,offset,anchorProgress(line,station.point)));
    const {sideways}=bearings[0];
    const lead=new Vector3(sideways.z,0,-sideways.x);
    const foot=station.point.clone();foot.y=station.ground;
    // The station's suspended line starts over the public promenade. Its foot
    // stands on the surveyed planting shoulder between the path and Rowhouse 01.
    if(station.name==="Home_SummitLineLower"){foot.x+=2.6;foot.z-=5.7;foot.y=2.579;}
    const hand=index===1?-1:1;
    const side=sideways.clone().multiplyScalar(hand);
    const hook=bearings.reduce((sum,b)=>sum.add(b.contact),new Vector3()).multiplyScalar(1/bearings.length).addScaledVector(vertical,1.42);
    const shoulder=hook.clone().addScaledVector(side,index===0?3.05:2.78);
    if(index===1)shoulder.addScaledVector(lead,-4.4);
    const offset=(p,x,y,z=0)=>p.clone().addScaledVector(side,x).addScaledVector(vertical,y).addScaledVector(lead,z);
    // A level cap bears above the uphill corner of each surveyed grade.
    const capHeight=[.72,.24,.60,.43,.59,.78,.24][index];
    const padTop=offset(foot,0,capHeight);
    prism(offset(foot,0,-.84),padTop,side,1.02,.96,"concrete");
    prism(padTop,offset(foot,0,capHeight+.07),side,.83,.79,"base");
    for(const x of [-.32,.32])for(const z of [-.28,.28])
      cylinder(offset(foot,x,capHeight+.10,z),vertical,side,.051,.069,"bolts",6);
    const heel=offset(foot,0,capHeight+.07);
    const knee=shoulder.clone();knee.y=foot.y+Math.min(2.15,station.height*.28);
    for(const [a,b] of [[heel,knee],[knee,shoulder]]) {
      prism(a,b,lead,.30,.34,"steel");
      for(const z of [-.165,.165])prism(offset(a,0,0,z),offset(b,0,0,z),lead,.052,.45,"flange");
    }
    const far=offset(hook,index===0?-1.30:-.40,0);
    prism(shoulder,far,lead,.40,.29,"steel");
    prism(offset(shoulder,0,.15),offset(far,0,.15),lead,.50,.07,"flange");
    prism(offset(shoulder,0,-1.05),shoulder.clone().lerp(far,.67),lead,.16,.18,"steel");
    for(const {contact,tangent,normal,sideways:axle} of bearings){
      // The lower tangent of the pressure roller contacts the real upper strand.
      // Keep both hanger cheek plates beyond the moving under-running grip.
      const center=contact.clone().addScaledVector(normal,.205);
      cylinder(center,axle,normal,.205,.12,"wheel",20);
      for(const sign of [-1,1]){
        const hub=center.clone().addScaledVector(axle,sign*.20);
        const hanger=hub.clone();hanger.y=hook.y;
        prism(hub,hanger,tangent,.17,.068,"bearing");
        cylinder(hub,axle,normal,.078,.093,"brass",12);
      }
      cylinder(center,axle,normal,.048,.50,"bolts",10);
    }
    supports.push({name:station.name,foot,capHeight,bearings,first,count:positions.length/3-first});
  }
  const geometry=new BufferGeometry();
  geometry.setAttribute("position",new Float32BufferAttribute(positions,3));
  geometry.setAttribute("color",new Float32BufferAttribute(colors,3));
  geometry.computeVertexNormals();geometry.computeBoundingSphere();
  return {geometry,supports};
}
