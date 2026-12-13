"use client";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import {
  walkwayPlacements,
  worldPavingGeometry,
} from "../../lib/world-paths.mjs";
import { homeCrossingGeometry } from "../../lib/home-crossing.mjs";
import { useThree } from "@react-three/fiber";
import { timberMemberGeometry } from "../../lib/timber-joinery.mjs";
import { bridgeInstanceCells } from "../../lib/bridge-instance-culling.mjs";
import BayBridge from "./BayBridge";

function applyDeckFinish(shader, night, boardMap) {
  shader.uniforms.boardMap = boardMap;
  shader.uniforms.deckNight = night;
  shader.vertexShader = `attribute vec4 deckFinish;
attribute float deckLane; varying float vDeckLane;
varying vec4 vDeckFinish;
attribute float deckSpill;
varying float vDeckSpill;
` + shader.vertexShader.replace("#include <begin_vertex>",
    "#include <begin_vertex>\nvDeckFinish = deckFinish; vDeckLane = deckLane;\nvDeckSpill = deckSpill;");
  shader.fragmentShader = `varying vec4 vDeckFinish;
varying float vDeckSpill;
uniform float deckNight; uniform sampler2D boardMap; varying float vDeckLane;
` + shader.fragmentShader.replace("#include <color_fragment>", `
    #include <color_fragment>
    // Crosswise joints separate precast deck panels. Fade detail before it
    // becomes a visible screen-space pattern in distant views.
    float panel = vDeckFinish.x / 2.45;
    float pixelWidth = fwidth(panel);
    float jointDistance = abs(fract(panel + 0.5) - 0.5);
    float joint = 1.0 - smoothstep(0.009, 0.009 + pixelWidth, jointDistance);
    joint *= 1.0 - smoothstep(0.04, 0.15, pixelWidth);
    float panelTint = 0.96 + 0.04 * sin(floor(panel) * 2.4);
    vec3 concrete = diffuseColor.rgb * vec3(0.80, 0.89, 0.97) * panelTint;
    diffuseColor.rgb = mix(diffuseColor.rgb, concrete * (1.0 - joint * 0.35), vDeckFinish.y);
    // Precast Red Span bays have weathered faces, sealed transverse
    // expansion joints and dark drainage strips outside the walking line.
    float bayCourse = vDeckFinish.x / 3.10;
    float bayPixel = fwidth(bayCourse);
    float bayDetail = 1.0 - smoothstep(.036, .145, bayPixel);
    float seamDistance = abs(fract(bayCourse + .5) - .5);
    float seam = 1.0 - smoothstep(.007, .007 + max(.001,bayPixel), seamDistance);
    float lip = smoothstep(.006,.012,seamDistance)
      * (1.0 - smoothstep(.012,.026 + bayPixel,seamDistance));
    float lanePixel = fwidth(vDeckLane);
    float gutterDistance = abs(abs(vDeckLane) - 1.29);
    float gutter = (1.0 - smoothstep(.029,.043 + lanePixel,gutterDistance))
      * (1.0 - smoothstep(.032,.14,lanePixel));
    float courseTone = .91 + .13 * fract(sin(floor(bayCourse + .5) * 12.31) * 416.29);
    float weather = sin(vDeckFinish.x * 1.64 + vDeckLane * 11.7)
      * sin(vDeckFinish.x * 3.33 - vDeckLane * 4.1);
    float spanGrain = sin(vDeckFinish.x * 33.0 + vDeckLane * 107.0)
      * sin(vDeckFinish.x * 93.0 - vDeckLane * 40.0);
    float grainFilter = 1.0 - smoothstep(.008,.05,max(lanePixel, bayPixel * 3.10));
    float wearShade = 1.0 + bayDetail * (courseTone - 1.0 + .038 * weather
      - .45 * seam + .16 * lip + .045 * spanGrain * grainFilter) - .28 * gutter;
    vec3 spanConcrete = diffuseColor.rgb * vec3(.91,.94,.95) * wearShade;
    diffuseColor.rgb = mix(diffuseColor.rgb, spanConcrete, vDeckFinish.w);
    float board = vDeckFinish.x / 0.34;
    float boardPixel = fwidth(board);
    float boardJoint = 1.0 - smoothstep(0.020, 0.020 + boardPixel, abs(fract(board + 0.5) - 0.5));
    float boardDetail = 1.0 - smoothstep(0.10, 0.38, boardPixel);
    float boardShade = 1.0 + boardDetail * (0.055 * sin(floor(board) * 13.7) - 0.39 * boardJoint);
    float course = floor(board+.5);
    vec2 uv = vec2(vDeckLane / 2.45 + fract(sin(course*3.71)*83.4), fract((course*.223)) + fract(board+.5)*.19);
    vec3 grain = texture2D(boardMap,uv).rgb;
    float wear = .88 + .12*(1.-smoothstep(.30,.95,abs(vDeckLane)));
    vec3 timber = diffuseColor.rgb * vec3(.83,.74,.67) * mix(vec3(.75),grain, .92) * boardShade * wear;
    diffuseColor.rgb = mix(diffuseColor.rgb, timber, vDeckFinish.z);
  `).replace("#include <emissivemap_fragment>", `
    #include <emissivemap_fragment>
    totalEmissiveRadiance += diffuseColor.rgb * vec3(0.65, 0.33, 0.13) * vDeckSpill * deckNight;
  `);
}

