import {BoxGeometry,Color,Float32BufferAttribute,MeshStandardMaterial} from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import landing from "./calibration-landing.json" with {type:"json"};
import {hallBridge as bridge,hallDeck as deck} from "./calibration-hall.mjs";

// Keep surface joints, coping, rubbing strakes and rails in one static batch.
export function quayGeometry(){
  const parts=[];
  function block(x,y,z,w,h,d,color,mineral=false,angle=0){
    const g=new BoxGeometry(w,h,d);
    if(angle)g.rotateZ(angle);
    g.translate(x,y,z);
    const tint=new Color(color), colors=[];
    for(let i=0;i<g.attributes.position.count;i++) colors.push(tint.r,tint.g,tint.b);
    g.setAttribute("color",new Float32BufferAttribute(colors,3));
    g.setAttribute("mineral",new Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(Number(mineral)),1));
    parts.push(g);
  }
  const top=deck.top;
  const {head,north:lip,low,going,risers}=landing;
  const foot=head-going*risers, rise=(top-low)/risers;
  function slab(w,e,n,s,y0,y1,tone,mineral=true) {
    if(e-w>.019 && s-n>.019)block((w+e)/2,(y0+y1)/2,(n+s)/2,e-w,y1-y0,s-n,tone,mineral);
  }
  // The same notch cuts through the coping, paving and underlying concrete.
  // A visitor on the lower landing sees a real retained quay wall behind them.
  // Set the backing in from the finished quay face. Battered granite
  // and its cap close this actual recess, so the treads keep their full width.
  const inset=.066;
  function ashlar(w,e,face,bottom,cap,capHeight) {
    const stop=cap-capHeight;
    const courses=Math.ceil((stop-bottom)/.42);
    for(let row=0;row<courses;row++) {
      const lower=bottom+(stop-bottom)*row/courses,upper=bottom+(stop-bottom)*(row+1)/courses;
      const span=1.02+(row%3)*.14;
      for(let i=0,left=w-(row%2)*span*.48;left<e;i++,left+=span) {
        const a=Math.max(w,left)+.007,b=Math.min(e,left+span)-.007;
        if(b-a<.035)continue;
        const tone=["#a29b89","#a8a491","#aaa28f","#9c9a88","#b1aa99"][(i*3+row*2)%5];
        const front=face-.003-.003*((i*3+row)%4);
        slab(a,b,face-inset,front,lower+.006,upper-.006,tone,2);
      }
    }
    // A recessed shoulder beneath the projecting cap catches the lower highlight.
    for(let i=0,left=w;left<e;i++,left+=1.16) {
      const a=left+.006,b=Math.min(e,left+1.16)-.006;
      if(b-a<.035)continue;
      slab(a,b,face-inset,face-.022,stop+.004,cap,"#c2b9a5",2);
      slab(a,b,face-.022,face,stop+.016,cap-.017,"#b2ab98",2);
    }
  }
  slab(deck.west,deck.east,deck.north,lip-inset,-1.6,top,"#857f70");
  slab(head,deck.east,lip-inset,deck.south,-1.6,top,"#857f70");
  // The low landing abuts the stair cheek. Its upper granite cap meets
  // the paving above, while real open joints expose the grey backing.
  slab(deck.west,head,lip-inset,lip,-1.6,low,"#817b6d");
  ashlar(deck.west,head,lip,low,top,.145);
  slab(deck.west,head,lip,deck.south-inset,-1.6,low,"#817b6d");
  ashlar(deck.west,head,deck.south,-1.60,low,.12);
  slab(bridge.west,bridge.east,bridge.north,bridge.south,bridge.soffit,top,"#857f70");
  for(let row=0;row<19;row++){
    const north=deck.north+row*2, end=north+1.992;
    for(let left=deck.west-(row%2)*1.5;left<deck.east;left+=3){
      const a=Math.max(deck.west,left)+.009, b=Math.min(deck.east,left+3)-.009;
      const tone=["#ada391","#a19b89","#a99c87","#a49c89"][(row+Math.floor((left-deck.west+2)/3))%4];
      slab(a,b,north+.008,Math.min(lip,end),top-.0035,top+.0055,tone);
      slab(Math.max(a,head),b,Math.max(lip,north+.008),end,top-.0035,top+.0055,tone);
    }
  }
  for(let i=0;i<risers;i++){
    const west=foot+i*going, y=low+(i+1)*rise;
    slab(west,west+going,lip,deck.south,low,y,"#998e7d");
    // Individual stone noses project 18 mm beyond the riser below.
    slab(west-.018,west+.032,lip+.006,deck.south-.006,y-.036,y+.002,"#c1b59f",2);
    // A flush ochre aggregate insert marks the tread against the water glare.
    slab(west+.032,west+.080,lip+.006,deck.south-.006,y-.036,y+.002,"#b49a62",2);
    slab(west+.080,west+.115,lip+.006,deck.south-.006,y-.036,y+.002,"#c1b59f",2);
  }
  function edge(x,z,dx,dz,length,existingPost=false){
    const count=Math.ceil(length/2);
    for(let i=existingPost?1:0;i<=count;i++){
      const t=i*length/count;
      block(x+dx*t,top+.52,z+dz*t,.075,1.04,.075,"#4e5957");
    }
    for(const h of [.52,1.03])block(x+dx*length/2,top+h,z+dz*length/2,
      dx*length+.055,.055,dz*length+.055,"#69746d");
  }
  edge(deck.east-.20,deck.north+.20,0,1,deck.south-deck.north-.40);
  edge(deck.west+.20,deck.north+.20,1,0,deck.east-deck.west-.40);
  edge(head+.2,deck.south-.20,1,0,deck.east-head-.4);
  edge(deck.west+.2,lip-.14,1,0,head-deck.west-.42);
  edge(deck.west+.20,deck.north+.20,0,1,bridge.north-deck.north-.4);
  edge(deck.west+.20,bridge.south+.2,0,1,lip-bridge.south-.35);
  edge(bridge.northRailStart,bridge.north,1,0,deck.west-bridge.northRailStart);
  // The Blender promenade supplies the junction post at the south shore.
  edge(bridge.southRailStart,bridge.south,1,0,deck.west-bridge.southRailStart,true);
  for(let x=59;x<deck.east;x+=2){
    block(x,top-.18,deck.south,1.98,.36,.26,"#c1b39b",true);
    if((x-59)%4===0)block(x,.21,deck.south+.18,.25,2.32,.25,"#554b3e");
  }
  // A continuous public handrail follows the nosings to a level return.
  const railZ=deck.south-.24;
  for(const idx of [0,3,6,9]){
    const y=low+(idx+1)*rise;
    block(foot+(idx+.5)*going,y+.48,railZ,.052,.96,.052,"#45625e");
  }
  const x1=foot+.5*going,x2=head-.5*going;
  const span=x2-x1,lift=(risers-1)*rise;
  block((x1+x2)/2,low+rise+.96+lift/2,railZ,Math.hypot(span,lift),.062,.068,"#788982",false,Math.atan2(lift,span));
  block(x1-.17,low+rise+.96,railZ,.34,.062,.068,"#788982");
  block(x2+.20,top+.96,railZ,.40,.062,.068,"#788982");
  const geometry=mergeGeometries(parts);
  parts.forEach(part=>part.dispose());
  return geometry;
}

