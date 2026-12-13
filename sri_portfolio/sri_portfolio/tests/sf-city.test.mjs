import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import { Box3, PerspectiveCamera, Raycaster, Vector3 } from "three";
import { homePromenade, homeSite } from "../app/lib/home-site.mjs";
import { homeDockArrival } from "../app/lib/home-waterfront.mjs";
import { authoredModel } from "./helpers/authored-model.mjs";
import {
  avenueDistance,
  coastDistance,
  inPark,
  marketDistance,
  marketStreet,
  sfLots,
} from "../app/lib/sf-plan.mjs";
import { streetAt } from "../app/lib/sf-streets.mjs";
import { buildCity, SETBACK } from "../app/lib/sf-buildings.mjs";

function corners(lot, grow = 0) {
  const c = Math.cos(lot.facing),
    s = Math.sin(lot.facing);
  return [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([a, b]) => {
    const lx = (a * (lot.width + grow)) / 2,
      lz = (b * (lot.depth + grow)) / 2;
    return [lot.x + lx * c + lz * s, lot.z - lx * s + lz * c];
  });
}
// Separating-axis test for two oriented rectangles.
function overlap(a, b) {
  for (const poly of [a, b])
    for (let i = 0; i < 4; i++) {
      const [x1, z1] = poly[i],
        [x2, z2] = poly[(i + 1) % 4];
      const nx = z2 - z1,
        nz = x1 - x2;
      const project = (p) => p.map(([x, z]) => x * nx + z * nz);
      const pa = project(a),
        pb = project(b);
      if (
        Math.max(...pa) <= Math.min(...pb) ||
        Math.max(...pb) <= Math.min(...pa)
      )
        return false;
    }
  return true;
}

const homeRoofLandmarks = {
  // Heights and witness points are in the rowhouse's authored metre frame.
  Rowhouse_12_Root: { height: 19.12, probes: [[-2.35, 1.08, 19.12], [3.5, .5, 13.545]] },
  Rowhouse_13_Root: { height: 25.328, probes: [[.88, .48, 25.30], [3.22, .48, 19.45]] },
  Rowhouse_14_Root: { height: 21.281, probes: [[-2.50, -1.86, 21.28], [-1.54, -1.86, 20.43], [1.8, 1, 18.62]] },
};

test("authored Home keeps both rows and the rear roof landmarks inside their lot envelopes", async () => {
  const { scene } = await authoredModel("home-architecture");
  const { reservations } = JSON.parse(await readFile(
    new URL("../asset-src/stats/home-architecture.json", import.meta.url), "utf8",
  ));
  const houses = [];
  scene.traverse((node) => {
    if (/^Rowhouse_\d+_Root$/.test(node.name)) houses.push(node);
  });
  assert.equal(houses.length, 15);
  assert.equal(
    houses.filter((house) => house.userData.row === "front").length,
    9,
  );
  assert.equal(
    houses.filter((house) => house.userData.row === "back").length,
    6,
  );
  for (const house of houses) {
    const bounds = new Box3().setFromObject(house, true);
    const size = bounds.getSize(new Vector3());
    const reservation = reservations.find(({name}) => house.name === `${name}_Root`);
    assert.ok(reservation, `${house.name}: missing authored lot`);
    const [minX, minZ, maxX, maxZ] = reservation.boundsXZ;
    assert.ok(
      size.x > 6 && size.x < 12 && size.z > 10 && size.z < 18,
      `${house.name}: human-scale width and stoop depth`,
    );
    assert.ok(bounds.min.x >= minX - .02 && bounds.max.x <= maxX + .02 &&
      bounds.min.z >= minZ - .02 && bounds.max.z <= maxZ + .02,
    `${house.name}: decoded mesh extends beyond its lot and stoop reservation`);
    assert.ok(Math.abs(bounds.min.y - reservation.ground) < .03,
      `${house.name}: decoded house touches its authored terrace`);

    const landmark = homeRoofLandmarks[house.name];
    if (!landmark) {
      assert.ok(size.y > 9 && size.y < 15, `${house.name}: standard roof height`);
      continue;
    }
    assert.equal(house.userData.row, "back", `${house.name}: raised roof belongs on the rear terrace`);
    assert.ok(Math.abs(size.y - landmark.height) < .04,
      `${house.name}: roof landmark has the wrong overall height`);
    const origin = house.getWorldPosition(new Vector3());
    for (const [x, z, expected] of landmark.probes) {
      const ray = new Raycaster(origin.clone().add(new Vector3(x, landmark.height + 1, z)), new Vector3(0, -1, 0));
      const [hit] = ray.intersectObject(house, true);
      assert.ok(hit && Math.abs(hit.point.y - origin.y - expected) < .04,
        `${house.name}: missing exchange roof step or flue at (${x}, ${z})`);
    }
  }
});

