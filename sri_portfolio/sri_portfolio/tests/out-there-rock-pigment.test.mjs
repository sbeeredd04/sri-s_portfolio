import assert from "node:assert/strict";
import test from "node:test";
import { Vector2, Vector3 } from "three";
import { shippedModel } from "./helpers/authored-model.mjs";

const { scene } = await shippedModel("/models/islands/out-there-original.glb");
const rock = scene.getObjectByName("rock");
const geometry = rock.geometry;
const { position, uv, color } = geometry.attributes;
const origin = new Vector3(0, 6, 0);
const worldPoint = (i) => new Vector3().fromBufferAttribute(position, i)
  .applyMatrix4(rock.matrixWorld).add(origin).multiplyScalar(1 / 1.56);

test("the decoded granite transfers the same metre projection across faces and seams", () => {
  assert(uv && uv.count === position.count);
  const vertices = new Map();
  let seams = 0;
  for (let i = 0; i < position.count; i++) {
    const { x, y, z } = worldPoint(i);
    const texel = new Vector2().fromBufferAttribute(uv, i);
    assert(Math.abs(texel.x - (x + .18 * z) / 2.8) < .012);
    assert(Math.abs(texel.y - (y - .78 * z + .11 * x) / 2.8) < .012);
    const key = [x, y, z].map((value) => value.toFixed(4)).join(",");
    const neighboringTexel = vertices.get(key);
    if (neighboringTexel) {
      assert(texel.distanceTo(neighboringTexel) < .002, "adjacent mineral faces share the projected UV");
      seams++;
    } else vertices.set(key, texel);
  }
  assert(seams > 100);
  const area = { front: [0, 0], cap: [0, 0] };
  for (let i = 0; i < geometry.index.count; i += 3) {
    const ids = [0,1,2].map((j) => geometry.index.getX(i+j));
    const [a,b,c] = ids.map(worldPoint);
    const normal = b.sub(a).cross(c.sub(a));
    const weight = normal.length();
    if (weight < .004) continue;
    const group = normal.z / weight > .75 ? area.front :
      normal.y / weight > .93 ? area.cap : null;
    if (!group) continue;
    const [u,v,w] = ids.map((id) => new Vector2().fromBufferAttribute(uv, id));
    group[0] += weight;
    const projected = v.sub(u).cross(w.sub(u)) * 2.8 ** 2;
    if (weight > .06)
      assert(projected > weight * .14, "the dominant visible face does not fold or collapse the tile");
    group[1] += projected;
  }
  assert(area.front[0]>30 && area.front[1] / area.front[0] > .65);
  assert(area.cap[0]>30 && area.cap[1] / area.cap[0] > .54);
});

test("vertex pigment is visibly darker at the plunge base than the neighboring dry flanks", () => {
  const wet = [], dry = [];
  for (let i = 0; i < position.count; i++) {
    const { x, y, z } = worldPoint(i);
    if (y < 3.6 || y > 5.7 || z < 8.0) continue;
    const offset = Math.abs(x + .45);
    const region = offset < 2.6 ? wet : offset > 5.2 && offset < 10 ? dry : null;
    if (region) region.push(color.getX(i)*.2126 + color.getY(i)*.7152 + color.getZ(i)*.0722);
  }
  const mean = (samples) => samples.reduce((sum,value) => sum + value, 0) / samples.length;
  assert(wet.length > 20 && dry.length > 20, "sample both real cliff regions");
  assert(mean(wet) < mean(dry) * .74, "splash base has a distinct dark damp value");
});
