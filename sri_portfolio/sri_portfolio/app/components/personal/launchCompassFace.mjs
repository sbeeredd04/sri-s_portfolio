import { CanvasTexture, MeshStandardMaterial, SRGBColorSpace } from "three";

function drawCompassFace() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 768;
  const g = canvas.getContext("2d");
  g.translate(384, 384);
  const ivory = "#f2e5be", ink = "#172e37", red = "#ad392d";
  const wash = g.createRadialGradient(-69, -88, 18, 0, 0, 385);
  wash.addColorStop(0, "#fcf0d3");
  wash.addColorStop(.72, ivory);
  wash.addColorStop(1, "#ccb68a");
  g.fillStyle = wash;
  g.fillRect(-384, -384, 768, 768);
  function ring(radius, color, width) {
    g.beginPath(); g.arc(0, 0, radius, 0, Math.PI * 2);
    g.strokeStyle = color; g.lineWidth = width; g.stroke();
  }
  function triangle(points, fill) {
    g.beginPath();
    g.moveTo(...points[0]); g.lineTo(...points[1]); g.lineTo(...points[2]);
    g.closePath(); g.fillStyle = fill; g.fill();
  }
  ring(371, ink, 5); ring(321, ink, 2); ring(313, "#8c7952", 2);
  ring(208, "#8c7952", 2); ring(199, ink, 2);
  g.textAlign = "center"; g.textBaseline = "middle";
  for (let degree = 0; degree < 360; degree += 2) {
    const major = degree % 10 === 0;
    g.save(); g.rotate(degree * Math.PI / 180);
    g.fillStyle = degree === 0 ? red : ink;
    const width = degree % 30 === 0 ? 6 : major ? 4 : 2;
    g.fillRect(-width / 2, -369, width, degree % 30 === 0 ? 43 : major ? 33 : 16);
    if (degree % 30 === 0) {
      g.font = "bold 22px Georgia, serif";
      g.fillText(String(degree).padStart(3, "0"), 0, -293);
    }
    g.restore();
  }
  for (let point = 0; point < 16; point++) {
    g.save(); g.rotate(point * Math.PI / 8);
    const length = point % 4 === 0 ? 181 : point % 2 === 0 ? 131 : 87;
    const base = point % 4 === 0 ? 24 : point % 2 === 0 ? 19 : 12;
    triangle([[0, -length], [-base, 0], [0, 0]], point === 0 ? red : ink);
    triangle([[0, -length], [0, 0], [base, 0]], point === 0 ? "#e18c68" : "#8d9c97");
    g.restore();
  }
  const winds = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  winds.forEach((word, point) => {
    g.save(); g.rotate(point * Math.PI / 4);
    g.font = point % 2 === 0 ? "bold 56px Georgia, serif" : "bold 25px Georgia, serif";
    g.fillStyle = point === 0 ? red : ink;
    g.fillText(word, 0, -248);
    g.restore();
  });
  g.beginPath(); g.arc(0, 0, 15, 0, Math.PI * 2); g.fillStyle = "#946f3d"; g.fill();
  ring(16, ink, 3); ring(9, "#e5c38b", 2);
  return canvas;
}

// Use the UVs on the modeled circular face. Its +Z rim is v=0. From the
// bench, starboard (east on the north-up rose) lies on the negative X side.
export function fitLaunchCompass(boat) {
  const face = boat.getObjectByName("Launch_DialPaper");
  const originalMaterial = face.material;
  const ink = new CanvasTexture(drawCompassFace());
  ink.flipY = false;
  ink.repeat.x = -1;
  ink.offset.x = 1;
  ink.colorSpace = SRGBColorSpace;
  ink.anisotropy = 4;
  const material = new MeshStandardMaterial({
    map: ink, roughness: .83, metalness: .02, emissiveMap: ink,
    emissive: "#7b6549", emissiveIntensity: .27,
  });
  face.material = material;
  return () => {
    face.material = originalMaterial;
    ink.dispose(); material.dispose();
  };
}
