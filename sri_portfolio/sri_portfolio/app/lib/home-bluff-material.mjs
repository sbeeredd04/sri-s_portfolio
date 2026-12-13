// In authored Home metres, so a bed continues from exposed ground up the
// modeled scarp. Filter the fine shale partings as the passenger moves away.
export const bluffSurfaceShader = `
float bluffHash(vec2 p) {
  vec3 v=fract(p.xyx*vec3(.1031,.1099,.0973));
  v+=dot(v,v.yzx+33.33);
  return fract((v.x+v.y)*v.z);
}
float bluffStone(vec2 p) {
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(bluffHash(i),bluffHash(i+vec2(1.,0.)),f.x),
             mix(bluffHash(i+vec2(0.,1.)),bluffHash(i+1.),f.x),f.y);
}
float chertExposure(vec2 p, vec2 center, vec2 direction, vec2 extent, float edge) {
  vec2 d=p-center;
  vec2 uv=vec2(dot(d,direction),dot(d,vec2(-direction.y,direction.x)))/extent;
  return 1.-smoothstep(.78,1.03,length(uv)+edge);
}
vec3 homeBluffFinish(vec3 base, vec3 p) {
  float east=smoothstep(24.,48.,p.x)*(1.-smoothstep(28.,43.,p.z))*smoothstep(-61.,-47.,p.z);
  float west=smoothstep(29.,47.,-p.x)*(1.-smoothstep(5.,18.,p.z))*smoothstep(-56.,-46.,p.z);
  float roadCut=(1.-smoothstep(.62,1.0,length((p.xz-vec2(-25.,-12.))/vec2(12.,8.))))*smoothstep(6.8,10.8,p.y);
  float shore=max(roadCut,max(east,west))*smoothstep(.80,2.55,p.y);
  if(shore<.001) return base;

  // Wind-exposed fescue breaks into bleached blades, lee-side mats and
  // longer bare seams. All variation follows the strike instead of a tile.
  float warp=sin(.47*p.z+.29*p.x)+.51*sin(.83*p.x-.29*p.z)+.23*sin(2.1*p.z+1.31*p.x);
  float ribbons=sin(.76*p.x-.21*p.z+warp*1.08);
  float pockets=sin(.41*p.z+.34*p.x+sin(.49*p.x))*.55+.45*sin(.63*p.z-.35*p.x);
  float straw=smoothstep(.01,.83,ribbons*.49+pockets*.51);
  float sage=smoothstep(.15,.88,-pockets*.57-ribbons*.43);
  vec3 turf=mix(base,vec3(.426,.336,.194),straw*.65);
  turf=mix(turf,vec3(.202,.263,.213),sage*.72);

  vec2 rockUV=vec2(.84*p.x-.54*p.z+.37*p.y,.54*p.x+.84*p.z-.61*p.y);
  float grains=bluffStone(rockUV*3.6);
  float fine=(bluffStone(rockUV*12.)-.5)*(1.-smoothstep(.025,.12,max(fwidth(rockUV.x),fwidth(rockUV.y))));
  float breaks=bluffStone(rockUV*.83);
  float edge=(.18*warp+.10*sin(1.6*p.z+.2*p.x)+.37*(breaks-.5));
  float scar;
  if(p.x<0.) {
    scar=max(chertExposure(p.xz,vec2(-44.8,-21.9),vec2(.862,.507),vec2(10.,3.35),edge),
         max(chertExposure(p.xz,vec2(-53.5,-29.5),vec2(.536,.844),vec2(9.1,2.9),edge),
             chertExposure(p.xz,vec2(-48.8,-17.4),vec2(.958,.287),vec2(8.8,2.2),edge)));
  } else {
    scar=max(chertExposure(p.xz,vec2(58.7,13.3),vec2(.290,.957),vec2(16.8,4.0),edge),
         max(chertExposure(p.xz,vec2(54.5,-29.2),vec2(.522,.853),vec2(19.,3.9),edge),
             chertExposure(p.xz,vec2(43.0,-7.2),vec2(.81,.586),vec2(9.,2.7),edge)));
  }
  scar=max(scar,chertExposure(p.xz,vec2(-24.7,-10.1),vec2(.937,.35),vec2(8.9,2.65),edge)*roadCut);
  // Warm jasper and a paler weathered cap, separated by darker shale bedding.
  float existingRock=smoothstep(.052,.115,base.r-base.g);
  float phase=p.y*1.75+p.z*.20+p.x*.16+1.25*sin(.23*p.z-.07*p.x)+.58*sin(.57*p.x+.18*p.z)+.16*warp+.31*breaks+.14*grains;
  float aa=fwidth(phase);
  float joint=(1.-smoothstep(.018,.075+aa,abs(fract(phase+.03)-.5)))*(1.-smoothstep(.24,.75,aa));
  float chip=bluffHash(vec2(floor(phase+.47),4.7));
  float flint=clamp(.17+.42*chip+.24*breaks+.30*grains+.28*fine,0.,1.);
  vec3 mineral=mix(vec3(.181,.094,.099),vec3(.439,.260,.178),flint);
  mineral*=.83+.35*grains+.30*fine;
  mineral=mix(mineral,vec3(.089,.072,.078),joint*.80);
  mineral=mix(mineral,vec3(.36,.319,.244),smoothstep(.61,.9,pockets+warp*.09)*.54);
  float outcrop=max(.94*scar,existingRock*.91);
  turf*=.94+.12*grains+.16*fine;
  return mix(base,mix(turf,mineral,outcrop),shore);
}
`;
