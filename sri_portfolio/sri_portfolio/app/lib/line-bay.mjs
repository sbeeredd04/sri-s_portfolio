import { globalPoint, islands } from "./tide-survey.mjs";
import { towerLights } from "./tide-moorings.mjs";
import { islandViews } from "./line-islands.mjs";
import { fallbackWeather } from "./weather.mjs";
import { precipitation } from "./line-precipitation.mjs";
import * as T from "three";
export const lights = {
  night: {
    horizon: 0x5275a1,
    upper: 0x142654,
    top: 0x060d24,
    fog: 0x264478,
    cloud: 0x344e77,
    sea: 0x0b2a3e,
    sun: 0xe3f6ff,
    beam: 0x7eb7ff,
    power: 1.36,
    hemi: 0x92bcff,
    fill: 0.85,
    lamp: 1,
    ibl: 0.113,
  },
  dusk: {
    horizon: 0xffbc73,
    upper: 0x696c9a,
    top: 0x273960,
    fog: 0xc79989,
    cloud: 0xf89477,
    sea: 0x175765,
    sun: 0xffebaf,
    beam: 0xffb16d,
    power: 3.6,
    hemi: 0xffe4d6,
    fill: 1.7,
    lamp: 0.82,
    ibl: 0.29,
  },
  day: {
    horizon: 0xd2e9ee,
    upper: 0x5a96ce,
    top: 0x2257ad,
    fog: 0xb0c8dc,
    cloud: 0xfffafa,
    sea: 0x338795,
    sun: 0xfffaee,
    beam: 0xffecd1,
    power: 3.9,
    hemi: 0xe5f5ff,
    fill: 1.92,
    lamp: 0.18,
    ibl: 0.48,
  },
};
const bound = (value, initial, max = 1) =>
  Number.isFinite(value) ? Math.max(0, Math.min(max, value)) : initial;

function sample(weather) {
  const field = (name, max) =>
    bound(weather?.[name], fallbackWeather[name], max);
  const heading = (field("windDirection", 360) * Math.PI) / 180;
  // Meteorological headings describe the source. North points along -Z.
  const speed = field("wind", 40);
  return {
    cloud: field("cloud"),
    rain: field("rain"),
    fog: field("fog"),
    speed,
    wx: -Math.sin(heading) * speed,
    wz: Math.cos(heading) * speed,
  };
}

// Keep the clear palette as the reference exposure. Haze primarily closes
// the horizon. Thick cloud trades direct light for broad soft sky fill.
export function weatherLight(sky, weather) {
  const l = lights[sky] ?? lights.day;
  const { cloud, rain, fog } = sample(weather);
  const cover = Math.max(0, (cloud - 0.05) / 0.95);
  const mist = Math.max(0, (fog - 0.05) / 0.95);
  const veil = Math.min(1, 0.76 * cover + 0.52 * mist + 0.18 * rain);
  const blend = (first, last, t) =>
    new T.Color(first).lerp(new T.Color(last), t).getHex();
  const grey =
    sky === "night" ? 0x435570 : sky === "dusk" ? 0x948b9a : 0xafc1ce;
  const rim = blend(l.horizon, grey, veil * 0.85);
  return {
    ...l,
    horizon: rim,
    upper: blend(l.upper, grey, veil * 0.55),
    top: blend(l.top, grey, veil * 0.24),
    fog: blend(l.fog, rim, veil * 0.78),
    cloud: blend(l.cloud, grey, veil * 0.83),
    beam: blend(l.beam, l.hemi, veil * 0.67),
    sea: blend(l.sea, l.fog, veil * 0.26),
    power: l.power * (1 - 0.86 * veil),
    fill: l.fill * (1 + 0.14 * veil - 0.15 * rain),
    ibl: l.ibl * (1 + 0.12 * veil - 0.16 * rain),
    lamp: l.lamp + (1 - l.lamp) * veil * 0.76,
    fogDensity: 0.0078 + 0.026 * mist ** 1.45 + 0.0064 * rain + 0.0017 * cover,
  };
}

