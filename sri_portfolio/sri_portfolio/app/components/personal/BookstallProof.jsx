"use client";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import FittedSurface from "./FittedSurface";
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from "three";
import { bookstallArticle } from "../../lib/fieldnotes.mjs";
import { buildProofCase, proofRoll, proofRollAngle } from "../../lib/bookstall-proof.mjs";
import { newsstand } from "../../lib/fieldnotes-quarter.mjs";
import { fieldnotesCoastGroundY } from "../../lib/fieldnotes-coast-site.mjs";

function printParagraph(ctx, text, { x, baseline, width, room, size, min, weight = "" }) {
  const words = text.trim().split(/\s+/);
  let rows, leading;
  for (let fontSize = size; fontSize >= min; fontSize -= 2) {
    ctx.font = `${weight} ${fontSize}px Georgia`.trim();
    leading = Math.ceil(fontSize * 1.15);
    rows = [""];
    for (const word of words) {
      const last = rows.length - 1;
      const line = rows[last] ? rows[last] + " " + word : word;
      if (rows[last] && ctx.measureText(line).width > width) rows.push(word);
      else rows[last] = line;
    }
    if (rows.length * leading <= room) break;
  }
  const shown = Math.max(1, Math.floor(room / leading));
  if (rows.length > shown) {
    rows.length = shown;
    rows[shown - 1] = rows[shown - 1].replace(/\s+\S+$/, "") + "…";
  }
  rows.forEach((line, i) => ctx.fillText(line, x, baseline + i * leading, width));
}

function printPaper(canvas, engraving) {
  const ctx = canvas.getContext("2d"),
    w = canvas.width,
    h = canvas.height / 2;
  const { title, summary, byline } = bookstallArticle;
  ctx.fillStyle = "#eee2c3";
  ctx.fillRect(0, 0, w, h * 2);
  for (const y of [0, h]) {
    ctx.strokeStyle = "#365353";
    ctx.lineWidth = 2;
    ctx.strokeRect(16, y + 17, w - 32, h - 34);
    ctx.fillStyle = "#7a3430";
    ctx.font = "bold 23px Georgia";
    ctx.fillText("FIELDNOTES", 44, y + 59);
    ctx.textAlign = "right";
    ctx.fillStyle = "#365353";
    ctx.font = "21px Georgia";
    ctx.fillText(byline, w - 44, y + 59);
    ctx.textAlign = "left";
    ctx.fillRect(43, y + 76, w - 86, 2);
  }
  // The first sheet is the illustrated title. The second is the real public
  // description. Private drafts and the reading-format preview cannot enter the roll.
  if (engraving) {
    const iw = engraving.naturalWidth,
      ih = engraving.naturalHeight;
    const imageHeight = 310,
      imageWidth = (imageHeight * iw) / ih;
    ctx.drawImage(engraving, (w - imageWidth) / 2, 88, imageWidth, imageHeight);
  } else {
    // The exhibit still carries a complete typographic first sheet if the image is unavailable.
    ctx.textAlign = "center";
    ctx.fillStyle = "#7a3430";
    ctx.font = "italic 38px Georgia";
    ctx.fillText("From Sri’s writing room", w / 2, 260, w - 80);
  }
  ctx.fillStyle = "#1a3840";
  ctx.textAlign = "center";
  printParagraph(ctx, title, {
    x: w / 2,
    baseline: 456,
    width: w - 100,
    room: 143,
    size: 54,
    min: 34,
    weight: "bold",
  });
  ctx.textAlign = "left";
  ctx.fillStyle = "#7a3430";
  ctx.font = "italic 34px Georgia";
  ctx.fillText("From the writing room", 52, h + 153);
  ctx.fillStyle = "#1a3840";
  printParagraph(ctx, summary, { x: 52, baseline: h + 236, width: w - 104, room: 271, size: 43, min: 29 });
  ctx.fillStyle = "#7a3430";
  ctx.font = "25px Georgia";
  ctx.fillText("Sri Ujjwal Reddy", 52, h + 510);
}

