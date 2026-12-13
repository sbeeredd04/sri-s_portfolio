import portal from "./calibration-portal.json" with {type:"json"};
import {gaugeDial, gaugeLights, hallCenter, hallSconces} from "./calibration-hall.mjs";
import {pierBollardPractical} from "./made-lighting.mjs";

const atHall = point => point.map((value,i) => value + hallCenter[i]);
const practical = (point, color, power, reach, kind="worklight") =>
  [atHall(point),color,power,reach,kind,"projects"];

const canopyZ = (portal.southRib + portal.northRib) / 2;
const entrance = {
  // The middle opal strip faces straight down. Its broad beam also reaches
  // the visitor-facing rim of the collimator inside the open loading door.
  target: atHall([-8.88, .17, canopyZ]), angle: 1.24, penumbra: .24,
  lights: [
    practical([-8.88,5.865,canopyZ], "#ffe0ae", 76, 13),
    practical([7.15,3.04,8.21], "#ffddab", 16, 5.3),
    practical([7.15,3.04,4.65], "#ffe0b5", 11, 4.5),
    practical([0,6.55,10.95], "#ffe7c1", 86, 12),
    ...hallSconces.map(p => practical(p, "#ffda9f", 1.5, 3, "region")),
  ],
};
// Approaching from the pier brings the bollard into the six-light pool.
// Inside the hall, both facade sconces regain their individual points.
const pierApproach = {
  ...entrance,
  lights: [...entrance.lights.slice(0,-1),pierBollardPractical],
};
const comparator = {
  target: gaugeDial, angle: .92, penumbra: .64,
  // The occupied lower room has its own pair of short work lights. The
  // gallery slab separates the upstairs lamps from the comparator dial.
  lights: [
    practical(gaugeLights[0], "#fff0d4", 4.0, 2.7),
    practical(gaugeLights[1], "#ffdfa9", 1.65, 2.05),
  ],
};

export function calibrationHallLighting(world, stop) {
  if (world !== "projects") return null;
  if (stop === "gauge-room") return comparator;
  if (["calibration-hall","roam:water-landing","roam:calibration-hall"].includes(stop)) return pierApproach;
  if (["water-landing","calibration-bench","calibration-glaze"].includes(stop)) return entrance;
  return null;
}

// The front element has its own curved surface. The light it transmits is
// the opaque, recessed doublet rendered behind it, including the real reticle.
export function finishCollimatorGlass(glass, near) {
  glass.color.set("#293c53");
  glass.metalness = 0;
  glass.roughness = .10;
  glass.envMapIntensity = 1;
  if (!near) return;

  glass.transparent = true;
  glass.depthWrite = false;
  glass.opacity = .09;
  glass.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace("#include <opaque_fragment>", `
      vec3 sight = normalize(vViewPosition);
      float incidence = clamp(abs(dot(normal, sight)), 0., 1.);
      float grazing = pow(1. - incidence, 5.);
      // The two interfaces return a little light head-on, and more at
      // grazing incidence. Preserve the highlight of the real canopy strip.
      #ifdef USE_ENVMAP
        vec3 coating = vec3(.88, .94, 1.);
        outgoingLight = getIBLRadiance(sight, normal, roughnessFactor) * coating
                      + reflectedLight.directSpecular;
      #endif
      diffuseColor.a = mix(opacity, .94, grazing);
      #include <opaque_fragment>`);
  };
  glass.customProgramCacheKey = () => "foundry-objective-coating-v1";
}
