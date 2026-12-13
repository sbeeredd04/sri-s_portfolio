import { Box3, DataTexture, NearestFilter, RGBAFormat, ShaderMaterial, Vector2 } from "three";

const columns = 33, rows = 9;
const pouch = ["0011100","0100010","1111111","1000001","1000001","1000001","0111110"];
const window = ["0011100","0100010","1111111","1000001","1011101","1011101","1111111"];

// One address belongs to each physical diode. Two icons name the ends and a
// stepped series of contacts follows the bag as it moves along its actual wire.
export function dispatchDiagram() {
  const cells = new Uint8Array(columns*rows*4);
  function set(x,y,kind) {
    const offset = ((rows-y-1)*columns+x)*4;
    cells.set([kind, Math.round(Math.min(1,Math.max(0,(x-6)/20))*255), 0, 255],offset);
  }
  function icon(lines, start, kind) {
    lines.forEach((row,y) => [...row].forEach((ink,x) => { if(ink==="1")set(start+x,y+1,kind); }));
  }
  icon(pouch,0,60);
  icon(window,26,240);
  const contacts=[5,5,5,5,4,3,3,3,3,3,3,3,3,4,5,5,5,5,5];
  contacts.forEach((y,i)=>set(i+7,y,145));
  return cells;
}

export function makeDispatchSignal(screen) {
  const bounds = new Box3().setFromObject(screen,true);
  const lower = new Vector2(bounds.min.x,bounds.min.y);
  const size = new Vector2(bounds.max.x,bounds.max.y).sub(lower);
  const diagram = new DataTexture(dispatchDiagram(),columns,rows,RGBAFormat);
  diagram.minFilter = diagram.magFilter = NearestFilter;
  diagram.needsUpdate = true;
  const material = new ShaderMaterial({
    name:"Ferry optical route matrix",
    uniforms:{diagram:{value:diagram}, progress:{value:0}, dusk:{value:0}, caseFrame:{value:screen.matrixWorld.clone()}, lower:{value:lower}, span:{value:size}},
    vertexShader:`
      varying vec2 address;
      uniform mat4 caseFrame;
      uniform vec2 lower,span;
      void main() {
        address=((caseFrame*vec4(position,1.)).xy-lower)/span;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform sampler2D diagram;
      uniform float progress,dusk;
      varying vec2 address;
      void main() {
        vec2 grid=address*vec2(33.,9.);
        vec2 closeUp=fract(grid)-.5;
        vec2 footprint=fwidth(grid);
        float pixel=max(footprint.x,footprint.y);
        float edge=.055+min(.25,pixel*.43);
        float lamp=1.-smoothstep(.383-edge,.383+edge,max(abs(closeUp.x),abs(closeUp.y)));
        lamp=mix(lamp,.64,smoothstep(.55,1.35,pixel));
        vec4 diode=texture2D(diagram,address);
        float route=step(.40,diode.r)*(1.-step(.80,diode.r));
        float source=step(.05,diode.r)*(1.-step(.40,diode.r));
        float destination=step(.80,diode.r);
        float nearBag=1.-smoothstep(.035,.155,abs(diode.g-progress));
        vec3 turquoise=vec3(.12,.87,1.10);
        vec3 gold=vec3(1.40,.53,.095);
        vec3 violet=vec3(.31,.38,.86);
        vec3 base=vec3(.007,.018,.041);
        vec3 light=source*mix(violet,gold,1.-smoothstep(.01,.10,progress))
                  +destination*mix(turquoise*.68,gold,smoothstep(.90,.99,progress))
                  +route*mix(turquoise*.82,gold,nearBag);
        gl_FragColor=vec4(base+lamp*(vec3(.009,.020,.035)+light*mix(.98,1.22,dusk)),1.);
        #include <colorspace_fragment>
      }`,
  });
  return { material, diagram };
}

