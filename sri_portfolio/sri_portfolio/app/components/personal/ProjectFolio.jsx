"use client";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { CanvasTexture, DoubleSide, SRGBColorSpace } from "three";
import { curlFolioPage, folioSite, folioSheet, folioCradle } from "../../lib/workbench-folio.mjs";
import { workbenchNotebooks } from "../../lib/workbench-notebooks.mjs";
import { notebookCoverCanvas } from "./WorkbenchNotebook";

function printParagraph(ctx, text, {x, y, width, height, size, minSize, family, weight=400}) {
  let lines, leading;
  for (let fontSize = size; fontSize >= minSize; fontSize--) {
    ctx.font = `${weight} ${fontSize}px ${family}`;
    leading = fontSize * 1.24;
    lines = [];
    let current = "";
    for (const word of text.trim().split(/\s+/)) {
      const next = current ? current + " " + word : word;
      if (current && ctx.measureText(next).width > width) {
        lines.push(current);
        current = word;
      } else current = next;
    }
    if (current) lines.push(current);
    if (leading * lines.length <= height && lines.every(line => ctx.measureText(line).width <= width)) break;
  }
  for (const line of lines) {
    ctx.fillText(line, x, y, width);
    y += leading;
  }
}

// Only public project records and their three authored notebook illustrations go to print.
function printSpread(project, leaf, page, count) {
  const canvas = document.createElement("canvas");
  canvas.width = 1536;
  canvas.height = 936;
  const ctx = canvas.getContext("2d");
  const ink = "#302c2a", blue = "#244e58", ochre = "#bb803b";
  ctx.fillStyle = "#f5ebd6";
  ctx.fillRect(0, 0, 1536, 936);
  ctx.fillStyle = blue;
  ctx.fillRect(28, 26, 707, 884);
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#94aba1";
  ctx.strokeRect(49, 48, 664, 839);
  ctx.fillStyle = "#f5e7cb";
  ctx.font = "600 23px monospace";
  ctx.fillText("FIELD STATION   /   WORKBENCH", 76, 100);
  ctx.fillStyle = ochre;
  ctx.fillRect(76, 130, 605, 4);
  ctx.fillStyle = "#f5e7cb";
  printParagraph(ctx, project.name, {x:76, y:247, width:594, height:207, size:88, minSize:30, family:"Georgia", weight:600});
  const diagram = workbenchNotebooks.find(book => book.id === project.slug);
  if (diagram) {
    ctx.fillStyle = "#d3bd92";
    ctx.fillRect(161, 392, 428, 228);
    ctx.fillStyle = "#eeeade";
    ctx.fillRect(168, 399, 414, 214);
    ctx.drawImage(notebookCoverCanvas(diagram), 46, 233, 420, 331, 242, 400, 268, 212);
  } else if (project.url) {
    const localFile = project.url.startsWith("/");
    const source = new URL(project.url, location.origin);
    ctx.fillStyle = "#a7c4bb";
    ctx.font = "600 21px monospace";
    ctx.fillText(localFile ? "PROJECT FILE" : source.hostname, 76, 474);
    ctx.fillStyle = "#f4e7d2";
    printParagraph(ctx, decodeURI(source.pathname).split("/").filter(Boolean).join(" / "),
      {x:76, y:534, width:591, height:116, size:34, minSize:17, family:"monospace"});
  }
  ctx.fillStyle = "#e2c18f";
  printParagraph(ctx, project.category, {x:76, y:701, width:596, height:86, size:28, minSize:18, family:"monospace"});
  ctx.fillStyle = "#ece2cb";
  printParagraph(ctx, [project.status, project.year].filter(Boolean).join("  ·  ") || (project.stack || []).join("  ·  "),
    {x:76, y:819, width:591, height:66, size:26, minSize:16, family:"Georgia"});
  ctx.fillStyle = ink;
  ctx.font = "600 24px monospace";
  ctx.fillText("SRI’S FIELD NOTES", 833, 103);
  ctx.fillStyle = ochre;
  ctx.fillRect(832, 129, 624, 4);
  ctx.fillStyle = blue;
  printParagraph(ctx, leaf.title, {x:833, y:238, width:623, height:193, size:66, minSize:31, family:"Georgia", weight:600});
  ctx.fillStyle = ink;
  printParagraph(ctx, leaf.body, {x:833, y:458, width:616, height:330, size:39, minSize:19, family:"Georgia"});
  ctx.fillStyle = "#6d7973";
  ctx.font = "22px monospace";
  ctx.fillText(`${page + 1} / ${count}`, 834, 854);
  const texture = new CanvasTexture(canvas);
  texture.name = project.slug + "/" + (page + 1);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export default function ProjectFolio({project, leaves, page, animate, night, onTurn, onRead, onHover}) {
  const art = useMemo(() => printSpread(project, leaves[page], page, leaves.length), [project, leaves, page]);
  const surfaces = useMemo(() => ({left:folioSheet(-1), right:folioSheet(1), moving:folioSheet(1), cradle:folioCradle()}), []);
  const moving = useRef(null), previous = useRef(null), transition = useRef(null);
  const canAnimate = useRef(animate);
  canAnimate.current = animate;
  useLayoutEffect(() => {
    const old = previous.current;
    transition.current?.art.dispose();
    transition.current = null;
    moving.current.visible = false;
    if (old && old.art !== art) {
      if (canAnimate.current && old.slug === project.slug) {
        transition.current = {art:old.art, elapsed:0};
        curlFolioPage(surfaces.right, surfaces.moving, 0);
        moving.current.material.map = moving.current.material.emissiveMap = old.art;
        moving.current.visible = true;
      } else old.art.dispose();
    }
    previous.current = {slug:project.slug, art};
  }, [art, project.slug, surfaces]);
  useEffect(() => () => {
    previous.current?.art.dispose();
    transition.current?.art.dispose();
    Object.values(surfaces).forEach(geometry => geometry.dispose());
  }, [surfaces]);
  useFrame((_, dt) => {
    const turn = transition.current;
    if (!turn || !animate) return;
    turn.elapsed += Math.min(dt, .05);
    const t = Math.min(1, turn.elapsed / .46);
    const progress = t * t * (3 - 2 * t);
    if (t < 1) {
      curlFolioPage(surfaces.right, surfaces.moving, progress);
      moving.current.material.map = moving.current.material.emissiveMap = progress > .5 ? art : turn.art;
    } else {
      moving.current.visible = false;
      moving.current.material.map = moving.current.material.emissiveMap = art;
      turn.art.dispose();
      transition.current = null;
    }
  });
  const {x, y, z, height, halfWidth, tilt, lift} = folioSite;
  const canTurn = leaves.length > 1;
  const print = {map:art, emissiveMap:art, roughness:.88, emissive:"#fff2d0", emissiveIntensity:night ? .37 : .13};
  return <group name="Workbench_OpenProjectFolio" userData={{project:project.slug, page:page + 1}} position={[x,y,z]}>
    <mesh geometry={surfaces.cradle} castShadow receiveShadow><meshStandardMaterial color="#8c6343" roughness={.78}/></mesh>
    <group position={[0,lift,0]} rotation={[tilt,0,0]}>
      <mesh position={[0,height/2,-.006]} castShadow receiveShadow>
        <boxGeometry args={[2*halfWidth+.052,height+.038,.024]}/>
        <meshStandardMaterial color="#385c60" roughness={.88}/>
      </mesh>
      <mesh position={[0,height/2,.017]} castShadow receiveShadow>
        <boxGeometry args={[2*halfWidth+.010,height+.002,.030]}/>
        <meshStandardMaterial color="#c7b699" roughness={.94}/>
      </mesh>
      <group position={[0,0,.040]} onClick={event=>{
        event.stopPropagation();
        if (event.delta <= 4) (canTurn ? onTurn : onRead)();
      }} onPointerMove={event=>{
        event.stopPropagation();
        onHover?.(canTurn ? "Turn the page" : "Read the project", event, "pointer");
      }} onPointerOut={event=>onHover?.("", event)}>
        {["left","right"].map(side=><mesh key={side} name={"Workbench_PrintedLeaf_"+side}
          geometry={surfaces[side]} receiveShadow><meshStandardMaterial {...print}/></mesh>)}
        <mesh ref={moving} geometry={surfaces.moving} visible={false} frustumCulled={false}>
          <meshStandardMaterial {...print} side={DoubleSide}/>
        </mesh>
      </group>
    </group>
  </group>;
}
