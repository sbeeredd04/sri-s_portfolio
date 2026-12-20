// The sun already renders a local orthographic depth atlas for the walk.
// Integrate a short stretch of lit air against that same atlas, up to the
// first opaque surface. A transom, column or tree interrupts the beam in 3D.
import { Matrix4, Uniform, Vector3 } from "three";
import { BlendFunction, Effect, EffectAttribute } from "postprocessing";

const shader = /* glsl */ `
uniform highp sampler2D solarAtlas;
uniform mat4 solarProjection;
uniform mat4 eyeToLight;
uniform vec3 solarView;
uniform vec3 shaftTint;
uniform float scatter;

void mainImage(const in vec4 color, const in vec2 uv, const in float depth, out vec4 result) {
  result=color;
  if (scatter<.001) return;
  vec4 hit=solarProjection*vec4(uv*2.-1.,depth*2.-1.,1.);
  vec3 ray=normalize(hit.xyz);
  float range=min(14.,length(hit.xyz)/max(hit.w,.00001));
  float facing=max(0.,dot(ray,solarView));
  float phase=.032+.15*facing*facing+.73*pow(facing,12.);
  vec3 stepLight=mat3(eyeToLight)*ray*(range/8.);
  // Static screen-space stratification keeps an idle or paused scene steady.
  float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  vec3 q=eyeToLight[3].xyz+stepLight*jitter;
  float air=0.;
  for(int i=0;i<8;i++){
    vec2 border=abs(q.xy-.5);
    float edge=1.-smoothstep(.38,.495,max(border.x,border.y));
    float z=unpackRGBAToDepth(texture2D(solarAtlas,q.xy));
    air+=edge*smoothstep(-.00045,.00045,z-q.z);
    q+=stepLight;
  }
  float exposure=scatter*phase*air*range/112.;
  result.rgb+=shaftTint*exposure;
}`;

export function sunshafts(camera, sun, sky) {
  const atlas = new Uniform(null);
  const frame = new Matrix4();
  const direction = new Vector3();
  const amount = new Uniform(0);
  const effect = new Effect("BaySunshafts", shader, {
    attributes: EffectAttribute.DEPTH,
    blendFunction: BlendFunction.NORMAL,
    uniforms: new Map([
      ["solarAtlas", atlas],
      ["solarProjection", new Uniform(camera.projectionMatrixInverse)],
      ["eyeToLight", new Uniform(frame)],
      ["solarView", new Uniform(direction)],
      ["shaftTint", new Uniform(sun.color)],
      ["scatter", amount],
    ]),
  });
  effect.update = () => {
    atlas.value = sun.shadow.map?.texture ?? null;
    amount.value = 0;
    if (!atlas.value || !sun.castShadow || sky.dark.value) return;
    frame.multiplyMatrices(sun.shadow.matrix, camera.matrixWorld);
    direction.copy(sky.dir.value).transformDirection(camera.matrixWorldInverse);
    const low = 1 - Math.max(0, sky.dir.value.y);
    amount.value =
      (0.11 + low * 0.13 + sky.mist.value * 0.09) *
      (1 - sky.cover.value ** 2) *
      (1 - sky.rain.value);
  };
  return effect;
}
