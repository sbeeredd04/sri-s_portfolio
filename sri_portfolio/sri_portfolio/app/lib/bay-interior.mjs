import { Vector4 } from "three";
import { islands } from "./tide-survey.mjs";
import rig from "./bay-rig.json" with { type: "json" };

const { side, levels, rooms } = rig.volume;
const keys = Object.keys(rooms);

// Room ids come from the same survey as the world and Blender stage.
// Keep prints and active screens out of the light transfer.
export function roomFrame(index) {
  const district = islands[index % islands.length].id;
  const name = index < islands.length ? district : district + "-quarter";
  const [x, z, w, d, h] = rooms[name];
  return {
    extent: new Vector4(x, z, 1 / w, 1 / d),
    layout: new Vector4(h, keys.indexOf(name), 1 / keys.length, 1 / levels),
  };
}

// Two linearly filtered taps interpolate all eight surrounding probes.
// Reconstruct position from the existing view vector, including for mirrored
// cameras. Move the lookup off the wall toward its illuminated side.
const declaration = `
uniform sampler2D roomLight;
uniform vec4 roomExtent, roomLayout;
uniform float roomNight;
vec3 bouncedLight(vec3 point){
  vec2 xz = (point.xz - roomExtent.xy) * roomExtent.zw;
  float border = .5 / ${side.toFixed(1)};
  xz = clamp(xz,vec2(border),vec2(1.-border));
  float y = clamp((point.y-.105)/(roomLayout.x-.105),0.,1.);
  // Invert the quadratic height distribution from bake.py.
  float layer = (sqrt(.2704+1.92*y)-.52) / .96 * ${(levels - 1).toFixed(1)};
  float base = min(floor(layer),${(levels - 2).toFixed(1)});
  vec2 uv = (xz + vec2(base,roomLayout.y)) * roomLayout.wz;
  vec3 energy = mix(texture2D(roomLight,uv).rgb,
                    texture2D(roomLight,uv+vec2(roomLayout.w,0.)).rgb,layer-base);
  energy.b *= energy.b;
  return energy;
}
`;

const illuminate = `
  #include <lights_fragment_end>
  vec3 probePoint = cameraPosition + (.255 * normal - vViewPosition) * mat3(viewMatrix);
  vec3 radianceField = bouncedLight(probePoint);
  float roomAccess = clamp(radianceField.r + .68 * radianceField.g,0.,1.);
  float fill = mix(.49+.18*roomNight,1.03,roomAccess);
  reflectedLight.indirectDiffuse *= fill;
  reflectedLight.indirectSpecular *= mix(.67,1.,roomAccess);
  // Warm indirect diffuse is strongest near suspended fixtures. Keep the
  // directional key, authored material emission and screen content intact.
  reflectedLight.indirectDiffuse += material.diffuseColor *
      (radianceField.g * vec3(.083,.064,.045) * (1.-roomNight) +
       radianceField.b * vec3(.52,.289,.122) * (.35+.65*roomNight));
`;

export function lightRooms(buildings, atlas, water) {
  const swaps = [];
  buildings.forEach((root, index) => {
    const { extent, layout } = roomFrame(index);
    root.traverse((mesh) => {
      const source = mesh.material;
      if (
        !source?.isMeshStandardMaterial ||
        source.transparent ||
        source.emissive.getHex() ||
        /type|print|Letterpress|scale|phosphor|opal/i.test(source.name)
      )
        return;
      const material = source.clone();
      const cacheKey = source.customProgramCacheKey();
      material.customProgramCacheKey = () => cacheKey + "|room-1";
      material.onBeforeCompile = (shader, renderer) => {
        source.onBeforeCompile(shader, renderer);
        Object.assign(shader.uniforms, {
          roomLight: { value: atlas },
          roomNight: water.u.dark,
          roomExtent: { value: extent },
          roomLayout: { value: layout },
        });
        shader.fragmentShader =
          declaration +
          shader.fragmentShader.replace(
            "#include <lights_fragment_end>",
            illuminate,
          );
      };
      swaps.push({ mesh, source, material });
      mesh.material = material;
    });
  });
  return () => {
    for (const { mesh, source, material } of swaps) {
      mesh.material = source;
      material.dispose();
    }
  };
}
