"use client";
import { useEffect, useLayoutEffect, useMemo } from "react";
import { prepareRadarMaterials } from "./harborRadarMaterials.mjs";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { CanvasTexture, LinearFilter, SRGBColorSpace, Vector3 } from "three";
import { harborRadarSource, harborRadarScreen, harborRadarControls } from "../../lib/harbor-radar-source.mjs";
import { radarPier, radarSite, radarTracks, pierBearing } from "../../lib/home-harbor-radar.mjs";
import { vesselProgress } from "../../lib/bay-traffic.mjs";
import { shorelines } from "../../lib/shoreline-contours.mjs";

const width = 512, height = 320, cx = 256, cy = 175, radius = 137;
const mint = "#b5f4bc", phosphor = "#79c59f", amber = "#ffd78b";

function scopeBacking(range) {
  const page = document.createElement("canvas");
  page.width = width; page.height = height;
  const ctx = page.getContext("2d");
  const scale = radius / range;
  ctx.fillStyle = "#0b221d";
  ctx.fillRect(0, 0, width, height);
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, radius, 0, Math.PI * 2); ctx.clip();
  for (const shore of shorelines) {
    ctx.beginPath();
    shore.points.forEach(([x, z], i) => {
      const sx = cx + (x - radarPier.x) * scale, sy = cy + (z - radarPier.z) * scale;
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    });
    ctx.closePath();
    ctx.fillStyle = "#21443a"; ctx.fill();
    ctx.strokeStyle = "#487866"; ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = "#427660";
  for (const ring of [1/3, 2/3, 1]) {
    ctx.beginPath(); ctx.arc(cx, cy, radius * ring, 0, 2*Math.PI); ctx.stroke();
  }
  ctx.beginPath(); ctx.moveTo(cx-radius,cy); ctx.lineTo(cx+radius,cy);
  ctx.moveTo(cx,cy-radius); ctx.lineTo(cx,cy+radius); ctx.stroke();
  for (let step = 0; step < 36; step++) {
    const a = step * Math.PI / 18, inner = radius - (step % 3 === 0 ? 7 : 3);
    ctx.beginPath(); ctx.moveTo(cx + Math.sin(a)*inner, cy - Math.cos(a)*inner);
    ctx.lineTo(cx + Math.sin(a)*radius, cy - Math.cos(a)*radius); ctx.stroke();
  }
  ctx.font = "bold 20px monospace"; ctx.fillStyle = phosphor;
  ctx.fillText("N", cx - 6, cy - radius - 5);
  ctx.fillText(range + " m", 12, height - 13);
  ctx.fillText("PIER", cx+8, cy+23);
  ctx.fillStyle = mint; ctx.fillRect(cx-3,cy-3,6,6);
  return page;
}

export default function HarborRadar({ active, water, instrument, onEnter }) {
  const {scene} = useGLTF(harborRadarSource);
  const model = useMemo(() => scene.clone(true), [scene]);
  useLayoutEffect(() => prepareRadarMaterials(model), [model]);
  const selected = radarTracks[instrument.track];
  const range = instrument.wide ? 450 : selected.range;
  const scope = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = width; canvas.height = height;
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    texture.generateMipmaps = false; texture.minFilter = LinearFilter;
    return { texture, ctx: canvas.getContext("2d"), point: new Vector3(), heading: new Vector3(), drawn: "" };
  }, []);
  const backing = useMemo(() => scopeBacking(range), [range]);
  useEffect(() => () => scope.texture.dispose(), [scope]);
  useFrame(() => {
    const time = water.time.value;
    const stamp = [active ? Math.floor(time * 5) : 0, range, selected.id, active].join("/");
    if (scope.drawn === stamp) return;
    scope.drawn = stamp;
    const {ctx,point,heading} = scope;
    ctx.drawImage(backing,0,0);
    ctx.fillStyle = mint; ctx.font = "bold 21px monospace"; ctx.fillText(selected.label.toUpperCase(),12,24);
    // Echoes use the vessel clock. The phosphor sweep freezes with the bay.
    const sweep = (time * .82 - 1.04) % (2 * Math.PI);
    ctx.save();
    for (let band = 0; band < 8; band++) {
      const a = sweep - band * .045;
      ctx.fillStyle = "rgba(134,235,158," + (.12 - band * .013) + ")";
      ctx.beginPath(); ctx.moveTo(cx,cy); ctx.arc(cx,cy,radius,a-.045,a); ctx.fill();
    }
    ctx.restore();
    for (const track of radarTracks) {
      const {vessel} = track;
      const phase = vesselProgress(vessel,time);
      vessel.line.getPointAt(phase,point);
      const reading = pierBearing(point);
      if (track === selected && active && instrument.readout.current) {
        const label = reading.metres + " m · " + String(reading.bearing).padStart(3,"0") + "° from pier";
        instrument.readout.current.textContent = label;
      }
      if (reading.metres > range) continue;
      const x = cx + (point.x-radarPier.x)*radius/range;
      const y = cy + (point.z-radarPier.z)*radius/range;
      vessel.line.getTangentAt(phase,heading);
      ctx.strokeStyle = ctx.fillStyle = track === selected ? amber : phosphor;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(x+heading.x*14,y+heading.z*14); ctx.stroke();
      ctx.beginPath(); ctx.arc(x,y,track === selected ? 6 : 3,0,2*Math.PI); ctx.fill();
      if (track === selected) {
        ctx.strokeRect(x-11,y-11,22,22);
        ctx.font = "bold 19px monospace"; ctx.fillText(reading.metres + " m",width-81,height-13);
      }
    }
    const edge = ctx.createRadialGradient(cx, cy, 104, cx, cy, width * .61);
    edge.addColorStop(0,"transparent"); edge.addColorStop(1,"rgba(0,11,7,.48)");
    ctx.fillStyle = edge; ctx.fillRect(0,0,width,height);
    scope.texture.needsUpdate = true;
  });
  const targets = [...harborRadarControls.switches, harborRadarControls.range];
  function operate(e) {
    if(e.delta > 4) return;
    e.stopPropagation();
    if (!active) { onEnter("radar"); return; }
    const hit = e.eventObject.worldToLocal(e.point.clone());
    const index = targets.findIndex(p => hit.distanceTo(new Vector3(...p)) < .10);
    if (index < 2 && index >= 0) instrument.select(index);
    if (index === 2) instrument.zoom();
  }
  return <group position={radarSite} onClick={operate}>
    <primitive object={model}/>
    <mesh position={harborRadarScreen.position} rotation={harborRadarScreen.rotation}>
      <planeGeometry args={harborRadarScreen.size}/>
      <meshBasicMaterial map={scope.texture} toneMapped={false} polygonOffset polygonOffsetFactor={-2}/>
    </mesh>
  </group>;
}
