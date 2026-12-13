"use client";
import { Suspense, useMemo, useRef, useState } from "react";
import {useGLTF,useTexture} from "@react-three/drei";
import {useFrame} from "@react-three/fiber";
import {Vector3,SRGBColorSpace,PlaneGeometry} from "three";
import PlateResident from "./PlateResident";
import FittedSurface from "./FittedSurface";
import sources from "../../lib/waterfront/sources.json";
import {editionNumber,shopPoint,waterfrontFor,waterfrontPractical,waterfrontStudyId,waterfrontSelection,waterfrontPaths,workPosition} from "../../lib/waterfront-workshops.mjs";

function WorkPrint({site,working,playing}) {
  const map=useTexture("/station-library/editions/"+site.district+".webp");
  map.colorSpace=SRGBColorSpace;
  const proof=useRef(), label=useRef(), tonearm=useRef();
  const home=site.district==="home", record=site.district==="after-hours";
  const [x,y,z]=workPosition(site,editionNumber(site));
  const base=shopPoint(site.hero,x,y,z);
  useFrame((_,dt)=>{
    if (record && working && playing && label.current) label.current.rotation.z+=dt*3.49;
    if(record && tonearm.current) {
      const angle=working?.32:-.56;
      tonearm.current.rotation.y=playing ? angle+(tonearm.current.rotation.y-angle)*Math.exp(-dt*6) : angle;
    }
    if (!record && !home && proof.current) {
      const target=working?-.578:-.39;
      proof.current.position.x=playing ? target+(proof.current.position.x-target)*Math.exp(-dt*6) : target;
    }
  });
  return <group position={base} rotation-y={site.hero%2?Math.PI:0}>
    <mesh position={record?[.09,1.27,-.21]:home?[-.11,.847,.002]:[-.57,.870,0]} ref={proof} rotation-x={record?-.12:-Math.PI/2}>
      <planeGeometry args={record?[.50,.50]:home?[.45,.32]:[.25,.41]}/>
      <meshStandardMaterial key={home&&working?"exposed":"paper"} map={home&&!working?null:map} polygonOffset polygonOffsetFactor={-1} color={home&&!working?"#eee8d8":"white"} roughness={.81}/>
    </mesh>
    {record && <group position={[-.44,.979,0]} rotation-x={-Math.PI/2}><group ref={label}><mesh>
      <circleGeometry args={[.09,24]}/><meshStandardMaterial map={map} roughness={.6}/></mesh></group></group>}
    {record && <group ref={tonearm} position={[-.215,.975,-.16]}>
      <mesh position-y={.01}><cylinderGeometry args={[.023,.031,.044,12]}/><meshStandardMaterial color="#a59779" metalness={.5}/></mesh>
      <mesh position={[-.036,.030,.105]} rotation={[-.03,-.32,0]}><boxGeometry args={[.015,.014,.228]}/><meshStandardMaterial color="#c3bfab" metalness={.67}/></mesh>
      <mesh position={[-.077,.016,.207]} rotation-y={-.32}><boxGeometry args={[.033,.021,.046]}/><meshStandardMaterial color="#c55f36"/></mesh>
    </group>}
    {!record && <mesh position={home?[.43,1.10,-.22]:[.09,1.64,-.26]} rotation-x={-.12}>
      <planeGeometry args={home?[.42,.32]:[.54,.41]}/><meshStandardMaterial map={map} roughness={.94}/></mesh>}
    {!record && <mesh position={home?[.43,.94,-.25]:[.09,1.43,-.29]}><boxGeometry args={[.045,.56,.040]}/><meshStandardMaterial color="#544d3e"/></mesh>}
  </group>;
}

function ShopFascias({site}) {
  const map=useTexture("/station-library/editions/"+site.district+"-fascias.webp");
  map.colorSpace=SRGBColorSpace;
  const signs=useMemo(()=>site.shops.map((name,i)=>{
    const geo=new PlaneGeometry(2.5,.625), uv=geo.getAttribute("uv");
    for(let p=0;p<uv.count;p++)uv.setXY(p,(i%2+.01+uv.getX(p)*.98)/2,
      (3-Math.floor(i/2)+.012+uv.getY(p)*.976)/4);
    return {geo,position:shopPoint(i,-site.widths[i]*.28,2.03,.17),yaw:i%2?Math.PI:0,name};
  }),[site]);
  return signs.map(sign=><mesh key={sign.name} position={sign.position} rotation-y={sign.yaw} geometry={sign.geo}>
    <meshStandardMaterial map={map} roughness={.78} emissive="#fff0d4" emissiveMap={map} emissiveIntensity={.16}/>
  </mesh>);
}

function TaskFixtureLens({selection}) {
  const {site,bay,number}=selection;
  const fixture=waterfrontPractical(site.region,waterfrontStudyId(site,number));
  return <mesh position={fixture.local} rotation-y={bay%2?Math.PI:0}>
    <boxGeometry args={[.74,.014,number>=33?.046:.103]}/><meshBasicMaterial color={fixture.color} toneMapped={false}/>
  </mesh>;
}

