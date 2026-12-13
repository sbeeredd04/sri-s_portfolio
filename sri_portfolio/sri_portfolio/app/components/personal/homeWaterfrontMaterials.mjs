import { Color, Vector3, MirroredRepeatWrapping, TextureLoader } from "three";
import { useEffect, useRef } from "react";
import { homeSite } from "../../lib/home-site.mjs";

const sidingPaint = { 2: "77533f", 3: "2e3f5c", 4: "46505d", 5: "345b52", 6: "2e3f5c", 7: "5c403f" };
const applied = new WeakSet();
const swatch = (hex) => {
  const c = new Color("#" + hex);
  return `vec3(${[c.r, c.g, c.b].map((n) => n.toFixed(6)).join(",")})`;
};

const metreFunctions = `
varying vec3 vWharfLocal;
float wharfHash(vec2 v) {
  vec3 p=fract(vec3(v.xyx)*vec3(.1031,.1030,.0973));
  p+=dot(p,p.yzx+33.33);
  return fract((p.x+p.y)*p.z);
}
float wharfNoise(vec2 uv) {
  vec2 id=floor(uv),f=fract(uv);
  f=f*f*(3.-2.*f);
  return mix(mix(wharfHash(id),wharfHash(id+vec2(1.,0.)),f.x),
             mix(wharfHash(id+vec2(0.,1.)),wharfHash(id+1.),f.x),f.y);
}
float wharfBand(float x,float start,float end,float falloff) {
  return smoothstep(start-falloff,start,x)*(1.-smoothstep(end,end+falloff,x));
}
`;

// Hold stable shader uniforms while the print window is open. Selecting the
// window is the only event that starts a request; camera motion does no work.
export function usePhotoSillFinish(selected, invalidate) {
  const finish = useRef(null);
  if (!finish.current) finish.current = { tile: { value: null }, ready: { value: 0 } };
  useEffect(() => {
    if (!selected) return;
    const uniforms = finish.current;
    let active = true;
    const tile = new TextureLoader().load("/materials/home-photo-sill.webp", (loaded) => {
      if (!active) return;
      loaded.wrapS = loaded.wrapT = MirroredRepeatWrapping;
      // Treat the image as a scalar grain map. Vertex pigment supplies albedo.
      uniforms.tile.value = loaded;
      uniforms.ready.value = 1;
      invalidate();
    });
    return () => {
      active = false;
      uniforms.ready.value = 0;
      uniforms.tile.value = null;
      tile.dispose();
      invalidate();
    };
  }, [selected, invalidate]);
  return finish.current;
}

function sillShader(shader, finish) {
  shader.uniforms.uPhotoSillTile = finish.tile;
  shader.uniforms.uPhotoSillReady = finish.ready;
  shader.vertexShader = "varying float vPhotoSill;\n" + shader.vertexShader.replace(
    "#include <color_vertex>", `
      #include <color_vertex>
      vPhotoSill=1.-smoothstep(.004,.009,distance(color.rgb,${swatch("8b6c50")}));
    `);
  shader.fragmentShader = "varying float vPhotoSill; uniform sampler2D uPhotoSillTile; uniform float uPhotoSillReady;\n" +
    shader.fragmentShader.replace("#include <color_fragment>", `
      #include <color_fragment>
      float sillMask = vPhotoSill * uPhotoSillReady
        * wharfBand(vWharfLocal.z,8.32,8.49,.008) * wharfBand(vWharfLocal.y,1.20,1.53,.008);
      if (sillMask>.001) {
        // Grain runs along the beam on its vertical face and over its upper return.
        vec2 sillUv=vec2(vWharfLocal.x, vWharfLocal.y+vWharfLocal.z)/.35;
        vec3 scan=texture2D(uPhotoSillTile,sillUv).rgb;
        float fibre=dot(scan,vec3(.299,.587,.114));
        diffuseColor.rgb*=1.+sillMask*clamp((fibre-.4808)*1.55,-.24,.29);
      }
    `);
}

