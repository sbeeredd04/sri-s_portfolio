"use client";
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { Box, Rod, Rods } from "./ScenePrimitives";
import {
  Sign,
  BotanicalPlant,
  Bench,
  PavedWalks,
} from "./StreetFurniture";
import PaperPendant from "./PaperPendant";
import PierListeningRoom from "./PierListeningRoom";
import FittedSurface from "./FittedSurface";
import AfterHoursRowing from "./AfterHoursRowing";
import { useRoomTexture } from "./RoomMaterials";
import { WoodFloor, LoungeChair, RecordCrate } from "./ListeningFurniture";
import { Lake, Grove } from "./Landscape";
import { surfaceHeight } from "../../lib/world-layout.mjs";
import { shows } from "../../json/personal";
import CinemaSeat from "./CinemaSeat";
import PierCinemaSeats from "./PierCinemaSeats";
import CinemaScreen from "./CinemaScreen";
import WorkingShoreShop from "./WorkingShoreShop";
import { sceneryDistantSource } from "../../lib/scenic-print-shop-source.mjs";
import { sceneryShop } from "../../lib/scenery-paint-site.mjs";
import CinemaGarden from "./CinemaGarden";
import { stageSource,cutoffLampSource,filmWingSource } from "../../lib/cinema-stage-source.mjs";
import ModelInstances from "./ModelInstances";
import {filmWing} from "../../lib/cinema-film-wing.mjs";
import boothOptics from "../../lib/cinema-booth-optics.json";
import { afterHoursGlazing } from "./afterHoursGlazing.mjs";
import { useGLTF } from "@react-three/drei";
import Signpost from "./Signpost";
import {
  cinemaOrigin,
  cinemaPromenade,
  cinemaApproachAccent,
  cinemaScreen,
  cinemaSeats,
  listeningHearth,
  listeningPendants,
  listeningRoomSign,
  listeningSeat,
  facingYaw,
  entertainmentPaths,
} from "../../lib/entertainment-layout.mjs";