function BellBuoy({model,shore,playing}) {
  const body=useMemo(()=>model.getObjectByName("Shared_Shore_12"),[model]);
  const pivot=useMemo(()=>new Vector3(...shore[12].origin),[shore]);
  const rest=useMemo(()=>body?.position.clone().sub(pivot),[body,pivot]);
  const lightOffset=useMemo(()=>new Vector3(0,1.797,0),[]);
  const lamp=useRef(),phase=useRef(0);
  useFrame((_,dt)=>{
    if(!body || !playing)return;
    phase.current+=Math.min(dt,.08);
    body.rotation.x=.018*Math.sin(phase.current*.76);
    body.rotation.z=.024*Math.sin(phase.current*.59+.3);
    body.position.copy(rest).applyQuaternion(body.quaternion).add(pivot);
    if(lamp.current) {
      lamp.current.position.copy(lightOffset).applyQuaternion(body.quaternion).add(pivot);
      lamp.current.quaternion.copy(body.quaternion);
    }
  });
  return <>
    <mesh position={[44.48,1.69,-1.99]}><boxGeometry args={[.296,.012,.168]}/><meshBasicMaterial color="#fff3ce" toneMapped={false}/></mesh>
    <mesh ref={lamp} position={[pivot.x,pivot.y+1.797,pivot.z]}><cylinderGeometry args={[.146,.146,.178,20]}/><meshBasicMaterial color="#ffe9aa" toneMapped={false}/></mesh>
  </>;
}

function Workshops({site,working,playing,selection}) {
  const {scene}=useGLTF(sources[site.district]);
  const building=useMemo(()=>scene.clone(true),[scene]);
  const skip={home:10,"after-hours":13,fieldnotes:10}[site.district];
  return <group position={site.origin} rotation-y={site.yaw} name={"Workshops_"+site.district}>
    <primitive object={building} dispose={null}/>
    {site.shore && <BellBuoy model={building} shore={site.shore} playing={playing}/>}
    {selection?.study && !selection.study.eye && <TaskFixtureLens selection={selection}/>}
    {site.district==="after-hours" && <FittedSurface part="skate" position={shopPoint(site.equipment[0],...workPosition(site,18))} rotation-y={Math.PI}/>}
    <Suspense fallback={null}><ShopFascias site={site}/></Suspense>
    <Suspense fallback={null}><WorkPrint site={site} working={working} playing={playing}/></Suspense>
    {site.shops.map((_,bay)=>{
      const n=10+bay;
      if(n===skip)return null;
      // Employees stand behind the jambs, facing out into the shop and its queue.
      return <group key={n} position={shopPoint(bay,1.12,.185,-1.71)} rotation-y={bay%2?Math.PI+.24:-.24}>
        <PlateResident district={site.district} number={n} detailed={selection?.bay===bay}/>
      </group>;
    })}
  </group>;
}

function Gangway({site}) {
  const pose=useMemo(()=>{
    const [{a,b}]=waterfrontPaths(site);const start=new Vector3(...a),end=new Vector3(...b);
    const delta=end.clone().sub(start);
    return {center:end.clone().add(start).multiplyScalar(.5),yaw:Math.atan2(-delta.z,delta.x),pitch:Math.atan2(delta.y,Math.hypot(delta.x,delta.z)),length:delta.length()};
  },[site]);
  const side=site.district==="fieldnotes"?"#b8b8a1":site.district==="home"?"#454c55":"#66847f";
  return <group position={pose.center} rotation-y={pose.yaw}><group rotation-z={pose.pitch}>
    <mesh position-y={-.08}><boxGeometry args={[pose.length,.16,2.52]}/><meshStandardMaterial color="#8b7766" roughness={.86}/></mesh>
    {[-1.21,1.21].map(z=><group key={z} position-z={z}>
      {[.53,1.03].map(y=><mesh key={y} position-y={y}><boxGeometry args={[pose.length,.055,.06]}/><meshStandardMaterial color={side}/></mesh>)}
      {Array.from({length:Math.ceil(pose.length/2.3)+1},(_,i)=><mesh key={i} position={[-pose.length/2+pose.length*i/Math.ceil(pose.length/2.3),.52,0]}>
        <boxGeometry args={[.075,1.03,.075]}/><meshStandardMaterial color={side}/></mesh>)}
    </group>)}
  </group></group>;
}
export default function WaterfrontStreet({region,world,stop,playing,working}) {
  const site=waterfrontFor(region);
  const selection=world===region && waterfrontSelection(region,stop);
  const forced=Boolean(selection || world===region && stop==="roam:waterfront");
  const root=useRef(),local=useMemo(()=>new Vector3(),[]);
  const [near,setNear]=useState(false);
  useFrame(({camera})=>{
    if(!site||!root.current||forced)return;
    root.current.worldToLocal(local.copy(camera.position));
    const dx=local.x-site.origin[0],dz=local.z-site.origin[2];
    const x=dx*Math.cos(site.yaw)-dz*Math.sin(site.yaw),z=dx*Math.sin(site.yaw)+dz*Math.cos(site.yaw);
    const distance=Math.hypot(Math.max(-4-x,0,x-45),local.y-site.origin[1],Math.max(0,Math.abs(z)-10));
    if(!near && distance<33)setNear(true);else if(near && distance>48)setNear(false);
  });
  if(!site)return null;
  return <group ref={root}>{(forced||near) && <Suspense fallback={null}>
    <Workshops site={site} selection={selection} working={working} playing={playing}/><Gangway site={site}/>
  </Suspense>}</group>;
}
