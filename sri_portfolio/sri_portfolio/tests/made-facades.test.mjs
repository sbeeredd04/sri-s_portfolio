import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3, BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { madeCampus } from '../app/lib/made-campus-data.mjs';
import { auditMadeFacades } from '../scripts/lib/made-facade-audit.mjs';
import { buildMadeGallery } from '../app/lib/made-gallery.mjs';
import { shippedModel } from './helpers/authored-model.mjs';

const site={id:'fixture',name:'Fixture',center:[0,0,0],yaw:0,size:[4,4,4]};
function facadeFixture(relief=0,partial=false){
  const positions=[],colors=[];
  function quad(x0,x1,y0,y1,z,color,reverse=false){
    const corners=[[x0,y0,z],[x1,y0,z],[x1,y1,z],[x0,y1,z]];
    for(const i of reverse?[2,1,0,3,2,0]:[0,1,2,0,2,3]){positions.push(...corners[i]);colors.push(...color);}
  }
  quad(-2,2,0,4,2,[.2,.3,.2]);
  // The trim's rear contact deliberately has opposite winding. Double-sided
  // rendering still flickers if it is exposed; winding cannot exempt it.
  quad(-1,1,1,2,2,[.8,.7,.6],true);
  if(relief)quad(-1,partial?0:1,1,2,2+relief,[.8,.7,.6]);
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new Float32BufferAttribute(colors,3));
  const mesh=new Mesh(geometry,new MeshBasicMaterial());mesh.name='Fixture_Architecture';
  const scene=new Group();scene.add(mesh);scene.updateMatrixWorld(true);
  return scene;
}

test('all six decoded studio facades have no exposed competing wall/trim surfaces',async()=>{
  const {scene}=await shippedModel(madeCampus.source.split('?')[0]);
  const planes=auditMadeFacades(scene,madeCampus.studios);
  assert.equal(planes.length,24);
  assert.equal(new Set(planes.map(p=>p.studio)).size,6);
  for(const plane of planes){
    assert.ok(plane.triangles>0,`Actual plane missing: ${JSON.stringify(plane)}`);
    assert.equal(plane.visiblePairs,0,JSON.stringify(plane));
    assert.equal(plane.visibleOverlapM2,0,JSON.stringify(plane));
  }
  assert.ok(planes.some(p=>p.coveredContacts>0),'Real protruding trim retains hidden wall contact');
});

test('audit catches opposite-winding coplanar trim and accepts genuinely covered contact',()=>{
  const front=scene=>auditMadeFacades(scene,[site]).find(p=>p.face==='front');
  assert.ok(front(facadeFixture()).visibleOverlapM2>1.9,'Two square metres of exposed competing colour must fail');
  const raised=front(facadeFixture(.12));
  assert.equal(raised.visiblePairs,0);
  assert.ok(raised.coveredContacts>0);
  assert.ok(front(facadeFixture(.12,true)).visiblePairs>0,'Covering only half the overlap must not exempt the exposed half');
  assert.ok(front(facadeFixture(.001)).visiblePairs>0,'A one-millimetre decal is not robust architectural relief');
});

test('Agentex retains its full adult-height entrance, deep glazing and bounded stone relief', async () => {
  const { scene } = await shippedModel(madeCampus.source.split('?')[0]);
  const site = madeCampus.studios.find(({ id }) => id === 'agentex');
  const root = scene.getObjectByName('Agentex_Root');
  const origin = root.getWorldPosition(new Vector3());
  const meshes = root.children.filter((mesh) => mesh.isMesh);
  assert.equal(meshes.length, 4);
  for (const mesh of meshes) mesh.material.side = DoubleSide;
  const cast = (x, y, far) => new Raycaster(
    new Vector3(x, y, 8).add(origin), new Vector3(0, 0, -1), 0, far,
  ).intersectObjects(meshes, false);

  // Sample the complete usable width and height between the fitted jambs.
  for (const x of [-1.09, -.55, 0, .55, 1.09]) {
    for (const y of [.21, .8, 1.75, 2.2, 2.49]) {
      assert.deepEqual(cast(x, y, 5), [], `Entrance obstructed at ${x}, ${y}`);
    }
  }
  for (const x of [-1.135, 1.135]) {
    assert.equal(cast(x, 1.75, 5)[0]?.object.name, 'Agentex_MetalDetails');
  }
  const wall = cast(4.1, 1.75, 5)[0];
  const dressedPier = cast(3.65, 1.75, 5)[0];
  const pane = cast(2.9, 1.75, 5)[0];
  assert.equal(pane.object.name, 'Agentex_Glazing');
  assert.equal(dressedPier.object.name, "Agentex_Architecture");
  const relief = dressedPier.point.z - wall.point.z;
  assert.ok(relief >= .08 && relief <= .11, `Stone pier relief is ${relief} m`);
  const reveal = wall.point.z - pane.point.z;
  assert.ok(reveal >= .32 && reveal <= .36, `Glazing reveal is ${reveal} m`);
  const bounds = (mesh) => new Box3().setFromObject(mesh, true).translate(origin.clone().negate());
  const shell = bounds(scene.getObjectByName('Agentex_Architecture'));
  const roof = bounds(scene.getObjectByName('Agentex_SedumHVAC'));
  assert.ok(shell.max.x <= site.size[0] / 2 + .026);
  // Projection beyond the 125 mm entrance base belongs only to receiving.
  assert.ok(shell.max.z <= site.size[2] / 2 + .504);
  const { position } = scene.getObjectByName("Agentex_Architecture").geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const point = new Vector3().fromBufferAttribute(position, i)
      .applyMatrix4(scene.getObjectByName("Agentex_Architecture").matrixWorld).sub(origin);
    if (point.z > site.size[2] / 2 + .129) assert.ok(point.x >= 4.08 && point.x <= 5.22);
  }
  assert.ok(roof.max.y < shell.max.y - .1, 'Roof plant stays below the coping');
  const ceiling = new Raycaster(
    origin.clone().add(new Vector3(0, 3, -1)), new Vector3(0, 1, 0),
  ).intersectObjects(meshes, false)[0].point.y - origin.y;
  const built = buildMadeGallery(site);
  assert.ok(ceiling - built.light.boundingBox.max.y < .05);
  assert.ok(ceiling > built.light.boundingBox.max.y);
  for (const geometry of Object.values(built)) geometry.dispose();
});

