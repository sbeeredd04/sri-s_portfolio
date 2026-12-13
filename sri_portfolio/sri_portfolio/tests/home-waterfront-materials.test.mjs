import test from "node:test";
import assert from "node:assert/strict";
import { Color, DoubleSide, Raycaster, ShaderLib, Vector3 } from "three";
import { shippedModel } from "./helpers/authored-model.mjs";
import { homeSite } from "../app/lib/home-site.mjs";
import { dressHomeWaterfront } from "../app/components/personal/homeWaterfrontMaterials.mjs";

const { scene } = await shippedModel(homeSite.architecture.split("?")[0]);
function copyHouse(id, kind) {
  const group = scene.getObjectByName("Rowhouse_" + id + "_Root").clone(true);
  const mesh = group.getObjectByName("Rowhouse_" + id + "_" + kind);
  mesh.material = mesh.material.clone();
  return mesh;
}
test("six waterfront houses retain the earlier glazing and retrofit shaders with no new draw, material or texture", () => {
  for (const id of ["02", "03", "04", "05", "06", "07"])
    for (const kind of ["Glazing", "Shell"]) {
      const mesh = copyHouse(id, kind),
        original = mesh.material,
        geometry = mesh.geometry;
      mesh.material.onBeforeCompile = (shader) => {
        shader.fragmentShader += "\n// pre-existing local practical";
      };
      mesh.material.customProgramCacheKey = () => "existing";
      const opacity = original.opacity;
      dressHomeWaterfront(mesh, true);
      const key = mesh.material.customProgramCacheKey();
      dressHomeWaterfront(mesh, true);
      assert.equal(mesh.material.customProgramCacheKey(), key);
      assert.equal(mesh.material, original);
      assert.equal(mesh.geometry, geometry);
      assert.equal(mesh.material.opacity, opacity);
      assert.equal(mesh.material.map, null);
      const program = {
        vertexShader: ShaderLib.standard.vertexShader,
        fragmentShader: ShaderLib.standard.fragmentShader,
        uniforms: {},
      };
      mesh.material.onBeforeCompile(program);
      assert(
        program.fragmentShader.includes("// pre-existing local practical"),
      );
      assert(!program.fragmentShader.includes("float pane="));
      assert.equal(
        program.uniforms.uWharfWidth.value,
        mesh.parent.userData.width,
      );
      if (kind === "Shell" && [4, 6, 7].includes(Number(id))) {
        const anchor = new Vector3(
          ...homeSite.anchors["Home_Annex_" + id + "_Worklight"],
        ).sub(mesh.parent.position);
        assert(program.uniforms.uWharfLamp.value.distanceTo(anchor) < 0.001);
      }
      if (kind === "Glazing")
        assert(!program.fragmentShader.includes("softLamp="));
    }
  const untouched = copyHouse("12", "Glazing"),
    before = untouched.material.onBeforeCompile;
  dressHomeWaterfront(untouched, true);
  assert.equal(untouched.material.onBeforeCompile, before);
});
test("the decoded workshop has limestone panels with recessed joints and a clear, three-sided ground-floor bay", () => {
  const house = copyHouse("05", "Shell"),
    pos = house.geometry.attributes.position,
    colors = house.geometry.attributes.color,
    point = new Vector3();
  const stone = new Color("#cbc9bd"),
    courses = new Set();
  for (let i = 0; i < pos.count; i++) {
    point.fromBufferAttribute(pos, i).applyMatrix4(house.matrix);
    if (Math.abs(point.z - 5.982) > 0.031 || point.y < 1.02 || point.y > 9)
      continue;
    const diff = Math.hypot(
      colors.getX(i) - stone.r,
      colors.getY(i) - stone.g,
      colors.getZ(i) - stone.b,
    );
    if (diff < 0.10) courses.add(Math.round((point.y - 1.02) / 1.33));
  }
  assert.equal(courses.size, 7, "six full-height courses from the plinth to the eave");
  const glass = copyHouse("05", "Glazing"),
    g = glass.geometry.attributes.position,
    depths = [];
  for (let i = 0; i < g.count; i++) {
    point.fromBufferAttribute(g, i).applyMatrix4(glass.matrix);
    if (point.y > 1.46 && point.y < 3.3 && point.z > 5.97) depths.push(point.z);
  }
  assert(Math.max(...depths) - Math.min(...depths) > 0.72);
});