test("the quay studios shelter their workrooms and leave the full entry steps clear", async () => {
  const { scene } = await authoredModel("home-architecture");
  const studioRoofs = [[1,12.01],[2,12.26],[3,12.12],[4,12.32],[6,12.06],[7,12.23],[8,12.00]];
  for (const [lot, height] of studioRoofs) {
    const id = String(lot).padStart(2, "0");
    const house = scene.getObjectByName(`Rowhouse_${id}_Root`);
    const shell = scene.getObjectByName(`Rowhouse_${id}_Shell`);
    const origin = house.getWorldPosition(new Vector3());
    const { width } = house.userData;
    function fromAbove(x, y, z, far) {
      return new Raycaster(origin.clone().add(new Vector3(x, y, z)), new Vector3(0, -1, 0), 0, far)
        .intersectObject(shell, false)[0];
    }
    for(const fraction of [-.34,-.10,.10,.30]){
      const roof=fromAbove(fraction*width,16,-1.32,5);
      assert.ok(roof?.face.normal.y>.95 && Math.abs(roof.point.y-origin.y-height)<.025,
        "covered workroom spans the studio at lot "+lot);
      const terrace=fromAbove(fraction*width,16,4.62,8);
      assert.ok(terrace && Math.abs(terrace.point.y-origin.y-9.12)<.03,"usable outdoor loggia");
    }
    const stair=fromAbove(-width/2+.32+.17+.52,9.15,-2.23,2);
    assert.ok(stair && stair.point.y-origin.y>7.52 && stair.point.y-origin.y<7.85,"real stair below the roof opening");
    if(lot===1) continue;
    const bayX = (lot % 2 ? -1 : 1) * width * .13;
    const doorX = (lot % 2 ? 1 : -1) * width * .32;
    function fromBelow(x, y, z) {
      return new Raycaster(origin.clone().add(new Vector3(x, y, z)), new Vector3(0, 1, 0), 0, .8)
        .intersectObject(shell, false)[0];
    }
    if ([2, 3, 7].includes(lot)) {
      for (const x of [bayX, doorX]) {
        const top = fromAbove(x, 3.93, 7.19, .55);
        assert.ok(top?.face.normal.y > .99 && Math.abs(top.point.y - origin.y - 3.68) < .015,
          `lot ${lot}: terrace shelters the bay and the entry`);
        // The occupied annex at lot 7 has its own sealed roof below the balcony.
        if (lot === 7 && x === bayX) continue;
        const soffit = fromBelow(x, 3.05, 7.19);
        assert.ok(soffit?.face.normal.y < -.99 && Math.abs(soffit.point.y - origin.y - 3.47) < .015,
          `lot ${lot}: the terrace has a single clear soffit`);
      }
    }
    if ([4, 6, 7, 8].includes(lot)) {
      const soffit = fromBelow(bayX, 3.05, 7.19);
      assert.ok(soffit?.face.normal.y < -.95 && Math.abs(soffit.point.y - origin.y - 3.32) < .045,
        `lot ${lot}: separate shop roof shelters the bay`);
      const shopRoof = new Raycaster(soffit.point.clone().add(new Vector3(0, .16, 0)),
        new Vector3(0, -1, 0), 0, .16).intersectObject(shell, false)
        .find(hit => hit.face.normal.y > .95);
      assert.ok(shopRoof && shopRoof.point.y - soffit.point.y > .08,
        `lot ${lot}: shop roof has a continuous weather face above its soffit`);
    }
    for (const offset of [-.54, 0, .54]) {
      for (const depth of [7.25, 7.6, 8.05]) {
        const landing = fromAbove(doorX + offset, 3.30, depth, 3.3);
        assert.ok(landing && landing.point.y - origin.y < 1.05,
          `lot ${lot}: unobstructed headroom across the entry steps at (${offset}, ${depth})`);
      }
    }
  }
});

