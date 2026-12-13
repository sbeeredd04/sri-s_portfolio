"use client";
import { Suspense, useMemo, useEffect, useLayoutEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { WORLD_RADIUS } from '../../lib/world-layout.mjs';
import { wakeSurfaceHeight } from '../../lib/bay-water-state.mjs';
import { compassCardBearing, pilotLaunch, newVesselPose, sampleVesselPose } from '../../lib/launch-ride.mjs';
import { bayBearing, bayTraffic, vesselProgress } from '../../lib/bay-traffic.mjs';
import PlateResident from "./PlateResident";
import {deckOfficer} from "../../lib/resident-visits.mjs";
import SharedTransitFittings from "./SharedTransitFittings";
import HomeCableSupports from './HomeCableSupports';
import { buildHomeCablePlatforms } from '../../lib/home-cable-platforms.mjs';
import { finishHomePigment,useHomePigment } from './homeSurfacePigment';
import MooredLaunch from './MooredLaunch';
import { fitLaunchCompass } from './launchCompassFace.mjs';
import { homeCableWireGeometry } from '../../lib/home-cable-supports.mjs';
import { bayCraftSource, harborLaunchSource } from '../../lib/bay-craft-source.mjs';
import { homeCableLanes as lanes, newCablePose, sampleCableCar, summitLaneIndex } from '../../lib/home-cables.mjs';

function Cable({line,offset}){
  const geometry=useMemo(()=>homeCableWireGeometry(line,offset),[line,offset]);
  useEffect(()=>()=>geometry.dispose(),[geometry]);
  return <mesh geometry={geometry} raycast={()=>null}><meshStandardMaterial color="#71645a" roughness={.72}/></mesh>;
}
const wakeVertex = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
}
`;
const wakeFragment = `
varying vec2 vUv;
uniform float time;
uniform float daylight;
void main() {
  float distance = 1. - vUv.y;
  float side = abs(vUv.x - .5);
  float edge = abs(side - (.12 + distance * .32));
  float rails = 1. - smoothstep(.012, .075, edge);
  float pulse = pow(.5+.5*sin(distance*41. - time*4. + side*7.), 3.);
  float foam = (1. - smoothstep(.04,.2,side)) * (1. - smoothstep(0.,.48,distance));
  float alpha = (rails*(.26+.74*pulse)*.53 + foam*.32)
    * (1. - smoothstep(.19,1.,distance)) * smoothstep(0.,.07,distance);
  gl_FragColor = vec4(mix(vec3(.035,.066,.095),vec3(.64,.78,.76),daylight),alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;
function Wake({ vessel, clock }) {
  const [width, length, stern] = vessel.wake;
  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry(), positions = new Float32Array(33 * 6), uvs = [], indices = [];
    for (let i = 0; i <= 32; i++) {
      uvs.push(0, 1-i/32, 1, 1-i/32);
      if (i < 32) { const a=i*2; indices.push(a,a+2,a+1,a+1,a+2,a+3); }
    }
    g.setAttribute('position',new THREE.BufferAttribute(positions,3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
    g.setIndex(indices);
    // The wake follows an arc of this length behind the vessel. This sphere
    // includes the outer strip even when the boat is turning across the screen.
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), stern + length + width / 2 + .1);
    return g;
  }, [width, length, stern]);
  const scratch = useMemo(() => ({ p:new THREE.Vector3(), d:new THREE.Vector3() }),[]);
  useEffect(()=>()=>geometry.dispose(),[geometry]);
  useFrame(()=>{
    const time=clock.time.value, perimeter=vessel.line.getLength();
    const head=vesselProgress(vessel, time);
    vessel.line.getPointAt(head, geometry.boundingSphere.center);
    geometry.boundingSphere.center.y = wakeSurfaceHeight;
    const positions=geometry.attributes.position;
    for(let i=0;i<=32;i++) {
      const distance=stern+length*i/32;
      const u=((head-distance/perimeter)%1+1)%1;
      vessel.line.getPointAt(u,scratch.p);
      vessel.line.getTangentAt(u,scratch.d);
      for(let side=0;side<2;side++) {
        const offset=(side-.5)*width;
        const x=scratch.p.x+scratch.d.z*offset, z=scratch.p.z-scratch.d.x*offset;
        positions.setXYZ(i*2+side,x,wakeSurfaceHeight,z);
      }
    }
    positions.needsUpdate=true;
  });
  return <mesh geometry={geometry} raycast={()=>null}>
    <shaderMaterial uniforms={clock} vertexShader={wakeVertex} fragmentShader={wakeFragment} transparent depthWrite={false} side={THREE.DoubleSide}/>
  </mesh>;
}
function PilotBoat({ cardBearing, onCompass }) {
  const { scene } = useGLTF(harborLaunchSource);
  const boat = useMemo(() => scene.getObjectByName("HarborLaunch_Root").clone(true), [scene]);
  const card = useMemo(() => boat.getObjectByName("Launch_CompassCard"), [boat]);
  useLayoutEffect(() => fitLaunchCompass(boat), [boat]);
  const hit = useMemo(() => new THREE.Vector3(), []);
  useFrame(() => { card.rotation.y = cardBearing.current; });
  function inspect(event) {
    if (!onCompass || event.delta > 4) return;
    // Only the first visible surface at the card or its brass rim is actionable.
    card.worldToLocal(hit.copy(event.point));
    if (Math.hypot(hit.x, hit.z) <= .16 && hit.y >= -.05 && hit.y <= .025) {
      event.stopPropagation();
      onCompass();
    }
  }
  return <primitive object={boat} onClick={onCompass ? inspect : undefined}/>;
}