function Turntable({ onOpen, animate }) {
  const record = useRef(),
    wood = useRoomTexture("walnut", 1);
  useFrame((_, dt) => {
    if (animate && record.current)
      record.current.rotation.y += Math.min(dt, 0.05) * 0.3;
  });
  return (
    <group
      onClick={(e) => {
        e.stopPropagation();
        onOpen("music");
      }}
    >
      <Box
        position={[0, 0.05, 0]}
        size={[1.28, 0.13, 0.94]}
        radius={0.035}
        color="#c7b39d"
        map={wood}
        roughness={0.65}
      />
      <Box
        position={[0, 0.125, 0]}
        size={[1.22, 0.025, 0.87]}
        radius={0.02}
        color="#343d46"
        metalness={0.55}
        roughness={0.35}
      />
      <group position={[-0.13, 0.165, 0]} ref={record}>
        <mesh>
          <cylinderGeometry args={[0.39, 0.39, 0.025, 64]} />
          <meshStandardMaterial
            color="#151b25"
            metalness={0.35}
            roughness={0.33}
          />
        </mesh>
        {[0.18, 0.23, 0.28, 0.33, 0.36].map((r) => (
          <mesh key={r} rotation={[Math.PI / 2, 0, 0]} position={[0, 0.015, 0]}>
            <torusGeometry args={[r, 0.0015, 4, 64]} />
            <meshStandardMaterial color="#43505f" roughness={0.3} />
          </mesh>
        ))}
        <mesh position={[0, 0.017, 0]}>
          <cylinderGeometry args={[0.115, 0.115, 0.004, 32]} />
          <meshStandardMaterial color="#668f7b" roughness={0.6} />
        </mesh>
        <mesh position={[0, 0.025, 0]}>
          <cylinderGeometry args={[0.012, 0.012, 0.03, 12]} />
          <meshStandardMaterial color="#d6dce1" metalness={0.8} />
        </mesh>
      </group>
      <mesh position={[0.46, 0.17, -0.27]}>
        <cylinderGeometry args={[0.055, 0.055, 0.09, 24]} />
        <meshStandardMaterial color="#7b858c" metalness={0.8} roughness={0.2} />
      </mesh>
      <Rods
        color="#bcc2c7"
        segments={[
          { from: [0.46, 0.24, -0.27], to: [0.38, 0.24, 0.15], radius: 0.012 },
          { from: [0.38, 0.24, 0.15], to: [0.2, 0.215, 0.26], radius: 0.012 },
        ]}
      />
      <Box
        position={[0.19, 0.21, 0.28]}
        size={[0.045, 0.035, 0.1]}
        color="#87939e"
        radius={0.008}
      />
      <mesh position={[-0.5, 0.15, 0.32]}>
        <cylinderGeometry args={[0.032, 0.032, 0.027, 20]} />
        <meshStandardMaterial color="#b2bdc8" metalness={0.8} />
      </mesh>
    </group>
  );
}
function Speaker({ position }) {
  const fabric = useRoomTexture("fabric", 5);
  return (
    <group position={position}>
      <Box size={[0.47, 0.72, 0.39]} color="#282f38" radius={0.045} />
      <Box
        position={[0, 0, 0.202]}
        size={[0.41, 0.65, 0.008]}
        color="#4b545d"
        map={fabric}
        bumpMap={fabric}
        bumpScale={0.002}
        radius={0.02}
      />
      {[
        [-0.13, 0.11],
        [0.18, 0.055],
      ].map(([y, r], i) => (
        <group key={i} position={[0, y, 0.211]}>
          <mesh>
            <circleGeometry args={[r, 36]} />
            <meshStandardMaterial color="#111b26" roughness={0.52} />
          </mesh>
          <mesh>
            <torusGeometry args={[r, 0.009, 10, 36]} />
            <meshStandardMaterial
              color="#7495a8"
              metalness={0.6}
              roughness={0.28}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
}
function Piano({ position }) {
  const keys = useRef();
  useLayoutEffect(() => {
    const o = new THREE.Object3D();
    for (let i = 0; i < 36; i++) {
      o.position.set((i - 17.5) * 0.064, 0, 0);
      o.updateMatrix();
      keys.current.setMatrixAt(i, o.matrix);
    }
    keys.current.instanceMatrix.needsUpdate = true;
    keys.current.computeBoundingSphere();
  }, []);
  return (
    <group position={position} rotation={[0, -0.2, 0]}>
      <Box size={[2.5, 0.16, 0.6]} color="#202d3b" radius={0.035} />
      <instancedMesh
        ref={keys}
        position={[0, 0.1, 0.075]}
        args={[undefined, undefined, 36]}
        castShadow
      >
        <boxGeometry args={[0.059, 0.065, 0.4]} />
        <meshStandardMaterial color="#d5dbde" roughness={0.36} />
      </instancedMesh>
      {Array.from({ length: 25 }, (_, i) =>
        i % 7 !== 2 && i % 7 !== 6 ? (
          <Box
            key={i}
            position={[(i - 12) * 0.091, 0.16, -0.02]}
            size={[0.035, 0.075, 0.22]}
            color="#151d27"
            radius={0.006}
          />
        ) : null,
      )}
      <Rods
        color="#526272"
        segments={[
          { from: [-1, -0.06, 0], to: [0.75, -0.85, 0], radius: 0.025 },
          { from: [1, -0.06, 0], to: [-0.75, -0.85, 0], radius: 0.025 },
        ]}
      />
    </group>
  );
}
function Fireplace({ animate }) {
  const flame = useRef(), logs = useRef(),
    time = useRef(0);
  useLayoutEffect(() => {
    const log = new THREE.Object3D();
    log.rotation.set(Math.PI/2,0,.1);
    for(let i=0;i<5;i++){
      log.position.set(.75+(i%2)*.2,.12+Math.floor(i/2)*.19,.12);
      log.updateMatrix();
      logs.current.setMatrixAt(i,log.matrix);
    }
    logs.current.instanceMatrix.needsUpdate=true;
    logs.current.computeBoundingSphere();
  },[]);
  const uniforms = useMemo(() => ({ uTime: { value: 0 } }), []);
  useFrame((_, dt) => {
    if (animate) time.current += Math.min(dt, 0.05);
    uniforms.uTime.value = time.current;
  });
  return (
    <group position={listeningHearth.position}>
      <mesh position={[0, 1.1, 0]} scale={[1, 1.4, 0.75]} castShadow>
        <sphereGeometry args={[0.5, 32, 24]} />
        <meshStandardMaterial
          color="#333b43"
          roughness={0.7}
          metalness={0.25}
        />
      </mesh>
      <Rod
        from={[0, 1.55, 0]}
        to={[0, 4.2, 0]}
        radius={0.065}
        color="#404952"
      />
      <mesh position={[0, 1.07, 0.345]}>
        <planeGeometry args={[0.55, 0.66]} />
        <meshStandardMaterial
          color="#421b1b"
          emissive="#bc4a25"
          emissiveIntensity={0.35}
        />
      </mesh>
      <mesh ref={flame} position={listeningHearth.flame}>
        <planeGeometry args={[0.54, 0.64]} />
        <shaderMaterial
          transparent
          depthWrite={false}
          toneMapped={false}
          uniforms={uniforms}
          vertexShader="varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}"
          fragmentShader="varying vec2 vUv;uniform float uTime;void main(){vec2 p=vUv;float x=p.x-.5+sin(p.y*11.-uTime*2.3)*.05;float w=(1.-p.y)*.38;float a=(1.-smoothstep(w*.6,w,abs(x)))*smoothstep(1.,.3,p.y);vec3 c=mix(vec3(1.,.23,.04),vec3(1.,.72,.28),1.-p.y);gl_FragColor=vec4(c,a);}"
        />
      </mesh>

      <instancedMesh ref={logs} args={[undefined,undefined,5]} castShadow>
        <cylinderGeometry args={[.09,.1,.7,18]}/>
        <meshStandardMaterial color="#8b705c" roughness={.94}/>
      </instancedMesh>
    </group>
  );
}
function ListeningHouse({
  fromPier, detailed,
  animate,
  night,
  onOpen,
  onHover,
  onCue,
  authoredCoast,
}) {
  const wood = useRoomTexture("walnut", 1),
    fabric = useRoomTexture("fabric", 8),
    roof = useRef(),
    root = useRef(),
    center = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ camera }) => {
    if (!roof.current) return;
    root.current.getWorldPosition(center);
    const a = THREE.MathUtils.smoothstep(
      camera.position.distanceTo(center),
      13,
      25,
    );
    roof.current.traverse((o) => {
      if (o.isMesh) {
        o.material.transparent = true;
        o.material.opacity = a;
        o.material.depthWrite = a > 0.98;
        o.castShadow = a > 0.98;
        o.visible = a > 0.02;
      }
    });
  });
  return (
    <group ref={root}>
      {!authoredCoast && (
        <>
          <Box
            position={[0, 0.05, 0]}
            size={[10, 0.14, 7.5]}
            color="#493c35"
            roughness={0.68}
            radius={0.02}
          />
          <WoodFloor />
          <Box
            position={[0, 0.3, -3.65]}
            size={[10, 0.4, 0.08]}
            color="#2e4052"
            radius={0.01}
          />
          <mesh position={[0, 2, -3.59]}>
            <planeGeometry args={[9.7, 3.5]} />
            <meshPhysicalMaterial
              color="#56839f"
              roughness={0.18}
              metalness={0.45}
              transparent
              opacity={0.11}
              depthWrite={false}
            />
          </mesh>
          {[-4.9, -2.5, 0, 2.5, 4.9].map((x) => (
            <Rod
              key={x}
              from={[x, 0.15, -3.48]}
              to={[x, 4, -3.48]}
              radius={0.026}
              color="#1f2c3b"
            />
          ))}
          <Box
            position={[-4.95, 2, 0]}
            size={[0.1, 3.9, 7.5]}
            color="#465063"
            map={wood}
            radius={0.015}
          />
          <group ref={roof}>
            <Box
              position={[0, 4.1, 0]}
              size={[10.6, 0.2, 8.2]}
              color="#3a4b62"
              metalness={0.25}
              roughness={0.6}
              radius={0.025}
            />
          </group>
          <mesh
            position={[0, 3.96, 0]}
            rotation={[Math.PI / 2, 0, 0]}
            castShadow
            receiveShadow
          >
            <planeGeometry args={[10, 7.5]} />
            <meshStandardMaterial color="#c6b39b" map={wood} roughness={0.78} />
          </mesh>
          <Rods
            color="#405161"
            segments={[-4.85, 4.85].map((x) => ({
              from: [x, 0.15, 3.65],
              to: [x, 4.1, 3.65],
              radius: 0.035,
            }))}
          />
        </>
      )}
      <Sign
        title="Side B"
        subtitle="THE LISTENING HOUSE"
        accent="#8ac8a5"
        {...listeningRoomSign}
      />
      {detailed && <FittedSurface part="listening"/>}
      {fromPier && detailed ? <PierListeningRoom {...{night,animate,onOpen,onHover,onCue}} hearth={<Fireplace animate={animate}/>} /> : detailed ? (
        <>
          <Box
            position={[-2, 0.55, -2.6]}
            size={[4.4, 0.79, 0.8]}
            color="#c6b29a"
            map={wood}
            radius={0.035}
          />
          {[-3.2, -2, -0.8].map((x) => (
            <Box
              key={x}
              position={[x, 0.53, -2.18]}
              size={[1.15, 0.63, 0.018]}
              color="#d3bba0"
              map={wood}
              radius={0.005}
            />
          ))}
          <group position={[-2, 1, -2.55]}>
            <Turntable animate={animate} onOpen={onOpen} />
          </group>
          <Speaker position={[-3.65, 1.32, -2.6]} />
          <Speaker position={[-0.35, 1.32, -2.6]} />
          <Sign
            title="v4 / an idea in sound"
            subtitle="MADE BY SRI"
            accent="#8ac8a5"
            position={[-2, 0.53, -2.155]}
            size={[1.03, 0.24]}
          />
          <Box
            position={[-1, 0.17, 1]}
            size={[5, 0.045, 3.1]}
            color="#343e4f"
            map={fabric}
            bumpMap={fabric}
            bumpScale={0.002}
            radius={0.025}
          />
          <LoungeChair
            position={listeningSeat.position}
            rotation={[
              0,
              facingYaw(listeningSeat.position, listeningSeat.target),
              0,
            ]}
          />
          <RecordCrate position={[-4.1, 0.15, 2.75]} onOpen={onOpen} />
          <group
            position={[-0.3, 0.75, 1]}
            onClick={(e) => {
              e.stopPropagation();
              onOpen("music");
            }}
          >
            <Box
              size={[1.8, 0.08, 1.1]}
              color="#d2b89b"
              map={wood}
              radius={0.05}
            />
            <Rods
              color="#5c646a"
              segments={[-0.65, 0.65].map((x) => ({
                from: [x, -0.06, 0],
                to: [x, -0.55, 0],
                radius: 0.026,
              }))}
            />
            <Box
              position={[-0.26, 0.06, 0]}
              size={[0.43, 0.04, 0.44]}
              color="#708681"
              radius={0.008}
            />
          </group>
          <Piano position={[1.65, 0.99, 1.8]} />
          <Fireplace animate={animate} />
          <BotanicalPlant
            animate={animate}
            position={[3.75, 0.15, -3]}
            scale={1.3}
          />
          <BotanicalPlant
            animate={animate}
            position={[-4.45, 0.15, -1]}
            scale={1.4}
          />
          <BotanicalPlant
            animate={animate}
            position={[3.7, 0.15, 3]}
            scale={0.8}
          />
          {listeningPendants.map((p, i) => (
            <PaperPendant
              key={i}
              position={p}
              {...{ night, animate, onHover, onCue }}
            />
          ))}
        </>
      ) : (
        <>
          <Box
            position={[-2, 0.7, -2.6]}
            size={[4.4, 1.1, 0.8]}
            color="#726459"
            radius={0.02}
          />
          <Box
            position={[-3, 0.7, 1.35]}
            size={[1.5, 1.2, 1.65]}
            color="#677384"
            radius={0.12}
          />
        </>
      )}
    </group>
  );
}
// Side scattering from the optical port. Attenuate along the light path and
// across the cone so the beam dissolves into the moist air above the walk.
function HarborProjection() {
  const {lens:[x,y,z],shaftLength:length}=boothOptics;
  return <mesh position={[x,y,z+length/2]} rotation-x={Math.PI/2} scale={[1,1,.72]}>
    <cylinderGeometry args={[.51,.079,length,24,1,true]}/>
    <shaderMaterial transparent depthWrite={false} blending={THREE.AdditiveBlending}
      vertexShader={`
        varying vec3 radial,viewRay,axis;
        varying float travel;
        void main(){
          vec4 p=modelViewMatrix*vec4(position,1.);
          radial=normalMatrix*vec3(position.x,0.,position.z);
          axis=normalize(normalMatrix*vec3(0.,1.,0.));
          viewRay=-p.xyz;
          travel=uv.y;
          gl_Position=projectionMatrix*p;
        }`}
      fragmentShader={`
        varying vec3 radial,viewRay,axis;
        varying float travel;
        void main(){
          vec3 ray=viewRay-axis*dot(viewRay,axis);
          float core=clamp(dot(normalize(radial),ray/max(.001,length(ray))),0.,1.);
          float intensity=pow(core,2.)*(1.-smoothstep(.035,.96,travel));
          gl_FragColor=vec4(mix(vec3(.05,.26,.40),vec3(.29,.88,1.),core),.28*intensity);
          #include <colorspace_fragment>
        }`}/>
  </mesh>;
}
function PictureHouse({ channel, onChannelChange, onHover, night, animate, seePier }) {
  const { scene } = useGLTF(stageSource);
  const {scene: wing}=useGLTF(filmWingSource);
  const reelAngle=useRef(0);
  const [projected, setProjected] = useState(channel);
  const requested = useRef(channel);
  const invalidate = useThree((state) => state.invalidate);
  const house = useMemo(() => {
    const model = scene.clone(true);
    model.add(wing.clone(true));
    const daylight={value:1};
    const room=model.getObjectByName("Cinema_Proscenium");
    room.updateMatrix();
    const alloy=room.material.clone();
    // Light the actual wood lining and reel faces under the recessed ceiling
    // strip. The decode transform converts quantized geometry back to metres.
    alloy.onBeforeCompile=shader=>{
      shader.uniforms.roomDecode={value:room.matrix};
      shader.uniforms.ceilingStrip={value:new THREE.Vector3(...boothOptics.lamp)};
      shader.uniforms.boothDaylight=daylight;
      shader.vertexShader="uniform mat4 roomDecode; uniform vec3 ceilingStrip; varying float boothIrradiance;\n"+shader.vertexShader.replace(
        "#include <begin_vertex>",`#include <begin_vertex>
          vec3 metres = (roomDecode * vec4(transformed,1.)).xyz;
          vec3 delta = metres - ceilingStrip;
          delta.x = max(abs(delta.x)-.20,0.);
          float inside = step(-.47,metres.x)*step(metres.x,2.49)*step(4.15,metres.y)
                         *step(metres.y,6.47)*step(-1.23,metres.z)*step(metres.z,-.13);
          boothIrradiance = inside * clamp(-delta.y+.26,.12,1.)/(.72+dot(delta,delta));
        `);
      shader.fragmentShader="varying float boothIrradiance; uniform float boothDaylight;\n"+shader.fragmentShader.replace(
        "#include <emissivemap_fragment>",`#include <emissivemap_fragment>
          totalEmissiveRadiance += diffuseColor.rgb * vec3(1.8,.91,.35)*boothIrradiance*mix(1.2,.78,boothDaylight);
        `);
    };
    room.material=alloy;
    const rooms=model.getObjectByName("Cinema_RewindFurniture");
    rooms.updateMatrix();
    const interiors=rooms.material.clone();
    interiors.onBeforeCompile=shader=>{
      const suites=filmWing.editRooms;
      shader.uniforms.suiteDecode={value:rooms.matrix};
      shader.uniforms.colourBounds={value:new THREE.Vector4(...suites.colour)};
      shader.uniforms.soundBounds={value:new THREE.Vector4(...suites.sound)};
      shader.uniforms.suiteDaylight=daylight;
      // The strip sits along the back wall. This local fill is inexpensive
      // enough to keep the actual lined rooms visible on a phone.
      shader.vertexShader="uniform mat4 suiteDecode; uniform vec4 colourBounds,soundBounds; varying float suiteWash;\n"+shader.vertexShader.replace(
        "#include <begin_vertex>",`#include <begin_vertex>
          vec3 p=(suiteDecode*vec4(transformed,1.)).xyz;
          vec4 lot=p.x<soundBounds.x?colourBounds:soundBounds;
          float inside=step(lot.x,p.x)*step(p.x,lot.y)*step(lot.z,p.z)*step(p.z,lot.w);
          float ceiling=p.y>=10.68?13.98:(p.y>=7.46?10.68:(p.y>=4.14?7.46:4.14));
          vec2 delta=vec2(p.y-ceiling+.44,p.z-lot.z-.55);
          suiteWash=inside*(.22+.94/(1.+dot(delta,delta)*.52));
        `);
      shader.fragmentShader="uniform float suiteDaylight; varying float suiteWash;\n"+shader.fragmentShader.replace(
        "#include <emissivemap_fragment>",`#include <emissivemap_fragment>
          totalEmissiveRadiance += diffuseColor.rgb * vec3(1.53,.84,.42) * suiteWash * mix(1.0,.62,suiteDaylight);
        `);
    };
    rooms.material=interiors;
    const panes=["Cinema_ProjectionGlass","Cinema_LanternGlass"].map(name=>{
      const surface=model.getObjectByName(name);
      surface.material=afterHoursGlazing(surface.material,daylight,name==="Cinema_ProjectionGlass"?.19:.32);
      return surface.material;
    });
    const [x,y,z]=filmWing.inspectionTable;
    const rewinds=["Cinema_WindingSupply","Cinema_WindingTakeup"].map((name,i)=>{
      const axle=new THREE.Group();
      axle.position.set(x+(i===0?-.78:.77),y+1.34,z+.09);
      model.add(axle);
      axle.attach(model.getObjectByName(name));
      return axle;
    });
    model.traverse(node => {
      if (node.isMesh) { node.castShadow = !node.name.includes("Glass"); node.receiveShadow = true; }
    });
    const fanlight = model.getObjectByName("Cinema_Fanlight");
    const glass = fanlight.material.clone();
    glass.onBeforeCompile = shader => {
      shader.fragmentShader = shader.fragmentShader.replace("#include <emissivemap_fragment>",
        "#include <emissivemap_fragment>\n totalEmissiveRadiance *= vColor.rgb;");
    };
    fanlight.material = glass;
    model.getObjectByName("Cinema_LanternLight").material=glass;
    return { model, alloy, interiors, glass, rewinds, daylight, panes, curtain: model.getObjectByName("Cinema_VelvetCurtain") };
  }, [scene,wing]);
  useEffect(() => () => {house.glass.dispose();house.alloy.dispose();house.interiors.dispose();house.panes.forEach(m=>m.dispose());}, [house]);
  useLayoutEffect(() => {
    house.glass.emissive.set("#ffffff");
    house.glass.emissiveIntensity = night ? 1.42 : .97;
    house.daylight.value=night?0:1;
    invalidate();
  }, [house, night, invalidate]);
  useLayoutEffect(() => {
    // Explicit show choices still work when motion is off. Pausing a
    // performance holds its current curtain position until playback resumes.
    if(requested.current!==channel)reelAngle.current+=Math.PI*1.6;
    if (!animate && requested.current !== channel) {
      house.rewinds.forEach(axle=>{axle.rotation.z=reelAngle.current;});
      house.curtain.morphTargetInfluences[0] = 0;
      setProjected(channel);
    }
    requested.current = channel;
    invalidate();
  }, [animate, channel, house, invalidate]);
  useFrame((_, dt) => {
    if (!animate) return;
    const angle=house.rewinds[0].rotation.z;
    if(Math.abs(reelAngle.current-angle)>.0001) {
      const next=THREE.MathUtils.damp(angle,reelAngle.current,6,Math.min(dt,.07));
      house.rewinds.forEach(axle=>{axle.rotation.z=next;});
      invalidate();
    }
    const morph = house.curtain.morphTargetInfluences;
    const closing = projected !== channel;
    if (!closing && morph[0] === 0) return;
    const step = Math.min(dt,.05) * (closing ? 3.2 : 2.0);
    morph[0] = closing ? Math.min(1,morph[0]+step) : Math.max(0,morph[0]-step);
    if (closing && morph[0] === 1) setProjected(channel);
    invalidate();
  });
  return <>
    <primitive object={house.model} dispose={null} />
    {night && seePier && <HarborProjection/>}
    <CinemaScreen channel={projected} position={cinemaScreen}
      onNext={() => onChannelChange((channel + 1) % shows.length)} onHover={onHover} />
  </>;
}
function Cinema({ channel, onChannelChange, onHover, night, animate, detailed, pierSeats, ticket,atTicket,onTicketVisit }) {
  return (
    <group position={cinemaOrigin}>
      <Box
        position={[0, 0.06, 1.5]}
        size={[6.2, 0.12, 6]}
        color="#4b4b58"
        radius={0.04}
      />
      <Suspense fallback={null}>
        <PictureHouse {...{ channel, onChannelChange, onHover, night, animate }} seePier={detailed || pierSeats}/>
      </Suspense>
      {pierSeats ? <PierCinemaSeats/> : cinemaSeats.map((seat, i) => (
        <CinemaSeat key={i} {...seat} />
      ))}
      <CinemaGarden night={night} animate={animate} detailed={detailed} title={shows[channel]} {...{ticket,atTicket,onTicketVisit}} />
    </group>
  );
}
function DistantPrintShop({onVisit}) {
  const {scene}=useGLTF(sceneryDistantSource);
  const shell=useMemo(()=>scene.clone(true),[scene]);
  return <group position={sceneryShop.position} rotation-y={sceneryShop.yaw}
    onClick={event=>{if(event.delta<=4){event.stopPropagation();onVisit();}}}>
    <primitive object={shell} dispose={null}/>
  </group>;
}

const pierLamps=cinemaPromenade.lamps.map(position=>({position}));
export default function AfterHours({
  listeningFromPier = false, detailed,
  atRowingFloat, squared, onRowingVisit, onTurnBlade,
  ticket,atTicket,onTicketVisit,
  atScenery,sceneryPainted,onSceneryVisit,onPaintScenery,
  animate,
  night,
  onContentOpen,
  onHover,
  onCue,
  channel,
  onChannelChange,
  authoredCoast = false,
}) {
  return (
    <group>
      {<Suspense fallback={null}>{detailed ? <WorkingShoreShop kind="scenery" active={atScenery} operated={sceneryPainted} animate={animate} night={night} onVisit={onSceneryVisit} onOperate={onPaintScenery}/> : <DistantPrintShop onVisit={onSceneryVisit}/>}</Suspense>}
      {authoredCoast && <Suspense fallback={null}>
        <AfterHoursRowing detailed={detailed} animate={animate} squared={squared}
          atFloat={atRowingFloat} onVisit={onRowingVisit} onTurn={onTurnBlade} />
      </Suspense>}
      <PavedWalks biome="entertainment" paths={entertainmentPaths} accentAt={cinemaApproachAccent} />
      <Box
        position={[0, 0.075, 4.02]}
        size={[2, 0.05, 0.65]}
        color="#879099"
        radius={0.015}
      />
      <Box
        position={[12.05, 0.035, 2.3]}
        size={[0.6, 0.07, 1.4]}
        color="#747c86"
        radius={0.015}
      />
      {!authoredCoast && <Lake animate={animate} position={[-2, -0.08, -11]} />}
      {!authoredCoast && <Grove biome="entertainment" detailed={detailed} />}
      {!authoredCoast &&
        detailed &&
        Array.from({ length: 12 }, (_, i) => {
          const x = -2 + Math.sin(i * 2.4) * 8,
            z = -11 + Math.cos(i * 2.4) * 8;
          return (
            <group
              key={i}
              position={[x, surfaceHeight("entertainment", x, z), z]}
            >
              <BotanicalPlant
                wild
                animate={animate}
                scale={0.8 + (i % 3) * 0.17}
              />
            </group>
          );
        })}
      <ListeningHouse
        fromPier={listeningFromPier}
        authoredCoast={authoredCoast}
        detailed={detailed}
        animate={animate}
        night={night}
        onOpen={onContentOpen}
        onHover={onHover}
        onCue={onCue}
      />
      <Cinema
        pierSeats={listeningFromPier}
        {...{ticket,atTicket,onTicketVisit}}
        detailed={detailed}
        animate={animate}
        channel={channel}
        onChannelChange={onChannelChange}
        onHover={onHover}
        night={night}
      />
      <Suspense fallback={null}><ModelInstances src={cutoffLampSource} items={pierLamps}
        glow={{match:/DockFootLamp/,color:"#ffdbab",intensity:night?1.28:.12}}/></Suspense>
      <Bench position={cinemaPromenade.bench} rotation={[0, facingYaw(cinemaPromenade.bench, cinemaPromenade.viewingTarget), 0]} />
      <Signpost
        biome="entertainment"
        ground={(x, z) => surfaceHeight("entertainment", x, z)}
      />
    </group>
  );
}