const noise = `
float rand(vec2 p) {
 vec3 q=fract(p.xyx*vec3(.1031,.11369,.13787));
 q+=dot(q,q.yzx+19.19);return fract((q.x+q.y)*q.z);
}
float noise2d(vec2 p){
 vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
 return mix(mix(rand(i),rand(i+vec2(1.,0.)),u.x),mix(rand(i+vec2(0.,1.)),rand(i+vec2(1.,1.)),u.x),u.y);
}
float fbm(vec2 p){
 float f=0.,a=.52;
 for(int i=0;i<5;i++){
 f+=a*noise2d(p);p=mat2(1.55,1.24,-1.24,1.55)*p;a*=.51;
 }
 return f;
}
uniform vec3 upper,horizon,zenith,cloud,sea,sun,dir,mistTint;
uniform float elapsed,dark,cover,rain,mist,roughSea;
uniform vec2 windTravel;
varying vec3 wp;
`;
const sky = `
void main(){
 vec3 v=normalize(wp-cameraPosition);
 float h=max(v.y,.001);
 vec3 c=mix(horizon,upper,smoothstep(0.,.44,pow(h,.78)));
 c=mix(c,zenith,smoothstep(.18,.94,h));
 float beam=length(v-dir);
 // Two advected layers with different heights and angular velocities. The
 // wind is a vector in actual compass space, independent of camera heading.
 vec2 drift=windTravel*.0026;
 vec2 p=v.xz*1.57/(h+.085);
 float veil=fbm(p*1.54-drift*.77);
 float density=fbm((p-drift)*vec2(1.,1.42)+veil*.72);
 float threshold=.65-.43*cover;
 float body=smoothstep(threshold-.085,threshold+.18,density+.043*(veil-.5));
 float thickness=mix(body,1.,smoothstep(.78,1.,cover)*.9);
 float thin=smoothstep(.58,.83,veil)*(.13+.26*cover);
 float mask=max(thickness,thin)*smoothstep(.005,.09,h);
 float silver=(1.-smoothstep(.004,.22,abs(density-threshold)))*exp(-beam*3.);
 vec3 cc=mix(cloud,upper*.44,smoothstep(.39,.82,density)*(.73+.23*cover));
 cc=cc*(1.-.28*rain)+sun*(.055+.17*(1.-cover))*silver;
 #ifdef TIDEGLASS
 // Low sun grazes thin cloud edges while the distant marine layer loses
 // contrast. Its upper edge undulates with the slower, higher cloud sheet.
 float lowSun=(1.-smoothstep(.14,.53,dir.y))*(1.-dark);
 float border=1.-smoothstep(.015,.12,abs(density-threshold));
 cc+=vec3(.7,.31,.17)*border*lowSun*exp(-beam*1.62)*(1.-cover*.83);
 c=mix(c,horizon,(1.-smoothstep(.03,.16+.09*veil,h))*.36);
 #endif
 c=mix(c,cc,mask);
 float openSky=(1.-mask)*(1.-.85*mist)*(1.-.77*cover*cover);
 vec2 stars=(v.xz/(h+1.01))*380.;
 float star=rand(floor(stars));
 c+=dark*smoothstep(.08,.32,h)*openSky*step(.992,star)*(.11+.62*pow(star,80.))*(1.-smoothstep(.04,.43,length(fract(stars)-.5)));
 float glow=(.32*exp(-beam*5.)+1.10*exp(-beam*28.))*(openSky+.07*(1.-mist));
 float disc=3.4*(1.-smoothstep(.020,.023,beam))*openSky;
 c+=sun*(glow+disc);
 float air=clamp(mist*1.11+rain*.27,0.,1.);
 c=mix(c,mistTint,air*(1.-smoothstep(0.,.62,h)));
 gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;

// Intersect the exported cliff triangles and timber piles with the mean
// waterline once. A two-pass chamfer transform leaves a 256 KiB distance
// field. This follows the actual broken shoreline and the hole under the arch.
const seaLevel = -5;
// The tide is a slow artistic cycle. Sample it once for both vessel frames
// and GPU displacement so pausing freezes them at exactly the same level.
export const tideHeight = (time) =>
  0.22 * Math.sin(time * ((2 * Math.PI) / 96));
const shoreFrame = (archipelago) =>
  archipelago ? new T.Vector3(-166, -129, 287) : new T.Vector3(-90, -86, 128);
const cells = 512;

const anchor = (id) =>
  new T.Vector3(...islandViews.find((i) => i.id === id).anchor);
function coastline(headland, frame) {
  const unit = frame.z / cells;
  const data = new Uint8Array(cells * cells).fill(255);
  const a = new T.Vector3(),
    b = new T.Vector3(),
    c = new T.Vector3(),
    first = new T.Vector3(),
    last = new T.Vector3();
  const write = (x, z) => {
    const i = Math.floor((x - frame.x) / unit),
      j = Math.floor((z - frame.y) / unit);
    if (i > 0 && i < cells - 1 && j > 0 && j < cells - 1)
      data[j * cells + i] = 0;
  };
  headland?.updateMatrixWorld(true);
  headland?.traverse((mesh) => {
    if (
      !mesh.isMesh ||
      !/fractured.granite|harbor.joinery|mainland.waterfront/i.test(mesh.name)
    )
      return;
    const { index, attributes } = mesh.geometry;
    const read = (i, v) =>
      v
        .fromBufferAttribute(attributes.position, index.getX(i))
        .applyMatrix4(mesh.matrixWorld);
    let n = 0;
    const edge = (p, q) => {
      const submerged = p.y < seaLevel;
      if (submerged === q.y < seaLevel) return;
      (n++ ? last : first).lerpVectors(p, q, (seaLevel - p.y) / (q.y - p.y));
    };
    for (let i = 0; i < index.count; i += 3) {
      read(i, a);
      read(i + 1, b);
      read(i + 2, c);
      n = 0;
      edge(a, b);
      edge(b, c);
      edge(c, a);
      if (n !== 2) continue;
      const steps = Math.max(1, Math.ceil((first.distanceTo(last) * 2) / unit));
      for (let j = 0; j <= steps; j++)
        write(
          first.x + ((last.x - first.x) * j) / steps,
          first.z + ((last.z - first.z) * j) / steps,
        );
    }
  });
  if (headland)
    for (const dir of [1, -1]) {
      const up = dir * cells;
      const end = dir === 1 ? data.length - cells - 1 : cells;
      for (
        let i = dir === 1 ? cells + 1 : data.length - cells - 2;
        i !== end;
        i += dir
      ) {
        if (i % cells === 0 || i % cells === cells - 1) continue;
        data[i] = Math.min(
          data[i],
          data[i - dir] + 6,
          data[i - up] + 6,
          data[i - up + 1] + 8,
          data[i - up - 1] + 8,
        );
      }
    }
  const texture = new T.DataTexture(data, cells, cells, T.RedFormat);
  texture.magFilter = texture.minFilter = T.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

const waves = `
uniform sampler2D shoreMap;
uniform vec3 coastFrame;
uniform float tide;
#ifdef TIDEGLASS
 uniform vec3 quayLight[6];