test('Agentex brick finish palette selects only the decoded outer wall planes', async () => {
  const { scene } = await shippedModel(madeCampus.source.split('?')[0]);
  const wall = scene.getObjectByName('Agentex_Architecture');
  assert.ok(wall.material.vertexColors);
  const scale = wall.getWorldScale(new Vector3());
  assert.ok(Math.abs(scale.x - scale.y) < .001 && Math.abs(scale.x - scale.z) < .001,
    'one uniform quantized metre scale for both wall axes');
  const origin = scene.getObjectByName('Agentex_Root').getWorldPosition(new Vector3());
  const sage = new Color('#718271');
  const { position, color, normal } = wall.geometry.attributes;
  const selected = new Set();
  const planes = new Set();
  for (let i = 0; i < position.count; i++) {
    const delta = Math.hypot(color.getX(i) - sage.r, color.getY(i) - sage.g, color.getZ(i) - sage.b);
    if (delta >= .009) continue;
    const axis = normal.getX(i) >= .98 ? 'x' : normal.getZ(i) >= .98 ? 'z' : null;
    assert.ok(axis, 'all sage masonry lies on the axis-aligned wall sheets');
    const point = new Vector3().fromBufferAttribute(position, i).applyMatrix4(wall.matrixWorld).sub(origin);
    assert.ok(Math.abs(Math.abs(point[axis]) - (axis === 'x' ? 6.5 : 5.5)) < .002,
      `brick would reach a reveal or inner face at ${point.toArray()}`);
    assert.ok(point.y >= .179 && point.y <= 8.202, 'brick clears slab and coping');
    selected.add(i);
    planes.add(`${axis}${Math.sign(point[axis])}`);
  }
  assert.equal(planes.size, 4);
  assert.ok(selected.size > 60 && selected.size < position.count / 4);
  const index = wall.geometry.index;
  for (let i = 0; i < index.count; i += 3) {
    const cornerCount = [0, 1, 2].filter((corner) => selected.has(index.getX(i + corner))).length;
    assert.ok(cornerCount === 0 || cornerCount === 3, 'the vertex palette does not bleed through a mixed triangle');
  }
});

test('Agentex receiving fits a small case and trolley on actual shipped geometry', async () => {
  const { scene } = await shippedModel(madeCampus.source.split('?')[0]);
  const shell = scene.getObjectByName('Agentex_Architecture');
  const detailing = scene.getObjectByName('Agentex_MetalDetails');
  const apron = scene.getObjectByName('Made_AgentexReceivingApproach');
  const firstHit = (x, y, z, direction, meshes) => new Raycaster(
    new Vector3(x, y, z), direction,
  ).intersectObjects(meshes, false)[0];
  const down = new Vector3(0, -1, 0);
  const towardWall = new Vector3(0, 0, -1);
  const dockX = -3.34;
  for (const x of [dockX - .2, dockX, dockX + .2]) {
    for (const z of [-18.4, -18.24, -18.08]) {
      const hit = firstHit(x, 3.55, z, down, [shell]);
      assert.ok(Math.abs(hit.point.y - 2.93) < .005, 'continuous case support');
      const back = firstHit(x, 3.29, -17.50, towardWall, [shell, detailing]);
      assert.ok(back.point.z < -18.75, 'clear aperture to recessed back');
    }
  }
  const shutter = firstHit(-2.31, 3.65, -17.50, towardWall, [shell, detailing]);
  assert.equal(shutter.object, detailing);
  assert.ok(shutter.point.z < -18.50 && shutter.point.z > -18.65, 'parked shutter sits on the track inside the reveal');
  for (const x of [dockX - .69, dockX, dockX + .69]) {
    for (const z of [-17.92, -17.23, -16.54, -15.55]) {
      const floor = firstHit(x, 3.55, z, down, [apron]);
      assert.ok(Math.abs(floor.point.y - 2.234) < .005, 'full-width trolley envelope stays on the apron');
    }
  }
  const canopy = firstHit(dockX, 5.3, -18.02, down, [detailing]);
  assert.ok(canopy.point.y > 4.98 && canopy.point.y < 5.13, 'hood stays above the opening');
});
