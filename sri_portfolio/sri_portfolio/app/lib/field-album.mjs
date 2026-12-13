import { photoProofTitle, visitorPhotoProof } from "./home-photo-proof.mjs";

export const albumStorageKey = "sri-field-album-v1";
export const maxCaptionLength = 96;
export const leafWidth = 640,
  leafHeight = 880;
export function albumMount(rect) {
  const aspect = rect ? rect.width / rect.height : 1.5;
  const width = Math.min(524, 424 * aspect);
  const height = width / aspect;
  return {
    x: (leafWidth - width - 20) / 2,
    y: 218 + (424 - height) / 2,
    width: width + 20,
    height: height + 20,
  };
}

export function mountedPhotograph(proof, finish, caption = "") {
  const photograph = visitorPhotoProof(proof);
  if (!photograph) return null;
  return {
    proof: photograph,
    finish: finish === "mono" ? "mono" : "color",
    caption:
      typeof caption === "string"
        ? caption.trim().slice(0, maxCaptionLength)
        : "",
  };
}

export function readAlbum(storage) {
  try {
    const entry = JSON.parse(storage.getItem(albumStorageKey));
    return entry
      ? mountedPhotograph(entry.proof, entry.finish, entry.caption)
      : null;
  } catch {
    return null;
  }
}

const ink = "#353b40",
  red = "#884a38";
function title(ctx, text, x, y, size = 48) {
  ctx.fillStyle = ink;
  ctx.font = "italic " + size + "px Georgia,serif";
  ctx.fillText(text, x, y);
}
function small(ctx, text, x, y) {
  ctx.fillStyle = red;
  ctx.font = "20px Georgia,serif";
  ctx.fillText(text, x, y);
}
function rule(ctx, y) {
  ctx.fillStyle = "#aaa092";
  ctx.fillRect(48, y, leafWidth - 96, 1.5);
}

function captionLines(ctx, caption) {
  const lines = [];
  let line = "";
  // A caption can contain unbroken words and scripts without spaces.
  for (const word of caption.split(/\s+/)) {
    if (line && ctx.measureText(line + " " + word).width > 540) {
      lines.push(line);
      line = "";
    }
    let piece = line ? line + " " : "";
    for (const letter of word) {
      if (piece && ctx.measureText(piece + letter).width > 540) {
        lines.push(piece);
        piece = "";
      }
      piece += letter;
    }
    line = piece;
  }
  if (line) lines.push(line);
  return lines;
}

export function paintAlbum(left, right, entry, paper, woodcut) {
  for (const ctx of [left, right]) {
    ctx.fillStyle = "#f6edda";
    ctx.fillRect(0, 0, leafWidth, leafHeight);
    rule(ctx, 92);
    rule(ctx, 808);
  }
  small(left, "Sri’s Field Station", 48, 73);
  title(left, "The field album", 48, 176, 61);
  if (woodcut) {
    const height = (544 * woodcut.height) / woodcut.width;
    left.drawImage(woodcut, 48, 225, 544, height);
  } else {
    // The colophon remains legible while the illustrated block loads, or offline.
    title(left, "Camera register", 48, 328, 36);
    small(left, "Instrument", 48, 401);
    title(left, "Five-by-seven field camera", 48, 445, 30);
    small(left, "Station", 48, 504);
    title(left, "North bend, lakeshore", 48, 548, 30);
  }
  title(left, "Out There", 48, 661, 42);
  small(left, "Lakeshore camera  /  Fieldnotes bindery", 48, 714);
  small(right, "Photographic plate", 48, 73);
  title(right, entry ? photoProofTitle(entry.proof) : "An open leaf", 48, 171);
  const r = albumMount(paper?.rect);
  right.fillStyle = "#dbd1ba";
  right.fillRect(r.x, r.y, r.width, r.height);
  if (entry && paper?.canvas) {
    const area = paper.rect;
    right.fillStyle = "#fff9ea";
    right.fillRect(r.x, r.y, r.width, r.height);
    right.drawImage(
      paper.canvas,
      area.x,
      area.y,
      area.width,
      area.height,
      r.x + 10,
      r.y + 10,
      r.width - 20,
      r.height - 20,
    );
  } else {
    right.textAlign = "center";
    right.fillStyle = ink;
    right.font = "italic 31px Georgia,serif";
    right.fillText(
      paper?.failed
        ? "Print unavailable"
        : entry
          ? "Preparing the print"
          : "A place for your photograph",
      leafWidth / 2,
      r.y + r.height / 2,
    );
    right.textAlign = "left";
  }
  const edge = 38;
  for (const [x, y, sx, sy] of [
    [r.x, r.y, 1, 1],
    [r.x + r.width, r.y, -1, 1],
    [r.x, r.y + r.height, 1, -1],
    [r.x + r.width, r.y + r.height, -1, -1],
  ]) {
    right.beginPath();
    right.moveTo(x - 3 * sx, y - 3 * sy);
    right.lineTo(x + edge * sx, y - 3 * sy);
    right.lineTo(x - 3 * sx, y + edge * sy);
    right.closePath();
    right.fillStyle = "#54493c";
    right.fill();
    right.beginPath();
    right.moveTo(x + 31 * sx, y);
    right.lineTo(x, y + 31 * sy);
    right.strokeStyle = "#a78655";
    right.lineWidth = 2;
    right.stroke();
  }
  if (entry) {
    right.fillStyle = ink;
    right.font = "italic 28px Georgia,serif";
    captionLines(right, entry.caption)
      .slice(0, 4)
      .forEach((line, index) => right.fillText(line, 48, 704 + index * 31));
    small(
      right,
      entry.finish === "mono"
        ? "Silver print · Home darkroom"
        : "Color print · Home darkroom",
      48,
      849,
    );
  } else small(right, "Exposed at Out There · Printed at Home", 48, 849);
  small(left, "Bound at Fieldnotes", 48, 849);
}