function Instances({
  placements,
  geometry,
  color,
  emissive,
  intensity = 0,
  variation = 0,
  map,
  vertexColors = false,
  visibleCells,
}) {
  const mesh = useRef();
  useLayoutEffect(() => {
    const matrix = new THREE.Matrix4(),
      tint = new THREE.Color();
    mesh.current.count = placements.length;
    placements.forEach(({ position, right, up, forward, size }, i) => {
      matrix
        .makeBasis(right, up, forward)
        .scale(new THREE.Vector3(...size))
        .setPosition(position);
      mesh.current.setMatrixAt(i, matrix);
      if (variation) {
        const shade = 1 + Math.sin(i * 17.31) * variation;
        tint.setRGB(shade, shade, shade);
        mesh.current.setColorAt(i, tint);
      }
    });
    mesh.current.instanceMatrix.needsUpdate = true;
    if (mesh.current.instanceColor)
      mesh.current.instanceColor.needsUpdate = true;
    mesh.current.computeBoundingSphere();
    if (visibleCells) {
      const select = bridgeInstanceCells(mesh.current);
      visibleCells.add(select);
      return () => visibleCells.delete(select);
    }
  }, [placements, color, variation, geometry, visibleCells]);
  return (
    <instancedMesh
      ref={mesh}
      args={[geometry, undefined, placements.length]}
      receiveShadow
      castShadow={!emissive}
    >
      <meshStandardMaterial
        color={color}
        vertexColors={vertexColors}
        map={map}
        bumpMap={map}
        bumpScale={map ? 0.006 : 0}
        roughness={0.86}
        emissive={emissive}
        emissiveIntensity={intensity}
      />
    </instancedMesh>
  );
}

