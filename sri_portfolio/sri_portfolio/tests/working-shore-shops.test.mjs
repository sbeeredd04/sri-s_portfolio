import test from "node:test";
import assert from "node:assert/strict";
import {
  Box3,
  Color,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  Raycaster,
  Matrix4,
  Triangle,
  Vector3,
} from "three";
import { orbitWetRoom } from "../app/lib/orbit-coast-sources.mjs";
import { stageSource } from "../app/lib/cinema-stage-source.mjs";
import { shippedModel } from "./helpers/authored-model.mjs";
import {
  sceneryShop,
  sceneryApproach,
  sceneryPaintView,
  sceneryExteriorView,
  sceneryApron,
  sceneryForecourt,
} from "../app/lib/scenery-paint-site.mjs";
import {
  paperMill,
  paperMillPractical,
  paperMillApproach,
  paperMakerView,
} from "../app/lib/paper-maker-site.mjs";
import { sceneryShopSource } from "../app/lib/scenic-print-shop-source.mjs";
import papermaker from "../app/lib/fieldnotes-papermaker.json" with {type:"json"};
import residentModels from "../app/lib/plate-resident-sources.json" with {type:"json"};
import { paperMillSource } from "../app/lib/fieldnotes-paper-mill-source.mjs";
import {mouldTouchesSlurry} from "../app/components/personal/paperVatSurface.mjs";
import { pierTicketSource } from "../app/lib/pier-ticket-source.mjs";
import { ticketCarriage } from "../app/lib/pier-ticket-site.mjs";
import {
  cinemaOrigin,
  entertainmentPaths,
} from "../app/lib/entertainment-layout.mjs";
import { walkingJoins } from "../app/lib/walk-network.mjs";
import {
  fieldnotesPaths,
  fieldnotesDeckHeight,
} from "../app/lib/fieldnotes-layout.mjs";
import { fieldnotesCoastSource } from "../app/lib/fieldnotes-coast-site.mjs";
import { afterHoursCoastSource } from "../app/lib/authored-island-sites.mjs";
import { shopWalkGeometry } from "../app/lib/shore-workshop-walk.mjs";
import { buildFieldnotesPaving } from "../app/lib/fieldnotes-surface.mjs";
import { pavingCells, pavingSize } from "../app/lib/paving-layout.mjs";

const jobs = [
  [
    "scenery",
    "Scenery",
    sceneryShop,
    sceneryPaintView,
    sceneryApproach,
    sceneryShopSource,
  ],
  [
    "paper",
    "PaperMill",
    paperMill,
    paperMakerView,
    paperMillApproach,
    paperMillSource,
  ],
];
const mat = new MeshBasicMaterial({ side: DoubleSide });
function groupAt(site, scene) {
  const root = new Group();
  root.position.fromArray(site.position);
  root.rotation.y = site.yaw;
  root.add(scene);
  root.updateMatrixWorld(true);
  scene.traverse((n) => {
    if (n.isMesh) n.material.side = DoubleSide;
  });
  return root;
}
const ray = (point, dir, limit = 100) =>
  new Raycaster(new Vector3(...point), new Vector3(...dir), 0, limit);
