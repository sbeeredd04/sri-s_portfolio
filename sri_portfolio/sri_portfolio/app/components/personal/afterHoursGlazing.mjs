// Dielectric coating viewed through the exterior and interior faces of each
// pane. Leave a straight-on sightline to the work and pick up the sky at its rim.
export function afterHoursGlazing(original, daylight, coatingCoverage=.14) {
  const material = original.clone();
  material.transparent = true;
  material.depthWrite = false;
  material.roughness = .16;
  material.onBeforeCompile = shader => {
    shader.uniforms.glassDaylight = daylight;
    shader.uniforms.coatingCoverage = { value:coatingCoverage };
    shader.fragmentShader = "uniform float glassDaylight,coatingCoverage;\n" + shader.fragmentShader.replace(
      "#include <opaque_fragment>", `
        vec3 viewRay = normalize(vViewPosition);
        float angle = 1. - clamp(dot(normal, viewRay), 0., 1.);
        float fresnel = .035 + .965 * pow(angle, 5.);
        vec3 reflected = inverseTransformDirection(reflect(-viewRay, normal), viewMatrix);
        float elevation = smoothstep(-.22, .46, reflected.y);
        vec3 skyTint = mix(vec3(.025,.061,.13), vec3(.10,.23,.38), glassDaylight);
        outgoingLight = mix(outgoingLight, skyTint * (.4 + .6 * elevation), .24 + .58 * fresnel);
        diffuseColor.a = mix(coatingCoverage, .78, fresnel);
        #include <opaque_fragment>
      `);
  };
  material.customProgramCacheKey = () => "after-hours-clear-coated-glass";
  return material;
}
