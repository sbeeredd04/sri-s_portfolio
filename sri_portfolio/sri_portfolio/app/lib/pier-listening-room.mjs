import { BoxGeometry, Color, CylinderGeometry, Euler, Float32BufferAttribute, Matrix4, Quaternion, Vector3 } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { facingYaw, listeningSeat } from "./entertainment-layout.mjs";

// The pier sees the same hi-fi, keyboard and reading chair through the bandstand.
// Build their silhouette and palette in place; the music stop keeps the playable furnishings.
export function buildPierListeningRoom() {
  const fixed = [], playable = [];
  const transform=(at,rot=[0,0,0])=>new Matrix4().compose(new Vector3(...at),new Quaternion().setFromEuler(new Euler(...rot)),new Vector3(1,1,1));
  function part(bucket, geo, tint, at, rot, frame) {
    const matrix=transform(at,rot); if(frame)matrix.premultiply(frame);
    geo.applyMatrix4(matrix); geo.deleteAttribute("uv");
    const color = new Color(tint),attr=new Float32BufferAttribute(geo.attributes.position.count*3,3);
    for(let i=0;i<attr.count;i++)attr.setXYZ(i,color.r,color.g,color.b);
    geo.setAttribute("color",attr);bucket.push(geo);
  }
  const box=(bucket,tint,at,size,rot,frame)=>part(bucket,new BoxGeometry(...size),tint,at,rot,frame);
  const drum=(bucket,tint,at,r,h,rot,frame)=>part(bucket,new CylinderGeometry(r,r,h,16),tint,at,rot,frame);
  const seatFrame=transform(listeningSeat.position,[0,facingYaw(listeningSeat.position,listeningSeat.target),0]);
  box(fixed,"#343e4f",[-1,.17,1],[5,.045,3.1]);
  box(fixed,"#b7a28c",[0,.39,0],[1.42,.12,1.48],undefined,seatFrame);
  box(fixed,"#54616e",[0,.59,.07],[1.21,.31,1.27],undefined,seatFrame);
  box(fixed,"#53616e",[0,1.12,-.46],[1.21,1.02,.30],[-.14,0,0],seatFrame);
  box(fixed,"#a09ba8",[.21,.88,-.25],[.65,.62,.2],[.2,.1,-.13],seatFrame);
  for(const s of [-1,1]) {
    box(fixed,"#c2ad93",[s*.72,.83,.02],[.15,.095,1.47],undefined,seatFrame);
    for(const z of [-.55,.56])box(fixed,"#af9880",[s*.57,.19,z],[.10,.36,.11],undefined,seatFrame);
  }
  box(fixed,"#c6b29a",[-2,.55,-2.6],[4.4,.79,.8]);
  for(const x of [-3.2,-2,-.8])box(fixed,"#d3bba0",[x,.53,-2.18],[1.15,.63,.018]);
  for(const x of [-3.65,-.35]){
    box(fixed,"#282f38",[x,1.32,-2.6],[.47,.72,.39]);
    for(const [dy,r] of [[-.13,.11],[.18,.055]])
      drum(fixed,"#657987",[x,1.32+dy,-2.386],r,.012,[Math.PI/2,0,0]);
  }
  const player=transform([-2,1,-2.55]);
  box(playable,"#c7b39d",[0,.05,0],[1.28,.13,.94],undefined,player);
  box(playable,"#343d46",[0,.125,0],[1.22,.025,.87],undefined,player);
  drum(playable,"#151b25",[-.13,.165,0],.39,.025,undefined,player);
  drum(playable,"#668f7b",[-.13,.182,0],.115,.006,undefined,player);
  box(playable,"#bcc2c7",[.37,.22,.0],[.032,.032,.47],[0,-.16,0],player);
  box(playable,"#d2b89b",[-.3,.75,1],[1.8,.08,1.1]);
  for(const x of [-.95,.35])box(playable,"#5c646a",[x,.45,1],[.045,.55,.045]);
  box(playable,"#708681",[-.56,.81,1],[.43,.04,.44]);
  const piano=transform([1.65,.99,1.8],[0,-.2,0]);
  box(fixed,"#202d3b",[0,0,0],[2.5,.16,.6],undefined,piano);
  for(let i=0;i<36;i++)box(fixed,"#d5dbde",[(i-17.5)*.064,.10,.075],[.059,.065,.4],undefined,piano);
  for(let i=0;i<25;i++)if(i%7!==2&&i%7!==6)
    box(fixed,"#151d27",[(i-12)*.091,.16,-.02],[.035,.075,.22],undefined,piano);
  for(const s of [-1,1])box(fixed,"#526272",[s*.1,-.46,0],[.052,1.86,.052],[0,0,s*1.1],piano);
  const finish=parts=>{const merged=mergeGeometries(parts); for(const g of parts)g.dispose();return merged;};
  return {fixtures:finish(fixed),records:finish(playable)};
}