const nativePaving = new Mesh(buildFieldnotesPaving(), mat);
const { scene: fieldcoast } = await shippedModel(
  fieldnotesCoastSource.split("?")[0],
);
const { scene: aftercoast } = await shippedModel(
  afterHoursCoastSource.split("?")[0],
);
const { scene: cart } = await shippedModel(pierTicketSource.split("?")[0], { geometryOnly: true });
const placedCart = groupAt(
  {
    position: ticketCarriage.position.map((v, i) => v + cinemaOrigin[i]),
    yaw: ticketCarriage.yaw,
  },
  cart,
);
const {scene: stage} = await shippedModel(stageSource.split("?")[0], {geometryOnly:true});
const placedStage=groupAt({position:cinemaOrigin,yaw:0},stage);
const cartBounds = new Box3().setFromObject(placedCart, true);
const cells = pavingCells([
  ...entertainmentPaths,
  ...walkingJoins.entertainment,
]);
for (const [kind, prefix, site, view, approach, source] of jobs) {
  const { scene, bytes } = await shippedModel(source.split("?")[0], {geometryOnly:true}),
    placed = groupAt(site, scene);
  const building = placed.getObjectByName(prefix + "_House"),
    resident = placed.getObjectByName(prefix + "_Resident");
  const scope = placed.getObjectByName(prefix + "_ToolHinge"),
    machine = scope.children[0];
  const walk = new Mesh(shopWalkGeometry(kind), mat);
  const coastal =
    kind === "paper"
      ? fieldcoast.getObjectByName("Fieldnotes_LandSurface")
      : aftercoast.getObjectByName("AfterHours_ContinuousCoast");
  if (kind === "paper") test("the complete wet-room floor clears the rock and its seaward corner bears on capped piles", () => {
    const toRoom = placed.matrixWorld.clone().invert();
    const occupied = new Box3(new Vector3(-3.94,.146,-2.59),new Vector3(1.62,2.40,1.07));
    const tri = new Triangle();
    for (const name of ["Fieldnotes_LandSurface","Fieldnotes_BluffAndWaterline"]) {
      const terrain=fieldcoast.getObjectByName(name), g=terrain.geometry;
      const local=new Matrix4().multiplyMatrices(toRoom,terrain.matrixWorld);
      for(let i=0;i<g.index.count;i+=3){
        for(const [j,vertex] of [tri.a,tri.b,tri.c].entries())
          vertex.fromBufferAttribute(g.attributes.position,g.index.getX(i+j)).applyMatrix4(local);
        assert(!occupied.intersectsTriangle(tri),name+" enters the occupied floor");
      }
    }
    for(const x of [-3.80,-2.24])for(const z of [-2.39,-.76]){
      function surface(y,dy){
        const point=placed.localToWorld(new Vector3(x,y,z));
        const hit=ray(point.toArray(),[0,dy,0],.04).intersectObject(building)[0];
        assert(hit,"load path missing below drying bay at "+[x,y,z]);
        return placed.worldToLocal(hit.point.clone()).y;
      }
      assert(Math.abs(surface(-1.72,1)+1.70)<.003,"pile passes below the tide");
      assert(Math.abs(surface(-.44,-1)+.454)<.003,"pile connects to the underside of the cap");
      const top=surface(-.245,-1),soffit=surface(-.28,1);
      assert(top>soffit && top-soffit<.015,"cap bears against slab soffit");
    }
  });
  if (kind === "paper") test("the distant wet room retains each of the four roof lights at its shoreline address",async()=>{
    const {scene:distant,bytes}=await shippedModel(orbitWetRoom.split("?")[0]);
    assert(bytes.length<50000);
    for(let bay=0;bay<4;bay++){
      let seen=0,matching=0;
      for(let x=-3.90+bay*1.39;x<-2.59+bay*1.39;x+=.085)
        for(let z=-2.54;z<1.03;z+=.17){
          const p=placed.localToWorld(new Vector3(x,12,z));
          const probe=ray(p.toArray(),[0,-1,0]);
          const near=probe.intersectObject(placed,true)[0],far=probe.intersectObject(distant,true)[0];
          assert(near && far,"both roof surfaces cover the bay");
          if(Math.abs(near.point.y-far.point.y)<.09)matching++;
          seen++;
        }
      assert(matching/seen>.98,"north light "+bay+" roof heights agree "+matching+"/"+seen);
    }
  });
  test(
    kind +
      " studio is an original compact occupied building on the actual plateau",
    () => {
      let polys = 0,
        count = 0;
      placed.traverse((n) => {
        if (n.isMesh) {
          count++;
          polys += n.geometry.index.count / 3;
        }
      });
      assert.ok(count <= 6 && polys < 14000 && bytes.length < (kind === "scenery" ? 230000 : 190000));
      const box = new Box3().setFromObject(building, true);
      for (const x of [-0.84, 0.84])
        for (const z of [-0.83, 0.83]) {
          const p = placed.localToWorld(new Vector3(x, 0, z));
          const shift = kind === "scenery" ? 43 : 0,
            lift = kind === "scenery" ? 2.8 : 0;
          const hit = ray([p.x, 8, p.z + shift], [0, -1, 0]).intersectObject(
            coastal,
          )[0];
          assert.ok(hit);
          assert.ok(
            hit.point.y - lift > box.min.y - 0.02 && hit.point.y - lift < 0.2,
          );
        }
      assert.equal(resident, undefined, "the workspace streams its articulated wardrobe resident");
      if (kind === "paper") {
        const monitor=placed.getObjectByName("PaperMill_NorthGlazing");
        assert.ok(monitor.material.transparent && new Box3().setFromObject(monitor,true).getSize(new Vector3()).z>5,"full drying bay beneath independent north glazing");
        const vat = placed.getObjectByName("PaperMill_BrushedVat");
        assert.ok(vat.material.metalness > .4 && vat.material.roughness < .5);
        assert.ok(placed.getObjectByName("PaperMill_PulpWater"));
      }
      else {
        assert.ok(placed.getObjectByName("Scenery_ClerestoryGlass").material.transparent);
        const lining = placed.getObjectByName("Scenery_ProofRoomWalls");
        assert.ok(lining.material.emissiveMap && lining.geometry.getAttribute("uv"));
        assert.ok(building.material.map && building.geometry.getAttribute("uv"), "the enamel swatch is shipped and mapped");
        assert.ok(box.max.y > 4 && box.max.x-box.min.x > 5.8);
      }
      assert.ok(scope && machine);
      if (kind === "paper") {
        const [x, y, z] = paperMillPractical[0];
        const fixture = placed.getObjectByName("PaperMill_PracticalPanels");
        const opal = ray([x, y + 0.06, z], [0, -1, 0], 0.1).intersectObject(
          fixture,
        )[0];
        assert.ok(
          opal && Math.abs(opal.point.y - y) < 0.025,
          "evening light sits in the real opal diffuser",
        );
      }
      if (kind === "scenery") {
        assert.equal(
          box.intersectsBox(cartBounds),
          false,
          "building/roof clears real ticket carriage",
        );
      }
    },
  );
  test(
    kind +
      " entrance has a continuous full-width walk, supported camera feet and a direct working sightline",
    () => {
      const eyes = [view, view.portrait];
      for (const { position } of eyes) {
        const ground = ray(position, [0, -1, 0], 2.0).intersectObjects(
          kind === "paper" ? [walk, nativePaving] : [walk],
        )[0];
        assert.ok(ground, "actual camera foot stands on connected surfacing");
        const point = placed.localToWorld(
          new Vector3(
            ...(kind === "paper" ? [0.14, 0.96, 0.34] : [0.13, 1.32, -0.44]),
          ),
        );
        const lens = new Vector3(...position),
          axis = point.clone().sub(lens);
        const hit = new Raycaster(
          lens,
          axis.clone().normalize(),
          0,
          axis.length() - 0.066,
        ).intersectObject(building);
        assert.equal(
          hit.length,
          0,
          "door and window reveal leave the tool unobstructed",
        );
      }
      if (kind === "scenery") for (const triangle of sceneryForecourt) {
        const [a,b,c] = triangle.map(p => new Vector3(...p));
        for (let i = 0; i < 12; i++) for (let j = 0; i+j < 12; j++) {
          const u = (i+.33)/12, v = (j+.33)/12;
          const p = a.clone().multiplyScalar(1-u-v).addScaledVector(b,u).addScaledVector(c,v);
          const top = ray([p.x,p.y+.04,p.z], [0,-1,0], .09).intersectObject(walk)[0];
          assert.ok(top && Math.abs(top.point.y-p.y)<.002, "the cast concrete meets its adjoining walks");
          const clear = ray([p.x,p.y+.09,p.z], [0,1,0], 1.91);
          assert.equal(clear.intersectObjects([building,placedCart,placedStage],true).length,0,
            "forecourt headroom at "+p.toArray().map(n=>n.toFixed(2)));
        }
      }
      if (kind === "scenery") for (const lens of [sceneryExteriorView, sceneryExteriorView.portrait]) {
        assert.ok(ray(lens.position,[0,-1,0],2).intersectObject(walk)[0],"exterior camera stands on the apron");
      }
      for (const path of kind === "scenery" ? [approach,sceneryApron] : [approach])
      for (let i = 1; i < path.length; i++) {
        for (let j = 0; j <= 15; j++)
          for (let k = 0; k <= 7; k++) {
            // Keep probes ten microns inside the Float32 triangle's terminal edge.
            const t = Math.max(0.00001, Math.min(0.99999, j / 15)),
              u = Math.max(.00001, Math.min(.99999, k / 7));
            const section = path[i].map((b, side) =>
              new Vector3(...path[i - 1][side]).lerp(new Vector3(...b), t),
            );
            const p = section[0].lerp(section[1], u);
            assert.ok(
              ray([p.x, p.y + 0.05, p.z], [0, -1, 0], 0.105).intersectObject(
                walk,
              )[0],
              kind + " " + [i, j, k, ...p.toArray()],
            );
            const above = ray([p.x, p.y + 0.09, p.z], [0, 1, 0], 1.91);
            assert.equal(
              above.intersectObject(building).length,
              0,
              "walk clearance at "+p.toArray().map(v=>v.toFixed(2)).join(",")+" section "+i,
            );
            if (kind === "scenery")
              assert.equal(above.intersectObjects([placedCart,placedStage], true).length, 0);
          }
      }
      if (kind === "paper") {
        for (const [a, b, w] of fieldnotesPaths) {
          const dx = b[0] - a[0],
            dz = b[1] - a[1],
            len = Math.hypot(dx, dz);
          for (let j = 0; j <= Math.ceil(len / 0.3); j++)
            for (const f of [-0.5, 0, 0.5]) {
              const t = j / Math.ceil(len / 0.3);
              assert.equal(
                ray(
                  [
                    a[0] + dx * t - (f * w * dz) / len,
                    fieldnotesDeckHeight() + 0.08,
                    a[1] + dz * t + (f * w * dx) / len,
                  ],
                  [0, 1, 0],
                  1.94,
                ).intersectObject(building).length,
                0,
              );
            }
        }
      } else {
        const b = new Box3().setFromObject(building, true);
        for (const c of cells)
          assert.ok(
            c.x + pavingSize[0] / 2 < b.min.x ||
              c.x - pavingSize[0] / 2 > b.max.x ||
              c.z + pavingSize[2] / 2 < b.min.z ||
              c.z - pavingSize[2] / 2 > b.max.z,
          );
      }
    },
  );
}