function shellShader(shader, index) {
  const paint = swatch(sidingPaint[index]);
  const metals = [
    "b27b5e",
    "8a644f",
    "98725c",
    "60564d",
    "65747a",
    "46505d",
    "536360",
  ].map(swatch);
  const timberDistance = `distance(color.rgb,${swatch("bb926d")})`;
  const doorTimber = index === 7 ? `min(${timberDistance},distance(color.rgb,${swatch("a97852")}))` : timberDistance;
  shader.vertexShader =
    "varying vec4 vWharfFinish;\n" +
    shader.vertexShader.replace(
      "#include <color_vertex>",
      `
    #include <color_vertex>
    float stone=min(distance(color.rgb,${swatch("cbc9bd")}),distance(color.rgb,${swatch("a5aba3")}));
    vWharfFinish = vec4(
      1.-smoothstep(.004,.014,min(distance(color.rgb,${paint}),distance(color.rgb,${paint}*.79))),
      0.,1.-smoothstep(.005,.013,stone),
      1.-smoothstep(.005,.013,${doorTimber}));
    ${metals.map((c) => `vWharfFinish.y=max(vWharfFinish.y,1.-smoothstep(.004,.014,distance(color.rgb,${c})));`).join("\n")}
  `,
    );
  shader.fragmentShader =
    "varying vec4 vWharfFinish; uniform float uWharfWidth; uniform vec3 uWharfLamp; uniform float uWharfLit;\n" +
    shader.fragmentShader
      .replace(
        "#include <color_fragment>",
        `
    #include <color_fragment>
    vec3 hp=vWharfLocal;
    float pixels=max(length(dFdx(hp)),length(dFdy(hp)));
    float wharfNear=1.-smoothstep(55.,99.,length(vViewPosition));
    float wharfMetal=0.,wharfBoard=0.,softLamp=0.,windowBounce=0.;
    if(wharfNear>.001) {
      float bx=uWharfWidth*${index % 2 ? "-.13" : ".13"}, doorX=uWharfWidth*${index % 2 ? ".32" : "-.32"};
      float facade=1.-smoothstep(.012,.031,abs(hp.z-5.982));
      float side=1.-smoothstep(.012,.031,abs(abs(hp.x)-(uWharfWidth*.5-.018)));
      float isWall=max(facade,side)*wharfBand(hp.y,1.02,9.,.012);
      float door=wharfBand(hp.x,doorX-.50,doorX+.50,.01)*wharfBand(hp.y,1.02,2.85,.014)
          *wharfBand(hp.z,5.72,5.86,.025);
      float apron=wharfBand(hp.y,.65,1.46,.012)*wharfBand(hp.z,6.04,6.83,.025);
      wharfBoard=vWharfFinish.x*max(isWall,max(door,apron))*wharfNear;
      if(wharfBoard>.001) {
        // The authored siding begins at 1.02m and its 28cm lap has a
        // 23mm fall. Follow the real lip instead of drawing an unrelated grid.
        float run=mix(hp.x,hp.z,side*(1.-facade));
        vec2 timber=mix(vec2(run,hp.y),vec2(hp.y,hp.x),door);
        float course=floor((hp.y-1.02+.001)/.28);
        float lp=fract((hp.y-1.02+.001)/.28)*.28;
        float fade=1.-smoothstep(.002,.014,pixels);
        float fibre=wharfNoise(vec2(timber.x*.87,timber.y*65.+course*1.7));
        float oldPaint=wharfNoise(vec2(timber.x*.85+course*1.67,course*.53));
        float capillary=(1.-smoothstep(.012,.044,lp))*(1.-door)*isWall;
        float drip=smoothstep(.54,.80,wharfNoise(vec2(run*12.,course*.30)))*capillary;
        float chalk=smoothstep(.39,.82,oldPaint)*(.53+.47*fibre);
        vec3 coat=diffuseColor.rgb*(1.16+.18*oldPaint+.20*(fibre-.5)*fade);
        coat=mix(coat,coat*1.32+vec3(.012,.014,.013),chalk*.63);
        coat*=1.-.22*capillary*(1.-smoothstep(.012,.060,pixels))-.12*drip*fade;
        diffuseColor.rgb=mix(diffuseColor.rgb,coat,wharfBoard);
      }
      // Fine shell aggregate runs through the pale cast stone and its cut
      // edges. Grain follows the harbour-facing timber soffits in metres.
      if(vWharfFinish.z>.01) {
        vec2 faceUv=vec2(hp.x+.73*hp.z,hp.y+.55*hp.z);
        float aggregate=(wharfNoise(faceUv*4.2)-.5)*.078;
        float pore=(wharfNoise(faceUv*73.)-.5)*.085*(1.-smoothstep(.004,.017,pixels));
        diffuseColor.rgb*=1.+(aggregate+pore)*vWharfFinish.z*wharfNear;
      }
      ${index === 7 ? `
      if(vWharfFinish.w>.01 && hp.z>5.64 && hp.z<6.03 && hp.y>3.68) {
        // Vertical fibre follows the oak pocket jambs and sliding stiles.
        float growth=wharfNoise(vec2((hp.x+.29*hp.z)*24.,hp.y*.82));
        diffuseColor.rgb*=1.+(growth-.5)*.19*vWharfFinish.w*wharfNear*(1.-smoothstep(.008,.050,pixels));
      }
      ` : ""}
      if(vWharfFinish.w>.01 && hp.z>${index === 7 ? "6.03" : "6."} && hp.y>3.25) {
        float board=floor(hp.z/.145);
        float grain=wharfNoise(vec2(hp.x*.79, hp.z*51.+board*1.21));
        float cut=(wharfNoise(vec2(board*.91,2.1))-.5)*.086*(1.-smoothstep(.035,.14,pixels));
        float fibres=(grain-.5)*.19*(1.-smoothstep(.004,.022,pixels));
        diffuseColor.rgb*=1.+(cut+fibres)*vWharfFinish.w*wharfNear;
      }
      wharfMetal=vWharfFinish.y*(1.-wharfBoard)*wharfNear;
      if(wharfMetal>.001) {
        float rolled=wharfNoise(vec2(hp.x*6.+hp.z*3.4,hp.y*52.));
        float wear=0.;
        ${
          index === 5
            ? `
        // The workshop copper roof has five folded seams and a 7.40m
        // front drip. Patina gathers immediately beside those raised ribs.
        float hood=wharfBand(hp.z,6.026,7.40,.03)*wharfBand(hp.y,3.19,3.69,.024)*wharfBand(hp.x,bx-1.83,bx+1.83,.02);
        float seam=abs(fract((hp.x-bx)/.575+.5)-.5)*.575;
        wear=hood*max(1.-smoothstep(.014,.075,seam),smoothstep(7.29,7.39,hp.z));
        `
            : ""
        }
        vec3 metal=diffuseColor.rgb*(1.12+.16*(rolled-.5)*(1.-smoothstep(.004,.021,pixels)));
        metal=mix(metal,vec3(.145,.177,.138),wear*.38);
        diffuseColor.rgb=mix(diffuseColor.rgb,metal,wharfMetal);
      }
      ${
        [4, 5, 6, 7].includes(index)
          ? `
      // Actual work surface, shade and room partition receive the task light.
      // Glass, the sill and the neighbouring flats have no emissive wash.
      vec3 lampDelta=hp-uWharfLamp;
      float inside=wharfBand(hp.y,1.02,2.91,.025)*wharfBand(hp.z,${index === 5 ? "3.42,5.64" : "6.21,7.18"},.025);
      float cone=1.-smoothstep(.03,.98,length(lampDelta.xz*vec2(1.,.90))/(.23+.56*max(0.,-lampDelta.y)));
      softLamp=inside*(1.-smoothstep(-.01,.095,lampDelta.y))*cone/(1.+dot(lampDelta,lampDelta))*(.58+.64*uWharfLit);
      windowBounce=inside*max(0.,1.-length((hp-uWharfLamp)*vec3(.47,.65,.43)))*.24;
      `
          : ""
      }
    }
  `,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        `
    #include <roughnessmap_fragment>
    roughnessFactor=mix(roughnessFactor,.53,wharfBoard*.59);
    roughnessFactor=mix(roughnessFactor,.40,wharfMetal*.76);
  `,
      )
      .replace(
        "#include <lights_fragment_begin>",
        `
    ${index === 7 ? `
    float studioFixture=max(wharfBand(hp.y,6.080,6.097,.003),wharfBand(hp.y,8.830,8.848,.003))
      *wharfBand(hp.x,-.90,1.64,.004)*wharfBand(hp.z,7.009,7.071,.003);
    totalEmissiveRadiance+=vec3(1.,.78,.52)*studioFixture*(.82+.45*uWharfLit);
    ` : ""}
    totalEmissiveRadiance+=diffuseColor.rgb*(vec3(1.,.76,.47)*windowBounce+vec3(1.,.59,.24)*softLamp)*wharfNear;
    #include <lights_fragment_begin>
  `,
      );
}

