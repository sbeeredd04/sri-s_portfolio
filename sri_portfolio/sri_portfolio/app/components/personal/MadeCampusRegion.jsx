"use client";
import useDistrictPigment from "./useDistrictPigment";
import useIslandPaving from "./useIslandPaving";
import { foundryQuayFinish } from "./foundryQuayPaving.mjs";
import { Suspense, useDeferredValue, useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { foundryLandingSign } from "../../lib/authored-island-sites.mjs";
import { foundryVisitTarget } from "../../lib/foundry-visit-targets.mjs";
import { foundryPanorama } from "../../lib/foundry-panorama.mjs";
import { madeCampus } from "../../lib/made-campus-data.mjs";
import { finishPierBollard, pierBollard } from "../../lib/made-lighting.mjs";
import {overviewInteriorVisibility} from "../../lib/foundry-overview-interiors.mjs";
import { batchLaunchWorkrooms } from "../../lib/foundry-launch-batches.mjs";
import { cullPierCampus } from "../../lib/pier-skyline.mjs";
import { batchStaticMeshes } from "../../lib/home-oak-batches.mjs";
import { madeSites } from "../../lib/made-campus-views.mjs";
import { projectExhibits } from "../../lib/project-exhibits.mjs";
import { buildKeynoteRack, keynoteRack } from "../../lib/keynote-rack.mjs";
import { keynoteSlides } from "../../lib/keynote.mjs";
import { drawKeynote } from "../../lib/keynote-drawing.mjs";
import MadeStudioGallery from "./MadeStudioGallery";
import { AetherShowroom } from "./MadeVisitCanvas";
import MadeWorkbench from "./MadeWorkbench";
import FoundryTools from "./FoundryTools";
import FoundryActivities from "./FoundryActivities";
import FoundryPrototypeHall from "./FoundryPrototypeHall";
import FoundryWorkshop from "./FoundryWorkshop";
import FoundryRunFloor from "./FoundryRunFloor";
import FoundrySampleQuay from "./FoundrySampleQuay";
import {FoundryInstruments} from "./FoundryInstruments";
import {visitsSampleQuay} from "../../lib/foundry-sample-quay.mjs";
import { seesDetailedQuay } from "../../lib/foundry-sample-quay.mjs";
import FoundryProjectExchange from "./FoundryProjectExchange";
import CalibrationHall from "./CalibrationHall";
import { projectExchangeSource } from "../../lib/foundry-project-exchange-source.mjs";
import { foundryRunFloorSource, foundryRunFloorPanorama } from "../../lib/foundry-run-floor-source.mjs";
import { foundryTechnicianSource } from "../../lib/foundry-technician-source.mjs";
import FoundryRobots from "./FoundryRobots";
import { foundryTools } from "../../lib/foundry-tools.mjs";

function addLandingMasonry(material, meshScale) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.landingMetres = { value: meshScale };
    shader.vertexShader = `uniform float landingMetres;
varying vec2 vLandingWall;
varying float vLandingFace;
` + shader.vertexShader.replace("#include <begin_vertex>", `
      #include <begin_vertex>
      float side = step(.82, abs(normal.x));
      vLandingWall = vec2(mix(position.x, position.z, side), position.y) * landingMetres;
      float sideShell = step(.94, abs(position.x)) * step(.82, normal.x * sign(position.x));
      float endShell = step(.83, abs(position.z)) * step(.82, normal.z * sign(position.z));
      vLandingFace = max(sideShell, endShell);
    `);
    shader.fragmentShader = `varying vec2 vLandingWall;
varying float vLandingFace;
` + shader.fragmentShader.replace("#include <color_fragment>", `
      #include <color_fragment>
      vec2 block = vLandingWall / vec2(.61, .28);
      vec2 pixel = fwidth(block);
      float row = floor(block.y);
      block.x += mod(row, 2.0) * .5;
      vec2 edge = abs(fract(block + .5) - .5);
      vec2 seam = 1.0 - smoothstep(vec2(.015), vec2(.015) + pixel, edge);
      float detail = 1.0 - smoothstep(.10, .35, max(pixel.x, pixel.y));
      float stone = .94 + .075 * sin(floor(block.x) * 8.73 + row * 3.49);
      float finish = mix(1.0, stone - .13 * max(seam.x, seam.y), detail);
      diffuseColor.rgb *= mix(1.0, finish, vLandingFace);
    `);
  };
  material.customProgramCacheKey = () => "foundry-landing-masonry";
}

