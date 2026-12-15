import {
  DynamicDrawUsage,
  InstancedMesh,
  Object3D,
  Sphere,
  Vector3,
} from "three";
import { survey } from "./tide-survey.mjs";

// Glide over the central channel. The moving formation passes the Home
// entrance, climbs over the north crossing and descends along the long pier.
const tau = 2 * Math.PI;
const x0 = (survey.home.x + survey.foundry.x) / 2;
const rx = 22.3,
  rz = 22;
const center = new Vector3(x0, 7, (survey.foundry.z + survey.fieldnotes.z) / 2);
export function flightAt(time, i, pose, morph) {
  const omega = 0.355;
  const radius = rx - i * 1.21;
  const phase = time * omega + 0.18 * Math.sin(time * 0.16) - i * 0.196 - 0.91;
  const spin = omega + 0.0288 * Math.cos(time * 0.16);
  const c = Math.cos(phase),
    s = Math.sin(phase);
  const vx = -radius * s * spin,
    vz = rz * c * spin;
  const speed = Math.hypot(vx, vz);
  const height = 7.6 + 2.5 * Math.sin(phase * 2 + 0.41) + 0.61 * i;
  const climb = 5 * Math.cos(phase * 2 + 0.41) * spin;
  // The wrist trails the shoulder in each authored pose. Short flapping
  // bouts on the climb give way to an almost motionless gliding wing.
  const flap = Math.max(
    0,
    Math.min(1, 0.63 * climb - 0.24 + 0.27 * Math.cos(time * 2 + i)),
  );
  const beat = flap * Math.sin(tau * (2.92 + 0.065 * i) * time + i * 2.72);
  const lift = 0.126 + 0.034 * Math.sin(time * 3 + i) + beat;
  morph[0] = Math.min(1, Math.max(0, lift));
  morph[1] = Math.max(0, -lift);
  pose.position.set(
    center.x + radius * c,
    height - 0.044 * beat,
    center.z + rz * s,
  );
  const bank = Math.atan((radius * rz * spin ** 3) / (speed * 9.81));
  pose.rotation.set(
    -Math.atan2(climb, speed),
    Math.atan2(vx, vz),
    bank + 0.05 * Math.sin(3 * phase + i),
    "YXZ",
  );
  pose.updateMatrix();
}

export function harborFlight(source, small) {
  const mesh = source.getObjectByProperty("isMesh", true);
  const flock = new InstancedMesh(mesh.geometry, mesh.material, small ? 2 : 3);
  flock.name = "Western gulls";
  flock.instanceMatrix.setUsage(DynamicDrawUsage);
  flock.boundingSphere = new Sphere(center.clone(), rx + 2.5);
  const pose = new Object3D();
  const weights = { morphTargetInfluences: [0, 0] };
  let previous;
  return {
    flock,
    update(water, enabled) {
      flock.visible =
        enabled && water.u.dark.value === 0 && water.u.rain.value < 0.5;
      const time = water.u.elapsed.value;
      if (!flock.visible || time === previous) return;
      previous = time;
      for (let i = 0; i < flock.count; i++) {
        flightAt(time, i, pose, weights.morphTargetInfluences);
        flock.setMatrixAt(i, pose.matrix);
        flock.setMorphAt(i, weights);
      }
      flock.instanceMatrix.needsUpdate = true;
      flock.morphTexture.needsUpdate = true;
    },
    dispose() {
      flock.removeFromParent();
      flock.dispose();
    },
  };
}
