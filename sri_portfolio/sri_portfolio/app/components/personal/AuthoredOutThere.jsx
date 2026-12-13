"use client";
import useDistrictPigment from "./useDistrictPigment";
import TrailNurseLog from "./TrailNurseLog";
import { Suspense, useMemo, useEffect, useLayoutEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { batchQuayConifers, batchForestOverview, forestOverviewVisibleAt, prepareCableForest } from "../../lib/out-there-forest-overview.mjs";
import { outThereFrame } from "../../lib/out-there-p11.mjs";
import { applyTriplanar } from "../../lib/triplanar.mjs";
import { outThereFallRole, prepareOutThereWater } from "../../lib/out-there-water.mjs";
import {cliffShadingGeometry, spillwayMeshes, summitStoneGroups, wetCliffPigment} from "../../lib/out-there-spillway.mjs";
import {prepareBankPigment} from "../../lib/out-there-bank.mjs";
import {treadRevision,treadSection} from "../../lib/out-there-tread-section.mjs";
import { prepareConiferPigment, prepareGroundPigment } from "../../lib/out-there-conifer-pigment.mjs";
import LakeMist from "./LakeMist";
import { batchDistantTrail } from "../../lib/after-hours-distant-coast.mjs";
import SoftHuman from "./SoftHuman";
import { outThereResidents } from "../../lib/out-there-residents.mjs";
import useLakeReflection from "./useLakeReflection";
import { outThereLiveSource } from "../../lib/out-there-site.mjs";


function semanticName(node) {
  for (let owner = node; owner; owner = owner.parent)
    if (
      /^(redwood|pine|lookout|rock|waterfall|falls_|ocean|pool|tarn|plunge|creek|trail_continuous|terrain|ground|hills|sky_card|sky_ridge|ferns|bushes|coast_|dock_boats|cable_|gondolas|lake_|outflow)/.test(
        owner.name,
      )
    )
      return owner.name;
  return node.name;
}

// Both public visitors use the same authored island revision.
// Geometry is shared with GLTF cache; each visit owns its materials and mixer.
export default function AuthoredOutThere({
  animate = true,
  night = false,
  onJournalOpen,
  focus = null,
  embedded = false,
  groveReplacesTrees = false,
  showResidents = true,
  forestOverview = false,
  cableForest = false,
  foundryBackdrop = false,
  pierBackdrop = false,
  showWindfall = false,
  onVisitWindfall,
  wind = 4,
  reflectLake = false,
  paintCliff = false,
}) {
  const camera = useThree((s) => s.camera);
  const invalidate = useThree((s) => s.invalidate);
  const islandRoot = useRef();
  const water = useMemo(
    () => ({
      time: { value: 0 },
      wind: { value: 0.25 },
      inverse: { value: new THREE.Matrix4() },
    }),
    [],
  );
  // The connected world supplies its bay. The standalone reader shares the
  // island water shader and waterline, with fog fading the outer horizon.
  const openSea = useMemo(() => {
    if (embedded) return null;
    const material = new THREE.MeshStandardMaterial({
      color: "#39666b", roughness: .47, metalness: .03,
    });
    prepareOutThereWater(material, "water", water);
    const geometry = new THREE.CircleGeometry(1200 * outThereFrame.unitsPerMetre, 96);
    geometry.rotateX(-Math.PI / 2);
    return { material, geometry };
  }, [embedded, water]);
  useEffect(() => () => {
    openSea?.material.dispose();
    openSea?.geometry.dispose();
  }, [openSea]);
  const { scene, animations } = useGLTF(outThereLiveSource);
  const model = useMemo(() => {
    const copy = scene.clone(true);
    copy.updateMatrixWorld(true);
    const materials = new Map();
    const trees = [];
    const boats = ["lake_skiff_1", "lake_skiff_2"]
      .map((n) => copy.getObjectByName(n))
      .filter(Boolean)
      .map((n) => ({ node: n, y: n.position.y }));
    copy.traverse((node) => {
      if (!node.isMesh) return;
      const owner = semanticName(node);
      node.userData.islandFeature = owner;
      const soil = owner === "terrain" || owner === "Switchback_EarthShoulders";
      if (soil) prepareBankPigment(node);
      if (owner === "trail_continuous" && !node.geometry.hasAttribute("trailOffset") &&
          outThereLiveSource.endsWith(treadRevision)) {
        const offsets=Int8Array.from(atob(treadSection),byte=>byte.charCodeAt(0));
        if(offsets.length===node.geometry.attributes.position.count)
          node.geometry.setAttribute("trailOffset",new THREE.Int8BufferAttribute(offsets,1));
      }
      node.castShadow =
        !/ocean|pool|tarn|mist|falls|waterfall|ripples|foam|glass/.test(owner);
      node.receiveShadow = !/mist|waterfall|foam/.test(owner);
      const prepare = (original) => {
        // The refined sheet, feeder and horizontal foam share PT_Falls in
        // the export, but require different flow and opacity at runtime.
        const role = original.name === "PT_Falls" ? outThereFallRole[owner] : null;
        const cliff = owner === "rock";
        const ground = soil || /^(ground|hills)/.test(owner);
        const key = cliff ? "painted-cliff" : ground ? owner + original.uuid : role || original;
        if (materials.has(key)) return materials.get(key);
        const m = original.clone();
        m.envMapIntensity = 0.35;
        if (m.name === "PT_Flat") {
          m.roughness = 0.95;
          m.metalness = 0;
          m.flatShading = !soil;
        }
        if (cliff) m.name = "Lakeshore painted stone";
        if (cliff || ground) prepareGroundPigment(m, cliff, soil);
        if (/PT_(Water|LakeWater)/.test(m.name) && "transmission" in m)
          m.transmission = 0;
        if (role) {
          m.name = `PT_Falls_${role}`;
          m.depthWrite = false;
          m.transparent = true;
          m.roughness = role === "sheet" ? 0.42 : 0.51;
          m.emissive.set("#86a39d");
          prepareOutThereWater(m, role, water);
        } else if (/PT_(Water|LakeWater|Falls|Mist)/.test(m.name))
          prepareOutThereWater(
            m,
            /Falls|Mist/.test(m.name)
              ? "falls"
              : m.name === "PT_LakeWater"
                ? "lake"
                : "water",
            water,
          );
        if (m.name === "PT_Water") m.roughness = 0.24;
        if (m.name === "PT_Glass") {
          m.transmission = 0;
          m.transparent = true;
          m.opacity = 0.38;
          m.depthWrite = false;
          m.roughness = 0.12;
        }
        if (m.name === "PT_LakeWater") {
          m.transparent = false;
          m.opacity = 1;
          m.depthWrite = true;
          m.roughness = 0.14;
          m.envMapIntensity = 1.45;
        }
        materials.set(key, m);
        return m;
      };
      node.material = Array.isArray(node.material)
        ? node.material.map(prepare)
        : prepare(node.material);
      if (/^(redwood|pine)/.test(owner)) {
        // Each occluding tree needs its own opacity; the rest of the island
        // continues sharing the original palette material.
        node.material = node.material.clone();
        node.material.transparent = true;
        prepareConiferPigment(node.material);
        trees.push(node);
      }
    });
    const spillway=[];
    const formerLip=copy.getObjectByName("falls_lip");
    if(formerLip && materials.has("painted-cliff") && materials.has("feeder")){
      formerLip.removeFromParent();
      spillway.push(...spillwayMeshes(materials.get("painted-cliff"),materials.get("feeder")));
      copy.add(...spillway);
    }
    // Keep the original private material handles for disposal after batching.
    const treeMaterials = trees.map(tree => tree.material);
    return {
      scene: copy, spillway,
      trees: foundryBackdrop ? [] : trees,
      boats,
      coastBatches: foundryBackdrop ? batchQuayConifers(copy, trees) : pierBackdrop ? batchDistantTrail(copy) : [],
      materials: [...materials.values(), ...treeMaterials],
    };
  }, [scene, water, pierBackdrop, foundryBackdrop]);
  useEffect(() => () => {
    if (groveReplacesTrees) for (const tree of model.trees) tree.visible = true;
  },[model,groveReplacesTrees]);
  const forestBatch = useRef(null);
  const cableTrees = useRef(null);
  const forestEye = useMemo(() => new THREE.Vector3(), []);
  useEffect(() => {
    if ((!forestOverview && !cableForest) || !globalThis.DecompressionStream) return;
    const abort = new AbortController();
    const revision = outThereLiveSource.split("?v=")[1];
    async function prepare() {
      const url = "/models/islands/out-there-forest-overview.idx?v=" + revision;
      const response = await fetch(url,{signal:abort.signal});
      if (!response.ok) return;
      const data = await new Response(response.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
      if (abort.signal.aborted) return;
      if (cableForest) {
        model.scene.updateWorldMatrix(true, true);
        cableTrees.current = prepareCableForest(model.trees, new Uint8Array(data), revision);
      } else {
        const batch = batchForestOverview(model.scene,model.trees,new Uint8Array(data),revision);
        if(pierBackdrop){
          const sourceMaterial=batch.material;
          const material=sourceMaterial.clone();
          material.onBeforeCompile=sourceMaterial.onBeforeCompile;
          material.customProgramCacheKey=sourceMaterial.customProgramCacheKey;
          // All leaves are opaque at this distance. Their two-sided surface needs one draw.
          material.forceSinglePass=true;
          batch.material=material;
        }
        model.scene.add(batch);
        forestBatch.current = batch;
      }
      invalidate();
    }
    // An unavailable optional index always leaves the full forest on screen.
    prepare().catch(() => {});
    return () => {
      abort.abort();
      cableTrees.current?.dispose();
      cableTrees.current = null;
      if (forestBatch.current) {
        forestBatch.current.removeFromParent();
        forestBatch.current.geometry.dispose();
        if(pierBackdrop)forestBatch.current.material.dispose();
        forestBatch.current = null;
      }
      for (const tree of model.trees) tree.visible = true;
      invalidate();
    };
  }, [forestOverview,cableForest,pierBackdrop,model,invalidate]);
  useDistrictPigment(model.scene, "trail", paintCliff || !embedded,paintCliff);
  useEffect(()=>{
    if(!paintCliff)return;
    const terrain=model.scene.getObjectByName("terrain");
    const shoulders=model.scene.getObjectByName("Switchback_EarthShoulders");
    const summit=model.scene.getObjectByName("lookout_vc");
    const summitGeometry=summit?.geometry, summitMaterial=summit?.material;
    const bluff=model.scene.getObjectByName("rock"), bluffGeometry=bluff?.geometry;
    const terrainBase=terrain?.material, shoulderBase=shoulders?.material, faces=[];
    model.scene.traverse(node=>{
      if(node.isMesh && node.userData.islandFeature==="rock")faces.push([node,node.material]);
    });
    let live=true,bank,rock,facedSummit,blendedBluff;
    const loader=new THREE.TextureLoader(),textures=[];
    const load=name=>new Promise((resolve,reject)=>{
      textures.push(loader.load("/station-materials/mobile/"+name+".webp",resolve,undefined,reject));
    });
    const granite=load("out-there-33/color");
    if(terrain)Promise.all([load("wild-trail/color"),granite]).then(([litter,stone])=>{
      if(!live)return;
      for(const map of [litter,stone]){
        map.wrapS=map.wrapT=THREE.RepeatWrapping;
        map.colorSpace=THREE.SRGBColorSpace;
        map.anisotropy=2;
        map.needsUpdate=true;
      }
      bank=terrainBase.clone();
      bank.flatShading=false;
      prepareGroundPigment(bank,false,true,litter,stone);
      terrain.material=bank;
      if(shoulders) shoulders.material=bank;
      invalidate();
    }).catch(()=>{});
    if(faces.length)Promise.all([granite,load("out-there-33/normal")]).then(([albedo,normal])=>{
      if(!live)return;
      rock=new THREE.MeshStandardMaterial({name:"Waterfall · lichen granite",roughness:.93,side:faces[0][1].side});
      applyTriplanar(rock,{albedo,normal,scale:.24,anisotropy:2,tint:"#d4dbd2",strength:1,normalStrength:.56});
      wetCliffPigment(rock,water.inverse);
      if(bluffGeometry){
        blendedBluff=cliffShadingGeometry(bluffGeometry);
        bluff.geometry=blendedBluff;
      }
      for(const [node] of faces)node.material=rock;
      if(summit?.isMesh){
        facedSummit=summitStoneGroups(summit);
        summit.geometry=facedSummit;
        summit.material=[summitMaterial,rock];
      }
      invalidate();
    }).catch(()=>{});
    return ()=>{
      live=false;
      if(terrain && terrain.material===bank)terrain.material=terrainBase;
      if(shoulders && shoulders.material===bank)shoulders.material=shoulderBase;
      for(const [node,original] of faces)if(node.material===rock)node.material=original;
      if(blendedBluff && bluff.geometry===blendedBluff)bluff.geometry=bluffGeometry;
      blendedBluff?.dispose();
      if(facedSummit && summit.geometry===facedSummit){
        summit.geometry=summitGeometry;
        summit.material=summitMaterial;
      }
      facedSummit?.dispose();
      bank?.dispose();rock?.dispose();
      for(const texture of textures)texture.dispose();
    };
  },[model,paintCliff,invalidate,water]);
  useLakeReflection(model, islandRoot, reflectLake, night);
  useLayoutEffect(() => {
    islandRoot.current?.updateWorldMatrix(true, false);
    if (islandRoot.current)
      water.inverse.value.copy(islandRoot.current.matrixWorld).invert();
  }, [water, model]);
  const mixer = useMemo(() => new THREE.AnimationMixer(model.scene), [model]);
  const time = useRef(0);
  const sightline = useMemo(
    () => ({
      ray: new THREE.Raycaster(),
      target: new THREE.Vector3(),
      direction: new THREE.Vector3(),
      center: new THREE.Vector3(),
      lastEye: new THREE.Vector3(Infinity, 0, 0),
      lastCenter: new THREE.Vector3(Infinity, 0, 0),
      box: new THREE.Box3(),
      occluding: new Set(),
    }),
    [],
  );
  useEffect(() => {
    animations.forEach((clip) => mixer.clipAction(clip).play());
    return () => {
      mixer.stopAllAction();
      mixer.uncacheRoot(model.scene);
    };
  }, [animations, mixer, model]);
  useEffect(() => {
    for (const m of model.materials) {
      if (m.name === "PT_Glow") {
        m.emissive.set("#f2b866");
        m.emissiveIntensity = night ? 1.8 : 0.6;
      }
      if (m.name.startsWith("PT_Falls_"))
        m.emissiveIntensity = night ? 0.34 : 0.62;
      else if (m.name === "PT_Falls" || m.name === "PT_Mist")
        m.emissiveIntensity = night ? 0.25 : 1;
    }
  }, [model, night]);
  useEffect(
    () => () => {
      model.materials.forEach((m) => m.dispose());
      model.coastBatches.forEach(geometry => geometry.dispose());
      model.spillway.forEach(mesh => mesh.geometry.dispose());
    },
    [model],
  );
  useFrame((state, dt) => {
    const step = Math.min(dt, 0.05);
    water.wind.value = THREE.MathUtils.clamp(wind / 15, 0, 1);
    if (animate) {
      time.current += step;
      water.time.value += step;
      mixer.update(step);
      for (let i = 0; i < model.boats.length; i++) {
        const { node, y } = model.boats[i],
          phase = water.time.value * (1.13 + i * 0.21) + i * 1.9;
        node.position.y =
          y + Math.sin(phase) * (0.016 + 0.018 * water.wind.value) * 1.56;
        node.rotation.x = Math.sin(phase * 0.88) * 0.014;
        node.rotation.z = Math.cos(phase) * 0.023;
      }
    }
    const occluding = sightline.occluding;
    if (focus) {
      const parent = islandRoot.current?.parent;
      sightline.center.set(...focus);
      parent?.localToWorld(sightline.center);
      if (
        sightline.lastEye.distanceToSquared(camera.position) > 0.0025 ||
        sightline.lastCenter.distanceToSquared(sightline.center) > 0.0025
      ) {
        sightline.lastEye.copy(camera.position);
        sightline.lastCenter.copy(sightline.center);
        occluding.clear();
        // Protect the subject's footprint, not just one pixel at its centre.
        for (const [x, y] of [
          [0, 0],
          [-3.4, 0],
          [3.4, 0],
          [0, 2.2],
          [0, -1.2],
        ]) {
          sightline.target.set(focus[0] + x, focus[1] + y, focus[2]);
          parent?.localToWorld(sightline.target);
          sightline.direction.copy(sightline.target).sub(camera.position);
          sightline.ray.far = Math.max(0, sightline.direction.length() - 1);
          sightline.ray.set(camera.position, sightline.direction.normalize());
          for (const hit of sightline.ray.intersectObjects(model.trees, false))
            occluding.add(hit.object);
        }
        for (const tree of model.trees) {
          if (!tree.geometry.boundingBox) tree.geometry.computeBoundingBox();
          sightline.box
            .copy(tree.geometry.boundingBox)
            .applyMatrix4(tree.matrixWorld);
          if (sightline.box.distanceToPoint(camera.position) < 1.15)
            occluding.add(tree);
        }
      }
    } else {
      occluding.clear();
      sightline.lastCenter.set(Infinity, 0, 0);
    }
    cableTrees.current?.update(camera, state.size.height * state.gl.getPixelRatio());
    const batch = forestBatch.current;
    if (batch) {
      model.scene.worldToLocal(forestEye.copy(camera.position));
      batch.visible = forestOverview && forestOverviewVisibleAt(camera,forestEye,batch.geometry.boundingBox,state.size.height);
      for (const tree of model.trees) tree.visible = !batch.visible;
    }
    for (const tree of model.trees) {
      if (groveReplacesTrees && !batch && !cableForest) tree.visible = false;
      const opacity = occluding.has(tree) ? 0 : 1;
      tree.material.opacity = THREE.MathUtils.damp(
        tree.material.opacity,
        opacity,
        12,
        step,
      );
      tree.material.depthWrite = tree.material.opacity > 0.98;
      tree.castShadow = tree.material.opacity > 0.5;
      if (Math.abs(tree.material.opacity - opacity) > 0.005) invalidate();
    }
  });
  return (
    <>
      <group
        ref={islandRoot}
        scale={1 / outThereFrame.unitsPerMetre}
        position={[0, -outThereFrame.seaLevel / outThereFrame.unitsPerMetre, 0]}
      >
        {openSea && (
          <mesh
            name="Standalone bay"
            position={[0, outThereFrame.seaLevel, 0]}
            geometry={openSea.geometry}
            material={openSea.material}
          />
        )}
        {night && !embedded && (
          <pointLight
            position={[3, 32, 0]}
            color="#f2b866"
            intensity={9}
            distance={14}
            decay={2}
          />
        )}
        <primitive
          object={model.scene}
          onClick={(event) => {
            if (
              /lookout|dock_boats/.test(
                event.object.userData.islandFeature || event.object.name,
              )
            ) {
              event.stopPropagation();
              onJournalOpen?.();
            }
          }}
        />
        {focus && <LakeMist water={water} night={night} refined />}
      </group>
      {showWindfall && <Suspense fallback={null}><TrailNurseLog onVisit={onVisitWindfall}/></Suspense>}
      {embedded && showResidents &&
        outThereResidents.map((resident, index) => (
          <group
            key={index}
            position={resident.position}
            rotation={[0, resident.rotation, 0]}
          >
            <SoftHuman
              animate={animate}
              variation={resident.variation}
              phase={index * 0.73}
            />
          </group>
        ))}
    </>
  );
}
