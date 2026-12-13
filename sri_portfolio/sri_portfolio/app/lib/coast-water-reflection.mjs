import {
  BufferGeometry, Color, DirectionalLight, HemisphereLight, Matrix4, Mesh,
  Scene, Vector3
} from "three";
import {Reflector} from "three/addons/objects/Reflector.js";
import {WORLD_RADIUS} from "./world-layout.mjs";

// Named exterior assemblies in the same metre frames as the visitor. Merged
// landscape batches replace their constituent meshes on the lower detail tier.
const coasts = {
  projects: [["FoundryEastHall", /^(EastHallBuilding|EastHallQuay|Landing_(CastBittsAndSteelwork|DatumStaff|MouldedRubber|BridgePlateGirders|BridgeBearingSeats|GardenGranite|SeasidePlanting))$/]],
  trail: [["OutThereDistrict", /^(Intertidal_(FracturedGranite|ShelteredGrasses)|terrain|rock|OutThere_ShoreGrove)$/]],
  studio: [["WorldDistrict_studio", /^(Home_(ContinuousHill|Harbor(DressedStone|PierAndStairs|Promenade|SeawallCopingAndRail|ShelterAndMoorings)|PanoramaAccess_.*)|Rowhouse_0[1-8]_(Shell|Glazing)|Dispatch_(DocksAndCable|PassengerCanopy|Rooflights|FixedPracticals))$/]],
  court: [
    ["WorldDistrict_court", /^(?:Quay_(?:AshlarAndCoping|RailsAndDrain|ShieldedLenses)|AfterHours_(ContinuousCoast|ListeningDeck|Pavilion_(Archive|ArchiveLight|DeckAndSkirt|MullionsAndEave|SmokedGlass)|PanoramaCoast_.*|QuayRetainingWall|KayakJetty|CoveStair(Treads|Rails)|Palm_(FoldedCrowns|Trunks)))$/],
    ["WorldDistrict_entertainment", /^(Cinema_(Proscenium|Fanlight|ProjectionGlass|FilmWing|LanternGlass|LanternLight)|Scenery_(House|ClerestoryGlass|PracticalPanels|StreetRoof))$/],
  ],
  future: [["WorldDistrict_future", /^(Fieldnotes_(LandSurface|BluffAndWaterline|Cypress|Pier|StudioAndBell)|PaperMill_(House|NorthGlazing|PracticalPanels))$/]],
};

const reflectionStops = {
  studio: ["arrival","harbor","overview","dispatch","ferry-deck"],
  court: ["arrival","pier-overlook","quay-edge","roam:cinema-quay"],
  entertainment: ["tidal-cove","rowing-float","rowing-gallery"],
  future: ["arrival","wet-room","garden-overview"],
  trail: ["granite-shore"],
  projects: ["calibration-hall","bridge-bearing","water-landing","roam:water-landing","roam:calibration-hall"],
};

export function reflectedCoast(world,stop) {
  if(!reflectionStops[world]?.includes(stop)) return null;
  return world === "entertainment" ? "court" : world;
}