function glazingShader(shader, index) {
  // Treat only the physically inset occupied panes. The balcony and summit
  // glass, distant skyline and the clear centre of the shop glazing stay readable.
  shader.fragmentShader = shader.fragmentShader.replace(
    "#include <opaque_fragment>",
    `
    vec3 hp=vWharfLocal;
    float groundPane=wharfBand(hp.y,1.48,3.29,.045)*wharfBand(hp.z,5.97,8.52,.02);
    float upperPane=wharfBand(hp.z,${index === 7 ? "5.69,5.79" : "5.85,6.02"},.025)*wharfBand(hp.y,3.76,8.83,.045);
    float nearby=1.-smoothstep(44.,87.,length(vViewPosition));
    ${index === 7 ? `
    // A clear balustrade lets its planting and occupied rooms show through.
    float balustrade=wharfBand(hp.z,8.13,8.17,.008)*
      max(wharfBand(hp.y,3.76,4.72,.015),wharfBand(hp.y,6.42,7.38,.015));
    diffuseColor.a*=1.-.46*balustrade*nearby;
    ` : ""}
    float wharfPane=max(groundPane,upperPane)*nearby;
    if(wharfPane>.001) {
      float base=groundPane>.5?${index === 5 ? "1.52" : "1.02"}:3.80+2.66*floor(max(0.,hp.y-3.80)/2.66);
      float deposit=(1.-smoothstep(.012,.085,abs(hp.y-base)))*(.5+.5*wharfNoise(hp.xz*21.));
      float grazing=pow(1.-clamp(abs(dot(normalize(vViewPosition),normal)),0.,1.),3.);
      float returnLight=(.012+.06*grazing)*wharfPane;
      outgoingLight=mix(outgoingLight,vec3(.22,.32,.32),returnLight);
      diffuseColor.a+=wharfPane*(.024*grazing+.030*deposit);
    }
    #include <opaque_fragment>
  `,
  );
}

