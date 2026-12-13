"use client";
import { useLayoutEffect, useRef } from "react";
import { useThree } from "@react-three/fiber";
import { cinemaSeats } from "../../lib/entertainment-layout.mjs";
import { instancePierSeats } from "../../lib/instance-pier-seats.mjs";
import CinemaSeat from "./CinemaSeat";

export default function PierCinemaSeats() {
  const source=useRef(), display=useRef(),invalidate=useThree(s=>s.invalidate);
  useLayoutEffect(()=>{
    const row=instancePierSeats(source.current,cinemaSeats);
    display.current.add(row);
    invalidate();
    return ()=>{
      row.removeFromParent();
      row.children.forEach(batch=>batch.dispose());
    };
  },[invalidate]);
  return <>
    <group ref={source} visible={false}><CinemaSeat position={[0,0,0]} yaw={0}/></group>
    <group ref={display}/>
  </>;
}
