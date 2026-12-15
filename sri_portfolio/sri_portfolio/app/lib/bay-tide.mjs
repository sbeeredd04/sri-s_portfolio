import {
  DoubleSide,
  LinearFilter,
  LinearMipmapLinearFilter,
  NoColorSpace,
  RepeatWrapping,
  ShaderMaterial,
  Vector3,
  Vector4,
} from "three";
import { moorings } from "./tide-moorings.mjs";

export const waterURLs = ["/tide/study/water/swell.webp"];

// Measure the foot of each jib once from the loaded, merged sail batch.
// xy = mooring, zw = heading divided by hull scale. A 2.92 m jib foot is
// the reference rig in scripts/blender/tide_bay.py. No second boat layout.
function measureCutters(coast) {
  const sails = coast?.getObjectByName("Champagne_canvas");
  if (!sails) return [];
  const points = sails.geometry.attributes.position;
  const vertex = new Vector3();
  sails.updateWorldMatrix(true, false);
  return moorings.map(([x, z]) => {
    const rig = new Vector4(x, z, 0, 1);
    let best = 0;
    for (let i = 0; i < points.count; i++) {
      vertex.fromBufferAttribute(points, i).applyMatrix4(sails.matrixWorld);
      const dx = vertex.x - x,
        dz = vertex.z - z;
      const r2 = dx * dx + dz * dz;
      if (r2 <= best || r2 > 16) continue;
      best = r2;
      rig.set(x, z, (dx * 2.92) / r2, (dz * 2.92) / r2);
    }
    return rig;
  });
}