export function quayMaterial(){
  const material=new MeshStandardMaterial({vertexColors:true,roughness:.47});
  material.onBeforeCompile = shader => {
    const varyings = "varying vec3 quayPoint; varying vec3 quayNormal; varying float quayMineral;\n";
    shader.vertexShader = "attribute float mineral;\n" + varyings + shader.vertexShader.replace(
      "#include <begin_vertex>", `#include <begin_vertex>
      quayPoint = position; quayNormal = normal; quayMineral = mineral;`);
    shader.uniforms.quayGranite = {value:material.userData.granite || null};
    const stoneUniform = "#ifdef QUAY_GRANITE\nuniform sampler2D quayGranite;\n#endif\n";
    shader.fragmentShader = stoneUniform + varyings + shader.fragmentShader.replace("#include <roughnessmap_fragment>",
      `#include <roughnessmap_fragment>
      float stain = sin(quayPoint.x*1.4+sin(quayPoint.z*.78))*cos(quayPoint.z*.92+quayPoint.x*.35);
      if (quayMineral > .5) {
        bool wall = abs(quayNormal.y) < .5;
        float along = abs(quayNormal.z) > .5 ? quayPoint.x : quayPoint.z;
        vec2 metres = wall ? vec2(along,quayPoint.y) : quayPoint.xz;
        vec2 module = wall ? vec2(2.40,.82) : vec2(1.50,1.00);
        vec2 grid = metres / module;
        grid.x += .5*mod(floor(grid.y),2.);
        vec2 edge = (.5-abs(fract(grid)-.5))*module;
        vec2 pixel = max(fwidth(metres),vec2(.001));
        // Integrate a 12mm cast joint across its screen footprint.
        vec2 joint = (1.-smoothstep(vec2(.002),.006+pixel,edge)) * min(vec2(1.),.012/pixel);
        float seam = quayMineral>1.5 ? 0. : max(joint.x,joint.y);
        float mixInStone = fract(sin(dot(floor(grid),vec2(12.9898,4.1414)))*4375.5453);
        float grain = sin(metres.x*13.7+sin(metres.y*7.5))*cos(metres.y*17.1+metres.x*3.);
        grain *= 1.-smoothstep(.018,.11,max(pixel.x,pixel.y));
        float aggregate = 0.;
        #ifdef QUAY_GRANITE
        // One repeat is a 1.45 m slab. The same veins run across the tread
        // and its nosing. Filtering falls back to the slab pigment offshore.
        vec3 sampleStone = texture2D(quayGranite,metres/1.45).rgb;
        aggregate = dot(sampleStone,vec3(.28,.56,.16))-.54;
        diffuseColor.rgb *= clamp(1.+aggregate*1.4,.71,1.29);
        #endif
        // The tide gauge zero is the water datum. Brown-green growth
        // remains in the splash courses; only moisture climbs the dry stone.
        float marineFace=wall ? smoothstep(40.88,40.99,quayPoint.z) : 0.;
        float tideLevel=quayPoint.y+.056*sin(along*1.36)+.027*sin(along*3.78);
        float tide=marineFace*(1.-smoothstep(.24,.67,tideLevel));
        float algae=marineFace*(1.-smoothstep(.11,.39,tideLevel));
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.40,.52,.31),algae*(.74+.13*grain));
        float wetEdge=(1.-smoothstep(.62,1.75,quayPoint.y))*
          smoothstep(39.50,40.85,quayPoint.z)*(wall?0.:1.);
        float damp = max(tide,max(wetEdge*.85,smoothstep(-.18,.68,stain)*.62));
        diffuseColor.rgb *= (.90+.13*mixInStone+.045*grain)*(1.-.24*seam);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(.53,.62,.62), damp);
        roughnessFactor = clamp(mix(.77,.26,damp) + .10*seam + .18*aggregate,.22,.92);
      }`);
  };
  return material;
}
