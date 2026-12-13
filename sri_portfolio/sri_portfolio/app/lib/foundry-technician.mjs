import { foundryActivities, foundryActivityFloor } from "./foundry-activities.mjs";

const operator = foundryActivities.find(({ id }) => id === "camera-operator");
const [x, z] = operator.position;
export const technicianView = {
  position: [x - .35, foundryActivityFloor + 1.63, z - 3.15],
  target: [x, foundryActivityFloor + 1.02, z - .02],
  fov: 44,
  portrait: {
    position: [x - .35, foundryActivityFloor + 1.62, z - 3.15],
    target: [x, foundryActivityFloor + 1.12, z - .02],
    fov: 53,
  },
};

// The thumb stays on the dial through the read, adjustment and settling beat.
// Head, thumb and meter turn about authored pivots. The soles and left grip stay still.
export function setTechnicianPose(parts, time) {
  const cycle = (time % 7.5) / 7.5;
  const press = Math.max(0, Math.sin((cycle - .16) * 2 * Math.PI)) ** 2;
  parts.head.rotation.x = .075 + .105 * press;
  parts.head.rotation.y = -.08 + .06 * Math.cos(cycle * 2 * Math.PI);
  parts.thumb.rotation.x = .065 * press;
  parts.meter.rotation.y = -.37 + .66 * press;
}

// The camera crew's incident-light meter has a backlit mint face. Its nearby
// bounce fades in at twilight, retaining the daylight paint and venue lighting.
export function technicianMeterLight(daylight) {
  return Math.max(0, Math.min(1, (.82 - daylight) / .40));
}

export function fitTechnicianMeterLight(material, level) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.meterLight = level;
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>",
      "#include <common>\nuniform float meterLight;")
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        #ifdef USE_COLOR
          vec3 paint = vColor.rgb;
          float display = 1.0 - smoothstep(.025, .09, distance(paint, vec3(.366, .558, .462)));
          float pigmentDistance = min(distance(paint, vec3(.376,.138,.074)),
            min(distance(paint, vec3(.497,.216,.117)), distance(paint, vec3(.423,.150,.093))));
          float warmSkin = 1.0 - smoothstep(.022,.062,pigmentDistance);
          // Curvature and painted variation keep cheeks and knuckles modeled.
          float fill = .42 + .58 * max(dot(normal, normalize(vec3(-.22,-.36,.90))), 0.0);
          totalEmissiveRadiance += meterLight * (display * vec3(.35,.62,.46)
            + warmSkin * paint * vec3(.49,.61,.62) * fill);
        #endif`);
  };
}
