"use client";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { buildMadeWorkbench } from "../../lib/made-workbench.mjs";
import { coverArtwork } from "./WorkbenchNotebook";
import ProjectFolio from "./ProjectFolio";

function Notebook({ book, active, onVisit, onOpen, onHover }) {
  const texture=useMemo(()=>coverArtwork(book),[book]);
  useEffect(()=>()=>texture.dispose(),[texture]);
  return <group onClick={event=>{
    event.stopPropagation();if(event.delta>4)return;
    if(active)onOpen(book.id);else onVisit('workbench');
  }} onPointerMove={event=>{event.stopPropagation();onHover?.(`Read ${book.name}`,event,'pointer');}}
    onPointerOut={event=>onHover?.('',event)}>
    <mesh geometry={book.binding} castShadow receiveShadow>
      <meshStandardMaterial color={book.color} roughness={.83}/>
    </mesh>
    <mesh geometry={book.pages} castShadow receiveShadow>
      <meshStandardMaterial color="#e9ddc5" roughness={.92}/>
    </mesh>
    <mesh position={book.coverPosition} rotation={book.rotation}>
      <planeGeometry args={book.coverSize}/><meshStandardMaterial map={texture} roughness={.85}/>
    </mesh>
  </group>;
}
export default function MadeWorkbench({active,animate,night,onVisit,onOpen,onHover,folio}) {
  const built=useMemo(buildMadeWorkbench,[]);
  useEffect(()=>()=>{
    Object.values(built.geometry).forEach(g=>g.dispose());
    built.books.forEach(book=>{book.binding.dispose();book.pages.dispose();});
  },[built]);
  return <group name="MadeWorkbenchContents">
    {Object.entries(built.geometry).filter(([key])=>!folio?.project || key!=="walnut").map(([key,geometry])=><mesh key={key} geometry={geometry} castShadow={key!=='glow'} receiveShadow>
      <meshStandardMaterial color={{brass:'#725332',shade:'#506e60',glow:'#ffdfac',walnut:'#795336'}[key]}
        roughness={key==='brass'?.43:.75} metalness={key==='brass'?.6:0}
        side={key==='shade'?THREE.DoubleSide:THREE.FrontSide}
        emissive={key==='glow'?'#ffbf70':'#000000'} emissiveIntensity={night?2:.5}/>
    </mesh>)}
    {folio?.project ? <ProjectFolio {...folio} animate={animate} night={night} onHover={onHover}/> :
      built.books.map(book=><Notebook key={book.id} {...{book,active,onVisit,onHover}} onOpen={folio?.onSelect || onOpen}/>)}
  </group>;
}
