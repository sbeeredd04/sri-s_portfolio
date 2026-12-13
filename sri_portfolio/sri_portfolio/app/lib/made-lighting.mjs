import { madeSites, madeSitePoint } from "./made-campus-views.mjs";
import { madeGalleryLayout } from "./made-gallery.mjs";
import { madeStage } from "./made-stage.mjs";
import landing from "./calibration-landing.json" with {type:"json"};

// Aether's middle recessed strip in shipped made-aether.glb:
// build_made_studio.py: UPPER=4.58, slot centre=UPPER-.229.
const aetherStrip = [0, 4.58 - .229, 0];
const roomIds = ["aether", "agentex", "gitcue", "mesa", "csdna", "soda"];

export const madeRoomFixtures = roomIds.map((id) => {
  const site = madeSites.find((candidate) => candidate.id === id);
  const layout = madeGalleryLayout(site);
  const ceiling = id !== "gitcue" && site.size[1] > 7.6
    ? 4.41 : site.size[1] - .8;
  // Gallery bars emit .05m below their housing; Agentex uses the existing
  // flush ceiling rail instead of a hanging bar. Keep the point below each
  // emitter so its own fixture does not contain the light source.
  const localEmitter = id === "aether" ? aetherStrip
    : id === "agentex" ? [0, ceiling - .038, -1]
      : [layout.fixture[0], layout.fixture[1] - .05, layout.fixture[2]];
  const emitter = madeSitePoint(site, localEmitter);
  const bulb = [emitter[0], emitter[1] - .04, emitter[2]];
  return {
    id, emitter, bulb,
    power: Math.max(30, Math.min(45, site.size[0] * site.size[2] * .28)),
    reach: 14,
  };
});

export const madeRoomPracticals = madeRoomFixtures.map(({ bulb, power, reach }) =>
  [bulb, "#ffd6a1", power, reach, "region", "projects"],
);

// The promenade posts have a centred bulb. The low pier fitting lights the
// turn from just beneath the north face of its faceted annular lens.
const streetHeight = madeStage.level + 4.2 - .18;
export const pierBollard = landing.pierLamp;
const pierOpalHeight = (pierBollard.opalInnerHeight + pierBollard.opalOuterHeight) / 2;
const pierOpalInset = (pierBollard.opalInnerRadius + pierBollard.opalOuterRadius) / 2 * Math.cos(Math.PI / pierBollard.sides);
const pierEmitter = [pierBollard.x, madeStage.level + pierOpalHeight, pierBollard.z - pierOpalInset];
export const madeStreetFixtures = [
  ...[[-18, -9], [18, -9], [-17, 16.4], [18, 18], [-44, -33], [-40, -30]]
    .map(([x, z], i) => ({ name: `Made_CampusLamp_${i}`, emitter: [x, streetHeight, z] })),
  ...[-38, -28, -18, -8, 2, 12, 22, 32]
    .map((x, i) => ({ name: `Made_PromenadeLamp_${i}`, emitter: [x, streetHeight, 38.8] })),
  { name: pierBollard.name, emitter: pierEmitter, bulb: [pierEmitter[0],pierEmitter[1]-.025,pierEmitter[2]] },
].map((fixture) => ({ bulb: [...fixture.emitter], ...fixture }));

export const madeStreetPracticals = madeStreetFixtures.map(({ name, bulb }) =>
  [bulb, "#ffcf9d", name === pierBollard.name ? 4.5 : 32, name === pierBollard.name ? 3.2 : 17, "region", "projects"],
);
export const pierBollardPractical = madeStreetPracticals.at(-1);

export function finishPierBollard(material, practical) {
  material.onBeforeCompile = shader => {
    shader.uniforms.pierPractical = practical;
    shader.fragmentShader = "uniform float pierPractical;\n" + shader.fragmentShader
      .replace("#include <metalnessmap_fragment>", `#include <metalnessmap_fragment>
        float pierOpal = step(.65, vColor.r) * step(.55, vColor.g);
        metalnessFactor *= 1.0 - pierOpal;`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(1.0,.72,.43)*pierOpal*pierPractical;`);
  };
  material.customProgramCacheKey = () => "foundry-shielded-pier-opal";
}
