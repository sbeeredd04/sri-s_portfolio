import { Box3, Float32BufferAttribute, Frustum, Matrix4, Mesh, Vector3 } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// All fifteen glazing layers still use their own local floor, shop bay and
// occupancy. The far glass shares one draw material without changing the panes.
export function batchPierWindows(root, night) {
  root.updateMatrixWorld(true);
  const inverse=root.matrixWorld.clone().invert(), panes=[];
  root.traverse(mesh=>{if(mesh.isMesh&&/^Rowhouse_\d\d_Glazing$/.test(mesh.name))panes.push(mesh);});
  if(panes.length<2)return [];
  const point=new Vector3();
  const parts=panes.map(mesh=>{
    const g=mesh.geometry.clone(),number=Number(mesh.name.slice(9,11));
    const p=g.attributes.position,n=g.attributes.normal;
    const position=new Float32BufferAttribute(p.count*3,3),normal=new Float32BufferAttribute(n.count*3,3);
    const home=new Float32BufferAttribute(p.count*4,4);
    for(let i=0;i<p.count;i++){
      point.fromBufferAttribute(p,i);
      position.setXYZ(i,point.x,point.y,point.z);
      point.applyMatrix4(mesh.matrix);
      home.setXYZW(i,point.x,point.y,point.z,number);
      normal.setXYZ(i,n.getX(i),n.getY(i),n.getZ(i));
    }
    g.setAttribute("position",position);g.setAttribute("normal",normal);g.setAttribute("housePane",home);
    g.applyMatrix4(new Matrix4().multiplyMatrices(inverse,mesh.matrixWorld));
    return g;
  });
  const merged=mergeGeometries(parts);parts.forEach(g=>g.dispose());
  if(!merged)return [];
  const mat=panes[0].material.clone();
  merged.addEventListener("dispose",()=>mat.dispose());
  const warm=mat.emissive.clone().set("#ffc284"),amber=mat.emissive.clone().set("#efa05c");
  mat.opacity=1;mat.emissiveIntensity=0;mat.forceSinglePass=true;
  mat.onBeforeCompile=shader=>{
    shader.uniforms.pierNight={value:night?1:0};
    shader.uniforms.pierWarm={value:warm};shader.uniforms.pierAmber={value:amber};
    shader.vertexShader='attribute vec4 housePane; varying vec4 vPierPane;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvPierPane=housePane;');
    shader.fragmentShader='uniform float pierNight; uniform vec3 pierWarm; uniform vec3 pierAmber; varying vec4 vPierPane;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      float id=floor(vPierPane.w+.5);
      float occupied=step(.5,abs(mod(id,5.)-3.));
      float lit=pierNight*occupied;
      float storey=floor(max(0.,vPierPane.y-1.02)/2.66);
      float pane=(1.-step(6.85,vPierPane.z))*step(.5,mod(storey+mod(id*3.,4.),4.));
      float workshop=(1.-step(.5,abs(id-5.)))*step(6.04,vPierPane.z)*step(1.5,vPierPane.y)*(1.-step(3.3,vPierPane.y));
      float annex=step(.5,(1.-step(.5,abs(id-4.)))+(1.-step(.5,abs(id-6.)))+(1.-step(.5,abs(id-7.))));
      float bay=annex*step(6.08,vPierPane.z)*(1.-step(3.13,vPierPane.y));
      diffuseColor.a*=mix(.28,.42,lit)*mix(1.,.22,workshop)*mix(1.,.34,bay);
      totalEmissiveRadiance+=mix(pierAmber,pierWarm,step(.5,mod(id,3.)))*.78*lit*pane*(1.-workshop)*(1.-bay);
    `);
  };
  mat.customProgramCacheKey=()=>"pier-house-panes-v1";
  mat.needsUpdate=true;
  const batch=new Mesh(merged,mat);batch.name="Home_PierSkylineWindows";batch.raycast=()=>{};
  // The native raycaster still finds the original house and its public map action.
  for(const pane of panes)pane.visible=false;
  root.add(batch);
  return [merged];
}

// These campus panorama meshes group original streets many metres apart.
// A bounding sphere alone submits several whole blocks beside the narrow camera.
// A block can be skipped only if every small box enclosing its real triangles
// lies outside the current camera. Camera movement restores it on the same draw.
export function cullPierCampus(root) {
  const off=[];
  root.traverse(mesh=>{
    if(!mesh.isMesh||!mesh.visible||mesh.isSkinnedMesh||mesh.isInstancedMesh)return;
    const g=mesh.geometry,idx=g.index,p=g.attributes.position;
    if((idx?.count??p.count)<120)return;
    const buckets=new Map(),pts=[new Vector3(),new Vector3(),new Vector3()];
    const size=8/Math.max(.001,mesh.getWorldScale(new Vector3()).length()/Math.sqrt(3));
    for(let j=0;j<(idx?.count??p.count);j+=3) {
      pts.forEach((v,k)=>v.fromBufferAttribute(p,idx?idx.getX(j+k):j+k));
      const key=Math.floor((pts[0].x+pts[1].x+pts[2].x)/(size*3))+","+Math.floor((pts[0].z+pts[1].z+pts[2].z)/(size*3));
      if(!buckets.has(key))buckets.set(key,new Box3());
      for(const v of pts)buckets.get(key).expandByPoint(v);
    }
    const boxes=[...buckets.values()],frustum=new Frustum(),clip=new Matrix4(),previous=new Matrix4();
    let visible=true, priorStart, priorCount;
    const before=mesh.onBeforeRender, after=mesh.onAfterRender;
    mesh.onBeforeRender=function(renderer,scene,camera,geometry,...rest){
      before.call(this,renderer,scene,camera,geometry,...rest);
      clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(mesh.matrixWorld);
      if(!clip.equals(previous)){
        frustum.setFromProjectionMatrix(clip);previous.copy(clip);
        visible=boxes.some(b=>frustum.intersectsBox(b));
      }
      priorStart=geometry.drawRange.start;priorCount=geometry.drawRange.count;
      if(!visible)geometry.setDrawRange(0,0);
    };
    mesh.onAfterRender=function(renderer,scene,camera,geometry,...rest){
      geometry.setDrawRange(priorStart,priorCount);
      after.call(this,renderer,scene,camera,geometry,...rest);
    };
    off.push(()=>{mesh.onBeforeRender=before;mesh.onAfterRender=after;});
  });
  return ()=>off.forEach(fn=>fn());
}