export default function Walkways({ daylight, animate, wind, distantTimber = false, overview = false }) {
  const batches = useMemo(walkwayPlacements, []);
  const scene = useThree(state => state.scene);
  const visibleCells = useMemo(() => distantTimber && !overview ? new Set() : null, [distantTimber, overview]);
  useLayoutEffect(() => {
    if (!visibleCells) return;
    const before = scene.onBeforeRender;
    function select(renderer, activeScene, camera, ...args) {
      before.call(this, renderer, activeScene, camera, ...args);
      for (const selectCells of visibleCells) selectCells(camera);
    }
    // CameraRig has applied this exact pose. Three has not collected objects
    // or uploaded their instance buffers yet. Low tier has no shadow pass.
    scene.onBeforeRender = select;
    return () => { scene.onBeforeRender = before; };
  }, [scene, visibleCells]);
  const beams = useMemo(() => [...batches.trestles, ...batches.guards.filter(piece => piece.guard !== "post")], [batches]);
  const guardPosts = useMemo(() => batches.guards.filter(piece => piece.guard === "post"), [batches]);
  const invalidate = useThree(state => state.invalidate);
  const [timberMap, setTimberMap] = useState(null);
  const boardMap = useMemo(() => {
    const texture = new THREE.DataTexture(new Uint8Array([200,183,156,255]),1,1);
    texture.needsUpdate = true;
    return {value:texture};
  }, []);
  useEffect(() => {
    const fallback = boardMap.value;
    let active = true;
    const map = new THREE.TextureLoader().load("/station-materials/boardwalk-fir.webp", loaded => {
      if (!active) return;
      loaded.wrapS = loaded.wrapT = THREE.MirroredRepeatWrapping;
      boardMap.value = loaded;
      setTimberMap(loaded);
      invalidate();
    });
    return () => { active = false; boardMap.value = fallback; map.dispose(); fallback.dispose(); };
  }, [boardMap, invalidate]);
  const paving = useMemo(() => {
    const lampPositions = batches.footings.filter(({ boardwalk }) => boardwalk)
      .map(({ position }) => position);
    return worldPavingGeometry(undefined, lampPositions);
  }, [batches]);
  const night = useMemo(() => ({ value: 0 }), []);
  night.value = 1 - THREE.MathUtils.smoothstep(daylight, 0.15, 0.70);
  const homeCrossing = useMemo(homeCrossingGeometry, []);
  // Bollards are turned, not sawn: unit cylinders keep the placement sizes
  // (width = diameter) while reading as cast posts with round lenses.
  const round = useMemo(
    () => ({
      beam: timberMemberGeometry(false, distantTimber),
      guardPost: timberMemberGeometry(true, distantTimber),
      post: new THREE.CylinderGeometry(0.44, 0.5, 1, overview ? 5 : 14),
      lens: new THREE.CylinderGeometry(0.5, 0.5, 1, overview ? 5 : 18),
    }),
    [distantTimber,overview],
  );
  useEffect(
    () => () => {
      round.beam.dispose();
      round.guardPost.dispose();
      round.post.dispose();
      round.lens.dispose();
    },
    [round],
  );
  useEffect(() => () => { paving.dispose(); homeCrossing.dispose(); }, [paving, homeCrossing]);
  return (
    <group userData={{walkDeck:true}}>
      <BayBridge daylight={daylight} animate={animate} wind={wind}/>
      <mesh geometry={homeCrossing} receiveShadow>
        <meshStandardMaterial vertexColors roughness={0.78} />
      </mesh>
      <mesh geometry={paving} receiveShadow>
        <meshStandardMaterial
          vertexColors
          onBeforeCompile={(shader) => applyDeckFinish(shader, night, boardMap)}
          roughness={0.93}
          side={THREE.DoubleSide}
        />
      </mesh>
      <Instances
        placements={batches.piers}
        geometry={round.post}
        color="#837d70"
      />
      <Instances visibleCells={visibleCells} placements={beams} geometry={round.beam} color="#aa8767" variation={0.12} map={timberMap} vertexColors />
      <Instances visibleCells={visibleCells} placements={guardPosts} geometry={round.guardPost} color="#aa8767" variation={0.10} map={timberMap} vertexColors />
      {!overview && <>
      <Instances
        placements={batches.footings}
        geometry={round.post}
        color="#565953"
      />
      <Instances
        placements={batches.posts}
        geometry={round.post}
        color="#394552"
      />
      <Instances
        placements={batches.lamps}
        geometry={round.lens}
        color="#e9dac2"
        emissive="#ffd6a0"
        intensity={1.8 - daylight * 1.5}
      />
      </>}
    </group>
  );
}
