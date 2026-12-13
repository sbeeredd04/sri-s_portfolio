"use client";
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { CanvasTexture, SRGBColorSpace } from "three";
import { drawWorkshopSlide, workshopLayout as site, workshopPerformance, workshopFrame } from "../../lib/soda-workshop.mjs";
import SoftHuman from "./SoftHuman";

export default function FoundryWorkshop({root, animate, lesson, run, onVisit}) {
  const clock=useRef(7), coach=useRef(null);
  const pose=useRef({}), walking=useRef({speed:0,paused:true});
  const student=useRef({right:[.23,1.02,.23],left:[-.18,.99,.23]});
  const cart=useMemo(()=>{
    const mesh=root.getObjectByName("Made_WorkshopProjectorCart");
    return mesh ? {mesh,at:mesh.position.x} : null;
  },[root]);
  const trace=useRef({run:0,seconds:0,stage:-1});
  const slide=useMemo(()=>{
    const canvas=document.createElement("canvas");canvas.width=720;canvas.height=390;
    drawWorkshopSlide(canvas.getContext("2d"),lesson);
    const texture=new CanvasTexture(canvas);texture.colorSpace=SRGBColorSpace;
    return texture;
  },[lesson]);
  useEffect(()=>()=>slide.dispose(),[slide]);
  useEffect(()=>()=>{if(cart)cart.mesh.position.x=cart.at},[cart]);
  useFrame((_,dt)=>{
    if(!cart || !coach.current)return;
    if(animate)clock.current+=Math.min(.05,dt);
    if(run){
      const state=trace.current;
      if(state.run!==run){state.run=run;state.seconds=animate?0:1.6;state.stage=-1;}
      if(animate)state.seconds+=Math.min(.05,dt);
      const frame=workshopFrame(state.seconds);
      if(state.stage!==frame){
        drawWorkshopSlide(slide.image.getContext("2d"),lesson,frame);slide.needsUpdate=true;state.stage=frame;
      }
    }
    const {offset,speed,point}=workshopPerformance(clock.current,Boolean(lesson));
    cart.mesh.position.x=cart.at+offset;
    coach.current.position.x=site.cart[0]+site.coachOffset[0]+offset;
    walking.current.speed=speed;
    walking.current.paused=!animate;
    // Face the projection. At the stop the right hand moves from the push bar to the diagram.
    pose.current.left=[-.23,.99,.31];
    pose.current.right=[.23,.99+point*.53,.31+point*.19];
  },-1.25);
  return <group name="Foundry_WorkshopPeople" onClick={e=>{if(e.delta<=4){e.stopPropagation();onVisit("workshop-class")}}}>
    <mesh name="Workshop_LessonSlide" position={[site.screen[0]+.034,site.screen[1],site.screen[2]]} rotation={[0,Math.PI/2,0]}>
      <planeGeometry args={site.screenSize}/><meshBasicMaterial map={slide} toneMapped={false}/>
    </mesh>
    <group name="Workshop_Instructor" ref={coach} position={[site.cart[0]+site.coachOffset[0]+site.travel,site.floor,site.cart[2]]} rotation={[0,-Math.PI/2,0]}>
      <SoftHuman variation={3} color="#386a71" phase={2.7} animate={animate} pose={pose} motion={walking}/>
    </group>
    <group name="Workshop_Learner" position={site.learner} rotation={[0,-1.95,0]}>
      <SoftHuman variation={0} color="#a65c45" phase={.8} animate={animate} pose={student}/>
    </group>
  </group>;
}
