"use client";
import { useEffect, useState } from "react";
import { RepeatWrapping, SRGBColorSpace, TextureLoader } from "three";

export function useWorkshopMap(id, channel = "color", fullSize = false) {
  const [map, setMap] = useState(null);
  useEffect(() => {
    if (!id) return;
    let mounted = true;
    const texture = new TextureLoader().load(
      "/station-materials/" + (fullSize ? "" : "mobile/") + id + "/" + channel + ".webp",
      (t) => {
        if (!mounted) return;
        t.wrapS = t.wrapT = RepeatWrapping;
        if (channel === "color") t.colorSpace = SRGBColorSpace;
        t.anisotropy = 4;
        setMap(t);
      },
      undefined,
      () => {},
    );
    return () => {
      mounted = false;
      texture.dispose();
    };
  }, [id, channel, fullSize]);
  return map;
}
