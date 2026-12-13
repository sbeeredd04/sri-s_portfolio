"use client";
import {useEffect, useRef} from "react";
import {useFrame} from "@react-three/fiber";
import SoftHuman from "./SoftHuman";
import site from "../../lib/prototype-hall-layout.json";

export default function FoundryPrototypeHall({root,animate,showStream,onVisit}) {
  const pose=useRef({}), clock=useRef(0);
  useEffect(()=>{
    const stream=root.getObjectByName("Made_Hall_Watershed");
    if(!stream)return;
    stream.visible=showStream;
    return ()=>{stream.visible=true;};
  },[root,showStream]);
  useFrame((_,dt)=>{
    if(animate)clock.current+=Math.min(dt,.05);
    // Stand clear of the table. One hand rests near its rim; the other follows
    // the cut through the terrain when the stream overlay has been revealed.
    const point=showStream ? (1+Math.sin(clock.current*1.18))*.5 : .14;
    pose.current.left=[-.19,1.03,.29];
    pose.current.right=[.18+.11*point,1.14+.04*point,.34+.18*point];
  },-1);
  const [x,ground,z]=site.center;
  const [bx,,bz]=site.bench;
  return <group name="PrototypeHall_Modelmaker" position={[x+bx+2.30,ground+.2,z+bz-.23]} rotation={[0,-Math.PI/2,0]}
    onClick={e=>{if(e.delta<=4){e.stopPropagation();onVisit("prototype-bench")}}}>
    <SoftHuman variation={1} color="#577b83" pose={pose} animate={animate}/>
  </group>;
}
