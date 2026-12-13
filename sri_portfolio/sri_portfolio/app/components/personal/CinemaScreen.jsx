"use client";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { shows } from "../../json/personal";
import {filmWing} from "../../lib/cinema-film-wing.mjs";
import { cinemaScreenSize } from "../../lib/entertainment-layout.mjs";

// Original title-card illustrations for the watchlist. The screen displays
// one canvas texture; changing the card does not add scene geometry.
const cards = [
  { ground: "#192e3b", accent: "#da8865", art: "city" },
  { ground: "#242c42", accent: "#e6b768", art: "orbit" },
  { ground: "#513440", accent: "#dda27e", art: "cafe" },
  { ground: "#263e3c", accent: "#e2a866", art: "palms" },
  { ground: "#32304b", accent: "#e2bd65", art: "umbrella" },
];

function drawCardArt(c, { art, accent, ground }) {
  c.save();
  c.translate(1240, 379);
  c.fillStyle = accent;
  c.beginPath();
  c.arc(0, 0, 190, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = ground;
  c.strokeStyle = ground;
  c.lineWidth = 13;
  c.lineCap = "round";

  if (art === "city") {
    const buildings = [[-138, 38, 58, 76], [-68, -15, 58, 129],
      [2, -65, 70, 179], [84, 14, 56, 100]];
    for (const [x, y, w, h] of buildings) c.fillRect(x, y, w, h);
    c.fillRect(30, -104, 10, 39);
    c.fillStyle = accent;
    for (const x of [-47, 23, 48, 105])
      for (const y of [40, 66, 92]) c.fillRect(x, y, 9, 12);
  } else if (art === "orbit") {
    for (const angle of [0, Math.PI / 3, -Math.PI / 3]) {
      c.beginPath();
      c.ellipse(0, 0, 126, 48, angle, 0, Math.PI * 2);
      c.stroke();
    }
    c.beginPath();
    c.arc(0, 0, 23, 0, Math.PI * 2);
    c.fill();
  } else if (art === "cafe") {
    for (const x of [-84, 34]) {
      c.beginPath();
      c.roundRect(x, -14, 74, 78, [5, 5, 24, 24]);
      c.fill();
      c.beginPath();
      c.arc(x + 74, 16, 19, -Math.PI / 2, Math.PI / 2);
      c.stroke();
    }
    c.beginPath();
    c.moveTo(-114, 88);
    c.lineTo(133, 88);
    c.stroke();
  } else if (art === "palms") {
    for (const [x, y, bend] of [[-45, -49, -28], [57, -18, 26]]) {
      c.beginPath();
      c.moveTo(x + bend, 104);
      c.quadraticCurveTo(x, 20, x, y);
      c.stroke();
      for (const offset of [-73, -40, 37, 72]) {
        c.beginPath();
        c.moveTo(x, y);
        c.quadraticCurveTo(x + offset * .6, y - 35, x + offset, y + 9);
        c.stroke();
      }
    }
  } else {
    c.beginPath();
    c.arc(0, 13, 112, Math.PI, Math.PI * 2);
    c.closePath();
    c.fill();
    c.beginPath();
    c.moveTo(0, 13);
    c.lineTo(0, 100);
    c.quadraticCurveTo(0, 140, 40, 118);
    c.stroke();
  }
  c.restore();
}

export default function CinemaScreen({ channel, position, onNext, onHover }) {
  const map = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 1536;
    canvas.height = 768;
    const c = canvas.getContext("2d"),
      font = getComputedStyle(document.body).fontFamily;
    const card = cards[channel];
    c.fillStyle = card.ground;
    c.fillRect(0, 0, 1536, 768);
    c.fillStyle = card.accent;
    c.fillRect(0, 24, 1536, 22);
    c.fillStyle = "#eadbc1";
    c.fillRect(0, 58, 1536, 5);
    drawCardArt(c, card);
    c.fillStyle = "#eadbc1";
    c.font = `600 35px ${font}`;
    c.fillText("SRI’S COMFORT CINEMA", 92, 171);
    c.font = `600 92px ${font}`;
    let line = "", baseline = 325;
    for (const word of shows[channel].split(" ")) {
      const next = line ? `${line} ${word}` : word;
      if (line && c.measureText(next).width > 920) {
        c.fillText(line, 92, baseline);
        baseline += 102;
        line = word;
      } else line = next;
    }
    c.fillText(line, 92, baseline);
    c.font = `500 30px ${font}`;
    c.fillText(`0${channel + 1} / 0${shows.length}    ·    NEXT SHOW →`, 92, 657);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
  }, [channel]);
  useEffect(() => () => map.dispose(), [map]);
  return [
    {position,size:cinemaScreenSize},filmWing.monitor,
  ].map((screen,i)=>(
    <mesh key={i}
      position={screen.position}
      onPointerMove={(e) => {
        e.stopPropagation();
        onHover?.("Tap the screen to change the show.", e);
      }}
      onPointerOut={(e) => onHover?.("", e)}
      onClick={(e) => {
        e.stopPropagation();
        if (e.delta <= 4) onNext();
      }}
    >
      <planeGeometry args={screen.size} />
      <meshBasicMaterial map={map} toneMapped={false} />
    </mesh>
  ));
}
