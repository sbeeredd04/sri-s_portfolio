"use client";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import {
  BufferGeometry,
  CanvasTexture,
  DoubleSide,
  Float32BufferAttribute,
  SRGBColorSpace,
  Vector3,
} from "three";
import { cinemaGarden } from "../../lib/entertainment-layout.mjs";
import { pierTicketSource } from "../../lib/pier-ticket-source.mjs";

function signs() {
  const geom = new BufferGeometry(),
    pos = [],
    uv = [],
    index = [];
  function face(x, y, z, width, height, reverse, v0, v1) {
    const off = pos.length / 3;
    for (const [u, v] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ]) {
      pos.push(
        x + (u - 0.5) * width * (reverse ? -1 : 1),
        y + (v - 0.5) * height,
        z,
      );
      uv.push(u, v ? v1 : v0);
    }
    index.push(off, off + 1, off + 2, off, off + 2, off + 3);
  }
  face(0, 2.234, 0.757, 2.39, 0.176, false, 0.77, 0.997);
  face(0, 2.234, -0.791, 2.39, 0.176, true, 0.77, 0.997);
  face(-0.249, 0.826, 0.601, 0.755, 0.327, false, 0.007, 0.744);
  geom.setAttribute("position", new Float32BufferAttribute(pos, 3));
  geom.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  geom.setIndex(index);
  geom.computeVertexNormals();
  return geom;
}
function printedProgramme(title, issued, serial) {
  const c = document.createElement("canvas");
  c.width = 768;
  c.height = 512;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#24545a";
  ctx.fillRect(0, 0, 768, 512);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#f2dfa7";
  ctx.font = "900 91px Trebuchet MS, sans-serif";
  ctx.fillText("T I C K E T S", 384, 63, 690);
  ctx.fillStyle = "#f5dc9b";
  ctx.font = "bold 40px Georgia";
  ctx.fillText(issued ? "ADMIT ONE" : "NOW SHOWING", 384, 184, 665);
  ctx.strokeStyle = "#bf9657";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(95, 220);
  ctx.lineTo(673, 220);
  ctx.stroke();
  const words = title.split(" ");
  const rows = [""];
  ctx.font = "bold 77px Georgia";
  for (const word of words) {
    const current = rows.length - 1,
      next = (rows[current] + " " + word).trim();
    if (rows[current] && ctx.measureText(next).width > 683) rows.push(word);
    else rows[current] = next;
  }
  ctx.fillStyle = "#f2e6c8";
  rows.forEach((line, i) =>
    ctx.fillText(line, 384, rows.length === 1 ? 319 : 290 + 85 * i, 696),
  );
  ctx.font = "32px Georgia";
  ctx.fillText(
    issued
      ? "Ticket " + String(serial).padStart(3, "0")
      : "Picture House · Pleasure Pier",
    384,
    449,
    660,
  );
  const map = new CanvasTexture(c);
  map.name = title;
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}
function paperTexture(title, serial) {
  const c = document.createElement("canvas");
  c.width = 448;
  c.height = 296;
  const pen = c.getContext("2d");
  pen.fillStyle = "#ffefd3";
  pen.fillRect(0, 0, c.width, c.height);
  pen.strokeStyle = "#8e594a";
  pen.lineWidth = 5;
  pen.strokeRect(13, 12, 422, 210);
  pen.fillStyle = "#43615b";
  pen.textAlign = "center";
  pen.font = "bold 36px Georgia";
  pen.fillText("ADMIT ONE", 224, 62);
  pen.fillRect(70, 77, 308, 2);
  pen.font = "bold 31px Georgia";
  const words = title.split(" ");
  let top = 126,
    row = "";
  for (const word of words) {
    const next = (row + " " + word).trim();
    if (row && pen.measureText(next).width > 386) {
      pen.fillText(row, 224, top);
      top += 34;
      row = word;
    } else row = next;
  }
  pen.fillText(row, 224, top);
  pen.font = "21px Georgia";
  pen.fillText("Pleasure Pier · Picture House", 224, 200);
  pen.font = "23px monospace";
  pen.fillText(String(serial || 1).padStart(3, "0") + "   •   STUB", 224, 266);
  const map = new CanvasTexture(c);
  map.name = "Ticket stock · " + title;
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

export default function PierTicketCarriage({
  ticket,
  atTicket,
  onTicketVisit,
  animate,
  title,
}) {
  const { scene } = useGLTF(pierTicketSource);
  const model = useMemo(
    () => {
      const carriage=scene.getObjectByName("PierTicket_Root").clone(true);
      carriage.traverse(part=>{
        if (!part.isMesh) return;
        part.castShadow=true;
        part.receiveShadow=true;
      });
      return carriage;
    },
    [scene],
  );
  const hardware = useMemo(
    () => ({
      sellerStroke: model.getObjectByName("Ticket_Seller")?.morphTargetInfluences,
      pivot: model.getObjectByName("Ticket_PunchPivot"),
      strip: model.getObjectByName("Ticket_IssuedStrip"),
    }),
    [model],
  );
  const sheet = useMemo(() => {
    const mesh = hardware.strip;
    const geo = mesh.geometry.clone(),
      data = geo.getAttribute("position"),
      uv = [],
      v = new Vector3();
    mesh.updateMatrix();
    for (let i = 0; i < data.count; i++) {
      v.fromBufferAttribute(data, i).applyMatrix4(mesh.matrix);
      uv.push((v.x - 0.167) / 0.227, 1 - (v.z - 0.595) / 0.166);
    }
    geo.setAttribute("uv", new Float32BufferAttribute(uv, 2));
    return { geo, material: mesh.material.clone() };
  }, [hardware]);
  const stock = useMemo(
    () => paperTexture(title, ticket?.serial),
    [title, ticket?.serial],
  );
  useLayoutEffect(() => {
    hardware.strip.geometry = sheet.geo;
    hardware.strip.material = sheet.material;
    sheet.material.map = stock;
    sheet.material.needsUpdate = true;
  }, [hardware, sheet, stock]);
  useEffect(
    () => () => {
      sheet.geo.dispose();
      sheet.material.dispose();
    },
    [sheet],
  );
  useEffect(() => () => stock.dispose(), [stock]);
  const stripRest = useMemo(() => hardware.strip.position.z, [hardware]);
  const issued = Boolean(ticket?.issued),
    serial = ticket?.serial || 0;
  const print = useMemo(
    () => printedProgramme(title, issued, serial),
    [title, issued, serial],
  );
  const signGeometry = useMemo(signs, []);
  const elapsed = useRef(1),
    prior = useRef(serial);
  const invalidate = useThree((s) => s.invalidate);
  useLayoutEffect(() => {
    if (serial !== prior.current) {
      elapsed.current = animate ? 0 : 1;
      prior.current = serial;
    }
    if (!issued) elapsed.current = 1;
    if (elapsed.current === 0 || elapsed.current === 1) {
      hardware.pivot.rotation.x = 0;
      if (hardware.sellerStroke) hardware.sellerStroke[0] = 0;
      hardware.strip.position.z =
        stripRest + (issued ? 0.098 * elapsed.current : 0);
    }
    invalidate();
  }, [serial, issued, animate, hardware, stripRest, invalidate]);
  useFrame((_, dt) => {
    if (!animate || elapsed.current >= 1) return;
    const t = (elapsed.current = Math.min(
      1,
      elapsed.current + Math.min(dt, 0.05) / 1.05,
    ));
    const stroke = Math.sin(Math.PI*t)**2;
    hardware.pivot.rotation.x = 0.31*stroke;
    if (hardware.sellerStroke) hardware.sellerStroke[0] = stroke;
    hardware.strip.position.z = stripRest + 0.098 * Math.min(1, t * 1.35);
    invalidate();
  });
  useEffect(() => () => print.dispose(), [print]);
  useEffect(() => () => signGeometry.dispose(), [signGeometry]);
  const visit = (e) => {
    if (e.delta > 4) return;
    e.stopPropagation();
    if (atTicket) {
      if (!ticket?.issued) ticket?.issue();
    } else onTicketVisit?.();
  };
  return (
    <group
      name="PicturePier_TicketWindow"
      position={cinemaGarden.cart.position}
      rotation={[0, cinemaGarden.cart.yaw, 0]}
      onClick={visit}
    >
      <primitive object={model} />
      <mesh name="Ticket_ProgrammeAndFascias" geometry={signGeometry}>
        <meshStandardMaterial map={print} roughness={0.84} side={DoubleSide} />
      </mesh>
    </group>
  );
}
