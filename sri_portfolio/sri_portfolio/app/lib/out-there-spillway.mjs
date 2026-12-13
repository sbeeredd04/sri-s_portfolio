import {BufferGeometry, Float32BufferAttribute, Group, InstancedMesh, LOD, MathUtils, Matrix4, Mesh, Quaternion, Vector3} from "three";
import {outThereFrame, outThereNode} from "./out-there-p11.mjs";
import {outThereFall} from "./out-there-water.mjs";

const [lipX, lipY, lipZ] = outThereFall.lip;
const mouth = outThereFall.widths[0] / 2;
// Surveyed in island metres. The rear of the bed enters the existing granite
// at z=6.4. The underside turns back into the bluff below the eroded lip.
const start = 6.24, run = lipZ-start;
const waterY = t => lipY + .19*(1-t)**1.25;
const centerX = t => lipX + .28*(1-t)*Math.sin(t*2.5+.4);
const halfWidth = t => mouth*(.73+.27*t);
const edgeZ = u => Math.sin((u-.5)*Math.PI)*(.055*Math.sin(u*16)+.04*Math.cos(u*28));

// The GLB splits normals at every painted triangle. At the falls, the granite
// projection and ledge moisture need one continuous shading normal per point.
export function cliffShadingGeometry(original) {
  const geometry = original.clone();
  const position = geometry.getAttribute("position"), normal = geometry.getAttribute("normal");
  const sums = new Map(), vertexSums = [];
  for (let i = 0; i < position.count; i++) {
    const key = [position.getX(i),position.getY(i),position.getZ(i)].join(",");
    let sum = sums.get(key);
    if (!sum) {
      sum = new Vector3();
      sums.set(key,sum);
    }
    sum.x += normal.getX(i);
    sum.y += normal.getY(i);
    sum.z += normal.getZ(i);
    vertexSums.push(sum);
  }
  for (const sum of sums.values()) sum.normalize();
  const continuous = new Float32Array(position.count * 3);
  vertexSums.forEach((sum,i) => sum.toArray(continuous,3*i));
  geometry.setAttribute("normal",new Float32BufferAttribute(continuous,3));
  return geometry;
}

// The quantized pavilion has one vertex-color primitive for both carpentry
// and masonry. Give the ledge and its footings the adjoining cliff finish.
export function summitStoneGroups(mesh) {
  const geometry = mesh.geometry.clone();
  const positions = geometry.getAttribute("position");
  const { seaLevel, unitsPerMetre } = outThereFrame;
  const deck = seaLevel + outThereNode("DOOR")[1] * unitsPerMetre;
  const y = vertex => mesh.position.y + mesh.scale.y * positions.getY(vertex);
  const wood = [], stone = [];
  for (let i = 0; i < geometry.index.count; i += 3) {
    const a = geometry.index.getX(i), b = geometry.index.getX(i + 1), c = geometry.index.getX(i + 2);
    const ya = y(a), yb = y(b), yc = y(c);
    const below = Math.max(ya,yb,yc) <= deck + .004 * unitsPerMetre
      && Math.min(ya,yb,yc) < deck - .22 * unitsPerMetre;
    (below ? stone : wood).push(a,b,c);
  }
  geometry.setIndex(wood.concat(stone));
  geometry.clearGroups();
  geometry.addGroup(0,wood.length,0);
  geometry.addGroup(wood.length,stone.length,1);
  return geometry;
}

