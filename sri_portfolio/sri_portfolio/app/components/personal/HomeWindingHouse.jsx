"use client";
import { Fragment, useCallback, useLayoutEffect, useRef, useState } from "react";
import { createPortal, useFrame } from "@react-three/fiber";
import { Color } from "three";
import layout from "../../lib/home-winding-layout.json";
import PlateResident from "./PlateResident";
import SharedIslandAsset from "./SharedIslandAsset";
import { homeWindingSource,homeWindingDistantSource } from "../../lib/home-winding-source.mjs";
import { setWindingDrive, windingDrive } from "../../lib/home-winding.mjs";


export default function HomeWindingHouse({water,daylight,distant,onVisit}) {
  const parts=useRef({});
  const house=useRef();
  const [anchors,setAnchors]=useState([]);
  const configure=useCallback(mesh=>{
    const component={Ridge_Headwheel:"wheel",Ridge_Inspection_Cage:"cage",Ridge_Counterweight:"weight"}[mesh.name];
    if(component)parts.current[component]=mesh;
    // A single opaque palette preserves the negative space between the actual
    // steel ribs. Only the inset operating-room panes and signal marks light up.
    const material=mesh.material;
    material.onBeforeCompile=shader=>{
      shader.uniforms.uRidgeAmber={value:new Color("#ffbe65")};
      shader.uniforms.uRidgeCyan={value:new Color("#7fd8cf")};
      shader.uniforms.uRidgeDusk={value:Math.max(.03,1-daylight)};
      shader.fragmentShader=`uniform vec3 uRidgeAmber, uRidgeCyan;
        uniform float uRidgeDusk;
        ${shader.fragmentShader}`.replace("#include <emissivemap_fragment>",`
        #include <emissivemap_fragment>
        float amber=1.-smoothstep(.012,.036,distance(vColor.rgb,uRidgeAmber));
        float cyan=1.-smoothstep(.012,.036,distance(vColor.rgb,uRidgeCyan));
        totalEmissiveRadiance+=(uRidgeAmber*amber*.94+uRidgeCyan*cyan*1.12)*(.10+uRidgeDusk);
      `);
    };
    material.customProgramCacheKey=()=>"ridge-operating-lights";
  },[daylight]);
  useLayoutEffect(()=>{
    setAnchors(distant ? [] : layout.crew.map(({anchor})=>house.current.getObjectByName(anchor)));
  },[distant,configure]);
  useFrame(()=>{
    if(!distant) setWindingDrive(parts.current,windingDrive(water.time.value));
  });
  return <group ref={house}><SharedIslandAsset source={distant?homeWindingDistantSource:homeWindingSource} configure={configure}
    onClick={event=>{
      if(distant || event.delta>4) return;
      event.stopPropagation();
      onVisit();
    }}/>
    {anchors.map((anchor,i)=>anchor && <Fragment key={anchor.uuid}>{createPortal(<PlateResident district="home" number={layout.crew[i].plate}
      streamDistance={42} nearDistance={9}/>,anchor)}</Fragment>)}
  </group>;
}
