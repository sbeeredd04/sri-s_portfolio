"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { makePhotoProof, storePhotoProof } from "../../lib/home-photo-proof.mjs";
import UiIcon from "./UiIcon";

const shutterMessages = {
  idle: "",
  taking: "Taking photo…",
  ready: "Photo ready to save.",
  error: "The photo couldn’t be taken. Try again.",
};

export default function LakeshoreViewfinder({ stop, ready, visit, camera, selectedButton, onPrint, onProof, hasProof, onBackToAlbum }) {
  const plate = stop.startsWith("plate-");
  const prefix = plate ? "plate-" : "photo-";
  const proofLens = stop.endsWith("-detail") ? "photo-detail" : "photo-wide";
  const [print, setPrint] = useState(null);
  const [status, setStatus] = useState("idle");
  const exposure = useRef(0);
  useLayoutEffect(() => {
    setStatus("idle");
    return () => { exposure.current += 1; };
  }, [stop]);
  useEffect(() => () => {
    if (print) URL.revokeObjectURL(print.url);
  }, [print]);

  async function takePhoto() {
    if (status === "taking") return;
    const request = ++exposure.current;
    setStatus("taking");
    try {
      const blob = await camera.current?.();
      if (request !== exposure.current) return;
      if (!blob) throw new Error("Frame unavailable");
      setPrint({ url: URL.createObjectURL(blob), stop: proofLens });
      try {
        const proof = await makePhotoProof(blob, proofLens);
        if (request !== exposure.current) return;
        storePhotoProof(proof);
        onProof(proof);
      } catch { /* The original photo remains available to download. */ }
      if (request === exposure.current) setStatus("ready");
    } catch {
      if (request === exposure.current) setStatus("error");
    }
  }

  return (
    <>
    {!ready && <div className="ground-glass-loading" role="status">Focusing the lakeshore camera…</div>}
    <section className="lakeshore-viewfinder" aria-label="Lakeshore viewfinder">
      <div role="group" className="viewfinder-lenses" aria-label="Composition">
        {[[prefix+"wide", "Wide view"], [prefix+"detail", "Waterfall detail"]].map(([id, label]) => (
          <button key={id} ref={stop === id ? selectedButton : undefined}
            aria-pressed={stop === id} onClick={() => { if (id !== stop) visit(id); }}>
            {label}
          </button>
        ))}
      </div>
      <div className="viewfinder-shutter">
        <button aria-disabled={status === "taking"} onClick={takePhoto}>
          <UiIcon name="camera" size={19} /> Take photo
        </button>
        {print && status !== "taking" && <a href={print.url} download={`sris-field-station-${print.stop === "photo-wide" ? "lakeshore" : "waterfall"}.jpg`}>
          <img src={print.url} alt="" width="38" height="30" />Save photo
        </a>}
      </div>
      {hasProof && status !== "taking" && <button className="viewfinder-print" onClick={onPrint}>Print at Home</button>}
      <button className="viewfinder-back" aria-label={onBackToAlbum ? "Back to field album" : plate ? "Back to field camera" : "Back to overlook"} onClick={onBackToAlbum || (() => visit(plate ? "field-camera" : "overlook"))}>
        <UiIcon name="arrowLeft" /> <span>Back<span className="viewfinder-back-place">{onBackToAlbum ? " to field album" : plate ? " to field camera" : " to overlook"}</span></span>
      </button>
      <span className={status === "error" ? "viewfinder-error" : "sr-only"} role="status">{shutterMessages[status]}</span>
    </section>
    </>
  );
}
