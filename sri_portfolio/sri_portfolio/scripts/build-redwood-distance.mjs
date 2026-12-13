// Preserve the authored grove's silhouettes and foliage cutouts on the island
// overview and globe. Flatten in district metres before simplifying the bark.
import {createHash} from "node:crypto";
import {readFile,writeFile} from "node:fs/promises";
import {NodeIO} from "@gltf-transform/core";
import {ALL_EXTENSIONS} from "@gltf-transform/extensions";
import {dedup,dequantize,flatten,join,mergeDocuments,meshopt,prune,textureCompress,unpartition,weld} from "@gltf-transform/functions";
import {MeshoptEncoder,MeshoptDecoder,MeshoptSimplifier} from "meshoptimizer";
import sharp from "sharp";
import {source as hollowSource} from "../app/lib/out-there-redwood-hollow-source.mjs";
import {source} from "../app/lib/out-there-canopy-source.mjs";
await Promise.all([MeshoptEncoder.ready,MeshoptDecoder.ready,MeshoptSimplifier.ready]);
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({"meshopt.encoder":MeshoptEncoder,"meshopt.decoder":MeshoptDecoder});
const modelBytes = url => readFile(new URL("../public" + url.split("?")[0], import.meta.url));
const [bytes, hollowBytes] = await Promise.all([modelBytes(source), modelBytes(hollowSource)]);
const [doc, hollow] = await Promise.all([io.readBinary(bytes), io.readBinary(hollowBytes)]);

// Source boughs are curved, cut-out ribbons. Global area simplification can
// erase entire crowns because each twig is a disconnected surface. Preserve
// the original four UV corners of every ribbon, including the tiny upper ones.
function distantBoughs(primitive) {
  const positions=primitive.getAttribute("POSITION"), uv=primitive.getAttribute("TEXCOORD_0");
  const indices=primitive.getIndices().getArray(), count=indices.length/3;
  const parents=Int32Array.from({length:count},(_,i)=>i);
  function root(i){
    while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}
    return i;
  }
  const keys=new Map(), edges=new Map(), p=[], tex=[];
  const ids=Array.from({length:positions.getCount()},(_,i)=>{
    const key=[...positions.getElement(i,p),...uv.getElement(i,tex)].map(n=>Math.round(n*1e5)).join(",");
    if(!keys.has(key))keys.set(key,keys.size);
    return keys.get(key);
  });
  for(let i=0;i<indices.length;i+=3){
    for(let k=0;k<3;k++){
      const a=ids[indices[i+k]],b=ids[indices[i+(k+1)%3]];
      const edge=Math.min(a,b)*ids.length+Math.max(a,b);
      const previous=edges.get(edge);
      if(previous===undefined)edges.set(edge,i/3);
      else parents[root(i/3)]=root(previous);
    }
  }
  const sheets=new Map();
  for(let i=0;i<indices.length;i+=3){
    const sheet=root(i/3);
    if(!sheets.has(sheet))sheets.set(sheet,[]);
    sheets.get(sheet).push(indices[i],indices[i+1],indices[i+2]);
  }
  const atlas=uv.getArray(), result=[];
  for(const sheet of sheets.values()){
    const vertices=[...new Set(sheet)];
    const us=vertices.map(i=>atlas[i*2]),vs=vertices.map(i=>atlas[i*2+1]);
    const left=Math.min(...us),right=Math.max(...us),top=Math.min(...vs),bottom=Math.max(...vs);
    const corners=[[left,top],[right,top],[right,bottom],[left,bottom]].map(([u,v])=>
      vertices.find(i=>Math.abs(atlas[i*2]-u)<1e-5 && Math.abs(atlas[i*2+1]-v)<1e-5));
    if(sheet.length<=6 || corners.some(i=>i===undefined) || new Set(corners).size<4){
      result.push(...sheet);
      continue;
    }
    const [a,b,c]=sheet;
    const winding=(atlas[b*2]-atlas[a*2])*(atlas[c*2+1]-atlas[a*2+1])-
      (atlas[c*2]-atlas[a*2])*(atlas[b*2+1]-atlas[a*2+1]);
    if(winding<0)corners.reverse();
    result.push(corners[0],corners[1],corners[2],corners[0],corners[2],corners[3]);
  }
  return Uint32Array.from(result);
}

async function reduceGrove(document, keep, ratio) {
  for (const node of document.getRoot().listNodes()) {
    if (node.getMesh() && !keep(node)) node.dispose();
  }
  await document.transform(prune(), dequantize(), flatten(), join(), weld());
  for (const material of document.getRoot().listMaterials()) {
    // At island distance the needle cutout covers only part of a mip texel.
    if (material.getAlphaMode() === "MASK") material.setAlphaCutoff(.15);
  }
  for (const mesh of document.getRoot().listMeshes()) for (const primitive of mesh.listPrimitives()) {
    const indices = primitive.getIndices();
    if(document===doc && primitive.getMaterial().getAlphaMode()==="MASK"){
      indices.setArray(distantBoughs(primitive));
      continue;
    }
    const positions = primitive.getAttribute("POSITION");
    const uv = primitive.getAttribute("TEXCOORD_0");
    const goal = Math.floor(indices.getCount() * ratio / 3) * 3;
    const [reduced] = MeshoptSimplifier.simplifyWithAttributes(Uint32Array.from(indices.getArray()),
      positions.getArray(), 3, uv.getArray(), 2, [.08, .08], null, goal, .46,
      ["Permissive", "Prune", "ErrorAbsolute"]);
    indices.setArray(reduced);
  }
}
// The walkable forest replaces grove 12 with the surveyed Hollow assembly.
// Use its actual boles and crown at precisely the same district coordinates.
await reduceGrove(doc, node => node.getExtras().trees !== "pine_grove_12", .17);
await reduceGrove(hollow, node => /^Hollow_(Redwood_BolesAndButtresses|HighCanopyFineNeedles)/.test(node.getName()), .13);
const copy = mergeDocuments(doc, hollow);
const extraScene = copy.get(hollow.getRoot().listScenes()[0]);
const scene = doc.getRoot().listScenes()[0];
for (const child of extraScene.listChildren()) scene.addChild(child);
extraScene.dispose();
await doc.transform(unpartition(),weld(),
  textureCompress({encoder:sharp,targetFormat:"webp",resize:[256,256],quality:83}),dedup(),prune(),
  meshopt({encoder:MeshoptEncoder,level:"high",quantizePosition:14,quantizeNormal:8,quantizeTexcoord:10}));
const data=await io.writeBinary(doc);
const faces=doc.getRoot().listMeshes().flatMap(m=>m.listPrimitives()).reduce((n,p)=>n+p.getIndices().getCount()/3,0);
console.log(faces,"triangles",data.length,"bytes");
if(data.length>800000 || faces>27500)throw Error("Distant redwood grove exceeded its shipping budget");
const hash=input=>createHash("sha256").update(input).digest("hex").slice(0,16);
const path="/models/islands/out-there-grove-distant.glb";
await writeFile(new URL("../public"+path,import.meta.url),data);
await writeFile(new URL("../app/lib/out-there-grove-distant.mjs",import.meta.url),
  `// Generated by scripts/build-redwood-distance.mjs\nexport const groveDistant="${path}?v=${hash(data)}";\nexport const groveParent="${hash(bytes)}";\nexport const hollowParent="${hash(hollowBytes)}";\n`);
