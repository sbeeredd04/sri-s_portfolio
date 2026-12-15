// One light study for the dome, glass and wet timber. All sample the bay's
// clock and weather. There is no second animation loop or reflection pass.
import * as T from "three";
import study from "./bay-rig.json" with { type: "json" };

export const lightURLs = ["marine", "cedar", "exposure"].map(
  (name) => "/tide/study/light/" + name + ".webp",
);

const atmosphere = `
uniform sampler2D skyPlate;
uniform vec2 windTravel;
uniform vec3 upper,horizon,zenith,cloud,sun,dir,mistTint;
uniform float dark,cover,mist,rain;
varying vec3 wp;
float hashStar(vec2 p){
 vec3 q=fract(p.xyx*vec3(.1031,.11369,.13787));
 q+=dot(q,q.yzx+19.19);return fract((q.x+q.y)*q.z);
}
void main(){
 vec3 v=normalize(wp-cameraPosition);
 float h=max(.0,v.y);
 float beam=length(v-dir);
 float dusk=(1.-dark)*(1.-smoothstep(.18,.42,dir.y));
 vec3 sky=mix(horizon,upper,smoothstep(.0,.42,pow(h,.77)));
 sky=mix(sky,zenith,smoothstep(.18,.90,h));
 // Curved shells converge into the haze rather than stretching at the horizon.
 vec2 uv=.197*v.xz/sqrt(h*h+.018)-windTravel*.00043;
 vec2 highUv=.27*v.xz/sqrt(h*h+.046)-windTravel*.00019;
 vec3 bank=texture2D(skyPlate,uv).rgb;
 vec3 high=texture2D(skyPlate,highUv+vec2(.17,.54)).rgb;
 float edge=.669-cover*.355;
 float density=bank.r+.085*(high.b-.5);
 float mass=smoothstep(edge-.045,edge+.163,density);
 float cloudLine=smoothstep(.004,.165,h);
 float cirrus=smoothstep(.53,.97,high.b)*(.11+.2*cover+.12*dusk);
 float veil=cloudLine*max(cirrus,mix(mass,1.,smoothstep(.79,1.,cover)*.89));
 // Sample toward the sun for a moving bright lip and a softer, cool belly.
 vec2 towards=dir.xz*.026;
 float shadow=texture2D(skyPlate,uv+towards).g;
 float light=clamp(.6+.68*bank.g-1.08*shadow-.4*cover,0.,1.);
 float rim=(1.-smoothstep(.0,.114,abs(density-edge-.032)))*exp(-beam*1.85);
 vec3 body=mix(mix(upper,horizon,.46)*.62,cloud*1.18,light);
 body=mix(body,cloud*1.2,1.-mass);
 body+=sun*rim*(.4+1.42*dusk)*(1.-.8*cover)*(1.-.88*dark);
 body*=1.-.26*rain;
 sky=mix(sky,body,veil);
 float openSky=(1.-veil)*(1.-.91*mist)*(1.-.88*cover*cover);
 vec2 stars=v.xz/(1.+h)*344.;
 float star=hashStar(floor(stars));
 sky+=dark*openSky*smoothstep(.07,.29,h)*step(.992,star)*(.12+.68*pow(star,80.))*(1.-smoothstep(.025,.4,length(fract(stars)-.5)));
 float disc=1.-smoothstep(.015,.018,beam);
 float halo=.22*exp(-beam*3.5)+1.46*exp(-beam*18.);
 sky+=sun*(halo*(openSky+.08*(1.-mist))+4.*disc*openSky);
 sky=mix(sky,mistTint,clamp(mist*1.11+rain*.27,0.,1.)*(1.-smoothstep(.0,.62,h)));
 gl_FragColor=vec4(sky,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;

function windows(buildings, water, skyPlate) {
  const swaps = new Map();
  for (const model of buildings)
    model.traverse((mesh) => {
      const source = mesh.material;
      if (
        !source ||
        !["Optical glass", "Insulated glass"].includes(source.name)
      )
        return;
      const m = source.clone();
      m.roughness = 0.091;
      m.customProgramCacheKey = () => "pier-glass-1";
      m.onBeforeCompile = (shader, renderer) => {
        source.onBeforeCompile(shader, renderer);
        shader.uniforms.studioClouds = { value: skyPlate };
        shader.uniforms.studioWind = water.u.windTravel;
        shader.fragmentShader =
          "uniform sampler2D studioClouds; uniform vec2 studioWind;\n" +
          shader.fragmentShader.replace(
            "#include <opaque_fragment>",
            `
        float h=max(0.,paneRay.y);
        vec2 p=.197*paneRay.xz/sqrt(h*h+.018)-studioWind*.00043;
        vec2 bank=texture2D(studioClouds,p).rg;
        float disc=smoothstep(.624,.832,bank.r+.355*paneCover);
        float veil=disc*smoothstep(.01,.16,h)*(1.-paneMist);
        outgoingLight=mix(outgoingLight,paneCloud*(1.-.55*bank.g),
          veil*(.28+.55*paneF));
        diffuseColor.a=min(.62,diffuseColor.a+(.099*veil+.152*paneF)*(1.-.67*paneDark));
        #include <opaque_fragment>`,
          );
      };
      mesh.material = m;
      swaps.set(mesh, source);
    });
  return () => {
    for (const [mesh, source] of swaps) {
      mesh.material.dispose();
      mesh.material = source;
    }
  };
}

