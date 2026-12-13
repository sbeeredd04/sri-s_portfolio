"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  BufferGeometry,
  CanvasTexture,
  DoubleSide,
  Float32BufferAttribute,
  SRGBColorSpace,
} from "three";
import {
  leafHeight,
  leafWidth,
  maxCaptionLength,
  paintAlbum,
  albumMount,
} from "../../lib/field-album.mjs";
import { fieldnotesFolioPoint } from "../../lib/fieldnotes-layout.mjs";
import { folioLeafGeometry } from "./FieldnotesLetterpress";

function leafCanvas() {
  const canvas = document.createElement("canvas");
  canvas.width = leafWidth;
  canvas.height = leafHeight;
  return canvas;
}

export function useAlbumSpread(enabled, entry, paper) {
  const [woodcut, setWoodcut] = useState(null);
  useEffect(() => {
    if (!enabled || woodcut) return;
    let active = true;
    const block = new Image();
    block.onload = () => {
      if (active) setWoodcut(block);
    };
    block.src = "/prints/field-camera-woodcut.webp";
    return () => {
      active = false;
    };
  }, [enabled, woodcut]);
  const spread = useMemo(() => {
    if (!enabled || typeof document === "undefined") return null;
    const left = leafCanvas(),
      right = leafCanvas();
    paintAlbum(
      left.getContext("2d"),
      right.getContext("2d"),
      entry,
      paper,
      woodcut,
    );
    return {
      left,
      right,
      mount: albumMount(paper?.rect),
      exposed: Boolean(entry && paper?.canvas),
    };
  }, [enabled, entry, paper, woodcut]);
  const [download, setDownload] = useState(null);
  useEffect(() => {
    setDownload(null);
    if (!spread?.exposed) return;
    let active = true,
      url = null;
    const sheet = document.createElement("canvas");
    sheet.width = 2 * leafWidth;
    sheet.height = leafHeight;
    const ctx = sheet.getContext("2d");
    ctx.drawImage(spread.left, 0, 0);
    ctx.drawImage(spread.right, leafWidth, 0);
    const gutter = ctx.createLinearGradient(
      leafWidth - 22,
      0,
      leafWidth + 22,
      0,
    );
    gutter.addColorStop(0, "transparent");
    gutter.addColorStop(0.5, "rgba(68,42,27,.22)");
    gutter.addColorStop(1, "transparent");
    ctx.fillStyle = gutter;
    ctx.fillRect(leafWidth - 22, 0, 44, leafHeight);
    sheet.toBlob(
      (blob) => {
        if (!active || !blob) return;
        url = URL.createObjectURL(blob);
        setDownload({ spread, url });
      },
      "image/jpeg",
      0.94,
    );
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [spread]);
  return { spread, href: download?.spread === spread ? download?.url : null };
}

function foldedMounts(mount) {
  const positions = [];
  const point = (x, y, height) => {
    const p = fieldnotesFolioPoint(-1, x / leafWidth, 1 - y / leafHeight);
    p[1] += height;
    return p;
  };
  const { x, y, width, height } = mount;
  for (const [px, py, sx, sy] of [
    [x, y, 1, 1],
    [x + width, y, -1, 1],
    [x, y + height, 1, -1],
    [x + width, y + height, -1, -1],
  ]) {
    const heel = point(px - 3 * sx, py - 3 * sy, 0.0036),
      left = point(px + 38 * sx, py - 3 * sy, 0.0034),
      right = point(px - 3 * sx, py + 38 * sy, 0.0034),
      fold = point(px + 12 * sx, py + 12 * sy, 0.0068);
    const faces = [
      [heel, left, fold],
      [left, right, fold],
      [right, heel, fold],
    ];
    for (const face of faces) {
      if (sx * sy > 0) face.reverse();
      for (const p of face) positions.push(...p);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(positions, 3));
  g.computeVertexNormals();
  return g;
}

export function AlbumPages({ spread, onInspect }) {
  const shapes = useMemo(
    () => [folioLeafGeometry(1), folioLeafGeometry(-1)],
    [],
  );
  const { x, y, width, height } = spread?.mount || {};
  const folds = useMemo(
    () => (width ? foldedMounts({ x, y, width, height }) : null),
    [x, y, width, height],
  );
  useEffect(() => () => folds?.dispose(), [folds]);
  const maps = useMemo(
    () =>
      spread
        ? [spread.left, spread.right].map((canvas) => {
            const map = new CanvasTexture(canvas);
            map.colorSpace = SRGBColorSpace;
            return map;
          })
        : null,
    [spread],
  );
  useEffect(() => () => shapes.forEach((g) => g.dispose()), [shapes]);
  useEffect(() => () => maps?.forEach((map) => map.dispose()), [maps]);
  if (!maps) return null;
  return (
    <group
      onClick={(event) => {
        if (event.delta <= 4) {
          event.stopPropagation();
          onInspect();
        }
      }}
    >
      {maps.map((map, i) => (
        <mesh
          key={i}
          name={i ? "FieldAlbum_MountedLeaf" : "FieldAlbum_WoodcutLeaf"}
          geometry={shapes[i]}
        >
          <meshBasicMaterial map={map} polygonOffset polygonOffsetFactor={-2} />
        </mesh>
      ))}
      <mesh name="FieldAlbum_FoldedPhotoCorners" geometry={folds}>
        <meshStandardMaterial
          color="#68513a"
          roughness={0.8}
          side={DoubleSide}
        />
      </mesh>
    </group>
  );
}

export function AlbumControls({
  entry,
  spread,
  paper,
  href,
  failed,
  editing,
  setEditing,
  onCaption,
  onCamera,
  onBack,
  fromPrint,
}) {
  const dialog = useRef(null),
    editor = useRef(null),
    inspection = useRef(null),
    heading = useRef(null);
  useEffect(() => {
    if (!editing || !inspection.current || !paper?.canvas) return;
    const copy = inspection.current,
      r = paper.rect;
    copy.width = r.width;
    copy.height = r.height;
    copy
      .getContext("2d")
      .drawImage(
        paper.canvas,
        r.x,
        r.y,
        r.width,
        r.height,
        0,
        0,
        r.width,
        r.height,
      );
  }, [editing, paper]);
  const [draft, setDraft] = useState("");
  useEffect(() => {
    if (editing) {
      setDraft(entry?.caption || "");
      if (!dialog.current.open) {
        dialog.current.showModal();
        heading.current.focus({ preventScroll: true });
      }
    } else if (dialog.current.open) dialog.current.close();
  }, [editing, entry?.caption]);
  return (
    <>
      <nav
        className="cable-window-controls field-album-actions"
        aria-label="Field album"
      >
        {entry && !failed ? (
          <>
            <button
              ref={editor}
              id="album-primary"
              aria-haspopup="dialog"
              onClick={() => setEditing(true)}
            >
              Inspect print
            </button>
            {href && (
              <a href={href} download="sris-field-station-album.jpg">
                Save spread
              </a>
            )}
          </>
        ) : (
          <button id="album-primary" onClick={onCamera}>
            {failed ? "Retake photograph" : "Take a photograph"}
          </button>
        )}
        <button onClick={onBack}>
          {fromPrint ? "Back to print window" : "Back to the folio"}
        </button>
        <span role="status" className={failed ? undefined : "sr-only"}>
          {failed
            ? "The print could not be loaded."
            : spread?.exposed
              ? "Photograph mounted in your album."
              : "The field album is open."}
        </span>
      </nav>
      <dialog
        ref={dialog}
        className="field-album-dialog"
        aria-labelledby="album-print-title"
        onCancel={() => setEditing(false)}
        onClose={() => {
          setEditing(false);
          editor.current?.focus({ preventScroll: true });
        }}
      >
        <form
          onSubmit={(event) => {
            event.preventDefault();
            onCaption(draft);
            setEditing(false);
          }}
        >
          <h2 ref={heading} tabIndex={-1} id="album-print-title">
            Your bound photograph
          </h2>
          {paper?.canvas && (
            <canvas
              ref={inspection}
              role="img"
              aria-label="Your photograph developed at Home"
            />
          )}
          <label htmlFor="album-caption">Caption your photograph</label>
          <textarea
            id="album-caption"
            rows={3}
            maxLength={maxCaptionLength}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
          />
          <div>
            <button type="submit">Save caption</button>
            <button type="button" onClick={() => setEditing(false)}>
              Cancel
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
