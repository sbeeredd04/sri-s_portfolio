"use client";
import { useEffect, useState } from "react";
import { fitOnPhotoPaper, tonePhotoPaper } from "../../lib/home-photo-proof.mjs";

// The WebGL sheet, the large print and its download all use this one exposure.
export default function usePhotoPaper(proof, finish, enabled) {
  const [paper, setPaper] = useState(null);
  useEffect(() => {
    // Leaving the window releases its full-size canvas and revoked download URL.
    setPaper(null);
    if (!enabled) return;
    let cancelled = false, objectURL = null;
    const image = new Image();
    const failed = () => {
      if (!cancelled) setPaper({ failed:true, source:proof.src, finish });
    };
    image.onerror = failed;
    image.onload = () => {
      if (cancelled) return;
      const canvas = document.createElement("canvas");
      canvas.width = 1080; canvas.height = 720;
      const ctx = canvas.getContext("2d", { willReadFrequently: finish === "mono" });
      if (!ctx) { failed(); return; }
      const rect = fitOnPhotoPaper(image.naturalWidth, image.naturalHeight);
      ctx.fillStyle = "#f7f2e8"; ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(image, rect.x, rect.y, rect.width, rect.height);
      if (finish === "mono") {
        const area = ctx.getImageData(rect.x, rect.y, rect.width, rect.height);
        tonePhotoPaper(area.data);
        ctx.putImageData(area, rect.x, rect.y);
      }
      canvas.toBlob(blob => {
        if (cancelled) return;
        if (!blob) { failed(); return; }
        objectURL = URL.createObjectURL(blob);
        setPaper({ canvas, rect, url: objectURL, source: proof.src, finish });
      }, "image/jpeg", .92);
    };
    image.src = proof.src;
    return () => { cancelled = true; if (objectURL) URL.revokeObjectURL(objectURL); };
  }, [proof.src, finish, enabled]);
  return enabled && paper?.source === proof.src && paper.finish === finish ? paper : null;
}
