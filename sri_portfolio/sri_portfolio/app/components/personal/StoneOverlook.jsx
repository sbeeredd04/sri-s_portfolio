"use client";
import {useGLTF} from "@react-three/drei";
import {Suspense,useMemo,useState} from "react";
import {useFrame} from "@react-three/fiber";
import {worldPoint} from "../../lib/world-layout.mjs";
import {overlookPoint} from "../../lib/out-there-overlook.mjs";
import {source as distanceSource} from "../../lib/out-there-overlook-distance-source.mjs";
import {source} from "../../lib/out-there-stone-overlook-source.mjs";

const center=worldPoint("trail",overlookPoint(0,3));

function Assembly({file,stop,onVisit}) {
  const {scene}=useGLTF(file);
  const overlook=useMemo(()=>{
    const copy=scene.clone(true);
    copy.traverse(node=>{
      if(node.isMesh){node.receiveShadow=true;node.castShadow=true;}
    });
    return copy;
  },[scene]);
  return <primitive object={overlook} dispose={null} onClick={event=>{
    if(event.delta>4)return;
    const detail=/Sockets|Bolts|StormwoodRails/.test(event.object.name);
    const destination=detail && stop==="stone-overlook" ? "stone-overlook-rail" : "stone-overlook";
    if(destination!==stop){event.stopPropagation();onVisit?.(destination);}
  }}/>;
}

export default function StoneOverlook({stop,onVisit}) {
  const focused=stop?.startsWith("stone-overlook");
  const [near,setNear]=useState(false);
  useFrame(({camera})=>{
    if(focused)return;
    const distance=camera.position.distanceToSquared(center);
    if(!near && distance<11**2)setNear(true);
    else if(near && distance>14**2)setNear(false);
  });
  return <Suspense fallback={null}>
    <Assembly file={focused || near ? source : distanceSource} stop={stop} onVisit={onVisit}/>
  </Suspense>;
}