export default function BayTransport({ water, detailedLaunch, onCompass, headingReadout, ridingCable, ridingFerry, seatDown, officerClose }){

  const {scene}=useGLTF(bayCraftSource);
  const assets = useMemo(() => [
    ...bayTraffic.map(({ root }) => root),
    ...lanes.map(() => "Gondola_Root"),
  ].map(name => scene.getObjectByName(name).clone(true)), [scene]);
  const cars = useMemo(()=>assets.slice(bayTraffic.length).map(car=>[
    car.getObjectByName("Gondola_RedShellAndHanger"),car.getObjectByName("Gondola_GlazedPanels")
  ]),[assets]);
  const timber=useHomePigment("home-car-floor",ridingCable);
  useLayoutEffect(()=>{
    const cabin=cars[summitLaneIndex][0],original=cabin.material;
    const working=original.clone();finishHomePigment(working,timber);cabin.material=working;
    return ()=>{cabin.material=original;working.dispose();};
  },[cars,timber]);
  const platforms=useMemo(buildHomeCablePlatforms,[]);
  useEffect(()=>()=>platforms.dispose(),[platforms]);
  const refs = useRef([]);
  const cablePose = useMemo(newCablePose, []);
  const clock = water;
  const pose = useMemo(newVesselPose, []);
  const cardBearing = useRef(0);
  useFrame(() => {
    const t = clock.time.value, wind = clock.wind.value * 15;
    bayTraffic.forEach((vessel, i) => {
      const obj = refs.current[i];
      if (!obj) return;
      sampleVesselPose(vessel, t, wind, pose);
      obj.position.copy(pose.position);
      obj.quaternion.copy(pose.rotation);
      if (vessel === pilotLaunch) {
        if (detailedLaunch) cardBearing.current = compassCardBearing(pose.rotation);
        if (headingReadout?.current) {
          const degrees = bayBearing(pose.tangent.x, pose.tangent.z);
          const label = String(degrees).padStart(3, "0") + "°";
          if (headingReadout.current.textContent !== label) headingReadout.current.textContent = label;
        }
      }
    });
    lanes.forEach((lane,i)=>{
      const obj=refs.current[i + bayTraffic.length];
      if (!obj) return;
      sampleCableCar(i,t,wind,cablePose);
      for(const panel of cars[i]){
        const weights=panel.morphTargetInfluences;
        weights[panel.morphTargetDictionary.HarborDoors]=cablePose.harborDoors;
        weights[panel.morphTargetDictionary.SummitDoors]=cablePose.summitDoors;
      }
      obj.position.copy(cablePose.position);
      obj.quaternion.copy(cablePose.rotation);
    });
  }, -1);
  return <group position={[0,WORLD_RADIUS,0]}>
    {lanes.map(({line,offset},i)=><Cable key={i} {...{line,offset}}/>)}
    {bayTraffic.filter(v=>v.wake&&v.line).map(v=><Wake key={v.id} vessel={v} clock={clock}/>)}
    {assets.map((asset,i) => <group key={i}
      name={bayTraffic[i] === pilotLaunch ? "Station_Ride_pilot-launch" : bayTraffic[i]?.id === "ferry" ? "Station_Ride_ferry-deck" : i === bayTraffic.length + summitLaneIndex ? "Station_Ride_cable-car" : undefined}
      ref={o => {refs.current[i]=o;}}>
      {bayTraffic[i]?.id==="ferry" && <PlateResident district="shared" number={1} position={deckOfficer.feet}
        rotation-y={deckOfficer.facing} detailed={officerClose} streamDistance={22} nearDistance={7}/>}
      {detailedLaunch && (bayTraffic[i] === pilotLaunch || bayTraffic[i]?.id === "moored-launch") ? (
        <Suspense fallback={<primitive object={asset}/>}>
          {bayTraffic[i] === pilotLaunch ? <PilotBoat cardBearing={cardBearing} onCompass={onCompass}/> : <MooredLaunch/>}
        </Suspense>
      ) : <primitive object={asset}/>}
      {((ridingCable && i===bayTraffic.length+summitLaneIndex) || (ridingFerry && bayTraffic[i]?.id==="ferry") || (detailedLaunch && bayTraffic[i]===pilotLaunch)) && <Suspense fallback={null}>
        <SharedTransitFittings seatDown={seatDown} part={i>=bayTraffic.length?"SummitCabinFittings":bayTraffic[i]===pilotLaunch?"PilotLaunchFittings":"PassengerFerryFittings"}/>
      </Suspense>}
    </group>)}
    <mesh name="Home_CableLandingDecks" geometry={platforms} castShadow receiveShadow>
      <meshStandardMaterial vertexColors roughness={.79} metalness={.13} side={THREE.DoubleSide}/>
    </mesh>
    <HomeCableSupports/>
  </group>;
}
