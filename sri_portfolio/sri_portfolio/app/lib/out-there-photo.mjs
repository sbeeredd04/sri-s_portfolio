import survey from "./out-there-field-camera.json" with { type: "json" };
import { outThereFall } from "./out-there-water.mjs";

// Surveyed west lakeshore station 103 on the entry-connected L2__BRIDGE trail.
// Both lenses stay at one visitor's eye height; changing subjects never moves
// the camera across the tarn or through the cliff below the summit pavilion.
const standingPoint = [-25.561139, 4.192482, 35.257077];
const eye = [standingPoint[0], standingPoint[1] + 1.68, standingPoint[2]];
const cliffAndRoof = [0.5, 13.3, 6.2];
const impact = outThereFall.impact;
const waterAndRock = [impact[0] - 0.55, impact[1] + 2.15, impact[2]];

export const outTherePhotoViews = {
  "photo-wide": {
    position: eye,
    target: cliffAndRoof,
    fov: 53,
    portrait: { position: eye, target: cliffAndRoof, fov: 65 },
  },
  "photo-detail": {
    position: eye,
    target: waterAndRock,
    fov: 15,
    portrait: { position: eye, target: waterAndRock, fov: 20 },
  },
};

// The original visitor's two handheld frames remain on the public trail. The
// bellows camera's separate plate exposures sit at its surveyed optical centre.
export const surveyCameraSite = survey;
export const shorePhotographer = survey.operator;
const [sx, sy, sz] = survey.site, [lx, ly, lz] = survey.lens;
export const plateEye = [
  sx + lx * Math.cos(survey.yaw) + lz * Math.sin(survey.yaw),
  sy + ly,
  sz - lx * Math.sin(survey.yaw) + lz * Math.cos(survey.yaw),
];
// From the lake trail the visitor sees the working hand and face beside the bellows.
// The view centres the focusing hand between the ground glass and their eye.
const housing = [sx - .28, sy + 1.20, sz - .10];
export const fieldCameraView = {
  position: survey.visitor, target: housing, fov: 28,
  portrait: { position: survey.visitor, target: housing, fov: 44 },
};
for (const lens of ["wide", "detail"]) {
  const handheld = outTherePhotoViews["photo-" + lens];
  outTherePhotoViews["plate-" + lens] = {
    ...handheld, position: plateEye, portrait: { ...handheld.portrait, position: plateEye },
  };
}

// The camera can reach the lake before the coast has finished streaming.
export function exposureFrameReady(renderList) {
  return [renderList.opaque, renderList.transmissive, renderList.transparent].some(list =>
    list.some(({object}) => object.name === "waterfall")
  );
}
