'use client';
import { Suspense, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { bookPress, binderyPressPose } from '../../lib/fieldnotes-bindery-site.mjs';
import { buildBinderPortrait } from '../../lib/bridge-resident-detail.mjs';
import SoftHuman from './SoftHuman';

export default function BinderyPress({ built, material, animate }) {
  const bar=useRef(),shoe=useRef(),clock=useRef(0);
  const first=binderyPressPose(0), hand=useRef(first.pose);
  const {x,z,operator} = bookPress;
  useFrame((_,dt)=>{
    if(!animate || !bar.current || !shoe.current)return;
    clock.current+=Math.min(dt,.05);
    const state=binderyPressPose(clock.current);
    bar.current.rotation.y=state.angle; bar.current.position.y=-state.drop;
    shoe.current.position.y=-state.drop; hand.current=state.pose;
  },-1);
  return <>
    <mesh geometry={built.pressFrame} material={material} castShadow receiveShadow />
    <group ref={bar} position={[x,0,z]} rotation={[0,first.angle,0]}>
      <mesh geometry={built.pressBar} position={[-x,0,-z]} material={material} castShadow receiveShadow />
    </group>
    <mesh ref={shoe} geometry={built.pressShoe} material={material} castShadow receiveShadow />
    <Suspense fallback={null}><group name="Fieldnotes_Bookbinder" position={operator} rotation={[0,Math.PI,0]}>
      <SoftHuman animate={animate} variation={5} color="#ddcda9" closeDetail={buildBinderPortrait} pose={hand} />
    </group></Suspense>
  </>;
}