// Use the original board UVs for the seams, with a separate, non-repeating
// local distance to each cut end. This also follows the four mitred corners.
function pier(deck, cedar, visibility, water, clouds) {
  const original = deck.timber;
  const mesh = deck.group.children.find((o) => o.material === original);
  const m = original.clone();
  mesh.material = deck.timber = m;
  const geo = mesh.geometry;
  const { uv } = geo.attributes;
  const edges = new Float32Array(uv.count * 2);
  for (let i = 0; i < uv.count; i += 4) {
    const w = (uv.getX(i + 1) - uv.getX(i)) * 3.6;
    edges.set([0, w, w, w, w, w, 0, w], 2 * i);
  }
  geo.setAttribute("boardDistance", new T.BufferAttribute(edges, 2));
  m.map = cedar;
  m.normalMap = cedar;
  m.color = new T.Color(0xffffff);
  m.onBeforeCompile = (shader) => {
    original.onBeforeCompile(shader);
    shader.uniforms.pierExposure = { value: visibility };
    shader.uniforms.pierFrame = { value: new T.Vector4(...study.bounds) };
    shader.uniforms.pierSun = water.u.dir;
    shader.uniforms.pierRain = water.u.rain;
    shader.uniforms.pierSky = { value: clouds };
    shader.uniforms.pierWind = water.u.windTravel;
    shader.uniforms.pierCloud = water.u.cover;
    shader.uniforms.pierNight = water.u.dark;
    shader.vertexShader =
      "attribute vec2 boardDistance; varying vec4 pierPoint;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
      #include <begin_vertex>
      pierPoint=vec4(position.xz,boardDistance);`,
      );
    shader.fragmentShader =
      `varying vec4 pierPoint;
      uniform sampler2D pierExposure;
      uniform vec4 pierFrame;
      uniform vec3 pierSun;
      uniform sampler2D pierSky;
      uniform vec2 pierWind;
      uniform float pierRain,pierCloud,pierNight;
    ` +
      shader.fragmentShader
        .replace(
          "#include <map_fragment>",
          `
      vec3 grain=texture2D(map,vMapUv*vec2(1.56,.98)).rgb;
      vec2 axis=pierSun.xz*.197/sqrt(pierSun.y*pierSun.y+.018);
      vec2 plate=axis+pierPoint.xy*.00088-pierWind*.00043;
      float bank=texture2D(pierSky,plate).r+.355*pierCloud;
      float penumbra=smoothstep(.59,.89,bank)*(1.-pierNight)*(1.-pierCloud*.75);
      vec3 sky=texture2D(pierExposure,(pierPoint.xy-pierFrame.xy)/pierFrame.zw).rgb;
      float shade=clamp(sky.r+dot(sky.gb-.5,pierSun.xz)*.33,0.,1.);
      float row=vMapUv.y/.052;
      float seed=fract((floor(row)+.1)*.3183);
      float t=fract(row);
      float edge=min(t,1.-t);
      float filterWidth=max(.001,fwidth(row));
      float nearFade=1.-smoothstep(.019,.085,filterWidth);
      float bevel=(1.-smoothstep(.0,.061,edge))*nearFade;
      vec3 oak=mix(vec3(.202,.083,.037),vec3(.325,.157,.068),seed);
      oak*=.88+2.64*(grain.b-.48);
      oak=mix(oak,vec3(.37,.28,.209),.115);
      float x=pierPoint.z;
      // Stagger the butt joints only on the wide landings. Bridge boards
      // are full span. Two inset fixings at the edge of each joist.
      float landing=step(4.,pierPoint.w);
      float stud=abs(fract((x-.085)/.906+.5)-.5)*.906;
      float seam=abs(fract((x-.085+mod(floor(row),3.)*.906)/3.624+.5)-.5)*3.624;
      float pixel=max(.0001,fwidth(x));
      float visible=1.-smoothstep(.007,.036,pixel);
      float hole=length(vec2(stud,(edge-.236)*.181));
      float screw=(1.-smoothstep(.003,.007+pixel*.45,hole))*visible;
      float split=landing*(1.-smoothstep(.001,.003+pixel*.6,seam))*visible;
      oak*=1.-.45*split-.37*bevel-.56*screw;
      oak+=vec3(.17,.151,.105)*screw*(1.-smoothstep(.001,.005,hole));
      float wet=clamp(.08+.91*pierRain+.24*(.6-grain.b),.0,1.);
      diffuseColor.rgb*=oak*(.34+.66*shade)*(1.-wet*.26)*(1.-.2*penumbra);
    `,
        )
        .replace(
          "#include <color_fragment>",
          `
          diffuseColor.rgb*=mix(vec3(.8),vColor.rgb,.26);
          // Area coverage of a 4 mm seam, including when the pixel
          // straddles two boards. Thin joins should fade, never stipple.
          float width=.5*filterWidth;
          float seamAA=(clamp( .011-edge+width,0.,filterWidth)
                       -clamp(-.011-edge+width,0.,filterWidth))/filterWidth;
          diffuseColor.rgb*=1.-.71*seamAA*(1.-smoothstep(.24,.6,filterWidth));`,
        )
        .replace(
          "#include <roughnessmap_fragment>",
          `
      #include <roughnessmap_fragment>
      roughnessFactor=clamp(roughnessFactor+.069-.12*wet+.15*(.5-grain.b),.17,.91);
    `,
        )
        .replace(
          "#include <normal_fragment_maps>",
          `
      vec2 slope=(grain.xy-.5)*.68;
      slope.y+=bevel*sign(.5-t)*.24;
      normal=normalize(tbn*vec3(slope,1.));
    `,
        );
  };
  m.needsUpdate = true;
  const mirror = deck.film.material.uniforms.grooves;
  const previous = mirror.value;
  mirror.value = cedar;
  return () => {
    mesh.material = deck.timber = original;
    m.dispose();
    geo.deleteAttribute("boardDistance");
    mirror.value = previous;
  };
}

export function finishLight({ water, deck, buildings, anisotropy }, maps) {
  const [clouds, cedar, exposure] = maps.map((map, i) => {
    const t = map.clone();
    t.flipY = false;
    if (i !== 2) t.wrapS = t.wrapT = T.RepeatWrapping;
    t.anisotropy = i === 1 ? anisotropy : 1;
    t.needsUpdate = true;
    return t;
  });
  const old = water.dome.material;
  const sky = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    vertexShader: old.vertexShader,
    uniforms: { ...water.u, skyPlate: { value: clouds } },
    fragmentShader: atmosphere,
  });
  water.dome.material = sky;
  const clearGlass = windows(buildings, water, clouds);
  const clearDeck = pier(deck, cedar, exposure, water, clouds);
  return () => {
    clearDeck();
    clearGlass();
    water.dome.material = old;
    for (const resource of [sky, clouds, cedar, exposure]) resource.dispose();
  };
}

export function lightRig(scene, sky, hemi, sun, water, deck) {
  const rig = study.rig[sky];
  const weather = 1 - water.u.cover.value * 0.83;
  sun.intensity *= rig.key;
  sun.color.lerp(new T.Color(...rig.tint), 0.61 * weather);
  hemi.intensity *= rig.fill;
  scene.environmentIntensity *= rig.probe;
  scene.fog.density *= rig.haze;
  deck.film.material.uniforms.amount.value *= 0.82 + 0.18 * water.u.rain.value;
  if (sky === "day") {
    water.u.upper.value.lerp(new T.Color(0x528caa), 0.64 * weather);
    water.u.zenith.value.lerp(new T.Color(0x16558a), 0.56 * weather);
  } else if (sky === "dusk") {
    water.u.upper.value.lerp(new T.Color(0x435381), 0.63 * weather);
  }
}
