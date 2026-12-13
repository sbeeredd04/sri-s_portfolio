// A visitor's last in-game photograph stays in this tab.
export const photoFinishKey = "field-station-photo-finish-v1";
const storageKey = "field-station-photo-proof-v1";
export const counterSample = {
  src: "/prints/out-there-lakeshore.webp", lens: "photo-wide", visitor: false,
};

export function photoProofTitle(proof) {
  return proof.lens === "photo-detail" ? "Water over stone" : "At the lakeshore";
}

export function visitorPhotoProof(proof) {
  if (!["photo-wide", "photo-detail"].includes(proof?.lens) ||
      typeof proof.src !== "string" || proof.src.length > 400000 ||
      !/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(proof.src)) return null;
  return { src: proof.src, lens: proof.lens, visitor: true };
}

export function readPhotoProof(storage) {
  try { return visitorPhotoProof(JSON.parse(storage.getItem(storageKey))) || counterSample; }
  catch { return counterSample; }
}

export function storePhotoProof(proof) {
  try { sessionStorage.setItem(storageKey, JSON.stringify(proof)); } catch { /* In-memory copy remains usable. */ }
}

export async function makePhotoProof(blob, lens) {
  // Keep the full-resolution shutter download separate from the portable proof.
  const image = new Image(), url = URL.createObjectURL(blob);
  try {
    image.src = url;
    await image.decode();
    const scale = Math.min(1, 720 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
    const proof = { src: canvas.toDataURL("image/jpeg", .85), lens, visitor: true };
    return proof;
  } finally { URL.revokeObjectURL(url); }
}

export function fitOnPhotoPaper(width, height) {
  const scale = Math.min(1028 / width, 660 / height);
  const w = Math.max(1, Math.round(width * scale));
  const h = Math.max(1, Math.round(height * scale));
  return { x: Math.round((1080 - w) / 2), y: Math.round((720 - h) / 2), width: w, height: h };
}

// Rec. 709 luminance in linear light. A small warm bias affects the silver
// image only; the clear paper margin keeps the same colour on both finishes.
const linearChannel = Float32Array.from({length:256}, (_, n) => {
  const c = n / 255;
  return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4;
});
export function tonePhotoPaper(pixels) {
  for (let i = 0; i < pixels.length; i += 4) {
    const y = .2126*linearChannel[pixels[i]] + .7152*linearChannel[pixels[i+1]] + .0722*linearChannel[pixels[i+2]];
    const gray = y <= .0031308 ? 12.92*y : 1.055*y**(1/2.4)-.055;
    pixels[i] = 9 + 238*gray;
    pixels[i+1] = 9 + 235*gray;
    pixels[i+2] = 10 + 229*gray;
  }
}