function addAgentexBrick(material, meshScale) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.agentexMetres = { value: meshScale };
    shader.uniforms.agentexSage = { value: new THREE.Color("#718271") };
    shader.uniforms.agentexClay = { value: new THREE.Color("#a47158") };
    shader.vertexShader = `uniform float agentexMetres;
varying vec2 vAgentexWall;
varying float vAgentexExterior;
` + shader.vertexShader.replace("#include <begin_vertex>", `
      #include <begin_vertex>
      float side = step(.98, normal.x);
      vAgentexWall = vec2(mix(position.x, -position.z, side), position.y) * agentexMetres;
      vAgentexExterior = max(side, step(.98, normal.z));
    `);
    shader.fragmentShader = `uniform vec3 agentexSage;
uniform vec3 agentexClay;
varying vec2 vAgentexWall;
varying float vAgentexExterior;
` + shader.fragmentShader.replace("#include <color_fragment>", `
      #include <color_fragment>
      const vec2 brickSize = vec2(.225, .075);
      vec2 brick = vAgentexWall / brickSize;
      vec2 pixel = max(fwidth(brick), vec2(.0001));
      float row = floor(brick.y);
      brick.x += mod(row, 2.0) * .5;
      vec2 edge = abs(fract(brick + .5) - .5);
      vec2 halfJoint = vec2(.004) / brickSize;
      vec2 joint = 1.0 - smoothstep(halfJoint, halfJoint + pixel, edge);
      float variation = fract(sin(dot(floor(brick), vec2(17.17, 41.71))) * 1037.91);
      float atEdge = 1.0 - smoothstep(.035, .17, min(edge.x, edge.y));
      float worn = smoothstep(.68, .96, variation) * (.09 + .15 * atEdge);
      float mortar = max(joint.x, joint.y);
      float pixelDetail = 1.0 - smoothstep(.075, .26, max(pixel.x, pixel.y));
      // The decoded sage palette identifies the real wall faces. Other
      // colours in this material are the concrete, returns and interior.
      float paintedWall = vAgentexExterior * (1.0 - step(.009, distance(vColor.rgb, agentexSage)));
      vec3 paintedBrick = mix(diffuseColor.rgb * (.955 + variation * .10), agentexClay, worn);
      vec3 brickwork = mix(paintedBrick, diffuseColor.rgb * vec3(.69, .72, .70), mortar);
      diffuseColor.rgb = mix(diffuseColor.rgb, brickwork, paintedWall * pixelDetail);
    `);
  };
  material.customProgramCacheKey = () => "agentex-painted-brick";
}

function LandingSign({ night }) {
  const face = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#233333";
    ctx.fillRect(0, 0, 512, 256);
    ctx.strokeStyle = "#c7a878";
    ctx.lineWidth = 4;
    ctx.strokeRect(10, 10, 492, 236);
    ctx.fillStyle = "#f7edce";
    ctx.font = "bold 56px sans-serif";
    ctx.fillText("THE FOUNDRY", 28, 105);
    ctx.font = "36px sans-serif";
    ctx.fillText("Studios and courtyard", 28, 180);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }, []);
  useEffect(() => () => face.dispose(), [face]);
  const { position, yaw, width } = foundryLandingSign;
  return (
    <group position={position} rotation-y={yaw}>
      <mesh position={[0, 0.68, -0.075]} castShadow>
        <boxGeometry args={[0.12, 1.36, 0.14]} />
        <meshStandardMaterial color="#4f4030" roughness={0.88} />
      </mesh>
      <mesh position={[0, 1.26, 0]}>
        <boxGeometry args={[width, 0.63, 0.09]} />
        <meshStandardMaterial color="#394440" roughness={0.76} />
      </mesh>
      <mesh position={[0, 1.26, 0.046]}>
        <planeGeometry args={[width, 0.62]} />
        <meshStandardMaterial map={face} emissiveMap={face} emissive="#fff1d5"
          emissiveIntensity={night ? 0.22 : 0} roughness={0.85} />
      </mesh>
    </group>
  );
}

