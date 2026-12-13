import { Matrix4 } from "three";

const roles = {
  HarborRadar_Enamel: "enamel",
  HarborRadar_MachinedAlloy: "alloy",
  HarborRadar_Phenolic: "phenolic",
};

const finishFunctions = `
varying vec3 vRadarMetres;
float radarHash(vec2 p) {
  vec3 h = fract(vec3(p.xyx) * vec3(.1031,.1030,.0973));
  h += dot(h, h.yzx + 33.33);
  return fract((h.x+h.y)*h.z);
}
float radarNoise(vec2 p) {
  vec2 cell = floor(p), f = fract(p);
  f = f*f*(3.-2.*f);
  return mix(mix(radarHash(cell),radarHash(cell+vec2(1.,0.)),f.x),
             mix(radarHash(cell+vec2(0.,1.)),radarHash(cell+1.),f.x), f.y);
}
// Sparse hairlines left by cleaning the panel. Filter subpixel lines at a distance.
float radarScuffs(vec2 metres) {
  vec2 g=metres*vec2(12.,34.), id=floor(g), f=fract(g)-.5;
  float r=radarHash(id+vec2(28.,11.));
  float line=abs(f.y+(radarHash(id)-.5)*.35+f.x*(r-.5)*.65);
  float aa=max(.008, fwidth(metres.y)*34.);
  return (1.-smoothstep(.008,.018+aa,line))*(1.-smoothstep(.10,.39,abs(f.x)))
       * smoothstep(.60,.84,r);
}
float radarContour(vec2 p,vec2 halfSize,float radius) {
  vec2 q = abs(p) - halfSize + radius;
  return length(max(q,0.)) + min(max(q.x,q.y),0.) - radius;
}
`;

const pigment = {
  enamel: `
    // Old paint lifts first at the radiused front rim and the two pedestal ribs.
    float outline = abs(radarContour(face,vec2(.469,.481),.095));
    float headEdge = (1.-smoothstep(.002,.023,outline)) * smoothstep(-.05,.015,depth);
    float pedestalWidth = mix(.240,.188,smoothstep(.025,.42,p.y));
    float shoeEdge = (1.-smoothstep(.002,.012,abs(abs(p.x)-pedestalWidth)))
                   * (1.-smoothstep(.48,.61,p.y));
    float salt = radarNoise(uv*vec2(111.,168.));
    float worn = max(headEdge,shoeEdge)*smoothstep(.36,.79,salt+.12*(grain-.5));
    diffuseColor.rgb *= 1.14 + .24*(bloom-.5) + .15*(grain-.5) + .16*rolled;
    diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.19,.173,.101), worn*.74);
    float finishRough = clamp(.39 + .12*(grain-.5) + worn*.19,.29,.63);
  `,
  alloy: `
    // Rolled brass holds a long brush grain. Salt collects beside the scope
    // gasket and around the bottom lip, while the selector stays polished.
    float gasket = abs(radarContour(face-vec2(0.,.096),vec2(.390,.296),.076));
    float gasketStain = (1.-smoothstep(.006,.045,gasket))*(.3+.7*bloom);
    float brushing = radarNoise(uv*vec2(10.,510.));
    float brass = smoothstep(.012,.085,diffuseColor.r-diffuseColor.b);
    float selector = 1.-smoothstep(.080,.096,length(face-vec2(.216,-.287)));
    vec2 screwOffset = vec2(abs(face.x)-.375,min(abs(face.y-.409),abs(face.y+.390)));
    float fastener = 1.-smoothstep(.014,.046,length(screwOffset));
    float edge = 1.-smoothstep(.002,.032,abs(radarContour(face+vec2(0.,.004),vec2(.433,.449),.074)));
    float tarnish = brass*(1.-selector*.70)*clamp(.12*(.62-bloom)
                  + (.45*gasketStain+.22*fastener+.19*edge)*(.65+.55*grain),0.,.46);
    diffuseColor.rgb *= 1.20 + .12*(bloom-.5) + .21*(brushing-.5)*fine + .085*rolled;
    diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.10,.124,.080),tarnish);
    float rub = radarScuffs(uv)*fine*brass*(.32+.52*edge);
    diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.72,.57,.30),rub*.55);
    vec2 knob = face-vec2(.216,-.287);
    float rim = length(knob), polish = 1.-smoothstep(.043,.049,rim);
    float turn = dot(knob/max(.001,rim),vec2(-.69,.72));
    float cutting = sin(rim*3500.)*(1.-smoothstep(.00045,.0014,fwidth(rim)));
    diffuseColor.rgb *= 1.+polish*(.25*turn+.07*cutting)*brass;
    float finishRough = clamp(.42 + .15*(grain-.5) + .27*tarnish - selector*.13,.23,.66);
  `,
  phenolic: `
    // The charcoal seal stays quieter than the chart and the two metal controls.
    diffuseColor.rgb *= 1.025 + .12*(grain-.5);
    float finishRough = .55 + .08*(grain-.5);
  `,
};

// Prepare only the three material batches of this instance. The live chart is
// a sibling mesh; the cached GLTF and other mounted consoles retain their owners.
export function prepareRadarMaterials(root) {
  root.updateWorldMatrix(true, true);
  const inverse = new Matrix4().copy(root.matrixWorld).invert();
  const changes = [];
  root.traverse((mesh) => {
    const role = roles[mesh.name];
    if (!mesh.isMesh || !role) return;
    const previous = mesh.material;
    const material = previous.clone();
    const local = new Matrix4().multiplyMatrices(inverse, mesh.matrixWorld);
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uRadarLocal = { value: local };
      shader.vertexShader =
        `uniform mat4 uRadarLocal; varying vec3 vRadarMetres;\n` +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nvRadarMetres=(uRadarLocal*vec4(transformed,1.)).xyz;",
        );
      shader.fragmentShader =
        finishFunctions +
        shader.fragmentShader
          .replace(
            "#include <color_fragment>",
            `
          #include <color_fragment>
          vec3 p = vRadarMetres;
          vec2 face = vec2(p.x,dot(p.yz-vec2(1.103,.105),vec2(.987688,-.156434)));
          float depth = dot(p.yz-vec2(1.103,.105),vec2(.156434,.987688));
          vec2 uv = face + vec2(.68*depth,.30*depth);
          float bloom = radarNoise(uv*vec2(17.,8.)+vec2(11.7,8.6));
          vec3 surfaceNormal=normalize(cross(dFdx(p),dFdy(p)));
          float rolled=max(0.,dot(surfaceNormal,vec3(-.36,.81,.46)));
          float grain = radarNoise(uv*vec2(92.,118.));
          float fine = 1.-smoothstep(.0013,.006,max(fwidth(uv.x),fwidth(uv.y)));
          grain = mix(.5,grain,fine);
          ${pigment[role]}
        `,
          )
          .replace(
            "#include <roughnessmap_fragment>",
            "#include <roughnessmap_fragment>\nroughnessFactor=finishRough;",
          );
    };
    material.customProgramCacheKey = () => "harbor-radar-casting-v2-" + role;
    if (role !== "phenolic") {
      // A sheltered casting needs a readable sky reflection on its rolled shoulders.
      material.envMapIntensity = role === "alloy" ? 1.42 : 1.16;
      material.metalness = role === "alloy" ? 0.48 : 0.25;
    }
    mesh.material = material;
    changes.push({ mesh, previous, material });
  });
  return () => {
    for (const { mesh, previous, material } of changes) {
      if (mesh.material === material) mesh.material = previous;
      material.dispose();
    }
  };
}