const surface = /* glsl */ `
uniform sampler2D swellMap,shoreMap;
#ifdef MARINE_SKY
  uniform sampler2D skyPlate;
  uniform vec3 cloud;
#endif
uniform vec3 coastFrame,upper,horizon,zenith,sea,sun,dir,mistTint;
uniform float elapsed,dark,cover,rain,mist,roughSea,tide,aerial,lit;
uniform vec2 windTravel;
varying vec3 wp;
#ifdef LIGHT_COUNT
  uniform vec3 quayLight[LIGHT_COUNT];
#endif
#ifdef CUTTER_COUNT
  uniform vec4 cutters[CUTTER_COUNT];
#endif
#ifdef SHUTTLE
  uniform mat4 shuttle;
#endif

// Project each quay lamp across the mean tidal plane. A broad bloom and
// broken inner core share the same mirror point even at oblique angles.
float ribbon(vec3 lamp,vec2 jitter,float size) {
  vec2 eye=cameraPosition.xz-lamp.xz;
  float len=max(.01,length(eye));
  vec2 axis=eye/len;
  vec2 delta=wp.xz-lamp.xz;
  float height=lamp.y+5.-tide;
  float reach=height*len/max(.2,height+cameraPosition.y+5.-tide);
  float along=dot(delta,axis);
  float across=dot(delta,vec2(axis.y,-axis.x));
  float width=size+.041*max(0.,along);
  vec2 p=vec2(across/width,(along-reach)/(size+reach*.68))+jitter;
  float d=dot(p,p);
  return (.4*exp(-1.23*d)+1.15*exp(-6.*d))*smoothstep(-.25,1.,along)*(1.-smoothstep(.94,1.,along/len));
}

void main(){
  vec3 eye=cameraPosition-wp;
  float range=max(.001,length(eye));
  vec3 v=eye/range;
  vec2 pos=wp.xz;
  // Preserve the derivative of the two actual vertex waves. This is also
  // the surface sampled on CPU by the moored cutters and the foil.
  vec2 q=pos-windTravel*.081;
  float slope=cos(q.x*.64+q.y*.77+elapsed*.89);
  vec2 normalXZ=-vec2(.0608*slope,.07315*slope+.072*cos(q.y*.9-elapsed*.61))*(.88+roughSea*1.3);

  // Periodic spectral tiles in metres. Rotate the second train and rotate
  // its signed slope back to world space. Shorter waves travel more slowly.
  mat2 turn=mat2(.8,.6,-.6,.8);
  vec3 primary=texture2D(swellMap,(pos-windTravel*.052-vec2(.23,.48)*elapsed)/18.).rgb*2.-1.;
  vec3 crossing=texture2D(swellMap,(turn*(pos-windTravel*.039)+vec2(.16,.30)*elapsed)/7.13).rgb*2.-1.;
  vec2 capillary=primary.rg*.226+(crossing.rg*turn)*.152;
  #ifndef SMALL_TIDE
    vec3 fleck=texture2D(swellMap,((pos-windTravel*.017).yx+vec2(.08,-.14)*elapsed)/2.51).rgb*2.-1.;
    capillary+=fleck.gr*(.084+rain*.1);
  #endif
  normalXZ+=capillary*(.74+roughSea*.82+rain*.23);
  vec3 n=normalize(vec3(normalXZ.x,1.,normalXZ.y));
  vec3 r=reflect(-v,n);
  float grazing=1.-clamp(dot(v,n),0.,1.);
  float fresnel=.0204+.9796*grazing*grazing*grazing*grazing*grazing;
  float crest=.64*primary.b+.36*crossing.b;
  float light=(1.-cover*.84)*(1.-mist*.92);
  float radius=length(fwidth(pos));

  // The shore distance comes from the actual exported cliff and piling
  // triangles. Refract shallow blue-green backscatter into the sky colour.
  vec2 coastUV=(pos-coastFrame.xy)/coastFrame.z;
  float edge=texture2D(shoreMap,coastUV).r*coastFrame.z*255./(6.*float(textureSize(shoreMap,0).x));
  float shallows=1.-smoothstep(1.,14.,edge);
  vec3 depth=sea*mix(vec3(.59,.53,.71),vec3(.7,1.16,1.05),shallows);
  depth*=1.+.20*crest+.20*dot(n.xz,dir.xz);
  float h=abs(r.y);
  vec3 sky=mix(horizon,upper,smoothstep(.015,.38,h));
  sky=mix(sky,zenith,smoothstep(.24,.94,h));
  #ifdef MARINE_SKY
    vec2 layer=.197*r.xz/sqrt(h*h+.018)-windTravel*.00043;
    vec2 mass=texture2D(skyPlate,layer,1.4).rg;
    sky=mix(sky,cloud*(1.-.58*mass.g),smoothstep(.608,.848,mass.r+cover*.355)*smoothstep(.0,.18,h)*.72);
  #endif
  float reflected=(.12+.81*fresnel)*(1.-.69*aerial);
  vec3 c=mix(depth,sky,reflected);
  // A filtered microfacet lobe, with a wider glow at low sun. When the
  // footprint grows beyond the short waves, spread their specular energy.
  vec3 halfway=normalize(v+dir+vec3(0.,.0001,0.));
  float nh=clamp(dot(n,halfway),0.,1.);
  float width=.044+.043*roughSea+.035*rain+.065*smoothstep(.04,.42,radius);
  float a2=width*width;
  float d=1.-nh*nh*(1.-a2);
  float spec=.0075*a2/(d*d);
  float halo=max(0.,dot(r,dir));
  c+=sun*light*(spec+.26*pow(halo,42.))*(1.-.48*dark);

  vec3 froth=mix(vec3(.85,1.,1.06),vec3(.095,.19,.32),dark)*(1.-.42*cover);
  if(edge<8.){
    c*=.49+.51*smoothstep(0.,8.,edge);
    float front=.5+.5*sin(edge*5.2+elapsed*1.89+primary.b*3.4+crossing.b);
    float wash=1.-smoothstep(.08,1.28+1.22*roughSea+.45*front,edge);
    float lace=smoothstep(.29,.84,crest+.36*front+.32/(1.+edge));
    c=mix(c,froth,wash*(.06+.72*lace));
  }

  #ifdef CUTTER_COUNT
    for(int i=0;i<CUTTER_COUNT;i++){
      vec4 rig=cutters[i];
      vec2 delta=pos-rig.xy;
      if(dot(delta,delta)<196.){
        vec2 side=vec2(rig.w,-rig.z);
        vec2 local=vec2(dot(delta,side),dot(delta,rig.zw));
        float hull=length(local*vec2(1.25,.36));
        c*=.38+.62*smoothstep(.73,1.84,hull);
        float lap=1.-smoothstep(.02,.29,abs(hull-1.+crest*.32));
        c=mix(c,froth,.39*lap*smoothstep(-.08,.45,crest));
        #ifndef SMALL_TIDE
          // Intersect the reflected ray with the vertical sail plane.
          // Roll off at grazing angles where a thin sail turns edge-on.
          float den=dot(r.xz,side);
          float t=-local.x*sign(den)/max(.08,abs(den));
          float y=t*r.y*length(rig.zw);
          float j=abs(local.y+t*dot(r.xz,rig.zw)-.26);
          float sail=1.-smoothstep(-.23,.23,j+.52*(y-1.)-2.78);
          sail*=smoothstep(.03,.26,abs(den))*smoothstep(.52,1.2,y)*(1.-smoothstep(6.,6.6,y))*step(.0,t);
          c=mix(c,froth*vec3(1.,.86,.69),sail*(.23+.44*fresnel)*(1.-smoothstep(121.,196.,dot(delta,delta))));
        #endif
      }
    }
  #endif
  #ifdef SHUTTLE
    vec2 delta=pos-shuttle[3].xz;
    if(dot(delta,delta)<36.){
      vec2 heading=normalize(shuttle[2].xz);
      vec2 p=vec2(abs(dot(delta,vec2(heading.y,-heading.x))),dot(delta,heading));
      c*=.44+.56*smoothstep(.5,1.2,length(p*vec2(.61,.26)));
      // Waterline spray from the forward foil and both aft struts.
      float bow=2.07-p.y;
      float splash=1.-smoothstep(.015,.28,abs(p.x-.31*bow+.12*crossing.b));
      splash*=smoothstep(-.12,.11,bow)*(1.-smoothstep(.11,3.3,bow));
      float aft=1.-smoothstep(.09,.44,length(p-vec2(1.055,-2.51)));
      c=mix(c,froth,(.58+.38*crest)*max(splash,aft));
    }
  #endif
  #ifdef LIGHT_COUNT
    vec2 jitter=normalXZ*4.3;
    float flicker=.28+1.12*smoothstep(-.26,.3,crest);
    for(int i=0;i<LIGHT_COUNT;i++){
      vec3 lamp=quayLight[i];
      vec2 offset=pos-lamp.xz;
      float r2=dot(offset,offset);
      if(r2<4761.){
        float beam=ribbon(lamp,jitter,i<4 ? 2.83 : 1.24);
        c+=vec3(1.,.48,.145)*beam*lit*flicker*(1.-smoothstep(2304.,4761.,r2));
      }
    }
  #endif
  float air=(.028*mist+.008*rain)*range*mix(1.,.073,aerial);
  c=mix(c,mistTint,1.-exp(-air*air));
  gl_FragColor=vec4(mix(c,mix(horizon,mistTint,mist),smoothstep(90.,397.,range)*(1.-.965*aerial)),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const wake = /* glsl */ `
