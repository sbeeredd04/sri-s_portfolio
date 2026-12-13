"use client";
import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import useDistrictPigment from "./useDistrictPigment";
import { Group } from "three";
import { dispatchDuration, dispatchLayout, dispatchPosition } from "../../lib/home-dispatch.mjs";
import { makeDispatchSignal } from "../../lib/home-dispatch-signal.mjs";
import { homeDispatchSource } from "../../lib/home-dispatch-source.mjs";

function pivotAt(model, name, point) {
  const mesh = model.getObjectByName(name), pivot = new Group();
  pivot.position.fromArray(point);
  mesh.parent.add(pivot);
  mesh.position.sub(pivot.position);
  pivot.add(mesh);
  return { mesh, pivot };
}

export default function HomeDispatch({ water, animate, night, phase, onDelivered, onVisit }) {
  const { scene } = useGLTF(homeDispatchSource);
  const invalidate = useThree(s => s.invalidate);
  const elapsed = useRef(0), completed = useRef(false);
  const parts = useMemo(() => {
    const model = scene.clone(true);
    model.traverse(node => {
      if (!node.isMesh || /Rooflights|Lens|Matrix|Practicals/.test(node.name)) return;
      node.receiveShadow = true;
      node.castShadow = true;
    });
    model.updateMatrixWorld(true);
    const rooflights = model.getObjectByName("Dispatch_Rooflights");
    rooflights.material = rooflights.material.clone();
    rooflights.material.depthWrite = false;
    rooflights.material.envMapIntensity = .72;
    const matrixMesh = model.getObjectByName("Dispatch_RouteMatrix");
    const matrix = makeDispatchSignal(matrixMesh);
    matrixMesh.material = matrix.material;
    const bag = pivotAt(model, "Dispatch_PrintBag", dispatchLayout.cable[0]);
    const runner = pivotAt(model, "Dispatch_Courier", dispatchLayout.runner);
    const agent = model.getObjectByName("Dispatch_DockAgent");
    const receiver = model.getObjectByName("Dispatch_Receiver");
    const fixtures = model.getObjectByName("Dispatch_FixedPracticals");
    const signal = model.getObjectByName("Dispatch_ReleaseLens");
    fixtures.material = fixtures.material.clone();
    signal.material = signal.material.clone();
    return { model, bag, runner, agent, receiver, fixtures, signal, matrix, rooflights, parcel: [0, 0, 0] };
  }, [scene]);
  useDistrictPigment(parts.model, "home", true);
  useLayoutEffect(() => () => {
    parts.fixtures.material.dispose();
    parts.signal.material.dispose();
    parts.matrix.material.dispose();
    parts.matrix.diagram.dispose();
    parts.rooflights.material.dispose();
  }, [parts]);
  useLayoutEffect(() => {
    elapsed.current = phase === "delivered" ? dispatchDuration : 0;
    completed.current = false;
    parts.signal.material.color.set(phase === "ready" ? "#ffc58b" : "#b9ffdc");
    parts.signal.material.emissive.set(phase === "ready" ? "#e6863e" : "#50e9bf");
    invalidate();
  }, [parts, phase, invalidate]);
  useLayoutEffect(() => {
    parts.matrix.material.uniforms.dusk.value = night ? 1 : 0;
    parts.fixtures.material.emissiveIntensity = night ? 1.28 : .35;
    parts.signal.material.emissiveIntensity = night ? .85 : .42;
    invalidate();
  }, [night, parts, invalidate]);
  useFrame((_, delta) => {
    const { bag, runner, agent, receiver } = parts;
    const moving = phase === "shipping" || phase === "returning";
    if (moving && animate) elapsed.current = Math.min(dispatchDuration, elapsed.current + Math.min(delta,.10));
    const t = elapsed.current / dispatchDuration;
    const smooth = t * t * (3 - 2 * t);
    const travel = phase === "returning" ? 1-smooth : smooth;
    parts.matrix.material.uniforms.progress.value = travel;
    bag.pivot.position.fromArray(dispatchPosition(travel, parts.parcel));
    bag.pivot.rotation.z = phase === "shipping" ? .078 * Math.sin(t * Math.PI * 6) * Math.sin(t * Math.PI) : 0;
    const loop = (water.time.value + 1.1) % 12;
    const outbound = Math.min(1, loop / 4.25), inbound = Math.min(1, Math.max(0, loop - 6) / 4.25);
    runner.pivot.position.z = dispatchLayout.runner[2] - 2.37 * (outbound - inbound);
    const turn = Math.min(1, Math.max(0, loop-4.25)) - Math.min(1, Math.max(0, loop-10.25));
    runner.pivot.rotation.y = -.32 + turn * Math.PI;
    const stepping = (loop < 4.25 || (loop > 6 && loop < 10.25)) ? Math.sin(water.time.value * 7.4) : 0;
    runner.mesh.morphTargetInfluences[0] = Math.max(0, stepping);
    runner.mesh.morphTargetInfluences[1] = Math.max(0,-stepping);
    agent.morphTargetInfluences[0] = phase === "shipping" ? Math.max(0,1-t*3.2) : .15;
    receiver.morphTargetInfluences[0] = Math.max(0,(travel-.82)/.18);
    if (moving && t === 1 && !completed.current) {
      completed.current = true;
      onDelivered();
    }
  });
  return <primitive object={parts.model} dispose={null} onClick={event => {
    if (event.delta > 4) return;
    event.stopPropagation();
    onVisit("dispatch");
  }} />;
}
