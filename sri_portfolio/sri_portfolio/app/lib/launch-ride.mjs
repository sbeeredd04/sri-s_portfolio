import { Euler, Quaternion, Vector3 } from "three";
import { bayTraffic, vesselProgress } from "./bay-traffic.mjs";
import { seaHeight } from "./sea-motion.mjs";
import { WORLD_RADIUS } from "./world-layout.mjs";
import { launchEye, launchHelmLook, launchHarborLook, launchCompass } from "./bay-craft-source.mjs";

export const passengerFerry = bayTraffic.find(vessel => vessel.id === "ferry");
export const pilotLaunch = bayTraffic.find(vessel => vessel.id === "harbor-launch");

export function newVesselPose() {
  return {
    position: new Vector3(), tangent: new Vector3(),
    angles: new Euler(0, 0, 0, "YXZ"), rotation: new Quaternion(),
  };
}

// The hull, compass and passenger must turn and heave on the same water clock.
// Rotate about the vertical first, then apply the local bow and beam slopes.
export function sampleVesselPose(vessel, time, wind, pose) {
  const { position, tangent, angles, rotation } = pose;
  let yaw = vessel.yaw;
  if (vessel.line) {
    const phase = vesselProgress(vessel, time);
    vessel.line.getPointAt(phase, position);
    vessel.line.getTangentAt(phase, tangent);
    yaw = Math.atan2(tangent.x, tangent.z);
  } else {
    position.fromArray(vessel.at);
  }
  const { x, z } = position;
  const dx = Math.sin(yaw), dz = Math.cos(yaw);
  const pitch = (seaHeight(x - dx, z - dz, time, wind) - seaHeight(x + dx, z + dz, time, wind)) / 2;
  const roll = (seaHeight(x + dz, z - dx, time, wind) - seaHeight(x - dz, z + dx, time, wind)) / 2;
  position.y = seaHeight(x, z, time, wind);
  rotation.setFromEuler(angles.set(pitch, yaw, roll, "YXZ"));
  return pose;
}

// Local projection of chart north (−Z) onto the tilted card plane.
export function compassCardBearing({ x, y, z, w }) {
  return Math.atan2(2 * (w * y - x * z), 2 * (x * x + y * y) - 1);
}

export function launchSeatView(pose, view, eye, target) {
  eye.fromArray(launchEye);
  if (view === "compass") {
    // Lean forward from the passenger bench to sight the card below the coaming.
    eye.z += .30;
    eye.y -= .03;
    target.fromArray(launchCompass);
  } else {
    target.fromArray(view === "port" ? launchHarborLook : launchHelmLook);
  }
  eye.applyQuaternion(pose.rotation).add(pose.position);
  target.applyQuaternion(pose.rotation).add(pose.position);
  eye.y += WORLD_RADIUS;
  target.y += WORLD_RADIUS;
}

// The stern deck extends behind the wheelhouse. Stand inside the aft rail
// and sight past its port side. Both bearings inherit the hull's pitch and roll.
export function ferryDeckView(pose, view, eye, target, portraitFrame) {
  eye.set(-1.13, 2.46, -4.27);
  if (view === "port") target.set(-11.3, 1.6, -3.5);
  else target.set(-2.4, 1.95, 7.5);
  if (portraitFrame) {
    eye.fromArray(portraitFrame.position);
    target.fromArray(portraitFrame.target);
  }
  eye.applyQuaternion(pose.rotation).add(pose.position);
  target.applyQuaternion(pose.rotation).add(pose.position);
  eye.y += WORLD_RADIUS; target.y += WORLD_RADIUS;
}
