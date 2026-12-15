import assert from "node:assert/strict";
import { test } from "node:test";
import { ShaderLib, Texture, Vector3 } from "three";
import { paths } from "../app/lib/tide-paths.mjs";
import { rainFilm } from "../app/lib/line-street.mjs";

function deck(t, mobile) {
  const maps = [new Texture(), new Texture(), new Texture()];
  const result = paths(maps, mobile);
  t.after(() => {
    result.dispose();
    for (const map of maps) map.dispose();
  });
  const floor = result.group.children.find((m) => m.material.normalMap);
  return { floor, film: result.film, group: result.group };
}

test("The rain layer meets the same grain on every plank, terrace and mitred bend", (t) => {
  const { floor, film } = deck(t, false);
  const base = floor.geometry.attributes;
  const wet = film.geometry.attributes;
  assert.deepEqual(floor.geometry.index.array, film.geometry.index.array);
  assert.deepEqual(base.uv.array, wet.uv.array);
  assert.equal(base.position.count, wet.tangent.count);
  film.updateMatrixWorld();
  const corner = new Vector3(),
    direction = new Vector3();
  for (let i = 0; i < base.position.count; i += 4) {
    const along = new Vector3()
      .fromBufferAttribute(base.position, i + 1)
      .sub(corner.fromBufferAttribute(base.position, i))
      .normalize();
    for (let j = i; j < i + 4; j++) {
      corner
        .fromBufferAttribute(wet.position, j)
        .applyMatrix4(film.matrixWorld);
      assert.ok(Math.abs(corner.y - 0.003) < 1e-5);
      assert.ok(Math.abs(corner.x - base.position.getX(j)) < 1e-5);
      assert.ok(Math.abs(corner.z - base.position.getZ(j)) < 1e-5);
      direction
        .fromBufferAttribute(wet.tangent, j)
        .transformDirection(film.matrixWorld);
      assert.ok(direction.dot(along) > 0.9999);
      assert.equal(wet.tangent.getW(j), 1);
    }
  }
  const dry = { fragmentShader: ShaderLib.standard.fragmentShader };
  floor.material.onBeforeCompile(dry);
  const joint = dry.fragmentShader.match(
    /float boardJoint\(float v\)[^}]+}/,
  )?.[0];
  assert.ok(joint && film.material.fragmentShader.includes(joint));
});

test("Wet grain reuses both floor textures and the existing single mirror budget", (t) => {
  for (const mobile of [true, false]) {
    const { group, floor, film } = deck(t, mobile);
    assert.equal(group.children.filter((m) => m.isReflector).length, 1);
    const target = film.getRenderTarget();
    assert.equal(target.width, mobile ? 288 : 640);
    assert.equal(target.height, 384);
    const { uniforms, fragmentShader } = film.material;
    assert.equal(uniforms.tDiffuse.value, target.texture);
    assert.equal(uniforms.grooves.value, floor.material.normalMap);
    assert.equal(uniforms.grainFinish.value, floor.material.roughnessMap);
    assert.equal(fragmentShader.match(/texture2D\(tDiffuse,/g).length, 5);
  }
});

test("The separate stone street works without timber attributes or a packed finish", (t) => {
  const normal = new Texture();
  const street = rainFilm(normal, false);
  t.after(() => {
    street.dispose();
    street.geometry.dispose();
    normal.dispose();
  });
  assert.equal(street.material.uniforms.grooves.value, normal);
  assert.equal(street.material.uniforms.grainFinish, undefined);
  assert.doesNotMatch(street.material.vertexShader, /tangent/);
});
