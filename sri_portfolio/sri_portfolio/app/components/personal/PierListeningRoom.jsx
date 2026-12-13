"use client";
import { useEffect, useMemo } from "react";
import PaperPendant from "./PaperPendant";
import { RecordCrate } from "./ListeningFurniture";
import { BotanicalPlant, Sign } from "./StreetFurniture";
import { buildPierListeningRoom } from "../../lib/pier-listening-room.mjs";
import { listeningPendants } from "../../lib/entertainment-layout.mjs";

export default function PierListeningRoom({ night, animate, onOpen, onHover, onCue, hearth }) {
  const built=useMemo(buildPierListeningRoom,[]);
  useEffect(()=>()=>{built.fixtures.dispose();built.records.dispose();},[built]);
  return <>
    <mesh name="Pier_ListeningFurniture" geometry={built.fixtures}><meshStandardMaterial vertexColors roughness={.8}/></mesh>
    <mesh name="Pier_RecordConsole" geometry={built.records} onClick={e=>{if(e.delta<=4){e.stopPropagation();onOpen("music");}}}>
      <meshStandardMaterial vertexColors roughness={.65}/>
    </mesh>
    <Sign title="v4 / an idea in sound" subtitle="MADE BY SRI" accent="#8ac8a5" position={[-2,.53,-2.155]} size={[1.03,.24]} />
    <RecordCrate position={[-4.1,.15,2.75]} onOpen={onOpen}/>
    {hearth}
    {[[[3.75,.15,-3],1.3],[[-4.45,.15,-1],1.4],[[3.7,.15,3],.8]].map(([position,scale])=>
      <BotanicalPlant key={position[0]} position={position} scale={scale}/>)}
    {listeningPendants.map((position,i)=><PaperPendant key={i} {...{position,night,animate,onHover,onCue}} distant/>)}
  </>;
}