test("the east hillside studio gets daylight through its raised monitor and the occupied floor below", async () => {
  const { scene } = await authoredModel("home-architecture");
  const house = scene.getObjectByName("Rowhouse_15_Root");
  const shell = house.getObjectByName("Rowhouse_15_Shell");
  const glass = house.getObjectByName("Rowhouse_15_Glazing");
  const origin = house.getWorldPosition(new Vector3());
  for (const x of [-2.632, .04, 2.712]) {
    const towardMonitor = new Raycaster(origin.clone().add(new Vector3(x, 10.45, 3.05)),
      new Vector3(0, 0, -1), 0, 2.55);
    const [pane] = towardMonitor.intersectObject(glass);
    assert.ok(pane && Math.abs(pane.point.z - origin.z - 1.67) < .025);
    assert.equal(towardMonitor.intersectObject(shell).length, 0, "unobstructed daylight behind the pane");
    const down = new Raycaster(origin.clone().add(new Vector3(x, 10.45, -.75)),
      new Vector3(0, -1, 0), 0, 5);
    const [floor] = down.intersectObject(shell);
    assert.ok(floor && Math.abs(floor.point.y - origin.y - 6.34) < .025,
      "lightwell opens to the studio floor");
  }
});

test("the waterfront work bays sit on the terrace and expose furnished room depth", async () => {
  const { scene } = await authoredModel("home-architecture");
  const { reservations } = JSON.parse(await readFile(
    new URL("../asset-src/stats/home-architecture.json", import.meta.url),
  ));
  const harbor = homeSite.walks.find(({ name }) => name === "Home_HarborPromenade");
  const curb = Math.min(...harbor.points.map(([, , z]) => z)) - harbor.width / 2;
  for (const plot of reservations.filter(({ annexXZ }) => annexXZ)) {
    const [x0, z0, x1, z1] = plot.annexXZ;
    const [, id] = /Rowhouse_(\d+)/.exec(plot.name);
    const anchor = new Vector3(...homeSite.anchors[`Home_Annex_${id}_Worklight`]);
    const shell = scene.getObjectByName(`${plot.name}_Shell`);
    const glass = scene.getObjectByName(`${plot.name}_Glazing`);
    const [stoopX0, , stoopX1] = plot.stoopXZ;
    assert.ok(Math.max(stoopX0 - x1, x0 - stoopX1) > 1 && z1 + 1.2 < curb,
      "Keep the entire stair approach and promenade clear of the bay");
    const ray = new Raycaster(
      new Vector3(plot.photoApron ? plot.photoApron.centerX + 1.16 : anchor.x+.15,
        plot.ground + (plot.photoApron ? 1.84 : 2.42), z1+.25),
      new Vector3(0,0,-1),0,4,
    );
    const [pane] = ray.intersectObject(glass);
    const [bench] = ray.intersectObject(shell);
    assert.ok(pane?.face.normal.z > .99 && pane.point.z > z1-.13);
    assert.ok(bench && pane.point.z - bench.point.z > 1.02 &&
      bench.point.z > z0 + .28, "Clear glass reveals physical shelving inside the annex");
    ray.ray.origin.y = plot.ground + .04;
    const [plinth] = ray.intersectObject(shell);
    assert.ok(plinth && Math.abs(plinth.point.z - pane.point.z) < .02,
      "The projecting room is supported by a masonry plinth");
  }
});