test("the vat wakes as the exported front rail meets the actual pulp surface", async () => {
  const {scene}=await shippedModel(paperMillSource.split("?")[0],{geometryOnly:true});
  const mould=scene.getObjectByName("PaperMill_MouldAndHands");
  const surface=scene.getObjectByName("PaperMill_PulpWater");
  surface.material.side=DoubleSide;
  const probe=new Raycaster(new Vector3(.135,2,.484),new Vector3(0,-1,0));
  const waterHeight=probe.intersectObject(surface)[0].point.y;
  const vertex=new Vector3(), position=mould.geometry.getAttribute("position");
  for(const progress of [0,.025,.05,.06,.065,.08,.12]){
    mould.parent.rotation.x=.11-.81*progress;
    scene.updateMatrixWorld(true);
    let bottom=Infinity;
    for(let i=0;i<position.count;i++){
      vertex.fromBufferAttribute(position,i).applyMatrix4(mould.matrixWorld);
      if(vertex.z>.34 && vertex.x>-.16 && vertex.x<.44)bottom=Math.min(bottom,vertex.y);
    }
    assert.equal(mouldTouchesSlurry(progress),bottom<=waterHeight);
  }
});

test("the actual papermaker's upper arms and moving forearms meet on both sides through the mould lift", async () => {
  const bodyModel = await shippedModel(residentModels["fieldnotes/10"].split("?")[0], {geometryOnly:true});
  const shopModel = await shippedModel(paperMillSource.split("?")[0], {geometryOnly:true});
  const figure = bodyModel.scene;
  figure.position.set(...papermaker.feet);
  figure.rotation.y = papermaker.facing;
  figure.updateMatrixWorld(true);
  const upper = figure.getObjectByName("Costume_fieldnotes-10");
  const lower = shopModel.scene.getObjectByName("PaperMill_MouldAndHands");
  const hinge = lower.parent;
  upper.material.side = lower.material.side = DoubleSide;
  const complexion = new Color("#" + papermaker.skin);
  for (let step=0; step<=12; step++) {
    hinge.rotation.x = .11 - .81*step/12;
    shopModel.scene.updateMatrixWorld(true);
    for (const elbow of papermaker.elbowX) {
      for (const sign of [-1,1]) {
        const probe = new Raycaster(
          new Vector3(elbow+sign*.08, papermaker.hinge[1]+.006, papermaker.hinge[2]-.003),
          new Vector3(-sign,0,0), 0,.16);
        const profile = [upper,lower].map(part => {
          const hit=probe.intersectObject(part)[0];
          assert.ok(hit, "both sides of the sleeve joint must project across the hinge");
          const color=new Color().fromBufferAttribute(part.geometry.attributes.color,hit.face.a);
          assert.ok(Math.max(Math.abs(color.r-complexion.r),Math.abs(color.g-complexion.g),
            Math.abs(color.b-complexion.b)) < .012, "joint meets on continuous exposed skin");
          return hit.point.x;
        });
        assert.ok(Math.abs(profile[0]-profile[1])<.030,"upper and lower elbow profiles join during the sweep");
      }
    }
  }
});
