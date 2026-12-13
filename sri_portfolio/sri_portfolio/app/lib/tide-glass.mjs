// Keep the environment probe and direct specular in Three's physical lighting
// path. The extra sky layer follows the bay weather, including during pause.
// The faces stay alpha blended, so there is no additional transmission render.
const atmosphere = `
uniform vec3 paneHorizon, paneUpper, paneSea, paneCloud, paneSunDirection;
uniform float paneCover, paneMist, paneRain, paneDark;
`;

const reflection = `
  // Schlick Fresnel for the air to glass interface (IOR about 1.52).
  float paneFacing = clamp(abs(dot(normal, geometryViewDir)),0.,1.);
  float paneF = .0426 + .9574 * pow(1. - paneFacing, 5.);
  vec3 paneRay = inverseTransformDirection(reflect(-geometryViewDir, normal),viewMatrix);
  float paneSky = smoothstep(-.15,.16,paneRay.y);
  vec3 paneTint = mix(paneSea * .67,paneHorizon,paneSky);
  paneTint = mix(paneTint,paneUpper,smoothstep(.02,.65,paneRay.y));
  paneTint = mix(paneTint,paneCloud,.35*paneSky*paneCover);
  paneTint = mix(paneTint,paneHorizon,.38*paneMist);
  float paneSun = pow(max(0.,dot(paneRay,paneSunDirection)),68.);
  paneTint += vec3(.47,.32,.18)*paneSun*(1.-paneCover)*(1.-paneDark);

  // Compress sharp specular peaks from the interior practicals before
  // compositing. Keep the pane nearly clear looking straight at the desk.
  float panePeak = max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b));
  outgoingLight /= 1. + panePeak*mix(.21,.85,paneDark);
  outgoingLight = mix(outgoingLight,paneTint,.22+.59*sqrt(paneF));
  outgoingLight *= mix(vec3(1.),vec3(.76,.945,.985),1.-paneFacing);
  float paneOpacity = diffuseColor.a * mix(.85,.64,paneDark);
  diffuseColor.a = min(.50, paneOpacity + (paneF-.0426)*mix(.59,.39,paneDark)
      + .034*paneRain + .021*paneMist);
`;

export function glaze(material, uniforms) {
  material.transparent = true;
  material.depthWrite = false;
  material.forceSinglePass = true;
  material.metalness = 0;
  material.roughness = 0.145;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      paneHorizon: uniforms.horizon,
      paneUpper: uniforms.upper,
      paneSea: uniforms.sea,
      paneCloud: uniforms.cloud,
      paneSunDirection: uniforms.dir,
      paneCover: uniforms.cover,
      paneMist: uniforms.mist,
      paneRain: uniforms.rain,
      paneDark: uniforms.dark,
    });
    shader.fragmentShader =
      atmosphere +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        reflection + "\n#include <opaque_fragment>",
      );
  };
  material.needsUpdate = true;
  return material;
}