test("the rear cable block reveals real rooftop glazing and clear summit daylight", async () => {
  const { scene } = await authoredModel("home-architecture");
  const tall = scene.getObjectByName("Rowhouse_13_Root");
  const support = scene.getObjectByName("Rowhouse_14_Root");
  const watched = [
    [tall, [.58, 22, 3.28], "Rowhouse_13_Glazing"],
    [support, [-2.50, 21.24, -1.86], "Rowhouse_14_Shell"],
  ];
  for (const [view, aspect] of [
    [homeDockArrival, 1.6],
    [homeDockArrival.portrait, 390 / 844],
  ]) {
    const camera = new PerspectiveCamera(view.fov, aspect, .1, 1000);
    camera.position.fromArray(view.position);
    camera.lookAt(new Vector3(...view.target));
    camera.updateMatrixWorld();
    for (const [building, target, meshName] of watched) {
      const location = building.localToWorld(new Vector3(...target));
      const size = location.clone().project(camera);
      assert.ok(Math.abs(size.x) < .8 && size.y > .45 && size.y < .88,
        "the skyline geometry falls in the actual ferry camera frustum");
      const direction = location.clone().sub(camera.position);
      const [contact] = new Raycaster(camera.position, direction.clone().normalize(), 0, direction.length() + .35)
        .intersectObject(scene, true);
      assert.equal(contact?.object.name, meshName, "foreground houses leave the crown sightline open");
    }
  }
  for (const building of [tall, support]) {
    const isTall = building === tall;
    const glass = scene.getObjectByName(`${building.name.replace("_Root", "")}_Glazing`);

    const point = building.localToWorld(new Vector3(isTall ? .87 : -.62, 16.67, 6.31));
    const ray = new Raycaster(point, new Vector3(0, 0, -1), 0, 14);
    const [pane] = ray.intersectObject(glass);
    const [, rear] = ray.intersectObject(building, true);
    assert.ok(pane?.face.normal.z > .99 && rear && pane.point.z - rear.point.z > 3.2,
      "the copper bay has real clear glass and interior depth");
  }
  const desk = new Vector3(...homeSite.anchors.Summit_DeskAnchor);
  for (const direction of [[-.30, .48, .82], [0, .57, .82], [.30, .48, .82]]) {
    const daylight = new Raycaster(desk, new Vector3(...direction).normalize());
    assert.equal(daylight.intersectObjects([tall, support], true).length, 0,
      "the tall rear roofs stay below the occupied summit's daylight line");
  }
});

test("Home transit dial is readable from the ferry and an open public street", async () => {
  const { scene } = await authoredModel("home-architecture");
  const center = new Vector3(...homeSite.anchors.Home_ExchangeClockAnchor);
  assert.ok(scene.getObjectByName("Home_ExchangeClockAnchor")
    .getWorldPosition(new Vector3()).distanceTo(center) < .02);
  const face = center.clone().add(new Vector3(.12, .22, -.06));
  const alley = homeSite.walks.find(({ name }) => name === "Home_BackAlley");
  const alleyPosition = alley.points.reduce((best, point) =>
    Math.abs(point[0] + 22) < Math.abs(best[0] + 22) ? point : best);
  for (const [view, aspect] of [
    [homeDockArrival, 1.6],
    [homeDockArrival.portrait, 390 / 844],
    [homePromenade, 1.6],
    [{ position: [alleyPosition[0], alleyPosition[1] + 1.68, alleyPosition[2]],
      target: center.toArray(), fov: 55 }, 390 / 844],
  ]) {
    const camera = new PerspectiveCamera(view.fov, aspect, .1, 1000);
    camera.position.fromArray(view.position);
    camera.lookAt(new Vector3(...view.target));
    camera.updateMatrixWorld();
    const projected = face.clone().project(camera);
    assert.ok(Math.abs(projected.x) < .9 && Math.abs(projected.y) < .95,
      "Transit dial falls within the actual camera frame");
    const offset = face.clone().sub(camera.position);
    const [hit] = new Raycaster(camera.position, offset.clone().normalize(), 0, offset.length() + .2)
      .intersectObject(scene, true);
    assert.equal(hit?.object.name, "Rowhouse_12_Shell");
    assert.ok(hit.point.distanceTo(face) < .06 && hit.face.normal.z > .99,
      "The first geometric contact is the front of the porcelain dial");
  }
});

test("no two lots overlap", () => {
  const lots = sfLots().map((lot) => corners(lot));
  for (let i = 0; i < lots.length; i++)
    for (let j = i + 1; j < lots.length; j++)
      assert.ok(!overlap(lots[i], lots[j]), `lots ${i} and ${j} overlap`);
});