test("the optional tile is bound only to lot 04's sill pigment and height", () => {
  const finish = { tile: { value: null }, ready: { value: 0 } };
  for (const [id, kind] of [["03","Shell"],["04","Glazing"],["04","Shell"],["05","Shell"]]) {
    const mesh = copyHouse(id, kind);
    dressHomeWaterfront(mesh, false, finish);
    const shader = { uniforms: {}, vertexShader: ShaderLib.standard.vertexShader,
      fragmentShader: ShaderLib.standard.fragmentShader };
    mesh.material.onBeforeCompile(shader);
    if (id !== "04" || kind !== "Shell") {
      assert.equal(shader.uniforms.uPhotoSillTile, undefined);
      continue;
    }
    assert.equal(shader.uniforms.uPhotoSillTile, finish.tile);
    assert.equal(shader.uniforms.uPhotoSillReady, finish.ready);
    const {position, color}=mesh.geometry.attributes;
    const target=new Color("#8b6c50"), rgb=new Color(), p=new Vector3();
    let beam=0, header=0;
    for (let i=0; i<position.count; i++) {
      rgb.fromBufferAttribute(color,i);
      if (Math.hypot(rgb.r-target.r,rgb.g-target.g,rgb.b-target.b) > .009) continue;
      p.fromBufferAttribute(position,i).applyMatrix4(mesh.matrix);
      if (p.y>1.19 && p.y<1.54 && p.z>8.312 && p.z<8.498) beam++;
      else if (p.y>3.1 && p.z<6.2) header++;
    }
    assert.ok(beam>=8, "the real pass member carries the timber pigment");
    assert.ok(header>0, "the upper header reuses timber outside the pass-sill mask");
  }
});

test("the two waterside loggias per address have usable depth, guarded edges and full standing clearance", () => {
  const up = new Vector3(0, 1, 0);
  const down = new Vector3(0, -1, 0);
  const towardsWater = new Vector3(0, 0, 1);
  for (const id of ["02", "03", "07"]) {
    const house = scene.getObjectByName("Rowhouse_" + id + "_Root");
    const shell = house.getObjectByName("Rowhouse_" + id + "_Shell");
    const glazing = house.getObjectByName("Rowhouse_" + id + "_Glazing");
    for (const mesh of [shell, glazing]) mesh.material.side = DoubleSide;
    for (const floor of [3.68, 6.34]) {
      const doorway = -house.userData.width*.375/4;
      for (const offset of [-.44,0,.44]) {
        for (const height of [.05,1.05,1.95]) {
          const start=house.localToWorld(new Vector3(doorway+offset, floor+height, 5.68));
          const pass=new Raycaster(start, towardsWater, 0, .52);
          assert.equal(pass.intersectObjects([shell,glazing]).length,0, "clear doorway across the threshold");
        }
      }
      for (const x of [-2.1, 0, 2.1]) {
        const edgeRay = new Raycaster(house.localToWorld(new Vector3(x, floor+.8, 6.02)), towardsWater, 0, 2.4);
        const guard = edgeRay.intersectObject(glazing)[0];
        assert.ok(guard && guard.distance >= 1.52, "usable depth ends at a glazed guard");
        for (let step=0; step<=8; step++) {
          const z=6.06 + (guard.distance-.09)*step/8;
          const origin=house.localToWorld(new Vector3(x, floor+.035, z));
          assert.ok(new Raycaster(origin, down, 0, .06).intersectObject(shell).length, "supported floor");
          assert.equal(new Raycaster(origin, up, 0, 2.10).intersectObject(shell).length, 0, "clear upper landing");
        }
      }
    }
    const landingX = house.userData.width * (id === "02" ? -.32 : .32);
    for (const offset of [-.56, 0, .56]) {
      const origin = house.localToWorld(new Vector3(landingX+offset, 1.04, 6.46));
      assert.equal(new Raycaster(origin, up, 0, 2.23).intersectObject(shell).length, 0, "entry headroom");
    }
  }
});

test("the quay studio grows layered coastal planting behind both glass guards and clears the sliding exits", () => {
  const mesh = copyHouse("07", "Shell");
  const {position, color} = mesh.geometry.attributes;
  const leaves = ["607850", "91a37a", "466650"].map(hex => new Color("#" + hex));
  const p = new Vector3(), rgb = new Color();
  const crowns = [[], [], []];
  for (let i = 0; i < position.count; i++) {
    rgb.fromBufferAttribute(color, i);
    if (!leaves.some(c => Math.hypot(c.r-rgb.r, c.g-rgb.g, c.b-rgb.b) < .008)) continue;
    p.fromBufferAttribute(position, i).applyMatrix4(mesh.matrix);
    const lower = p.y < 6.34;
    const floor = lower ? 3.68 : 6.34;
    assert.ok(p.z > 7.15 && p.z < 8.13, "leaves clear the room approach and stay behind its guard");
    assert.ok(p.x < -2.33 || p.x > .20, "the full central doorway remains clear");
    assert.ok(!lower || p.x < -2.33, "the near terrace has an open length facing the water");
    crowns[lower ? 0 : (p.x < 0 ? 1 : 2)].push(p.y-floor);
  }
  for (const heights of crowns) {
    assert.ok(heights.length > 80, "each trough has separate crowns and leaf sprays");
    assert.ok(Math.min(...heights) > .41 && Math.min(...heights) < .45, "blades rise from the soil inside the mineral vessel");
    assert.ok(Math.max(...heights) > 1.36 && Math.max(...heights) < 2, "foliage rises above the balustrade and clears the soffit");
  }
});