#endif
uniform float aerial,lit;
uniform vec3 shed,beacon,arch;
// Stretch the mirrored position of each luminaire along the camera axis.
// Slope noise breaks the reflected beam into moving facets.
float ribbon(vec3 lamp,vec2 jitter,float size) {
  vec2 eye=cameraPosition.xz-lamp.xz;
  float len=max(.01,length(eye));
  vec2 axis=eye/len;
  vec2 offset=wp.xz-lamp.xz;
  float height=lamp.y+5.-tide;
  float reach=height*len/max(.2,height+cameraPosition.y+5.-tide);
  float along=dot(offset,axis);
  float across=dot(offset,vec2(axis.y,-axis.x));
  float width=size+.046*max(0.,along);
  vec2 q=vec2((across+jitter.x*width)/width,
    (along-reach)/(size+reach*.74)+jitter.y);
  return exp(-dot(q,q)*1.74)*smoothstep(-.25,1.,along)*(1.-smoothstep(0.94,1.,along/len));
}

void main(){
 vec3 look=normalize(cameraPosition-wp);
 vec2 p=wp.xz*vec2(.54,1.34);
 vec2 drift=windTravel*.042;
 float a=fbm(p-drift+vec2(.06,.13)*elapsed);
 float b=fbm(p.yx*1.9-drift.yx*1.55-vec2(.15,.11)*elapsed);
 float amp=.87+roughSea*.82+rain*.14;
 vec2 chop=vec2(.34*(b-.5),.61*(a-.5)+.065*sin(p.y*6.+a*13.+elapsed));
 #ifdef TIDEGLASS
 // Derivatives of the two height terms in the vertex stage. The longer
 // swells carry the highlight while the capillary ripples break it up.
 vec2 q=wp.xz-windTravel*.081;
 float slope=cos(q.x*.64+q.y*.77+elapsed*.89);
 chop-=vec2(.0608*slope,.07315*slope+.072*cos(q.y*.9-elapsed*.61))*(.88+roughSea*1.3)/amp;
 #endif
 vec3 n=normalize(vec3(chop.x*amp,1.,chop.y*amp));
 vec3 r=reflect(-look,n);
 float f=pow(1.-abs(dot(look,n)),3.);
 vec3 c=mix(sea*.56,upper*(1.+.95*b),a);
 c=mix(c,horizon,f*.78);
 #ifdef TIDEGLASS
  // At steep angles the dark seabed and suspended sediment dominate.
  float shallows=.53*noise2d(wp.xz*.032)+.47*noise2d(wp.xz*.107);
  vec3 depth=sea*(.34+.61*shallows+.45*b);
  vec3 reflection=mix(horizon,upper,smoothstep(.0,.49,r.y));
  c=mix(c,mix(depth,reflection,.17+.73*f),.39);
  c=mix(c,depth,aerial*.84);
 #endif
 float sp=max(0.,dot(dir,r));
 float brilliance=(1.-cover*.84)*(1.-mist*.92);
 c+=sun*(.6*pow(sp,65.)+3.*pow(sp,370.))*brilliance;
 c+=smoothstep(.785-.075*roughSea,.94,a+.05*b)*(.15+.35*roughSea);
 // Local contact shadow, fractured foam and small receding crests.
 vec2 coastUV=(wp.xz-coastFrame.xy)/coastFrame.z;
 float edge=texture2D(shoreMap,coastUV).r*coastFrame.z*(255./(6.*${cells.toFixed(1)}));
 if(edge<7.5){
    float contact=1.-smoothstep(0.,7.5,edge);
    c*=1.-contact*.57;
    float wave=sin(edge*5.8+elapsed*2.1+a*10.+b*4.);
    float lather=smoothstep(.39,.78,.57*a+.29*b+.14*wave+.25/(1.+edge));
    float zone=1.-smoothstep(.13,1.6+1.36*roughSea,edge);
    vec3 foam=mix(vec3(.68,.89,.95),vec3(.24,.42,.64),dark);
    c+=foam*zone*(.12+.88*lather);
 }
 vec2 jitter=vec2((a-.51)*2.87,(b-.51)*2.65);
 float flicker=.24+1.31*smoothstep(.23,.74,b*.84+a*.32);
 #ifdef TIDEGLASS
 // One warm ribbon below each entry. Narrower streaks catch the span lamps.
 for(int i=0;i<6;i++){
   vec3 lamp=quayLight[i];
   float range=distance(wp.xz,lamp.xz);
   if(range<69.){
      float source=ribbon(lamp,jitter,i<4 ? 3.4 : 1.42);
      c+=vec3(1.,.49,.145)*1.16*source*lit*flicker*(1.-smoothstep(48.,69.,range));
   }
 }
 #else
 float shedRange=distance(wp.xz,shed.xz);
 if(shedRange<26.){
   float light=.86*ribbon(shed+vec3(-.16,4.45,0.),jitter,1.96);
   light+=1.91*ribbon(shed+vec3(6.1,1.48,4.4),jitter,.38);
   light+=1.91*ribbon(shed+vec3(3.48,1.48,-4.4),jitter,.38);
   c+=vec3(1.,.48,.12)*light*lit*flicker*(1.-smoothstep(20.,26.,shedRange));
 }
 float bellRange=distance(wp.xz,beacon.xz);
 if(bellRange<31.){
   c+=vec3(1.,.74,.36)*1.45*lit*flicker*ribbon(beacon+vec3(0.,7.07,0.),jitter,.68)*(1.-smoothstep(25.,31.,bellRange));
 }
 // Under the natural vault the warm light comes from the bridge beyond.
 if(distance(wp.xz,arch.xz)<22.){
   float vault=1.-smoothstep(2.4,4.9,abs(wp.x-arch.x));
   float under=1.-smoothstep(2.,8.,abs(wp.z-arch.z));
   c*=1.-.51*vault*under;
   c+=vec3(1.,.30,.075)*.38*lit*flicker*vault*under*smoothstep(.43,.64,b);
 }

 #endif
 float dist=distance(wp,cameraPosition);
 float air=(.028*mist+.008*rain)*dist*mix(1.,.073,aerial);
 c=mix(c,mistTint,1.-exp(-air*air));
 gl_FragColor=vec4(mix(c,mix(horizon,mistTint,mist),smoothstep(90.,397.,dist)*(1.-.965*aerial)),1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;

// Each office pane has one baked colour shared by all four corners, so an
// entire room changes together. The two fronts keep independent schedules.
// Offset phases make the occasional switch subtle and repeatable on pause.
function officeLights(headland, u) {
  const releases = [];
  for (const name of ["Office_lights", "Studio_lights"]) {
    const material = headland?.getObjectByName(name)?.material;
    if (!material) continue;
    const update = (shader) => {
      shader.uniforms.cityTime = u.elapsed;
      shader.uniforms.cityPower = u.lit;
      shader.fragmentShader =
        "uniform float cityTime,cityPower;\n" +
        shader.fragmentShader.replace(
          "#include <emissivemap_fragment>",
          `#include <emissivemap_fragment>
         #if defined(USE_COLOR) || defined(USE_COLOR_ALPHA)
           float phase=fract(31.87*vColor.r+71.07*vColor.g);
           float room=sin(phase*6.28318+cityTime*(.027+.051*vColor.r));
           float office=smoothstep(-.77,-.69,room);
           totalEmissiveRadiance*=mix(.02,.76,office)*(.61+.45*vColor.g)*cityPower;
         #endif`,
        );
    };
    material.onBeforeCompile = update;
    material.needsUpdate = true;
    releases.push(() => {
      if (material.onBeforeCompile === update) {
        delete material.onBeforeCompile;
        material.needsUpdate = true;
      }
    });
  }
  return () => releases.forEach((release) => release());
}

export function bay(small = false, headland, archipelago = false) {
  const frame = shoreFrame(archipelago);
  const u = {
    elapsed: { value: 0 },
    aerial: { value: 0 },
    lit: { value: 1 },
    shed: { value: anchor("boathouse") },
    arch: { value: anchor("arch") },
    beacon: { value: anchor("bell") },
    tide: { value: 0 },
    coastFrame: { value: frame },
    shoreMap: { value: coastline(headland, frame) },
    dark: { value: 0 },
    dir: { value: new T.Vector3() },
    cover: { value: 0 },
    rain: { value: 0 },
    mist: { value: 0 },
    roughSea: { value: 0 },
    wind: { value: new T.Vector2() },
    windTravel: { value: new T.Vector2() },
  };
  const colors = [
    "upper",
    "horizon",
    "zenith",
    "cloud",
    "sea",
    "sun",
    "mistTint",
  ];
  for (const name of colors) u[name] = { value: new T.Color() };
  if (archipelago)
    u.quayLight = {
      value: [
        ...islands.map(
          (site) => new T.Vector3(...globalPoint(site, [0, 2.5, 8])),
        ),
        ...towerLights.map((p) => new T.Vector3(...p)),
      ],
    };
  const restoreOffices = archipelago ? officeLights(headland, u) : null;
  const weatherFX = precipitation(small, u, archipelago);
  const dome = new T.Mesh(
    new T.SphereGeometry(445, 48, 24),
    new T.ShaderMaterial({
      uniforms: u,
      defines: archipelago ? { TIDEGLASS: 1 } : {},
      side: T.BackSide,
      depthWrite: false,
      vertexShader: `
 varying vec3 wp;
 void main(){
   wp=position+cameraPosition;
   gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
   // The sky is drawn last. A wide aerial lens looks farther than the
   // physical dome, especially in portrait. Only fill untouched pixels.
   gl_Position.z=gl_Position.w;
 }`,
      fragmentShader: noise + sky,
    }),
  );
  dome.renderOrder = 50;
  dome.frustumCulled = false;
  // Concentrate vertices near the quay where wave silhouettes are visible.
  const steps = small ? 106 : 168;
  const grid = new T.PlaneGeometry(790, 790, steps, steps).rotateX(
    -Math.PI / 2,
  );
  const vertices = grid.attributes.position;
  const cluster = (x) => x * (0.15 + (0.85 * Math.abs(x)) / 395);
  for (let i = 0; i < vertices.count; i++) {
    vertices.setXYZ(
      i,
      cluster(vertices.getX(i)) + (archipelago ? -38 : 0),
      0,
      cluster(vertices.getZ(i)) + (archipelago ? 15 : -18),
    );
  }
  const sea = new T.Mesh(
    grid,
    new T.ShaderMaterial({
      uniforms: u,
      vertexShader: `
 uniform float elapsed,roughSea,tide;
 uniform vec2 windTravel;
 varying vec3 wp;
 void main(){
   wp=position;
   vec2 p=wp.xz-windTravel*.081;
   float swell=.095*sin(p.x*.64+p.y*.77+elapsed*.89)+.08*sin(p.y*.9-elapsed*.61);
   wp.y=-5.+tide+(.88+roughSea*1.3)*swell;
   gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
 }`,
      defines: archipelago ? { TIDEGLASS: 1 } : {},
      fragmentShader: noise + waves,
    }),
  );
  return {
    dome,
    sea,
    u,
    effects: weatherFX.group,
    heave(x, z) {
      const t = u.elapsed.value,
        p = u.windTravel.value;
      x -= p.x * 0.081;
      z -= p.y * 0.081;
      return (
        u.tide.value +
        (0.88 + u.roughSea.value * 1.3) *
          (0.095 * Math.sin(x * 0.64 + z * 0.77 + t * 0.89) +
            0.08 * Math.sin(z * 0.9 - t * 0.61))
      );
    },
    set(sky, direction, weather) {
      const l = weatherLight(sky, weather);
      const { cloud, rain, fog, speed, wx, wz } = sample(weather);
      for (const name of colors)
        u[name].value.setHex(
          l[name === "zenith" ? "top" : name === "mistTint" ? "fog" : name],
        );
      u.lit.value = l.lamp;
      u.dark.value = Number(sky === "night");
      u.dir.value.copy(direction).normalize();
      u.cover.value = cloud;
      u.mist.value = fog;
      u.rain.value = rain;
      u.wind.value.set(wx, wz);
      u.roughSea.value = Math.min(1, speed / 16);
      weatherFX.set(rain);
    },
    update(time, camera, view, still, tram) {
      u.aerial.value = Number(view === "world");
      if (!still) {
        // Integrate wind over each interval. A fresh live observation can
        // change direction without teleporting the existing cloud bank.
        const dt = time - u.elapsed.value;
        if (dt < 0) u.windTravel.value.set(0, 0);
        else u.windTravel.value.addScaledVector(u.wind.value, dt);
        u.elapsed.value = time;
        if (archipelago) u.tide.value = tideHeight(time);
      }
      weatherFX.update(camera, view, still, tram);
    },
    dispose() {
      restoreOffices?.();
      weatherFX.dispose();
      u.shoreMap.value.dispose();
      for (const part of [dome, sea]) {
        part.geometry.dispose();
        part.material.dispose();
      }
    },
  };
}
