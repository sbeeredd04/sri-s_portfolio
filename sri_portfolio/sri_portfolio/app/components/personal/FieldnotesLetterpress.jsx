"use client";
import { useEffect, useMemo } from "react";
import { BufferGeometry, CanvasTexture, Float32BufferAttribute, SRGBColorSpace } from "three";
import { externalFieldnotes } from "../../lib/fieldnotes.mjs";
import { fieldnotesFolioPoint } from "../../lib/fieldnotes-layout.mjs";

function printParagraph(ctx, text, baseline, leading) {
  let line = "";
  for (const word of text.split(" ")) {
    const next = line ? line + " " + word : word;
    if (line && ctx.measureText(next).width > 410) {
      ctx.fillText(line, 49, baseline);
      baseline += leading;
      line = word;
    } else line = next;
  }
  ctx.fillText(line, 49, baseline);
  return baseline;
}

function printLeaf(side) {
  const article = externalFieldnotes[0];
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 704;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#3d302a";
  if (side === 1) {
    ctx.font = "54px Georgia, serif";
    const end = printParagraph(ctx, article.title, 185, 65);
    ctx.fillStyle = "#704232";
    ctx.fillRect(49, 110, 65, 4);
    ctx.font = "24px Georgia, serif";
    ctx.fillText("Sri Ujjwal Reddy", 49, end + 61);
    ctx.font = "22px Georgia, serif";
    ctx.fillText(article.dateLabel, 49, end + 94);
  } else {
    ctx.font = "36px Georgia, serif";
    printParagraph(ctx, article.summary, 185, 48);
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return { geometry: folioLeafGeometry(side), texture };
}

export function folioLeafGeometry(side) {
  const geometry = new BufferGeometry();
  const positions = [], uv = [], indices = [];
  // The chair faces +Z, so the reader's left leaf is on the +X side.
  for (let row = 0; row <= 8; row++) {
    for (let col = 0; col <= 16; col++) {
      const u = col / 16, v = row / 8;
      const [x, y, z] = fieldnotesFolioPoint(side, u, v);
      positions.push(x, y + .0025, z);
      uv.push(side === 1 ? 1-u : u, v);
      const i = row * 17 + col;
      if (row < 8 && col < 16) {
        if (side === 1) indices.push(i, i+17, i+1, i+1, i+17, i+18);
        else indices.push(i, i+1, i+17, i+1, i+18, i+17);
      }
    }
  }
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  return geometry;
}

export default function FieldnotesLetterpress() {
  const leaves = useMemo(() => [printLeaf(1), printLeaf(-1)], []);
  useEffect(() => () => {
    for (const { geometry, texture } of leaves) {
      geometry.dispose();
      texture.dispose();
    }
  }, [leaves]);
  return leaves.map(({ geometry, texture }) => (
    <mesh key={geometry.uuid} geometry={geometry} raycast={() => null}>
      <meshBasicMaterial map={texture} transparent depthWrite={false} polygonOffset polygonOffsetFactor={-2} />
    </mesh>
  ));
}