test("every lot stays off avenues, Market, parks, streets and the coast", () => {
  for (const lot of sfLots())
    for (const [x, z] of corners(lot, -0.1)) {
      assert.ok(avenueDistance(x, z) > 3.3, `avenue at ${x},${z}`);
      assert.ok(
        marketDistance(x, z) > marketStreet.width / 2,
        `market at ${x},${z}`,
      );
      assert.ok(!inPark(x, z), `park at ${x},${z}`);
      assert.ok(coastDistance(x, z) > 4.5, `coast at ${x},${z}`);
      assert.notEqual(streetAt(x, z), "road", `roadway at ${x},${z}`);
    }
});

test("building fronts leave the sidewalk clear for stoops inside the setback", () => {
  for (const lot of sfLots()) {
    const c = Math.cos(lot.facing),
      s = Math.sin(lot.facing);
    const x = lot.x + (lot.depth / 2 + 0.3) * s,
      z = lot.z + (lot.depth / 2 + 0.3) * c;
    assert.ok(
      streetAt(x, z) !== null || inPark(x, z) || lot.ladies || lot.infill,
      `lot at ${lot.x},${lot.z} does not front a street`,
    );
  }
  assert.ok(SETBACK >= 1);
});

test("authored Home summit is supported across its whole building and pool footprint", async () => {
  const { scene } = await authoredModel("home-landform");
  const summitFloorHeight = homeSite.anchors.Summit_EntryAnchor[1];
  const terrain = scene.getObjectByName("Home_ContinuousHill"),
    ray = new Raycaster();
  assert.ok(terrain);
  assert.ok(summitFloorHeight > 20 && summitFloorHeight < 30);
  let count = 0;
  for (let x = -14; x <= 10; x += 1)
    for (let z = -29; z <= -8.4; z += 0.85) {
      ray.set(new Vector3(x, 75, z), new Vector3(0, -1, 0));
      const hit = ray.intersectObject(terrain, true)[0];
      assert.ok(hit, `missing summit support ${x},${z}`);
      assert.ok(
        hit.point.y >= summitFloorHeight - 1.36 &&
          hit.point.y <= summitFloorHeight - 0.04,
        `summit terrain protrudes or misses foundation ${x},${z}: ${hit.point.y}`,
      );
      if (z >= -13.3)
        assert.ok(
          Math.abs(hit.point.y - (summitFloorHeight - 1.27)) < 0.09,
          `pool foundation support ${x},${z}`,
        );
      count++;
    }
  assert.ok(count >= 600);
});

test("the whole city stays a few merged batches under its triangle budget", () => {
  for (const detail of [true, false]) {
    const { geometries, lots } = buildCity({ detail });
    assert.ok(lots > 60);
    assert.ok(Object.keys(geometries).length <= 7);
    let triangles = 0;
    for (const g of Object.values(geometries)) {
      triangles += g.attributes.position.count / 3;
      g.dispose();
    }
    assert.ok(triangles < (detail ? 70000 : 45000), `${triangles} triangles`);
  }
});

test("street dressing stands on sidewalks, clear of roadways and doorsteps", async () => {
  const { sfDressing, dressingBudget } =
    await import("../app/lib/sf-dressing.mjs");
  for (const tier of ["low", "medium", "high"]) {
    const d = sfDressing(tier);
    for (const key of ["trees", "lamps", "hydrants"]) {
      assert.ok(d[key].length <= dressingBudget[tier][key]);
      for (const p of d[key])
        assert.equal(streetAt(p.x, p.z), "walk", `${key} at ${p.x},${p.z}`);
    }
    for (const t of d.forest) assert.ok(avenueDistance(t.x, t.z) >= 5);
  }
});

test("the crowd walks sidewalks and stays inside its tier budget", async () => {
  const { sfCrowd, crowdBudget } = await import("../app/lib/sf-crowd.mjs");
  for (const tier of ["low", "medium", "high"]) {
    const crowd = sfCrowd(tier);
    assert.ok(crowd.length <= crowdBudget[tier]);
    for (const a of crowd.filter((a) => a.path))
      for (const [x, z] of a.path)
        assert.equal(
          streetAt(x, z),
          "walk",
          `walker off the sidewalk at ${x},${z}`,
        );
  }
});