export default function BookstallProof({
  active,
  animate,
  rolled,
  night,
  timber,
  onSelect,
  onWind,
  onHover,
}) {
  const built = useMemo(buildProofCase, []);
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 876;
    canvas.height = 1224;
    printPaper(canvas, null);
    const art = new CanvasTexture(canvas);
    art.colorSpace = SRGBColorSpace;
    art.wrapT = RepeatWrapping;
    art.repeat.y = 0.5;
    art.offset.y = 0.5;
    art.anisotropy = 4;
    return art;
  }, []);
  const progress = useRef(rolled ? 1 : 0),
    moving = useRef(false),
    last = useRef(rolled);
  const upper = useRef(null),
    lower = useRef(null);
  const invalidate = useThree((s) => s.invalidate);
  const allowedMotion = useRef(animate);
  allowedMotion.current = animate;
  useEffect(() => {
    let shown = true;
    const image = new Image();
    const finish = (engraving) => {
      if (!shown) return;
      printPaper(texture.image, engraving);
      texture.userData.printReady = true;
      texture.needsUpdate = true;
      invalidate();
    };
    image.onload = () => finish(image);
    image.onerror = () => finish(null);
    image.src = "/station-materials/bookstall-printer-woodcut.webp";
    return () => {
      shown = false;
    };
  }, [texture, invalidate]);
  useEffect(
    () => () => {
      texture.dispose();
      Object.values(built).forEach((g) => g.dispose());
    },
    [built, texture],
  );
  const apply = () => {
    texture.offset.y = 0.5 * (1 - progress.current);
    const angle = proofRollAngle(progress.current);
    if (upper.current) upper.current.rotation.x = angle;
    if (lower.current) lower.current.rotation.x = angle;
  };
  useLayoutEffect(() => {
    if (rolled !== last.current || !active) {
      moving.current = active && allowedMotion.current;
      if (!moving.current) progress.current = Number(rolled);
      last.current = rolled;
    }
    apply();
    invalidate();
  }, [rolled, active, invalidate]);
  useFrame((_, dt) => {
    if (!moving.current || !animate) return;
    const target = Number(rolled),
      step = Math.min(0.05, dt) * 1.2;
    const distance = target - progress.current;
    progress.current += Math.sign(distance) * Math.min(Math.abs(distance), step);
    apply();
    if (Math.abs(progress.current - target) < 0.00001) moving.current = false;
  });
  const { x, lower: bottom, upper: top, shaftZ, radius } = proofRoll;
  if (!bookstallArticle) return null;
  return (
    <group
      name="Fieldnotes_BroadsideCase"
      position={[newsstand.x + newsstand.size[1] / 2, fieldnotesCoastGroundY, newsstand.z]}
      rotation={[0, newsstand.yaw + Math.PI, 0]}
      onClick={(event) => {
        event.stopPropagation();
        if (event.delta <= 4) (active ? onWind : onSelect)();
      }}
      onPointerMove={(event) => {
        event.stopPropagation();
        onHover?.(active ? "Turn the proof roll" : "Visit the bookstall proof", event, "pointer");
      }}
      onPointerOut={(event) => onHover?.("", event)}
    >
      <FittedSurface part="proof"/>
      <mesh geometry={built.frame} castShadow receiveShadow>
        <meshStandardMaterial vertexColors bumpMap={timber} bumpScale={0.0016} roughness={0.79} />
      </mesh>
      <mesh geometry={built.hardware} castShadow receiveShadow>
        <meshStandardMaterial vertexColors roughness={0.49} metalness={0.22} />
      </mesh>
      <mesh name="Bookstall_ProofRoller" ref={upper} position={[x, top, shaftZ]} geometry={built.idle} castShadow receiveShadow>
        <meshStandardMaterial vertexColors roughness={0.63} />
      </mesh>
      <mesh
        name="Fieldnotes_ProofCrank"
        ref={lower}
        position={[x, bottom, shaftZ]}
        geometry={built.driving}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial vertexColors roughness={0.6} />
      </mesh>
      <mesh
        name="Fieldnotes_PrintedBroadside"
        geometry={built.paper}
        position={[x, (bottom + top) / 2, shaftZ + radius]}
      >
        <meshStandardMaterial
          map={texture}
          roughness={0.9}
          emissiveMap={texture}
          emissive="#fff1ce"
          emissiveIntensity={night ? 0.37 : 0.12}
        />
      </mesh>
    </group>
  );
}
