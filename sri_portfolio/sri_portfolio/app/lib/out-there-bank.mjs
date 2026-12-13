import {BufferAttribute, MathUtils} from "three";
import {outThereFrame} from "./out-there-p11.mjs";

// The original paint identifies exposed sandstone one large triangle at a time.
// Filter the pigment in bank metres so an outcrop edge can cross a face seam.
export function prepareBankPigment(mesh) {
  const geometry=mesh.geometry;
  if (geometry.hasAttribute("bankStone")) return;
  const p=geometry.getAttribute("position"), c=geometry.getAttribute("color");
  // Blender splits vertices at paint boundaries. Average the normals of
  // coincident points on the bank so the turf can turn across those seams.
  // Preserve the hard break where a rock face drops steeply from its shelf.
  const normal=geometry.getAttribute("normal");
  const sums=new Map(), keys=[];
  for(let i=0;i<p.count;i++){
    const key=p.getX(i)+","+p.getY(i)+","+p.getZ(i);
    const vector=sums.get(key) || [0,0,0];
    vector[0]+=normal.getX(i);vector[1]+=normal.getY(i);vector[2]+=normal.getZ(i);
    sums.set(key,vector);keys.push(key);
  }
  for(const vector of sums.values()){
    const length=Math.hypot(...vector)||1;
    for(let j=0;j<3;j++)vector[j]/=length;
  }
  for(let i=0;i<p.count;i++){
    const [x,y,z]=sums.get(keys[i]);
    if(x*normal.getX(i)+y*normal.getY(i)+z*normal.getZ(i)>.68)
      normal.setXYZ(i,x,y,z);
  }
  normal.needsUpdate=true;
  const bounds=geometry.boundingBox ?? (geometry.computeBoundingBox(), geometry.boundingBox);
  const cell=1.35*outThereFrame.unitsPerMetre;
  const sx=mesh.scale.x/cell, sz=mesh.scale.z/cell;
  const nx=Math.ceil((bounds.max.x-bounds.min.x)*sx)+3;
  const nz=Math.ceil((bounds.max.z-bounds.min.z)*sz)+3;
  const weight=new Float32Array(nx*nz), sum=new Float32Array(nx*nz);
  const px=i=>(p.getX(i)-bounds.min.x)*sx+1;
  const pz=i=>(p.getZ(i)-bounds.min.z)*sz+1;
  for(let i=0;i<p.count;i++){
    const j=Math.round(pz(i))*nx+Math.round(px(i));
    sum[j]+=MathUtils.smoothstep((c.getX(i)-c.getY(i))/Math.max(.001,c.getX(i)),.13,.32);
    weight[j]++;
  }
  const smooth=new Float32Array(sum.length);
  for(let z=0;z<nz;z++)for(let x=0;x<nx;x++){
    let total=0, amount=0;
    for(let dz=-3;dz<=3;dz++)for(let dx=-3;dx<=3;dx++){
      if(x+dx<0||x+dx>=nx||z+dz<0||z+dz>=nz)continue;
      const j=(z+dz)*nx+x+dx;
      if(!weight[j])continue;
      const w=Math.exp(-(dx*dx+dz*dz)*.32);
      total+=w*sum[j]/weight[j]; amount+=w;
    }
    smooth[z*nx+x]=amount?total/amount:0;
  }
  const mask=new Uint8Array(p.count);
  for(let i=0;i<p.count;i++){
    const x=px(i),z=pz(i),ix=Math.floor(x),iz=Math.floor(z),j=iz*nx+ix;
    const lo=MathUtils.lerp(smooth[j],smooth[j+1],x-ix);
    const hi=MathUtils.lerp(smooth[j+nx],smooth[j+nx+1],x-ix);
    mask[i]=Math.round(255*MathUtils.lerp(lo,hi,z-iz));
  }
  geometry.setAttribute("bankStone",new BufferAttribute(mask,1,true));
}
