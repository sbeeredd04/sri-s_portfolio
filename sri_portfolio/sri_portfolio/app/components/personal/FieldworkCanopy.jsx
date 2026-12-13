"use client";
import { Suspense, useLayoutEffect, useMemo } from "react";
import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { DoubleSide, Frustum, Matrix4 } from "three";
import { shoreGroveSource, distantShoreGrove } from "../../lib/out-there-shore-growth.mjs";
import { groveDistant } from "../../lib/out-there-grove-distant.mjs";
import { source as canopySource } from "../../lib/out-there-canopy-source.mjs";
import { source as hollowSource } from "../../lib/out-there-redwood-hollow-source.mjs";

function RedwoodHollow({ fallback, onVisit, understoryOnly = false }) {
  const {scene} = useGLTF(hollowSource);
  const hollow=useMemo(()=>{
    const root=scene.clone(true);
    root.name="Coastal_Redwood_Hollow";
    const distantTrees=[];
    root.traverse(node=>{
      if(!node.isMesh)return;
      node.receiveShadow=true;
      node.castShadow=node.name.startsWith("Hollow_Redwood_BolesAndButtresses") || node.name.startsWith("Hollow_HighCanopyFineNeedles");
      if(understoryOnly && node.castShadow)distantTrees.push(node);
      node.userData.islandFeature="Coastal redwood hollow";
    });
    for(const tree of distantTrees)tree.removeFromParent();
    return root;
  },[scene,understoryOnly]);
  const culling = useMemo(() => {
    const boxes=[];
    hollow.updateMatrixWorld(true);
    hollow.traverse(mesh=>{
      if(!mesh.isMesh)return;
      mesh.geometry.computeBoundingBox();
      boxes.push([mesh,mesh.geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld)]);
    });
    return {boxes,frustum:new Frustum(),projection:new Matrix4()};
  },[hollow]);
  useFrame(({camera})=>{
    // A sphere around a tall crown also surrounds much of the forest floor. Test the
    // actual sectors' boxes so a close ground camera only submits the visible vegetation.
    culling.projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(hollow.matrixWorld);
    culling.frustum.setFromProjectionMatrix(culling.projection);
    for(const [mesh,box] of culling.boxes)mesh.visible=culling.frustum.intersectsBox(box);
  });
  useLayoutEffect(()=>{
    if(!fallback)return;
    const previous=[];
    fallback.traverse(node=>{
      if(node.userData.trees==="pine_grove_12"){previous.push([node,node.visible]);node.visible=false;}
    });
    return ()=>previous.forEach(([node,visible])=>{node.visible=visible;});
  },[fallback]);
  return <primitive object={hollow} dispose={null} onClick={event=>{
    if(event.delta>4)return;
    const names={Hollow_Redwood_BolesAndButtresses:"redwood-grove",Hollow_HighCanopyFineNeedles:"redwood-bough",Hollow_SwordFernBeds:"redwood-roots"};
    const stop=names[event.object.name.split("_Patch")[0]];
    if(stop){event.stopPropagation();onVisit?.(stop);}
  }}/>;
}

function ShoreGrowth({distant=false, castShadows=true}) {
  const {scene} = useGLTF(distant?distantShoreGrove:shoreGroveSource);
  const grove = useMemo(() => {
    const copy=scene.clone(true);
    copy.name="OutThere_ShoreGrove";
    copy.traverse(mesh=>{
      if (!mesh.isInstancedMesh) return;
      mesh.receiveShadow=true;
      mesh.castShadow=castShadows;
      mesh.computeBoundingSphere();
    });
    return copy;
  },[scene,castShadows]);
  return <primitive object={grove} dispose={null}/>;
}

export function DistantGrove({onReady,castShadows=false,showUnderstory=false,onVisit}) {
  const {scene}=useGLTF(groveDistant);
  const copy=useMemo(()=>{
    const root=scene.clone(true);
    root.traverse(node=>{if(node.isMesh){node.receiveShadow=castShadows;node.castShadow=castShadows;}});
    return root;
  },[scene,castShadows]);
  useLayoutEffect(()=>{
    onReady?.(true);
    return ()=>onReady?.(false);
  },[onReady]);
  return <>
    <primitive object={copy} dispose={null}/>
    <Suspense fallback={null}><ShoreGrowth distant castShadows={castShadows}/></Suspense>
    {showUnderstory && <Suspense fallback={null}><RedwoodHollow understoryOnly onVisit={onVisit}/></Suspense>}
  </>;
}

export default function FieldworkCanopy({ onReady, onVisit }) {
  const {scene} = useGLTF(canopySource);
  const grove = useMemo(() => {
    const model = scene.clone(true);
    model.name = "Woodland_Grove";
    model.traverse(node => {
      if (!node.isMesh) return;
      node.receiveShadow = true;
      node.castShadow = true;
      node.userData.islandFeature = "Redwood grove";
      if (node.name.startsWith("Woodland_Sprays_")) node.material.side = DoubleSide;
    });
    return model;
  }, [scene]);
  useLayoutEffect(() => {
    onReady(true);
    return () => onReady(false);
  }, [onReady]);
  return <><Suspense fallback={null}><ShoreGrowth/></Suspense><Suspense fallback={null}><RedwoodHollow fallback={grove} onVisit={onVisit}/></Suspense><primitive object={grove} dispose={null} onClick={event => {
    if(event.delta>4 || !event.object.userData.trees?.split(",").includes("pine_grove_12")) return;
    event.stopPropagation();
    onVisit?.("redwood-grove");
  }}/></>;
}
