"use client";
import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { BufferGeometry, BufferAttribute, Vector3 } from "three";
import { seaHeight } from "../../lib/sea-motion.mjs";
import { regions } from "../../lib/world-layout.mjs";
import { cove } from "../../lib/tidal-cove.mjs";
import { coveBoatsSource } from "../../lib/cove-boats-source.mjs";

const court = regions.find(region => region.id === "court");
const stations = 11, sides = 6;
function mooringLine() {
  const geometry = new BufferGeometry();
  const indices = [];
  for (let i = 0; i < stations-1; i++) for (let j = 0; j < sides; j++) {
    const a = i*sides+j, b = i*sides+(j+1)%sides;
    indices.push(a,b,a+sides,b,b+sides,a+sides);
  }
  geometry.setIndex(indices);
  geometry.setAttribute("position",new BufferAttribute(new Float32Array(stations*sides*3),3));
  geometry.setAttribute("normal",new BufferAttribute(new Float32Array(stations*sides*3),3));
  return geometry;
}

export default function CoveBoats({water}) {
  const {scene} = useGLTF(coveBoatsSource);
  const asset = useMemo(() => {
    const boats = scene.clone(true);
    boats.traverse(node => {
      if (node.isMesh) { node.castShadow = true; node.receiveShadow = true; }
    });
    return {boats, hull:boats.getObjectByName("CoveKayak_Mooring"), line:mooringLine(),
      from:new Vector3(...cove.cleat), bow:new Vector3(), mid:new Vector3(),
      tangent:new Vector3(), side:new Vector3(), up:new Vector3(), phase:NaN, wind:NaN};
  }, [scene]);
  useEffect(() => () => asset.line.dispose(),[asset]);
  useFrame(() => {
    const {hull,line,from,bow,mid,tangent,side,up} = asset;
    const t = water.time.value, wind = water.wind.value*15;
    if (asset.phase === t && asset.wind === wind) return;
    asset.phase = t; asset.wind = wind;
    const [x,,z] = cove.kayak;
    const swell = (dx,dz) => seaHeight(court.center.x+x+dx,court.center.z+z+dz,t,wind);
    hull.position.set(x,swell(0,0),z);
    hull.rotation.z = Math.atan2(swell(1.55,0)-swell(-1.55,0),3.1);
    hull.rotation.x = -Math.atan2(swell(0,.34)-swell(0,-.34),.68);
    bow.fromArray(cove.bowEye).applyQuaternion(hull.quaternion).add(hull.position);
    const positions = line.attributes.position, normals = line.attributes.normal;
    for (let i=0;i<stations;i++) {
      const u=i/(stations-1);
      mid.lerpVectors(from,bow,u);
      mid.y-=.68*u*(1-u);
      tangent.subVectors(bow,from);
      tangent.y-=.68*(1-2*u);
      tangent.normalize();
      side.set(0,1,0).cross(tangent).normalize();
      up.crossVectors(tangent,side);
      for (let j=0;j<sides;j++) {
        const angle=j*Math.PI*2/sides, cos=Math.cos(angle), sin=Math.sin(angle);
        const nx=side.x*cos+up.x*sin, ny=side.y*cos+up.y*sin, nz=side.z*cos+up.z*sin;
        positions.setXYZ(i*sides+j,mid.x+.012*nx,mid.y+.012*ny,mid.z+.012*nz);
        normals.setXYZ(i*sides+j,nx,ny,nz);
      }
    }
    positions.needsUpdate=true; normals.needsUpdate=true;
    if (!line.boundingSphere) {line.computeBoundingSphere();line.boundingSphere.radius+=.3;}
  });
  return <>
    <primitive object={asset.boats} dispose={null}/>
    <mesh geometry={asset.line} name="CoveKayak_BowLine">
      <meshStandardMaterial color="#d5b88f" roughness={.88}/>
    </mesh>
  </>;
}
