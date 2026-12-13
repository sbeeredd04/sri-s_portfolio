import { CurvePath, LineCurve3, Vector3 } from "three";
import layout from "./soda-workshop-layout.json" with { type: "json" };
import { madeCampus } from "./made-campus-data.mjs";
import { worldPoint } from "./world-layout.mjs";

export const workshopLayout = layout;
export const workshopLessons = {
  flask: { title: "Flask", steps: ["Request", "Route", "Response"], frames:["GET /hello","Match the /hello route","200   Hello!"], detail: "A browser request reaches a route and gets a response." },
  docker: { title: "Docker", steps: ["Dockerfile", "Image", "Container"], frames:["Read the Dockerfile","Build the workshop image","Run the container"], detail: "Build an image from a Dockerfile, then run it as a container." },
};
const westWalk = madeCampus.walks.find(([a,b]) => a[0] === -20 && a[1] === -4 && b[1] === 14.98);
const walkHeight = 2.225;
const curve = new CurvePath();
const positions = layout.stops.map(({ point: [x,z] }) => worldPoint("projects",[x,walkHeight,z]));
for (let i=1;i<positions.length;i++) curve.add(new LineCurve3(positions[i-1],positions[i]));
const up = new Vector3(0,1,0);
export const workshopWalk = {
  width: westWalk[2], length:curve.getLength(),
  sample: t => ({ position:curve.getPoint(t),normal:up }),
};
export const workshopStops = layout.stops.map(({id,label,look},i) => ({
  id,label,group:"workshop-lane", shoreWalk:workshopWalk,
  shoreT:i===0?0:curve.getCurveLengths()[i-1]/workshopWalk.length,
  worldPosition:positions[i].toArray(), worldLook:worldPoint("projects",look).addScaledVector(up,-1.68).toArray(),
  up:up.toArray(),fov:55,portraitFov:i===1?82:69,
}));

function eased(t) {
  const u = Math.min(1, Math.max(0, t));
  return u*u*(3-2*u);
}
export function workshopPerformance(time, teaching) {
  const t = time % 20;
  const outward = eased((t-1)/4);
  const homeward = eased((t-13)/4);
  return {
    offset: layout.travel*(outward-homeward),
    speed: (t>1 && t<5) || (t>13 && t<17) ? .38 : 0,
    point: (teaching ? 1 : .82) * (eased((t-5)/1.6)-eased((t-11)/1.6)),
  };
}

export function workshopFrame(seconds) {
  return Math.min(2,Math.floor(Math.max(0,seconds)/.8));
}
export function drawWorkshopSlide(ctx, lessonName, stage = -1) {
  const lesson = workshopLessons[lessonName] || workshopLessons.flask;
  ctx.fillStyle="#dce3ca";ctx.fillRect(0,0,720,390);
  ctx.fillStyle="#173a42";ctx.font="600 28px sans-serif";ctx.fillText("SoDA  /  Workshop",35,53);
  ctx.font="600 76px sans-serif";ctx.fillText(lesson.title,32,143);
  const centers=[131,358,584];
  ctx.lineWidth=6;ctx.strokeStyle="#687d69";
  for(let i=0;i<2;i++){
    const x=centers[i]+48;
    ctx.beginPath();ctx.moveTo(x,225);ctx.lineTo(x+115,225);ctx.lineTo(x+97,215);ctx.moveTo(x+115,225);ctx.lineTo(x+97,235);ctx.stroke();
  }
  centers.forEach((x,i)=>{
    if(stage===i){
      ctx.strokeStyle="#ae743e";ctx.lineWidth=4;ctx.beginPath();ctx.arc(x,225,44,0,2*Math.PI);ctx.stroke();
    }
    ctx.fillStyle=["#355f67","#ad6845","#485578"][i];
    if(i===0){ctx.fillRect(x-29,198,58,50);ctx.fillStyle="#dce3ca";ctx.fillRect(x-17,212,28,4);ctx.fillRect(x-17,224,18,4);}
    if(i===1){ctx.beginPath();ctx.moveTo(x,190);ctx.lineTo(x+34,225);ctx.lineTo(x,260);ctx.lineTo(x-34,225);ctx.closePath();ctx.fill();}
    if(i===2){ctx.beginPath();ctx.arc(x,225,29,0,2*Math.PI);ctx.fill();}
    ctx.fillStyle="#173a42";ctx.font="600 31px sans-serif";ctx.textAlign="center";ctx.fillText(lesson.steps[i],x,311);
  });
  ctx.textAlign="left";
  if(stage>=0){
    ctx.fillStyle="#23474b";ctx.fillRect(0,334,720,56);
    ctx.fillStyle="#eff0d8";ctx.font="500 29px sans-serif";ctx.fillText(lesson.frames[stage],34,370);
  }
}