test("the cable car line runs down the middle of a street, gauge and all", async () => {
  const { cableLine } = await import("../app/lib/sf-plan.mjs");
  for (let z = cableLine.from; z <= cableLine.to; z += 1)
    for (const dx of [-1.3, 0, 1.3])
      assert.equal(
        streetAt(cableLine.x + dx, z),
        "road",
        `off road at ${dx}, ${z}`,
      );
});

test("cable exchange service windows penetrate the masonry on all six elevations", async () => {
  const { scene } = await authoredModel("home-architecture");
  for (const [id, back, left, right] of [[13, -4.14, -3.15, 3.54], [14, -4.37, -3.87, 3.02]]) {
    const house = scene.getObjectByName(`Rowhouse_${id}_Root`);
    for (const [x, z, dx, dz] of [[.7, back - 2, 0, 1], [left - 2, 1, 1, 0], [right + 2, 1, -1, 0]]) {
      const eye = house.localToWorld(new Vector3(x, 14.6, z));
      const ray = new Raycaster(eye, new Vector3(dx, 0, dz));
      const [pane, room] = ray.intersectObject(house, true);
      assert.equal(pane.object.name, `Rowhouse_${id}_Glazing`);
      assert.ok(Math.abs(pane.distance - 2.07) < .01, "70 mm glazed reveal");
      assert.ok(room.distance - pane.distance > 5, "open machinery room beyond the sash");
    }
  }
  const target = scene.getObjectByName("Home_ExchangeLanternAnchor").getWorldPosition(new Vector3());
  assert.ok(target.distanceTo(new Vector3(...homeSite.anchors.Home_ExchangeLanternAnchor)) < .002);
  const house = scene.getObjectByName("Rowhouse_13_Root");
  for (const direction of [-1, 1]) {
    const [pane] = new Raycaster(target, new Vector3(0, 0, direction)).intersectObject(house, true);
    assert.equal(pane.object.name, "Rowhouse_13_Glazing");
    assert.ok(Math.abs(pane.distance - 2.365) < .015, "anchor bisects the sloping lantern glazing");
  }
});

test("the waterfront workshop has two real faceted rooms and the next address has recessed windows", async () => {
  const { scene } = await authoredModel("home-architecture");
  const workshop = scene.getObjectByName("Rowhouse_05_Root");
  const mechanic = scene.getObjectByName("Rowhouse_06_Root");
  const ray = new Raycaster();
  const crossSection = (house, x, y) => {
    ray.set(house.localToWorld(new Vector3(x, y, 9)), new Vector3(0, 0, -1));
    return ray.intersectObject(house, true).map(hit => ({
      ...hit, local: house.worldToLocal(hit.point.clone()),
    }));
  };
  for (const y of [5.31, 7.83]) {
    const [projectingPane, backing] = crossSection(workshop, .62, y);
    assert.equal(projectingPane?.object.name, "Rowhouse_05_Glazing");
    assert.ok(Math.abs(projectingPane.local.z - 7.09) < .008);
    assert.equal(backing?.object.name, "Rowhouse_05_Shell");
    assert.ok(projectingPane.local.z - backing.local.z > 3.4,
      "the copper bay has usable room depth behind both panes");
    const [wing] = crossSection(workshop, -1.72, y);
    assert.equal(wing?.object.name, "Rowhouse_05_Glazing");
    assert.ok(wing.local.z > 6.45 && wing.local.z < 6.70 &&
      Math.abs(wing.face.normal.x) > .5, "the shadowed wings are physically angled");
  }
  for (const y of [4.58, 7.72]) {
    const [recessedPane, backing] = crossSection(mechanic, .67, y);
    assert.equal(recessedPane?.object.name, "Rowhouse_06_Glazing");
    assert.ok(Math.abs(recessedPane.local.z - 5.915) < .008);
    assert.equal(backing?.object.name, "Rowhouse_06_Shell");
    assert.ok(recessedPane.local.z - backing.local.z > 2.3);
  }
  const [lowerWindow] = crossSection(mechanic, -1.37, 4.68);
  assert.equal(lowerWindow?.object.name, "Rowhouse_06_Glazing",
    "shutter frame preserves a real opening near the shop stair");
});