// The islands share a level bay. Borrow the visible shore geometry and
// project it from below the surveyed waterline. Keep the rest of the sea open.
export function makeCoastWaterReflection(district,low,height=0) {
  const reflector=new Reflector(new BufferGeometry(),{
    textureWidth:low?256:512,textureHeight:low?256:384,multisample:0,clipBias:.0001,
  });
  reflector.rotation.x=-Math.PI/2;
  reflector.position.y=WORLD_RADIUS+height;
  reflector.updateMatrixWorld();
  const worldToPlane=reflector.matrixWorld.clone().invert();
  const matrix=new Matrix4(), lastProjection=new Matrix4();
  const lastEye=new Vector3(),eye=new Vector3(),lastForward=new Vector3(),forward=new Vector3();
  const lastUp=new Vector3(),up=new Vector3();
  const capture=new Scene(), clear=new Color(), previousSun=new Vector3();
  const fill=new HemisphereLight("#e2e9ee","#586268",1);
  const key=new DirectionalLight("#ffe6bb",1);
  capture.add(fill,key,key.target);
  const groups=coasts[district];
  let site=null, assets=[], materials=[], copies=[], nextSurvey=0;
  let lastCapture=-Infinity,lastDay=-1,lastSky=null;
  const uniforms={
    coastReflection:{value:reflector.getRenderTarget().texture},
    coastProjection:{value:matrix}, coastReflectionReady:{value:0},
  };
  function releaseCopies(){
    for(const copy of copies){
      capture.remove(copy);
      if(copy.isInstancedMesh)copy.dispose();
    }
    copies=[];
  }
  function update(renderer,scene,camera,day,sun) {
    if(!camera.isPerspectiveCamera || camera.position.y<=reflector.position.y+.025)return;
    const now=performance.now();
    let changed=false;
    // Parts stream independently. Survey their identities at most four times
    // per second, including once after the terrain's final pigment has loaded.
    if(now>=nextSurvey){
      nextSurvey=now+250;
      const objects=[];
      site=null;
      for(const [rootName,pattern] of groups) {
        const root=scene.getObjectByName(rootName);
        if(!root?.visible)continue;
        site??=root;
        // The main renderer has already updated this frame’s world matrices.
        function survey(node,inside) {
          if(!node.visible)return;
          const selected=inside || pattern.test(node.name);
          if(selected && node.isMesh)objects.push(node);
          for(const child of node.children)survey(child,selected);
        }
        survey(root,false);
      }
      changed=objects.length!==assets.length || objects.some((o,i)=>
        o!==assets[i] || o.material!==materials[i] || !copies[i].matrix.equals(o.matrixWorld));
      if(changed){
        releaseCopies();
        for(const source of objects){
          const copy=source.isInstancedMesh?source.clone(false):new Mesh(source.geometry,source.material);
          copy.matrixAutoUpdate=false;
          copy.matrix.copy(source.matrixWorld);
          capture.add(copy);
          copies.push(copy);
        }
        assets=objects;
        materials=objects.map(o=>o.material);
        if(!copies.length)uniforms.coastReflectionReady.value=0;
      }
    }
    if(!copies.length)return;
    const relight=Math.abs(day-lastDay)>.025 || previousSun.distanceToSquared(sun)>.001 ||
      lastSky!==scene.environment;
    eye.setFromMatrixPosition(camera.matrixWorld);
    forward.setFromMatrixColumn(camera.matrixWorld,2);
    up.setFromMatrixColumn(camera.matrixWorld,1);
    if(!changed && !relight && lastEye.distanceToSquared(eye)<.0016 &&
       lastForward.dot(forward)>.999997 && lastUp.dot(up)>.999997 &&
       lastProjection.equals(camera.projectionMatrix))return;
    if(!changed && !relight && now-lastCapture<(low?160:90))return;
    capture.environment=scene.environment;
    capture.environmentIntensity=scene.environmentIntensity;
    fill.intensity=.45+day*.95;
    key.intensity=.38+day*1.8;
    key.target.position.setFromMatrixPosition(site.matrixWorld);
    key.position.copy(key.target.position).addScaledVector(sun,35);
    key.color.set(day>.25?"#ffe6bb":"#a2b8d9");
    const oldAlpha=renderer.getClearAlpha();
    renderer.getClearColor(clear);
    const oldTarget=renderer.getRenderTarget();
    const oldShadowUpdate=renderer.shadowMap.autoUpdate,oldXR=renderer.xr.enabled;
    try {
      renderer.setClearColor(0,0);
      reflector.onBeforeRender(renderer,capture,camera);
    } finally {
      renderer.setRenderTarget(oldTarget);
      renderer.setClearColor(clear,oldAlpha);
      renderer.shadowMap.autoUpdate=oldShadowUpdate;
      renderer.xr.enabled=oldXR;
    }
    matrix.copy(reflector.material.uniforms.textureMatrix.value).multiply(worldToPlane);
    uniforms.coastReflectionReady.value=1;
    lastEye.copy(eye);lastForward.copy(forward);lastUp.copy(up);
    lastProjection.copy(camera.projectionMatrix);
    previousSun.copy(sun);lastSky=scene.environment;lastDay=day;lastCapture=now;
  }
  function dispose(){
    releaseCopies();
    // Suspense can clean up and replay this effect with the same memoized
    // reflector. Reset the source survey along with its borrowed mesh copies.
    assets=[];
    materials=[];
    site=null;
    nextSurvey=0;
    lastCapture=-Infinity;
    uniforms.coastReflectionReady.value=0;
    reflector.geometry.dispose();
    reflector.dispose();
  }
  return {uniforms,update,dispose};
}