function surface(rows, columns, point) {
  const positions=[], colors=[], indices=[];
  for(let row=0;row<=rows;row++) for(let col=0;col<=columns;col++){
    const [x,y,z,color]=point(row,col/columns);
    const {unitsPerMetre:s,seaLevel}=outThereFrame;
    positions.push(x*s,y*s+seaLevel,z*s);
    colors.push(...color);
    if(row && col){
      const i=row*(columns+1)+col, a=i-columns-2;
      indices.push(a,i-1,a+1,a+1,i-1,i);
    }
  }
  const geometry=new BufferGeometry();
  geometry.setAttribute("position",new Float32BufferAttribute(positions,3));
  geometry.setAttribute("color",new Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function spillwayMeshes(stone, water) {
  const stations=12;
  const bed=surface(stations+4,32,(row,u)=>{
    const t=Math.min(row,stations)/stations, fold=Math.max(0,row-stations);
    const side=(u-.5)*2;
    const width=2.92+.49*Math.sin(t*2.7+1.1)+.21*side;
    const offset=side*width;
    const bank=MathUtils.smoothstep(Math.abs(offset)/halfWidth(t),.78,1.65);
    const seam=Math.sin(offset*6.3+t*.7)*Math.cos(offset*2.6-t*1.7);
    const worn=.13+.048*seam;
    const shoulder=bank*(.49+.23*Math.sin(t*4+side*4)+.12*seam);
    // Water polishes the centre. The irregular lateral shelves continue into the bluff.
    const z=start+run*t + (.08*Math.sin(offset*4.2)+.19*Math.sin(offset*2.4))*bank
      +edgeZ(MathUtils.clamp(.5+offset/(2*mouth),0,1))*t - .025*t
      - 1.42*t*MathUtils.smoothstep(Math.abs(side),.64,1)
      -[0,.025,.21,1.34,3.26][fold];
    const y=waterY(t)-worn+shoulder-[0,.19,.84,2.9,5.65][fold]*(1+.052*seam);
    return [centerX(t)+offset,y,z,[.35+.17*bank,.40+.22*bank,.36+.12*bank]];
  });
  const stream=surface(stations,24,(row,u)=>{
    const t=row/stations;
    return [centerX(t)+(u*2-1)*halfWidth(t),waterY(t),
      start+t*run+edgeZ(u)*t,[.58,.75,.67]];
  });
  const shelf=new Mesh(bed,stone), current=new Mesh(stream,water);
  shelf.name="Cascade granite sill"; shelf.userData.islandFeature="rock";
  shelf.castShadow=shelf.receiveShadow=true;
  current.name="falls_lip";current.userData.islandFeature=current.name;
  current.receiveShadow=true;current.renderOrder=1;
  return [shelf,current];
}

// The stream shoulders and the moist western bank use the same fern specimen.
// Every planting is surveyed against an exposed patch of the shipped surface.
export const cascadeFernBeds=[
  {root:[-2.10,16.966,7.10],scale:.86,yaw:1.17},
  {root:[-2.30,17.134,8.25],scale:.96,yaw:-1.19},
  {root:[1.4,16.846,7.85],scale:1.16,yaw:.46},
  {root:[-14.888,5.775,-2.088],scale:.84,yaw:1.95},
  {root:[-16.115,4.973,.819],scale:1.04,yaw:-.91},
  {root:[-15.289,4.295,4.072],scale:.74,yaw:.22},
];
export function cascadeBankFerns(fern){
  const patch=new LOD();
  patch.name="Waterfall sword fern pockets";
  patch.position.set(-.4,17,7.65);
  const planting=new InstancedMesh(fern.geometry,fern.material,cascadeFernBeds.length);
  planting.name="Cascade sword ferns";
  planting.castShadow=planting.receiveShadow=true;
  const matrix=new Matrix4(), up=new Vector3(0,1,0), position=new Vector3();
  // The four plate-36 rhizomes grow around this point in their Blender group.
  const rootFrame=new Matrix4().makeTranslation(.317,.045,-.9535).multiply(fern.matrix);
  cascadeFernBeds.forEach(({root,scale,yaw},i)=>{
    position.set(...root).sub(patch.position);position.y-=.025;
    matrix.compose(position,new Quaternion().setFromAxisAngle(up,yaw),new Vector3(scale,scale,scale));
    planting.setMatrixAt(i,matrix.multiply(rootFrame));
  });
  planting.computeBoundingSphere();
  patch.addLevel(planting,0);
  // The public western tread is 37 m from the spillway centre.
  patch.addLevel(new Group(),48,.12);
  return patch;
}

// Water-darkened granite beside the fall and moss catching light on humid ledges.
// The island frame follows the same transform as the water and its crest datum.
export function wetCliffPigment(material,inverse){
  const compile=material.onBeforeCompile, key=material.customProgramCacheKey();
  material.onBeforeCompile=(shader,renderer)=>{
    compile.call(material,shader,renderer);
    shader.uniforms.uCliffInverse=inverse;
    shader.fragmentShader="uniform mat4 uCliffInverse;\n"+shader.fragmentShader.replace("#include <roughnessmap_fragment>",`
      #include <roughnessmap_fragment>
      vec3 cliffLocal=(uCliffInverse*vec4(vTriPos,1.)).xyz/${outThereFrame.unitsPerMetre};
      vec3 cliffNormal=normalize(mat3(uCliffInverse)*vTriNormal);
      float lichenCover=.5+.19*sin(cliffLocal.x*.82+cliffLocal.z*.41)+.14*sin(cliffLocal.y*1.05-cliffLocal.x*.51)+.10*sin(dot(cliffLocal,vec3(2.3,.28,1.32)));
      float damp=(1.-smoothstep(1.32,3.95,abs(cliffLocal.x-(${lipX}))))*(1.-smoothstep(1.8,5.1,abs(cliffLocal.z-${lipZ})));
      // Preserve the photographed joints even on humid shelves. The plate's
      // olive lichen and pale grains break up the moss at the same scale as the rock.
      float grainLight=dot(diffuseColor.rgb,vec3(.29,.58,.13));
      float olive=(diffuseColor.g-diffuseColor.b)/max(.018,grainLight);
      float shelf=smoothstep(.05,.82,cliffNormal.y);
      float colony=smoothstep(.29,.91,lichenCover+.29*olive-.25*grainLight);
      float moss=colony*(.14+.86*shelf)*(1.-damp*.72);
      diffuseColor.rgb*=mix(vec3(1.),vec3(.76,1.20,.72),moss)*(1.-damp*.21);
      roughnessFactor=mix(roughnessFactor,.48,damp*.74);
    `);
  };
  material.customProgramCacheKey=()=>key+"-cascade-moss-v3";
}
