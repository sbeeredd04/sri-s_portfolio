// Connect the shipped western landing to the court promenade using its actual
// top-ribbon polygons. No generated shortcut crosses the playing areas.
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'meshoptimizer';
import { Vector3, Raycaster } from 'three';
import { afterHoursCoastSource } from '../app/lib/authored-island-sites.mjs';
const bytes = await readFile(new URL('../public' + afterHoursCoastSource.split('?')[0], import.meta.url));
const stats = JSON.parse(await readFile(new URL('../asset-src/stats/after-hours-coast.json',import.meta.url)));
await MeshoptDecoder.ready;
const {scene} = await new Promise((yes,no) => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parse(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'',yes,no));
scene.updateMatrixWorld(true);
const ribbon = stats.newPaths.find(p => p.name === 'AfterHours_WestLandingWalk');
const support = ['AfterHours_WestLandingWalk','AfterHours_WestBridgeLandingDeck'].map(name => scene.getObjectByName(name));
assert(support.every(Boolean));
const pulloutSupport = ['AfterHours_PromenadePullout', 'AfterHours_CourtsToLawn']
  .map(name => scene.getObjectByName(name));
assert(pulloutSupport.every(Boolean));
const midpoint = (a,b) => [(a[0]+b[0])/2,(a[1]+b[1])/2];
const knots = [[-40.5,12.3], midpoint(ribbon.segments[0][0],ribbon.segments[0][1]), ...ribbon.segments.map(p => midpoint(p[2],p[3]))];
const ray = new Raycaster(), points=[];
let samples=0;
for(let i=1;i<knots.length;i++) {
  const a=knots[i-1],b=knots[i],length=Math.hypot(b[0]-a[0],b[1]-a[1]),steps=Math.ceil(length/.35);
  for(let j=0;j<=steps;j++) {
    if(i>1&&j===0)continue;
    const t=j/steps,x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t;
    const cross=[-(b[1]-a[1])/length,(b[0]-a[0])/length];
    let y;
    for(const lane of [-1,-.75,-.5,-.25,0,.25,.5,.75,1]) {
      ray.set(new Vector3(x+cross[0]*lane,20,z+cross[1]*lane),new Vector3(0,-1,0));
      const hit=ray.intersectObjects(support,true)[0];
      assert(hit,`No rendered landing support at ${x},${z}, lane ${lane}`);
      assert(Math.abs(hit.point.y-2.82)<.035, 'Landing step');
      if(lane===0)y=hit.point.y+.004;
      ray.set(hit.point.clone().add(new Vector3(0,.22,0)),new Vector3(0,1,0));ray.far=1.88;
      assert.equal(ray.intersectObject(scene,true).length,0,'Landing body collision');ray.far=Infinity;
      samples++;
    }
    points.push([x,y,z].map(v=>+v.toFixed(6)));
  }
}
const pullout = stats.newPaths.find(path => path.name === 'AfterHours_PromenadePullout');
const [edgeX, centerZ] = midpoint(pullout.segments[0][0], pullout.segments[0][1]);
const pulloutPoints = [];
const width = 1.8;
const startX = edgeX + .32;
// Include the main path centre so both surfaces meet in the walk graph.
for (let i = 0; i <= 18; i++) {
  const x = startX + (24 - startX) * i / 18;
  let y;
  for (const lane of [-1, -.75, -.5, -.25, 0, .25, .5, .75, 1]) {
    ray.set(new Vector3(x, 20, centerZ + lane * width / 2), new Vector3(0, -1, 0));
    const [hit] = ray.intersectObjects(pulloutSupport);
    assert(hit, `No promenade pullout support at ${x}, lane ${lane}`);
    assert(Math.abs(hit.point.y - 2.822) < .005, 'Promenade pullout has a step');
    if (lane === 0) y = hit.point.y + .004;
    ray.set(hit.point.clone().add(new Vector3(0, .07, 0)), new Vector3(0, 1, 0));
    ray.far = 1.95;
    assert.equal(ray.intersectObject(scene, true).length, 0, 'Promenade pullout body collision');
    ray.far = Infinity;
    samples++;
  }
  pulloutPoints.push([x, y, centerZ].map(v => +v.toFixed(6)));
}
const result={source:afterHoursCoastSource,sha256:createHash('sha256').update(bytes).digest('hex'),width:2,points};
const apron = stats.newPaths.find(path => path.name === 'AfterHours_WestBridgeLandingDeck');
const [apronHit] = new Raycaster(new Vector3(-39, 20, 12), new Vector3(0, -1, 0))
  .intersectObject(support[1]);
assert(apronHit, 'Missing rendered apron surface');
await writeFile(new URL('../app/lib/afterhours-landing-walk.mjs',import.meta.url),
  '// Generated from decoded After Hours ribbon support and body clearance.\n' +
  'export const afterHoursLandingWalk = '+JSON.stringify(result,null,2)+';\n' +
  'export const afterHoursPulloutWalk = '+JSON.stringify({ width, points: pulloutPoints },null,2)+';\n' +
  'export const afterHoursLandingApron = '+JSON.stringify({ height: +apronHit.point.y.toFixed(5), outline: apron.segments[0] },null,2)+';\n');
console.log(JSON.stringify({landingPoints:points.length,pulloutPoints:pulloutPoints.length,supportAndBodyProbes:samples}));