export function dressHomeWaterfront(mesh, night = false, photoSill = null) {
  const found = /^Rowhouse_0([2-7])_(Shell|Glazing)$/.exec(mesh.name);
  if (!found || !mesh.isMesh || !Number.isFinite(mesh.parent?.userData.width))
    return;
  const index = Number(found[1]),
    shell = found[2] === "Shell";
  mesh.updateMatrix();
  for (const material of [mesh.material].flat()) {
    if (applied.has(material)) continue;
    applied.add(material);
    const previous = material.onBeforeCompile,
      key = material.customProgramCacheKey();
    material.onBeforeCompile = (shader, renderer) => {
      previous.call(material, shader, renderer);
      shader.uniforms.uWharfLocal = { value: mesh.matrix };
      shader.uniforms.uWharfWidth = { value: mesh.parent.userData.width };
      shader.uniforms.uWharfLit = { value: night ? 1 : 0 };
      const anchor = homeSite.anchors[`Home_Annex_0${index}_Worklight`];
      const lamp = anchor
        ? new Vector3(...anchor).sub(mesh.parent.position)
        : new Vector3(-mesh.parent.userData.width * 0.13 + 0.69, 2.56, 4.92);
      shader.uniforms.uWharfLamp = { value: lamp };
      shader.vertexShader =
        "uniform mat4 uWharfLocal; varying vec3 vWharfLocal;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nvWharfLocal=(uWharfLocal*vec4(transformed,1.)).xyz;",
        );
      shader.fragmentShader = metreFunctions + shader.fragmentShader;
      if (shell) {
        shellShader(shader, index);
        if (index === 4 && photoSill) sillShader(shader, photoSill);
      }
      else glazingShader(shader, index);
    };
    material.customProgramCacheKey = () =>
      key + "-waterfront-finish-" + index + "-" + found[2] + (index === 4 && shell && photoSill ? "-photo-sill" : "");
    material.needsUpdate = true;
  }
}