function CampusKeynote({ index, active, animate, onVisit, onProjectOpen, onHover }) {
  const body = useMemo(buildKeynoteRack, []);
  useEffect(() => () => body.dispose(), [body]);
  const invalidate = useThree((s) => s.invalidate);
  const texture = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 1024;
    c.height = 580;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);
  const slide = keynoteSlides[index] || keynoteSlides[0];
  const motion = useRef({ previous:null, running:false, elapsed:0, frame:-1 });
  const playing = useRef(animate);
  playing.current = animate;
  const print = useMemo(() => {
    const ctx = texture.image.getContext("2d");
    const font = getComputedStyle(document.body).fontFamily;
    return (time) => {
      drawKeynote(ctx, texture.image.width, texture.image.height, font, slide, index, time);
      texture.needsUpdate = true;
    };
  }, [texture, slide, index]);
  useEffect(() => {
    const clock = motion.current;
    clock.running = active && playing.current && clock.previous !== null && clock.previous !== index;
    clock.previous = index;
    clock.elapsed = 0;
    clock.frame = 0;
    print(clock.running ? 0 : 5.4);
    invalidate();
  }, [active, index, print, invalidate]);
  useFrame((_, dt) => {
    const clock = motion.current;
    if (!clock.running || !animate) return;
    clock.elapsed = Math.min(1, clock.elapsed + Math.min(dt, .05));
    const frame = Math.floor(clock.elapsed * 12);
    if (frame !== clock.frame) {
      clock.frame = frame;
      print(5.4 * frame / 12);
    }
    clock.running = clock.elapsed < 1;
  });
  useEffect(() => () => texture.dispose(), [texture]);
  const [x, y, z] = madeCampus.anchors.Made_KeynoteDisplayAnchor;
  function open(event) {
    if (event.delta > 4) return;
    event.stopPropagation();
    if (active) onProjectOpen(slide.id);
    else onVisit("keynote");
  }
  const events = {
    onClick:open,
    onPointerMove:event => {
      event.stopPropagation();
      onHover?.(active ? `Read ${slide.name}` : "Open the keynote", event, "pointer");
    },
    onPointerOut:event => onHover?.("", event),
  };
  return <>
    <mesh position={[x,y,z+.038]} {...events}>
      <planeGeometry args={[5.95,3.36]}/>
      <meshBasicMaterial map={texture} toneMapped={false}/>
    </mesh>
    <group name="Foundry_KeynoteServiceRack" position={keynoteRack.origin} rotation={[0,Math.PI,0]} {...events}>
      <mesh geometry={body} castShadow receiveShadow>
        <meshStandardMaterial vertexColors roughness={.64} metalness={.23}/>
      </mesh>
      <mesh name="Foundry_KeynoteCrewMonitor" position={keynoteRack.monitor}>
        <planeGeometry args={[keynoteRack.width,keynoteRack.height]}/>
        <meshBasicMaterial map={texture} toneMapped={false}/>
      </mesh>
    </group>
  </>;
}
export default function MadeCampusRegion({
  solar, daylight = 1,
  lowCableView = false,
  lowLaunchView = false,
  lowOverview = false,
  galleryBackdrop = false,
  viewedFromPier = false,
  activeProject, folio,
  detailed,
  websiteEnabled,
  compactExhibit,
  animate,
  night,
  onVisit,
  onWorld,
  onProjectOpen,
  onToolsOpen,
  onHover,
  keynoteIndex,
  exhibitValues,
  onExhibitChange,
}) {
  // Keep the current campus in the frame while the next camera's model streams.
  const source = useDeferredValue(lowCableView || lowOverview ? foundryPanorama : madeCampus.source);
  const distantFloor=lowCableView || lowOverview || !activeProject;
  // Begin the selected floor and operator in parallel with the campus GLB.
  // Portfolio and unrelated world arrivals never preload the working machine.
  if (["arrival","run-floor","foundry-overlook"].includes(activeProject)) {
    useGLTF.preload(distantFloor ? foundryRunFloorPanorama : foundryRunFloorSource);
    if (!distantFloor) useGLTF.preload(foundryTechnicianSource);
  }
  if ((activeProject === "signal-yard" || activeProject === "meet-calibrator")) useGLTF.preload(projectExchangeSource);
  const { scene } = useGLTF(source);
  const inAether = activeProject === "aether" || activeProject === "aether-monitor";
  const door = useRef(inAether ? 1 : 0);
  const beacon = useRef();
  const model = useMemo(() => {
    const root = scene.clone(true),
      materials = new Map(),
      lampMaterials = new Map(), hallPractical = {value:0};
    if (source === foundryPanorama) root.name = "Made_CampusPanorama";
    root.updateMatrixWorld(true);
    root.traverse((o) => {
      if (!o.isMesh) return;
      if (o.name === foundryTools.replacedMesh || /^Made_StaticCrew_/.test(o.name)) {
        o.visible = false;
        o.raycast = () => null;
      }
      o.material = Array.isArray(o.material)
        ? o.material.map(prepare)
        : prepare(o.material);
      const glass =
        /glaz|glass/i.test(o.name) || /glass/i.test(o.material.name);
      const quay = foundryQuayFinish(o);
      if (quay) {
        materials.set(o, quay);
        o.material = quay;
      }
      if (o.name === "Made_Hall_Architecture") {
        const lit=o.material.clone();
        lit.onBeforeCompile=shader=>{
          shader.uniforms.hallPractical=hallPractical;
          shader.fragmentShader="uniform float hallPractical;\n"+shader.fragmentShader.replace(
            "#include <emissivemap_fragment>",
            `#include <emissivemap_fragment>
             float shade = 1.0-smoothstep(.016,.035,distance(vColor.rgb,vec3(.880,.708,.402)));
             totalEmissiveRadiance += vec3(1.0,.69,.38)*shade*hallPractical;`
          );
        };
        lit.customProgramCacheKey=()=>"prototype-task-lamps";
        o.material=lit;materials.set(o,lit);
      }
      if (o.name === "SoDA_Architecture") {
        const masonry = o.material.clone();
        addLandingMasonry(masonry, o.getWorldScale(new THREE.Vector3()).x);
        materials.set(o, masonry);
        o.material = masonry;
      }
      if (o.name === "Agentex_Architecture") {
        const brick = o.material.clone();
        addAgentexBrick(brick, o.getWorldScale(new THREE.Vector3()).x);
        materials.set(o, brick);
        o.material = brick;
      }
      if (o.name === "Agentex_Glazing") {
        const glazing = o.material.clone();
        glazing.opacity = 0.22;
        glazing.color.set("#b3aba0");
        glazing.roughness = 0.24;
        materials.set(o, glazing);
        o.material = glazing;
      }
      o.castShadow = !glass;
      o.receiveShadow = !glass;
      if (o.name === pierBollard.name) {
        const fitting = o.material.clone();
        finishPierBollard(fitting, hallPractical);
        o.material = fitting;
        materials.set(o, fitting);
      }
      // The authored lamp combines its metal housing and warm bulb in one
      // mesh. Emit only its warm, pale bulb vertices; keep the pole matte.
      if (/^Made_(Campus|Promenade)Lamp_/.test(o.name)) {
        const original = o.material;
        if (!lampMaterials.has(original)) {
          const lamp = original.clone();
          lamp.onBeforeCompile = (shader) => {
            shader.fragmentShader = shader.fragmentShader.replace(
              "#include <emissivemap_fragment>",
              `#include <emissivemap_fragment>
               float bulbMask = step(.65, vColor.r) * step(.55, vColor.g) *
                 step(.18, vColor.r-vColor.b);
               totalEmissiveRadiance += vec3(1.,.48,.12)*bulbMask*1.8;`
            );
          };
          lamp.customProgramCacheKey = () => "made-lantern-bulb-v1";
          lampMaterials.set(original, lamp);
          materials.set(original, lamp);
        }
        o.material = lampMaterials.get(original);
      }
      function prepare(original) {
        if (materials.has(original)) return materials.get(original);
        const m = original.clone();
        m.envMapIntensity = 0.45;
        if (/glass/i.test(m.name)) {
          m.transmission = 0;
          m.transparent = true;
          m.opacity = 0.42;
          m.color.set("#657e79");
          m.roughness = 0.16;
          m.depthWrite = false;
        }
        materials.set(original, m);
        return m;
      }
    });
    const staticBatches = [
      ...batchStaticMeshes(root, /^Made_OlivePlanter_\d+$/, "Made_OliveGrove"),
      ...batchStaticMeshes(root, /^Made_(Campus|Promenade)Lamp_\d+$/, "Made_Lanterns"),
    ];
    return { root, hallPractical, materials: [...materials.values()], staticBatches };
  }, [scene, source]);
  useEffect(()=>{
    if(viewedFromPier && source === foundryPanorama)return cullPierCampus(model.root);
  },[model,source,viewedFromPier]);
  const campusFrame=useRef();
  const hiddenInteriors=useRef();
  useEffect(()=>{
    if(!lowOverview || !campusFrame.current)return;
    const gate=overviewInteriorVisibility(campusFrame.current);
    hiddenInteriors.current=gate;
    return ()=>{gate.restore();hiddenInteriors.current=null;};
  },[lowOverview,model]);
  const renderer = useThree(state => state.gl);
  useEffect(() => {
    if ((lowLaunchView || lowOverview) && source === foundryPanorama && renderer.extensions.has("WEBGL_multi_draw")) {
      return batchLaunchWorkrooms(model.root);
    }
  }, [lowLaunchView, lowOverview, source, model, renderer]);
  useDistrictPigment(model.root, "foundry", detailed && source !== foundryPanorama);
  useIslandPaving(model.root, "foundry");
  useEffect(() => () => {
    model.materials.forEach((m) => m.dispose());
    model.staticBatches.forEach((geometry) => geometry.dispose());
  }, [model]);
  useFrame(({ clock,camera }, dt) => {
    hiddenInteriors.current?.update(camera);
    model.hallPractical.value=night?1.65:.19;
    const open = inAether ? 1 : 0;
    const position = animate
      ? THREE.MathUtils.damp(door.current, open, 7, Math.min(0.05, dt))
      : open;
    door.current = Math.abs(position - open) < 0.0001 ? open : position;
    if (beacon.current)
      beacon.current.emissiveIntensity = night
        ? 1.4 + (animate ? 0.7 * Math.sin(clock.elapsedTime * 1.55) : 0)
        : 0.18;
  });
  return (
    <group ref={campusFrame}>
      <primitive
        object={model.root}
        onClick={(e) => {
          if (e.delta > 4) return;
          const hit = foundryVisitTarget(e.object);
          if (!hit) return;
          e.stopPropagation();
          if(activeProject==="prototype-bench" && hit[1]==="prototype-bench")
            onExhibitChange("prototype-bench",exhibitValues["prototype-bench"]==="stream" ? "terrain" : "stream");
          else if (activeProject === hit[1] && projectExhibits[hit[1]])
            onProjectOpen(hit[1]);
          else onVisit(hit[1]);
        }}
        onPointerMove={(e) => {
          if (!detailed) return;
          const hit = foundryVisitTarget(e.object);
          if (hit) {
            e.stopPropagation();
            onHover?.(hit[2], e, "pointer");
          }
        }}
        onPointerOut={(e) => onHover?.("", e)}
      />
      <group visible={!galleryBackdrop}>
        <LandingSign night={night} />
        <Suspense fallback={null}><CalibrationHall night={night} solar={solar} stop={activeProject} aligned={Boolean(exhibitValues["hall-aligned"])}
          sample={Boolean(exhibitValues["gauge-sample"])} compare={()=>onExhibitChange("gauge-sample",!exhibitValues["gauge-sample"])}
          animate={animate} visit={onVisit} toggle={()=>onExhibitChange("hall-aligned",!exhibitValues["hall-aligned"])}/></Suspense>
        <group visible={!lowCableView}>
          <FoundryTools active={activeProject === "tools"} night={night}
            onVisit={onVisit} onOpen={onToolsOpen} onHover={onHover} />
          <MadeWorkbench active={activeProject === "workbench" || activeProject === "workbench-folio"} folio={folio} animate={animate} night={night} onVisit={onVisit} onOpen={onProjectOpen} onHover={onHover} />
        </group>
        {visitsSampleQuay(activeProject) && <Suspense fallback={null}><FoundryInstruments stop={activeProject} values={exhibitValues} animate={animate} visit={onVisit} change={onExhibitChange}/></Suspense>}
        {activeProject && <Suspense fallback={null}><FoundrySampleQuay
          distant={lowCableView || !seesDetailedQuay(activeProject)} stop={activeProject}
          aligned={Boolean(exhibitValues["quay-optics"])} lifted={Boolean(exhibitValues["quay-gantry"])} transferred={Boolean(exhibitValues["quay-transfer"])} benchOut={Boolean(exhibitValues["soda-bench-out"])}
          {...{animate,onVisit,onExhibitChange}}/></Suspense>}
        <Suspense fallback={null}><FoundryProjectExchange distant={distantFloor}
          active={(activeProject === "signal-yard" || activeProject === "meet-calibrator")} stage={exhibitValues["signal-yard"]}
          animate={animate} night={night} onVisit={onVisit} onHover={onHover}
          onStage={next => onExhibitChange("signal-yard",next)}/></Suspense>
        <Suspense fallback={null}><FoundryRunFloor active={activeProject === "run-floor"}
          distant={distantFloor} stage={exhibitValues["run-floor"]}
          animate={animate} night={night} onVisit={onVisit} onHover={onHover}/></Suspense>
        {["hackathons","hall-shore","prototype-bench"].includes(activeProject) && source === madeCampus.source && (
          <Suspense fallback={null}><FoundryPrototypeHall root={model.root} animate={animate}
            showStream={activeProject!=="prototype-bench" || exhibitValues["prototype-bench"]==="stream"} onVisit={onVisit}/></Suspense>
        )}
        {!distantFloor && source === madeCampus.source && <Suspense fallback={null}>
          <FoundryWorkshop root={model.root} animate={animate} lesson={exhibitValues["workshop-class"]} run={exhibitValues["workshop-run"]} onVisit={onVisit}/>
        </Suspense>}
        <FoundryActivities daylight={daylight} animate={animate} night={night} inspectOperator={(detailed && !distantFloor) || activeProject === "technician"} />
        <FoundryRobots panorama={lowCableView} animate={animate} />
        <group
          onClick={(e) => {
            if (e.delta <= 4) {
              e.stopPropagation();
              onVisit("aether");
            }
          }}
        >
          <AetherShowroom
            door={door}
            fill={false}
            showExhibit={inAether}
            websiteActive={websiteEnabled && !compactExhibit && activeProject === "aether-monitor"}
            onEnter={() => onVisit("aether")}
            value={exhibitValues.aether}
            onValue={(next) => onExhibitChange("aether", next)}
          />
        </group>
        <group visible={!lowCableView}>
          {madeSites.filter(site=>site.id!=="aether"&&projectExhibits[site.id]).map(site=><MadeStudioGallery
            key={site.id} site={site} night={night} value={exhibitValues[site.id]}
            websiteActive={websiteEnabled && activeProject === site.id}
            onChange={onExhibitChange} onHover={onHover} onProjectOpen={onProjectOpen}
          />)}
        </group>
        {(!distantFloor || activeProject === "keynote") && (
          <CampusKeynote index={keynoteIndex} animate={animate} active={activeProject === "keynote"} {...{onVisit, onProjectOpen, onHover}} />
        )}
        <mesh
          position={madeCampus.anchors.Made_TowerBeaconAnchor}
          raycast={() => null}
        >
          <sphereGeometry args={[0.17, 8, 6]} />
          <meshStandardMaterial
            ref={beacon}
            color="#edbd7c"
            emissive="#ffad42"
            emissiveIntensity={0.3}
          />
        </mesh>
      </group>
    </group>
  );
}
