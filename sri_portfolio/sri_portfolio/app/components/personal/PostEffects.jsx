"use client";
import { useEffect } from "react";
import { useThree } from "@react-three/fiber";
import {
  EffectComposer,
  N8AO,
  Bloom,
  ToneMapping,
  Vignette,
  HueSaturation,
  BrightnessContrast,
  SMAA,
} from "@react-three/postprocessing";
import { ToneMappingMode } from "postprocessing";
import * as THREE from "three";
import { useQuality } from "./Quality";

// The neutral display transform preserves the painted pigments in both
// renderer paths and compresses the highlights of glass and practicals.
export default function PostEffects({ world, daylight }) {
  const quality = useQuality();
  const gl = useThree((s) => s.gl);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    // The composer tone-maps its final pass; the renderer must stay linear.
    const previous = gl.toneMapping;
    gl.toneMapping =
      quality.tier === "low" ? THREE.NeutralToneMapping : THREE.NoToneMapping;
    invalidate();
    return () => {
      gl.toneMapping = previous;
    };
  }, [gl, invalidate, quality.tier]);
  if (quality.tier === "low") return null;
  const close = world !== "planet";
  const night = daylight < 0.15;
  return (
    <EffectComposer
      multisampling={quality.multisampling}
      enableNormalPass={false}
    >
      {quality.ao && (
        <N8AO
          halfRes
          quality="medium"
          aoRadius={close ? 1.4 : 6}
          distanceFalloff={close ? 0.6 : 2}
          intensity={close ? 1.1 : 0.8}
          color="#0b0d14"
        />
      )}
      {quality.bloom && (
        <Bloom
          mipmapBlur
          luminanceThreshold={night ? 0.62 : 0.9}
          luminanceSmoothing={0.2}
          intensity={night ? 0.85 : 0.35}
          radius={0.72}
        />
      )}
      <ToneMapping mode={ToneMappingMode.NEUTRAL} />
      {/* Grade the display image after mapping HDR highlights. */}
      <HueSaturation saturation={night ? -0.02 : 0.04} />
      <BrightnessContrast
        brightness={night ? 0.02 : 0}
        contrast={night ? 0.02 : 0.03}
      />
      <Vignette offset={0.32} darkness={0.16} eskil={false} />
      {quality.smaa && <SMAA />}
    </EffectComposer>
  );
}