varying vec2 coord;
uniform float age,dark,cover,roughSea;
uniform sampler2D swellMap;

void main(){
  // Arc length along the existing bowed ribbon. Bubbles left in the
  // water travel down the UV strip at the same speed the shuttle advances.
  float t=coord.y;
  float distanceAft=t*12.9;
  float across=(coord.x*2.-1.)*(1.63+2.34*t);
  vec2 sampleAt=vec2(across,distanceAft-age*3.74);
  vec3 chop=texture2D(swellMap,sampleAt/4.81).rgb*2.-1.;
  vec3 spray=texture2D(swellMap,(sampleAt.yx+vec2(.04*age,.16*chop.r))/1.88).rgb*2.-1.;
  float x=abs(across);
  float wakeEdge=1.055+distanceAft*.158+chop.r*.16;
  float ridge=(x-wakeEdge)/(.117+.26*t+.066*roughSea);
  float folds=.5+.5*cos(distanceAft*5.-age*9.9-x*x*1.22+chop.b*2.3);
  float seam=exp(-ridge*ridge);
  float trough=1.-smoothstep(.2,wakeEdge,x);
  float patches=smoothstep(-.44,.38,.64*chop.b+.56*spray.b);
  float foam=(seam*(.66+.34*folds)+trough*(.08+.30*folds))*(.16+.84*patches);
  float fade=smoothstep(.0,.026,t)*(1.-smoothstep(.16,1.,t))*(1.-smoothstep(.88,1.,abs(coord.x*2.-1.)));
  vec3 color=mix(vec3(.92,1.15,1.19),vec3(.17,.32,.47),dark)*(1.-.34*cover);
  gl_FragColor=vec4(color,foam*fade);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// Reversible material swap. Use the original clock, weather, tide,
// displacement, boat transform and curved wake. No animation loop, second
// scene render, extra draw calls or changes to cached source materials.
export function finishWater(water, coast, small, maps, foil, atmosphere) {
  const sea = water.sea;
  const original = sea.material;
  const map = maps[0].clone();
  map.name = "Bay directional slope and crest";
  map.wrapS = map.wrapT = RepeatWrapping;
  map.flipY = false;
  map.colorSpace = NoColorSpace;
  map.minFilter = LinearMipmapLinearFilter;
  map.magFilter = LinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = small ? 1 : 2;
  map.needsUpdate = true;

  const cutters = measureCutters(coast);
  const lights = water.u.quayLight?.value.length;
  const wakeMesh = foil?.group.getObjectByName("Foil wake");
  const boat = foil?.group.children.find((child) => child !== wakeMesh);
  const swellMap = { value: map };
  const material = new ShaderMaterial({
    name: "Bay spectral surface",
    uniforms: {
      ...water.u,
      skyPlate: atmosphere,
      swellMap,
      cutters: { value: cutters },
      shuttle: { value: boat?.matrixWorld },
    },
    defines: {
      ...(small && { SMALL_TIDE: 1 }),
      ...(!small && atmosphere && { MARINE_SKY: 1 }),
      ...(cutters.length && { CUTTER_COUNT: cutters.length }),
      ...(lights && { LIGHT_COUNT: lights }),
      ...(boat && { SHUTTLE: 1 }),
    },
    vertexShader: original.vertexShader,
    fragmentShader: surface,
  });
  sea.material = material;

  const originalWake = wakeMesh?.material;
  let churn;
  if (originalWake) {
    churn = new ShaderMaterial({
      name: "Bay foil churn",
      uniforms: {
        ...originalWake.uniforms,
        swellMap,
        cover: water.u.cover,
        roughSea: water.u.roughSea,
      },
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      vertexShader: originalWake.vertexShader,
      fragmentShader: wake,
    });
    churn.forceSinglePass = true;
    wakeMesh.material = churn;
  }
  let active = true;
  return () => {
    if (!active) return;
    active = false;
    if (sea.material === material) sea.material = original;
    material.dispose();
    if (churn) {
      if (wakeMesh.material === churn) wakeMesh.material = originalWake;
      churn.dispose();
    }
    map.dispose();
  };
}
