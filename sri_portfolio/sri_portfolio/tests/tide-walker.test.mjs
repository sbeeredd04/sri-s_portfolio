import assert from "node:assert/strict";
import test, { describe } from "node:test";
import { readFile } from "node:fs/promises";
import R from "@dimforge/rapier3d-compat";
import sharp from "sharp";
import { soleShadows } from "../app/lib/tide-contact.mjs";
import { bridgeRise, spans } from "../app/lib/tide-grade.mjs";
import { bridges } from "../app/lib/tide-survey.mjs";
import { tideDriver } from "../app/lib/tide-driver.mjs";
import {
  Group,
  PerspectiveCamera,
  AnimationMixer,
  Matrix4,
  Box3,
  Texture,
  Vector3,
  Raycaster,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "meshoptimizer";
import { BODY_RADIUS } from "../app/lib/night-walk.mjs";

for (const [asset, budget] of [
  ["walker", { bytes: 720_000, triangles: 60_000, draws: 10 }],
  ["traveller", { bytes: 1_350_000, triangles: 69_000, draws: 13 }],
]) {
  describe(asset + ".glb", () => {
    const traveller = asset === "traveller";
    const eyeMesh = traveller ? "Eyes" : "Human_HeadAndNeck";
    async function model() {
      const src = await readFile(
        new URL(`../public/tide/${asset}.glb`, import.meta.url),
      );
      const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
      // Node has no WebP image element. Preserve sampler metadata, mesh, skin and clips.
      loader.register((parser) => {
        parser.loadTextureImage = () => Promise.resolve(new Texture());
        return { name: "cloth_geometry" };
      });
      return {
        ...(await loader.parseAsync(
          src.buffer.slice(src.byteOffset, src.byteOffset + src.byteLength),
          "",
        )),
        length: src.length,
        bytes: src,
      };
    }

    test("The four gaits share one human rig and native scale within the traveller mesh budget", async () => {
      const { scene, animations, length } = await model();
      assert.ok(length < budget.bytes, length + " bytes");
      const data = scene.getObjectByName("NightWalker").userData;
      assert.deepEqual(
        animations.map((c) => c.name),
        ["Idle", "Walk", "Jog", "Run"],
      );
      assert.ok(
        data.walkStride > 1 &&
          data.jogStride > data.walkStride &&
          data.runStride > data.jogStride,
      );
      assert.ok(
        Math.abs(
          data.metresPerSecond * animations[1].duration - data.walkStride,
        ) < 0.0001,
      );
      const tracks = animations[0].tracks.map((t) => t.name).sort();
      for (const clip of animations) {
        assert.deepEqual(clip.tracks.map((t) => t.name).sort(), tracks);
        for (const name of [
          "Hips",
          "Chest",
          "Head",
          "UpperArm_L",
          "Forearm_R",
          "Foot_L",
          "Foot_R",
        ]) {
          const q = clip.tracks.find((t) => t.name === name + ".quaternion");
          assert.ok(q, name + " missing");
          assert.ok(q.values.every(Number.isFinite));
          assert.deepEqual(
            q.values.slice(0, 4),
            q.values.slice(-4),
            clip.name + " loops cleanly",
          );
        }
      }
      let triangles = 0,
        draws = 0;
      scene.traverse((m) => {
        if (!m.isMesh) return;
        assert.ok(m.isSkinnedMesh);
        draws++;
        triangles += m.geometry.index.count / 3;
      });
      assert.ok(triangles < budget.triangles, triangles + " triangles");
      assert.ok(draws <= budget.draws, draws + " draws");
      assert.ok(!scene.getObjectByName("Messenger"));
      for (const name of [
        "Human_Shirt",
        "Storm_Hood",
        "Backpack",
        "Human_Trousers",
      ]) {
        const m = scene.getObjectByName(name);
        assert.ok(m.material.normalMap);
        assert.ok(m.geometry.attributes.uv, name + " UVs");
        if (
          !traveller ||
          (name !== "Human_Shirt" && name !== "Human_Trousers")
        ) {
          assert.ok(m.geometry.attributes.color, name + " vertex colours");
        }
        assert.ok(
          m.geometry.attributes.skinWeight && m.geometry.attributes.skinIndex,
        );
      }
      if (traveller) {
        for (const name of [
          "Human_Shirt",
          "Human_Trousers",
          "Human_Shoe_L",
          "Human_Shoe_R",
        ]) {
          const part = scene.getObjectByName(name);
          assert.ok(
            part.material.map && part.geometry.attributes.uv,
            name + " base colour texture and UVs",
          );
        }
      }
      const pack = new Box3().setFromObject(
        scene.getObjectByName("Backpack"),
        true,
      );
      assert.ok(pack.min.z < -0.27 && pack.max.y > 1.39);
      const bounds = new Box3().setFromObject(scene, true);
      assert.ok(bounds.max.y > 1.69 && bounds.max.y < 1.82);
    });

    test("All four skinned poses fit the physical capsule throughout the cycle", async () => {
      const { scene, animations } = await model();
      const speed =
        scene.getObjectByName("NightWalker").userData.metresPerSecond;
      assert.ok(speed > 0);
      assert.ok(animations.some((a) => a.name === "Idle"));
      const point = new Vector3();
      for (const animation of animations) {
        const pose = new AnimationMixer(scene);
        pose.clipAction(animation).play();
        for (let i = 0; i < 48; i++) {
          pose.setTime((i / 48) * animation.duration);
          scene.updateMatrixWorld(true);
          scene.traverse((part) => {
            if (!part.isSkinnedMesh) return;
            let radius = 0;
            for (let j = 0; j < part.geometry.attributes.position.count; j++) {
              part.getVertexPosition(j, point).applyMatrix4(part.matrixWorld);
              radius = Math.max(radius, Math.hypot(point.x, point.z));
            }
            assert.ok(
              radius <= BODY_RADIUS,
              part.name + " exceeds collision bounds",
            );
          });
        }
        pose.stopAllAction();
      }
    });

    test("Both soles plant without drift, then Jog and Run lift into distinct flight phases", async () => {
      const { scene, animations } = await model();
      const data = scene.getObjectByName("NightWalker").userData;
      const point = new Vector3();
      const shoes = ["L", "R"].map((s) =>
        scene.getObjectByName("Human_Shoe_" + s),
      );
      const feet = ["L", "R"].map((s) => scene.getObjectByName("Foot_" + s));
      const poses = new AnimationMixer(scene);
      for (const [name, stance, minLift, maxLift, minFlight] of [
        ["Idle", 1, 0, 0.001, 0],
        ["Walk", 15 / 28, 0.06, 0.085, 0],
        ["Jog", 9 / 24, 0.12, 0.16, 0.012],
        ["Run", 7 / 32, 0.2, 0.24, 0.03],
      ]) {
        const clip = animations.find((a) => a.name === name);
        const stride = data[name.toLowerCase() + "Stride"] || 0;
        poses.clipAction(clip).play();
        const footprints = new Map();
        let highest = 0,
          flight = 0;
        for (let i = 0; i < 96; i++) {
          const t = i / 96;
          scene.rotation.y = Math.PI;
          scene.position.z = -t * stride;
          poses.setTime(t * clip.duration);
          scene.updateMatrixWorld(true);
          const ground = shoes.map((shoe, j) => {
            const y = new Box3().setFromObject(shoe, true).min.y;
            assert.ok(y > -0.004, name + " boot below floor");
            highest = Math.max(highest, y);
            const phase = t + j / 2;
            if (phase % 1 <= stance) {
              assert.ok(Math.abs(y) < 0.004, name + " contact");
              const key = j + "-" + Math.floor(phase);
              const z = feet[j].getWorldPosition(point).z;
              if (!footprints.has(key)) footprints.set(key, z);
              assert.ok(
                Math.abs(z - footprints.get(key)) < 0.004,
                name + " ankle drift",
              );
            }
            return y;
          });
          flight = Math.max(flight, Math.min(...ground));
        }
        assert.ok(
          highest >= minLift && highest < maxLift,
          name + " toe clearance",
        );
        assert.ok(
          minFlight ? flight > minFlight : flight < 0.004,
          name + " aerial phase",
        );
        poses.stopAllAction();
      }
    });

    test("Idle keeps both knees relaxed and the trouser fronts smooth", async () => {
      const { scene, animations } = await model();
      const mixer = new AnimationMixer(scene);
      const idle = animations.find((clip) => clip.name === "Idle");
      mixer.clipAction(idle).play();
      const joint = (name) =>
        scene.getObjectByName(name).getWorldPosition(new Vector3());
      const cloth = scene.getObjectByName("Human_Trousers");
      const ray = new Raycaster();
      for (let i = 0; i < 32; i++) {
        mixer.setTime((i * idle.duration) / 32);
        scene.updateMatrixWorld(true);
        for (const side of ["L", "R"]) {
          const hip = joint("Thigh_" + side);
          const knee = joint("Shin_" + side);
          const ankle = joint("Foot_" + side);
          const upper = knee.clone().sub(hip);
          const lower = ankle.sub(knee);
          const degrees = (upper.angleTo(lower) * 180) / Math.PI;
          assert.ok(
            degrees > 3 && degrees < 8,
            side + " knee in relaxed stance",
          );
          assert.ok(
            lower.z < -0.012 && lower.z > -0.03,
            side + " knee faces forward",
          );

          // Sample the visible silhouette at peak weight transfer. The old
          // gathered bands made ridges up to 10 mm high over a 24 mm span.
          if (i !== 8 && i !== 24) continue;
          const front = Array.from({ length: 17 }, (_, row) => {
            ray.set(
              new Vector3(knee.x, knee.y + 0.012 * (row - 8), 0.5),
              new Vector3(0, 0, -1),
            );
            const [hit] = ray.intersectObject(cloth, false);
            assert.ok(hit, side + " trouser panel covers knee");
            return hit.point.z;
          });
          for (let j = 1; j < front.length - 1; j++) {
            const mid = (front[j - 1] + front[j + 1]) / 2;
            assert.ok(
              Math.abs(front[j] - mid) < 0.003,
              side + " front drapes smoothly",
            );
          }
        }
      }
    });

    test("The side-view poses extend on contact, compress under load and clear the passing knee", async () => {
      const { scene, animations } = await model();
      const mixer = new AnimationMixer(scene);
      const joint = (name) =>
        scene.getObjectByName(name).getWorldPosition(new Vector3());
      for (const gait of ["Walk", "Jog", "Run"]) {
        const clip = animations.find((c) => c.name === gait);
        const action = mixer.clipAction(clip).play();
        for (const [side, other, half] of [
          ["L", "R", 0],
          ["R", "L", 0.5],
        ]) {
          const sample = (phase) => {
            mixer.setTime((half + phase) * clip.duration);
            const hip = joint("Thigh_" + side);
            const knee = joint("Shin_" + side);
            const ankle = joint("Foot_" + side);
            const flexion =
              (knee.clone().sub(hip).angleTo(ankle.sub(knee)) * 180) / Math.PI;
            return {
              flexion,
              height: joint("Hips").y,
              knees: knee.z - joint("Shin_" + other).z,
              trail: joint("Foot_" + other).z,
              wrist: joint("Hand_" + other).z,
            };
          };
          const contact = sample(0);
          const down = sample(1 / 8);
          const pass = sample(2 / 8);
          const up = sample(3 / 8);
          assert.ok(
            down.flexion > contact.flexion + 9,
            gait + " absorbs the step",
          );
          assert.ok(
            Math.max(pass.height, up.height) > down.height + 0.02,
            gait + " hips rise after loading",
          );
          assert.ok(
            contact.knees > 0.07 && contact.trail < -0.2,
            gait + " opposite leg trails at contact",
          );
          if (gait === "Walk") {
            assert.ok(
              contact.flexion > 6 && contact.flexion < 10,
              "long lead leg without locking",
            );
            assert.ok(pass.knees < -0.08, "swing knee passes the support leg");
            assert.ok(
              contact.wrist > 0.24 && Math.abs(pass.wrist) < 0.09,
              "arm returns alongside the body",
            );
            for (let tick = 8; tick <= 12; tick++) {
              const { flexion } = sample(tick / 32);
              assert.ok(
                flexion > 2 && flexion < 10,
                side + " supports the body through midstance without locking",
              );
            }
          } else if (gait === "Jog") {
            assert.ok(
              up.flexion > 4 && up.flexion < 15,
              "leg extends into toe-off",
            );
          } else {
            for (const { flexion } of [sample(7 / 32), pass]) {
              assert.ok(
                flexion > 6 && flexion < 19,
                side + " pushes off before the heel folds up",
              );
            }
          }
        }
        action.stop();
      }
    });

    test("Each boot travels back before landing and the arms pump progressively higher at speed", async () => {
      const { scene, animations } = await model();
      const data = scene.getObjectByName("NightWalker").userData;
      const poses = new AnimationMixer(scene);
      const point = new Vector3();
      function height(name) {
        return scene.getObjectByName(name).getWorldPosition(point).y;
      }
      let previous = -Infinity;
      for (const [name, speed] of [
        ["Walk", 1.16],
        ["Jog", 2.32],
        ["Run", 4.85],
      ]) {
        const clip = animations.find((animation) => animation.name === name);
        const stepsPerMinute =
          (120 * speed) / data[name.toLowerCase() + "Stride"];
        assert.ok(stepsPerMinute > 115 && stepsPerMinute < 225);
        poses.clipAction(clip).play();
        let heightAtDrive = Infinity;
        for (const side of ["L", "R"]) {
          const ankle = scene.getObjectByName("Foot_" + side);
          const offset = side === "L" ? 1 : 0.5;
          const ankleZ = (phase) => {
            poses.setTime((phase + offset) * clip.duration);
            return ankle.getWorldPosition(point).z;
          };
          const extended = ankleZ(-0.05);
          assert.ok(
            extended > ankleZ(0) + 0.01,
            name + " foot sweeps into contact",
          );
          const hand = "Hand_" + side;
          const back = scene.getObjectByName(hand).getWorldPosition(point).z;
          ankleZ(-0.56);
          const reach = scene.getObjectByName(hand).getWorldPosition(point).z;
          assert.ok(back < -0.12 && reach > 0.18, name + " opposite arm leads");
          heightAtDrive = Math.min(
            heightAtDrive,
            height(hand) - height("Hips"),
          );
        }
        assert.ok(heightAtDrive > previous + 0.06, name + " elbow folds");
        previous = heightAtDrive;
        poses.stopAllAction();
      }
      assert.ok(previous > 0.2, "running wrist clears the hip by 20 cm");
    });

    // Sample horizontal sections of both hips through every cycle. This caught
    // fabric poking through the untapered coat at the rear of the right thigh.
    test("the coat covers the trouser waistband in motion", async () => {
      const { scene, animations } = await model();
      const pose = new AnimationMixer(scene);

      const hip = scene.getObjectByName("Hips");
      const layers = ["Human_Shirt", "Human_Trousers"].map((name) =>
        scene.getObjectByName(name),
      );
      const mid = new Vector3();
      for (const clip of animations) {
        pose.clipAction(clip).play();
        for (let i = 0; i < 16; i++) {
          pose.setTime((clip.duration * i) / 16);
          scene.updateMatrixWorld(true);
          hip.getWorldPosition(mid);
          for (const s of [-1, 1]) {
            for (const h of [-0.024, 0.023]) {
              const from = mid.clone().add(new Vector3(s * 0.106, h, -0.42));
              const hit = new Raycaster(
                from,
                new Vector3(0, 0, 1),
              ).intersectObjects(layers, false)[0];
              assert.equal(
                hit?.object.name,
                "Human_Shirt",
                String([clip.name, i, s, h]),
              );
            }
          }
        }
        pose.stopAllAction();
      }
    });

    if (!traveller) {
      test("Both eyes expose the iris, pupil and sclera above the cheeks, with the collar below the jaw", async () => {
        const { scene } = await model();
        scene.updateMatrixWorld(true);
        const head = scene.getObjectByName("Human_HeadAndNeck");
        const hair = scene.getObjectByName("Tide_Curls");
        const hood = scene.getObjectByName("Storm_Hood");
        const ray = new Raycaster();
        for (const sign of [-1, 1]) {
          const sample = (x) => {
            ray.set(new Vector3(sign * x, 1.619, 0.25), new Vector3(0, 0, -1));
            const hit = ray.intersectObjects([head, hair, hood], false)[0];
            assert.equal(hit.object.name, head.name);
            return head.geometry.attributes.color.getX(hit.face.a);
          };
          for (const x of [0.019, 0.046])
            assert.ok(sample(x) > 0.65, "white of eye");
          for (const x of [0.026, 0.038]) {
            const red = sample(x);
            assert.ok(red > 0.13 && red < 0.28, "warm brown iris");
          }
          for (const x of [0.029, 0.032, 0.034])
            assert.ok(sample(x) < 0.025, "unbroken pupil");
        }
        const p = new Vector3();
        let lip = -Infinity;
        for (let j = 0; j < hood.geometry.attributes.position.count; j++) {
          hood.getVertexPosition(j, p).applyMatrix4(hood.matrixWorld);
          if (p.z > 0.03 && Math.abs(p.x) < 0.05) lip = Math.max(lip, p.y);
        }
        assert.ok(lip > 1.438 && lip < 1.497, "at least 27 mm below the chin");
      });

      test("Blink draws the lids over both static pupils and closes across the whites", async () => {
        const { scene } = await model();
        scene.updateMatrixWorld(true);
        const face = scene.getObjectByName("Human_HeadAndNeck");
        const key = face.morphTargetDictionary.Blink;
        assert.equal(face.morphTargetInfluences[key], 0, "eyes open at rest");
        const color = face.geometry.attributes.color;
        const ray = new Raycaster();
        for (const side of [-1, 1]) {
          for (const x of [0.019, 0.026, 0.032, 0.038, 0.042, 0.045]) {
            ray.set(new Vector3(side * x, 1.619, 0.25), new Vector3(0, 0, -1));
            const [open] = ray.intersectObject(face, false);
            if (x === 0.032)
              assert.ok(color.getX(open.face.a) < 0.025, "pupil");
            if (x === 0.019 || x >= 0.042)
              assert.ok(color.getX(open.face.a) > 0.65, "white");
            face.morphTargetInfluences[key] = 1;
            const closed = ray.intersectObject(face, false);
            const lid = color.getX(closed[0].face.a);
            // The higher outer lash crosses this ray on only one side.
            if (x === 0.045 && side === 1)
              assert.ok(lid > 0.04 && lid < 0.09, "outer lash");
            else assert.ok(lid > 0.27 && lid < 0.65, "lid skin");
            assert.ok(closed[0].distance < open.distance, "lid over cornea");
            const fixed = closed.find(
              (hit) => hit.faceIndex === open.faceIndex,
            );
            assert.ok(
              fixed && fixed.point.distanceTo(open.point) < 1e-6,
              "eye stays put",
            );
            face.morphTargetInfluences[key] = 0;
          }
        }
      });

      test("the compressed stubble map stays on the jaw and off the neck and eyes", async () => {
        const { scene, bytes, parser } = await model();
        scene.updateMatrixWorld(true);
        const head = scene.getObjectByName("Human_HeadAndNeck");
        assert.ok(head.material.map && head.geometry.attributes.uv);
        const gltf = parser.json;
        const skin = gltf.materials.find((m) => m.name === head.material.name);
        const texture =
          gltf.textures[skin.pbrMetallicRoughness.baseColorTexture.index];
        const image = gltf.images[texture.extensions.EXT_texture_webp.source];
        const view = gltf.bufferViews[image.bufferView];
        const start = 28 + bytes.readUInt32LE(12) + view.byteOffset;
        const { data, info } = await sharp(
          bytes.subarray(start, start + view.byteLength),
        )
          .removeAlpha()
          .raw()
          .toBuffer({ resolveWithObject: true });
        function sample(x, y) {
          const ray = new Raycaster(
            new Vector3(x, y, 0.29),
            new Vector3(0, 0, -1),
          );
          const [hit] = ray.intersectObject(head, false);
          const u = Math.floor(hit.uv.x * info.width);
          const v = Math.floor(hit.uv.y * info.height);
          const region = [];
          for (let j = v - 5; j <= v + 5; j++) {
            for (let i = u - 5; i <= u + 5; i++) {
              region.push(data[(j * info.width + i) * info.channels]);
            }
          }
          return {
            min: Math.min(...region),
            max: Math.max(...region),
            mean: region.reduce((sum, b) => sum + b, 0) / region.length,
          };
        }
        for (const sign of [-1, 1]) {
          const jaw = sample(sign * 0.021, 1.54);
          assert.ok(
            jaw.mean < 235 && jaw.max - jaw.min > 48,
            "short stubble over the cheek contour",
          );
          assert.ok(sample(sign * 0.019, 1.51).min > 248, "plain neck");
          assert.ok(sample(sign * 0.032, 1.619).min > 248, "plain cornea");
          assert.ok(sample(sign * 0.034, 1.596).mean > 245, "smooth cheek");
        }
      });
    } else {
      test("the active scene loads only the new traveller with its baked maps and action set", async () => {
        const source = await readFile(
          new URL("../app/components/personal/TideScene.jsx", import.meta.url),
          "utf8",
        );
        assert.match(source, /\/tide\/traveller\.glb/);
        assert.doesNotMatch(source, /\/tide\/walker\.glb/);
        const { scene, parser } = await model();
        assert.equal(
          scene.getObjectByName("NightWalker").userData.units,
          "metres",
        );
        const json = parser.json;
        assert.ok(json.images.length > 0);
        for (const map of json.images) {
          assert.equal(map.mimeType, "image/webp");
          assert.ok(Number.isInteger(map.bufferView), "embedded " + map.name);
        }
        for (const name of [
          "Eyes",
          "Brows",
          "Lashes",
          "Human_HeadAndNeck",
          "HairStrands",
          "Human_Hands",
        ]) {
          assert.ok(
            scene.getObjectByName(name).material.map,
            name + " texture",
          );
        }
        assert.ok(scene.getObjectByName("Eyes").material.emissiveMap);
        for (const name of [
          "Skin",
          "Espresso waves",
          "Hair",
          "Brows",
          "Lashes",
        ]) {
          const material = json.materials.find((m) => m.name === name);
          const tint = material.pbrMetallicRoughness.baseColorFactor;
          assert.ok(
            tint?.slice(0, 3).every((v) => v > 0 && v < 1),
            name,
          );
        }
      });

      test("both boots plant on the climb, crest and descent of the Fieldnotes bridge", async (t) => {
        // Start on the level apron, facing away from Home. Read the same
        // surveyed span as the bridge mesh and walk it in reverse.
        const span = spans[bridges.findIndex((b) => b.from === "fieldnotes")];
        const { x, z, dx, dz, length, peak } = span;
        const angle = Math.atan2(-dx, -dz);
        const point = new Vector3();
        for (const [gait, stance] of [
          ["walk", 15 / 28],
          ["run", 7 / 32],
        ]) {
          let queries = 0;
          const { avatar, ctl, driver, options, sample, stick } =
            await walkingRig(t, {
              grade(x, z, normal) {
                queries++;
                return bridgeRise(x, z, normal);
              },
            });
          stick.current.d = 0;
          const { body } = driver.frame(1 / 30, options);
          Object.assign(body, {
            x: x + length * dx,
            z: z + length * dz,
            angle,
            yaw: angle + Math.PI,
          });
          ctl.held.add("w");
          if (gait === "run") ctl.held.add("shift");
          const feet = ["L", "R"].map((side) => ({
            boot: avatar.getObjectByName("Human_Shoe_" + side),
            contacts: new Set(),
            lift: 0,
          }));
          let remaining = length;
          for (let frame = 0; frame < 900 && remaining > 0; frame++) {
            queries = 0;
            driver.frame(1 / 30, options);
            assert.ok(
              queries <= 16,
              "grade samples must stay independent of mesh density",
            );
            remaining = (body.x - x) * dx + (body.z - z) * dz;
            avatar.updateMatrixWorld(true);
            const rise = bridgeRise(body.x, body.z);
            assert.ok(Math.abs(avatar.position.y - rise) < 0.001);
            const slope = remaining > length / 2 ? "up" : "down";
            for (const [i, foot] of feet.entries()) {
              // A bounding box cannot distinguish a buried toe from a
              // properly tilted boot. Measure the board below every vertex.
              const { boot } = foot;
              const count = boot.geometry.attributes.position.count;
              let clearance = Infinity;
              for (let j = 0; j < count; j++) {
                boot.getVertexPosition(j, point).applyMatrix4(boot.matrixWorld);
                clearance = Math.min(
                  clearance,
                  point.y - bridgeRise(point.x, point.z),
                );
              }
              const phase = (sample.phase + i * 0.5) % 1;
              const label = [gait, boot.name, body.z, phase, clearance].join(
                " ",
              );
              assert.ok(clearance > -0.001, "below deck " + label);
              if (rise <= 0) continue;
              foot.lift = Math.max(foot.lift, clearance);
              if (phase >= stance) continue;
              assert.ok(clearance < 0.001, "missed contact " + label);
              foot.contacts.add(rise > peak - 0.06 ? "crest" : slope);
            }
          }
          assert.ok(remaining <= 0, "reaches the far apron");
          for (const { contacts, lift } of feet) {
            assert.deepEqual([...contacts], ["up", "crest", "down"]);
            assert.ok(
              lift > (gait === "run" ? 0.15 : 0.025),
              "boot clears the deck in swing",
            );
          }
        }
      });

      test("the inner sleeves follow both forearms through the full arm swing", async () => {
        const { scene, animations } = await model();
        const coat = scene.getObjectByName("Human_Shirt");
        const { index, attributes } = coat.geometry;
        const points = Array.from(
          { length: attributes.position.count },
          () => new Vector3(),
        );
        // A row of inner cuff vertices had joined the hips. Inspect the
        // exported triangles in motion, including both shoulder seams.
        for (const clip of animations) {
          const mixer = new AnimationMixer(scene);
          mixer.clipAction(clip).play();
          let longestSquared = 0;
          for (let frame = 0; frame < 32; frame++) {
            mixer.setTime((frame * clip.duration) / 32);
            scene.updateMatrixWorld(true);
            for (let i = 0; i < points.length; i++) {
              coat
                .getVertexPosition(i, points[i])
                .applyMatrix4(coat.matrixWorld);
            }
            for (let i = 0; i < index.count; i += 3) {
              const a = points[index.getX(i)];
              const b = points[index.getX(i + 1)];
              const c = points[index.getX(i + 2)];
              longestSquared = Math.max(
                longestSquared,
                a.distanceToSquared(b),
                b.distanceToSquared(c),
                c.distanceToSquared(a),
              );
            }
          }
          mixer.stopAllAction();
          assert.ok(
            longestSquared < 0.05 ** 2,
            clip.name + " stretched a jacket edge beyond 5 cm",
          );
        }
      });

      test("the packed portrait retains the shorter nose and jaw of the fitted head", async () => {
        const { scene } = await model();
        scene.updateMatrixWorld(true);
        const face = scene.getObjectByName("Human_HeadAndNeck");
        const eyes = scene.getObjectByName("Eyes");
        const eye = new Box3();
        const p = new Vector3();
        for (let i = 0; i < eyes.geometry.attributes.position.count; i++) {
          eyes.getVertexPosition(i, p).applyMatrix4(eyes.matrixWorld);
          if (p.x > 0) eye.expandByPoint(p);
        }
        // Compare the actual sculpt to the eye spacing in the bind pose.
        // An unchanged head bone alone misses an elongated lower face.
        const origin = eye.getCenter(new Vector3());
        const spacing = origin.x * 2;
        const nose = new Vector3();
        let chin = Infinity;
        for (let i = 0; i < face.geometry.attributes.position.count; i++) {
          face.getVertexPosition(i, p).applyMatrix4(face.matrixWorld);
          if (Math.abs(p.x) > 0.035 || p.z < 0.115) continue;
          if (p.y < origin.y && p.z > nose.z) nose.copy(p);
          chin = Math.min(chin, p.y);
        }
        const tip = (origin.y - nose.y) / spacing;
        const jaw = (origin.y - chin) / spacing;
        assert.ok(tip > 0.51 && tip < 0.66, "nose tip");
        assert.ok(jaw > 1.75 && jaw < 2, "chin");
        assert.equal(
          face.geometry.attributes.color.count,
          face.geometry.attributes.position.count,
        );
      });

      test("the fringe meets the temple in the front portrait, even at full wind", async () => {
        const { scene, animations } = await model();
        const mixer = new AnimationMixer(scene);
        mixer
          .clipAction(animations.find((clip) => clip.name === "Idle"))
          .play();
        mixer.update(0);
        scene.updateMatrixWorld(true);
        const fringe = scene.getObjectByName("HairStrands");
        const head = scene.getObjectByName("Human_HeadAndNeck");
        const undercut = scene.getObjectByName("Tide_Curls");
        const eye = new Vector3(0, 1.62, 0.77);
        const ray = new Raycaster();
        // Sample across the gap where the background showed through the
        // alpha-cut underlayer between the side lock and the right temple.
        for (const gust of [0, 1]) {
          for (const layer of [fringe, undercut])
            layer.morphTargetInfluences[layer.morphTargetDictionary.Wind] =
              gust;
          for (const x of [0.094, 0.096, 0.098]) {
            for (const y of [1.615, 1.617, 1.619]) {
              ray.set(eye, new Vector3(x, y, 0.09).sub(eye).normalize());
              const [hit] = ray.intersectObjects(
                [head, fringe, undercut],
                false,
              );
              assert.equal(
                hit?.object.name,
                fringe.name,
                [x, y, gust].join(","),
              );
            }
          }
        }
      });

      test("the lids cover each cornea at full blink, including while looking to either side", async () => {
        const { scene } = await model();
        const skin = scene.getObjectByName("Human_HeadAndNeck");
        const eyes = scene.getObjectByName("Eyes");
        scene.updateMatrixWorld(true);
        for (const side of [-1, 1]) {
          for (const look of ["LookLeft", "LookRight"]) {
            eyes.morphTargetInfluences[eyes.morphTargetDictionary[look]] = 1;
            for (const closed of [0, 1]) {
              skin.morphTargetInfluences[skin.morphTargetDictionary.Blink] =
                closed;
              for (const h of [1.614, 1.616, 1.618]) {
                const ray = new Raycaster(
                  new Vector3(side * 0.035, h, 0.31),
                  new Vector3(0, 0, -1),
                );
                const hit = ray.intersectObjects([skin, eyes], false)[0];
                assert.equal(hit?.object.name, closed ? skin.name : eyes.name);
              }
            }
            eyes.morphTargetInfluences[eyes.morphTargetDictionary[look]] = 0;
          }
        }
      });

      test("eyelashes track the animated lids and both layers of hair share the same wind", async (t) => {
        const { avatar, stick, driver, options } = await walkingRig(t);
        const get = (name, key) => {
          const o = avatar.getObjectByName(name);
          return o.morphTargetInfluences[o.morphTargetDictionary[key]];
        };
        stick.current.d = 1;
        let blink = 0,
          wind = 0;
        for (let i = 0; i < 220; i++) {
          driver.frame(1 / 60, options);
          const lid = get("Human_HeadAndNeck", "Blink"),
            locks = get("HairStrands", "Wind");
          assert.equal(lid, get("Lashes", "Blink"));
          assert.equal(locks, get("Tide_Curls", "Wind"));
          blink = Math.max(blink, lid);
          wind = Math.max(wind, locks);
        }
        assert.ok(blink > 0.95 && wind > 0.3);
        driver.frame(1 / 60, { ...options, still: true });
        assert.equal(get("Lashes", "Blink"), 0);
        assert.equal(get("HairStrands", "Wind"), 0);
      });
    }

    async function walkingRig(t, deck) {
      await R.init();
      const assets = await model();
      const avatar = assets.scene;
      const ctl = {
        sequence: 0,
        place: "home",
        id: "home",
        mode: "walk",
        view: "walk",
        progress: 0,
        pins: {},
        held: new Set(),
        taps: new Map(),
        location() {},
        nearby() {},
      };
      const stick = { current: { x: 0, d: 0.5 } };
      const driver = tideDriver({
        deck,
        R,
        assets,
        avatar,
        ctl,
        stick,
        camera: new PerspectiveCamera(58, 1.4, 0.045, 550),
        shadow: new Group(),
        gl: { domElement: { clientWidth: 1440 } },
      });
      t.after(() => driver.dispose());
      const strides = avatar.getObjectByName("NightWalker").userData;
      const sample = {};
      const options = {
        active: true,
        paused: false,
        explore: true,
        still: false,
        drive: (e) => Object.assign(sample, e),
      };
      return { avatar, ctl, stick, driver, strides, options, sample };
    }

    if (traveller)
      test("The hands clear the trouser mesh in the live walk, jog and run", async (t) => {
        const { avatar, ctl, driver, options, stick, sample } =
          await walkingRig(t);
        const { MeshBVH } = await import("three-mesh-bvh");
        const hands = avatar.getObjectByName("Human_Hands");
        const legs = avatar.getObjectByName("Human_Trousers");
        const sleeve = avatar.getObjectByName("UpperArm_L");
        const pose = (mesh) => {
          const g = mesh.geometry.clone();
          const p = new Vector3();
          const pos = g.attributes.position;
          const update = () => {
            for (let i = 0; i < pos.count; i++) {
              mesh.getVertexPosition(i, p).applyMatrix4(mesh.matrixWorld);
              pos.setXYZ(i, p.x, p.y, p.z);
            }
            g.computeBoundingBox();
            g.boundsTree?.refit();
          };
          update();
          g.boundsTree = new MeshBVH(g);
          t.after(() => g.dispose());
          return { g, update };
        };
        avatar.updateMatrixWorld(true);
        const h = pose(hands),
          l = pose(legs);
        const world = new Matrix4();
        const hit = [];
        for (const pace of ["walk", "jog", "run"]) {
          ctl.held.clear();
          if (pace === "walk") ctl.held.add("w");
          stick.current = {
            x: 0,
            d: pace === "walk" ? 0 : 1,
            sprint: pace === "run" ? 1 : 0,
          };
          for (let i = 0; i < 192; i++) {
            driver.frame(1 / 120, options);
            avatar.updateMatrixWorld(true);
            h.update();
            l.update();
            if (l.g.boundsTree.intersectsGeometry(h.g, world))
              hit.push(pace + " " + i);
          }
          assert.ok(
            Math.abs(
              sample.speed - { walk: 1.48, jog: 2.32, run: 4.85 }[pace],
            ) < 0.02,
            pace + " " + sample.speed,
          );
        }
        assert.deepEqual(hit, []);
        const before = sleeve.quaternion.clone();
        for (let i = 0; i < 4; i++)
          driver.frame(1 / 120, { ...options, paused: true });
        assert.ok(before.angleTo(sleeve.quaternion) < 1e-5);
      });

    test("Both hands curl progressively in the live jog and run, then relax on stopping", async (t) => {
      const { avatar, ctl, driver, options, stick } = await walkingRig(t);
      const hands = avatar.getObjectByName("Human_Hands");
      const curl = hands.morphTargetDictionary.Curl;
      const grip = () => hands.morphTargetInfluences[curl];
      const advance = () => {
        for (let i = 0; i < 36; i++) driver.frame(1 / 60, options);
        return grip();
      };
      // Measure the furthest fingertip from each wrist on the skinned mesh.
      const reach = (side) => {
        avatar.updateMatrixWorld(true);
        const bone = avatar.getObjectByName("Hand_" + side);
        const wrist = bone.getWorldPosition(new Vector3());
        const index = hands.skeleton.bones.indexOf(bone);
        let length = 0;
        const p = new Vector3();
        const { skinIndex } = hands.geometry.attributes;
        for (let i = 0; i < skinIndex.count; i++) {
          if (skinIndex.getX(i) !== index) continue;
          hands.getVertexPosition(i, p).applyMatrix4(hands.matrixWorld);
          length = Math.max(length, p.distanceTo(wrist));
        }
        return length;
      };
      assert.equal(advance(), 0);
      const open = ["L", "R"].map(reach);
      ctl.held.add("w");
      const jog = advance();
      assert.ok(jog > 0.3 && jog < 0.8);
      ctl.held.add("shift");
      assert.ok(advance() > 0.98);
      for (const [i, side] of ["L", "R"].entries()) {
        assert.ok(
          open[i] - reach(side) > 0.03,
          "fingertips draw toward the palm",
        );
      }
      ctl.held.clear();
      stick.current.d = 0;
      assert.ok(advance() < 0.01);
    });

    test("One instanced contact pass follows the animated heel and toe and hides in first person", async (t) => {
      const { avatar, ctl, driver, options } = await walkingRig(t);
      const contact = soleShadows(avatar);
      t.after(() => contact.dispose());
      const { mesh } = contact;
      assert.ok(mesh.isInstancedMesh);
      assert.equal(mesh.count, 2);
      assert.equal(
        mesh.geometry.index.count * mesh.count,
        12,
        "four triangles",
      );
      const { heels, toes } = mesh.material.uniforms;

      // Find the two tread extremes on the skinned mesh independently of
      // the shader's foot-space calculation, then track those same vertices.
      avatar.updateMatrixWorld(true);
      const points = ["L", "R"].flatMap((side, i) => {
        const boot = avatar.getObjectByName("Human_Shoe_" + side);
        const point = (j) =>
          boot
            .getVertexPosition(j, new Vector3())
            .applyMatrix4(boot.matrixWorld);
        const floor = new Box3().setFromObject(boot, true).min.y;
        const sole = Array.from(
          { length: boot.geometry.attributes.position.count },
          (_, j) => ({ j, p: point(j) }),
        )
          .filter(({ p }) => p.y <= floor + 0.001)
          .sort((a, b) => a.p.z - b.p.z);
        return [
          { read: () => point(sole[0].j), value: heels.value[i] },
          { read: () => point(sole.at(-1).j), value: toes.value[i] },
        ];
      });
      ctl.held.add("w");
      ctl.held.add("shift");
      for (let frame = 0; frame < 72; frame++) {
        driver.frame(1 / 60, options);
        contact.update();
        assert.ok(mesh.visible);
        avatar.updateMatrixWorld(true);
        for (const p of points) {
          assert.ok(
            p.value.distanceTo(p.read()) < 0.001,
            "matches the rendered tread",
          );
          p.start ??= p.value.clone();
          p.max = Math.max(p.max ?? 0, p.value.y);
          p.min = Math.min(p.min ?? Infinity, p.value.y);
        }
      }
      for (const { start, value, min, max } of points) {
        assert.ok(start.distanceTo(value) > 3, "travels with the walker");
        assert.ok(min < 0.001 && max > 0.15, "lifts and lands");
      }
      for (const first of [true, false]) {
        ctl.firstPerson = first;
        driver.frame(1 / 60, options);
        contact.update();
        assert.equal(mesh.visible, !first);
      }
    });

    test("The guided gait plants each boot independently at high and low frame rates", async (t) => {
      for (const fps of [20, 60]) {
        const { avatar, ctl, stick, driver, options, sample } =
          await walkingRig(t);
        // Reproduce the tour's straight-line speed on clear paving. It mixes
        // Jog and Run, whose different stance times make raw poses slide.
        ctl.held.add("shift");
        stick.current.d = 3.62 / 4.85;
        const feet = ["L", "R"].map((side) => ({
          ankle: avatar.getObjectByName("Foot_" + side),
          shoe: avatar.getObjectByName("Human_Shoe_" + side),
          contacts: 0,
        }));
        let flight = 0;
        for (let frame = 0; frame < 3 * fps; frame++) {
          const { body } = driver.frame(1 / fps, options);
          if (frame < fps) continue;
          avatar.updateMatrixWorld(true);
          assert.equal(avatar.position.y, 0, "no whole-body ground correction");
          let clearance = Infinity;
          for (const [i, foot] of feet.entries()) {
            const y = new Box3().setFromObject(foot.shoe, true).min.y;
            assert.ok(y > -0.001, "sole above deck");
            clearance = Math.min(clearance, y);
            const ankle = foot.ankle.getWorldPosition(new Vector3());
            const knee = foot.ankle.parent.getWorldPosition(new Vector3());
            const hip = foot.ankle.parent.parent.getWorldPosition(
              new Vector3(),
            );
            const bend = knee.sub(hip.lerp(ankle, 0.5));
            assert.ok(
              bend.x * Math.sin(body.angle) + bend.z * Math.cos(body.angle) > 0,
              "knee flexes forward",
            );
            if ((sample.phase + 0.5 * i) % 1 >= 0.27) {
              foot.anchor = null;
              continue;
            }
            assert.ok(y < 0.001, "bearing weight");
            if (!foot.anchor) {
              foot.anchor = ankle;
              foot.contacts++;
            }
            assert.ok(
              Math.hypot(ankle.x - foot.anchor.x, ankle.z - foot.anchor.z) <
                0.001,
              "planted ankle stays put",
            );
          }
          flight = Math.max(flight, clearance);
        }
        assert.ok(feet.every((f) => f.contacts >= 3));
        assert.ok(flight > 0.025, "both soles leave the deck between strikes");
      }
    });

    test("The live mixer uses measured travel and keeps sound on the planted foot as Shift changes the gait", async (t) => {
      const { avatar, ctl, stick, driver, strides, options, sample } =
        await walkingRig(t);
      for (const gait of ["walk", "jog", "run"]) {
        if (gait !== "walk") ctl.held.add("w");
        if (gait === "run") ctl.held.add("shift");
        for (let j = 0; j < 36; j++) driver.frame(1 / 60, options);
        const start = sample.phase;
        let travelled = 0;
        for (let j = 0; j < 36; j++) {
          driver.frame(1 / 60, options);
          travelled += sample.distance;
          avatar.updateMatrixWorld(true);
          const phase = sample.phase;
          const shoe = avatar.getObjectByName(
            "Human_Shoe_" + (phase < 0.5 ? "L" : "R"),
          );
          if (phase % 0.5 < 0.21)
            assert.ok(
              Math.abs(new Box3().setFromObject(shoe, true).min.y) < 0.004,
              gait + " planted at beat",
            );
        }
        assert.ok(travelled > 0.5);
        assert.ok(
          Math.abs(
            ((start + travelled / strides[gait + "Stride"]) % 1) - sample.phase,
          ) < 0.00001,
          gait + " phase",
        );
      }
      const phase = sample.phase;
      driver.frame(1 / 60, { ...options, paused: true });
      assert.equal(sample.phase, phase);

      // A clean contact in each GLB clip does not guarantee a clean result
      // after blending the actual hip, knee and ankle rotations in flight.
      Object.assign(ctl, {
        sequence: 1,
        place: "foundry",
        id: "foundry",
        reset: true,
      });
      stick.current.d = 0;
      ctl.held.delete("w");
      ctl.held.add("d");
      const shoes = ["L", "R"].map((side) =>
        avatar.getObjectByName("Human_Shoe_" + side),
      );
      const neck = avatar.getObjectByName("Neck");
      const vertex = new Vector3();
      let previous,
        turn = 0;
      for (let j = 0; j < 100; j++) {
        if (j === 30) {
          ctl.held.delete("d");
          ctl.held.add("a");
        }
        if (j === 58) ctl.held.clear();
        const { body } = driver.frame(1 / 60, options);
        if (j) assert.ok(Math.abs(body.angle - previous) <= 13 / 60 + 1e-6);
        previous = body.angle;
        avatar.updateMatrixWorld(true);
        for (const shoe of shoes) {
          assert.ok(
            new Box3().setFromObject(shoe, true).min.y > -0.001,
            "sole above deck",
          );
          for (let i = 0; i < shoe.geometry.attributes.position.count; i++) {
            shoe.getVertexPosition(i, vertex).applyMatrix4(shoe.matrixWorld);
            assert.ok(
              Math.hypot(vertex.x - body.x, vertex.z - body.z) <= BODY_RADIUS,
              "turn keeps the boot inside the physical capsule",
            );
          }
        }
        turn = Math.max(turn, Math.abs(neck.rotation.y));
        if (j === 40) {
          const pose = neck.quaternion.clone();
          for (let k = 0; k < 10; k++)
            driver.frame(1 / 60, { ...options, paused: true });
          assert.ok(pose.equals(neck.quaternion), "no additive pose drift");
        }
      }
      assert.ok(turn > 0.2 && turn < 0.51, "eyes lead the turn");
      assert.ok(Math.abs(neck.rotation.y) < 0.01, "neck settles to neutral");
    });

    test("Keyboard walking and the outer thumb ring select distinct live gaits", async (t) => {
      const { avatar, ctl, driver, stick, options, sample } =
        await walkingRig(t);
      const settle = (expected) => {
        for (let i = 0; i < 45; i++) driver.frame(1 / 60, options);
        assert.ok(
          Math.abs(sample.speed - expected) < 0.02,
          "Measured speed " + sample.speed + " m/s, expected " + expected,
        );
      };
      stick.current = { x: 0, d: 0 };
      ctl.held.add("w");
      settle(1.48);
      const hands = avatar.getObjectByName("Human_Hands");
      assert.equal(
        hands.morphTargetInfluences[hands.morphTargetDictionary.Curl],
        0,
      );
      ctl.held.clear();
      stick.current = { x: 0, d: 1, sprint: 0 };
      settle(2.32);
      stick.current.sprint = 0.5;
      settle(3.585);
      stick.current.sprint = 1;
      settle(4.85);
    });

    test("The live coat, hood, curls and face move independently and reset on pause, rest and travel", async (t) => {
      const { avatar, ctl, stick, driver, options } = await walkingRig(t);
      const amount = (name, key) => {
        const mesh = avatar.getObjectByName(name);
        const value =
          mesh.morphTargetInfluences[mesh.morphTargetDictionary[key]];
        assert.ok(
          Number.isFinite(value) && Math.abs(value) <= 1,
          name + " " + key,
        );
        return value;
      };
      const state = () => [
        amount("Human_Shirt", "Lift"),
        amount("Storm_Hood", "Lift"),
        amount("Human_Shirt", "Trail"),
        amount("Storm_Hood", "Trail"),
        amount("Tide_Curls", "Wind"),
        amount("Human_HeadAndNeck", "Smile"),
        amount(eyeMesh, "LookLeft"),
        amount(eyeMesh, "LookRight"),
      ];
      const step = (n, override = {}) => {
        const settings = { ...options, ...override };
        for (let i = 0; i < n; i++) driver.frame(1 / 60, settings);
        return state();
      };
      stick.current.d = 0;
      step(1);
      ctl.look(Math.PI / 0.004, 0);
      const facing = step(45);
      assert.ok(
        facing[5] > 0.9 && facing[6] + facing[7] > 0.1,
        "eyes and smile respond at rest",
      );
      ctl.center();
      ctl.held.add("w");
      ctl.held.add("shift");
      step(35);
      const peak = [0, 0];
      let separation = 0;
      for (let i = 0; i < 38; i++) {
        const [hem, hood, hemSide, hoodSide, hair] = step(1);
        assert.ok(
          hem > 0.2 && hood > 0.2 && hair > 0.2,
          "airflow lifts the fabric and curls",
        );
        separation = Math.max(separation, Math.abs(hoodSide - hemSide));
        for (const [j, key] of ["Knee_L", "Knee_R"].entries()) {
          peak[j] = Math.max(peak[j], amount("Human_Trousers", key));
        }
      }
      assert.ok(
        peak.every((value) => value > 0.7),
        "both knees retain volume in deep flexion",
      );
      assert.ok(separation > 0.4, "hood and hem trail on different beats");
      const freeze = state();
      assert.deepEqual(step(10, { paused: true }), freeze);
      ctl.held.clear();
      assert.ok(
        step(70)
          .slice(0, 5)
          .every((x) => Math.abs(x) < 0.001),
        "airflow settles after stopping",
      );
      ctl.held.add("shift");
      ctl.held.add("w");
      step(40);
      assert.ok(
        step(1, { still: true }).every((x) => x === 0),
        "reduced motion keeps the secondary pose neutral",
      );
      step(10);
      ctl.held.clear();
      Object.assign(ctl, {
        sequence: 1,
        id: "foundry",
        place: "foundry",
        reset: true,
      });
      assert.ok(
        step(1, { paused: true }).every((x) => x === 0),
        "no carryover at a new destination",
      );
      avatar.updateMatrixWorld(true);
      for (const side of ["L", "R"]) {
        const sole = new Box3().setFromObject(
          avatar.getObjectByName("Human_Shoe_" + side),
          true,
        );
        assert.ok(Math.abs(sole.min.y) < 0.004, "both feet start planted");
      }
    });
  });
}
