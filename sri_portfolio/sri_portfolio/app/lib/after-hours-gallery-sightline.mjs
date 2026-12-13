import { Vector3 } from "three";
import { rowingGalleryView } from "./after-hours-rowing.mjs";
import { raisedContentPoint } from "./authored-island-sites.mjs";
import { worldPoint } from "./world-layout.mjs";

const onDeck = local => worldPoint("entertainment",raisedContentPoint("entertainment",local));
const eye = onDeck(rowingGalleryView.position);
const bearing = onDeck(rowingGalleryView.target).sub(eye).normalize();
const looking = new Vector3();

// From the fixed gallery the club blocks Fieldnotes, the Foundry interiors
// and the trail camp. Release the masking on the first step or camera turn.
export function atGallerySightline(camera) {
  return camera.aspect >= 1 && camera.aspect <= 2.001 && camera.fov <= rowingGalleryView.fov+.01 &&
    camera.position.distanceToSquared(eye) < .001 &&
    camera.getWorldDirection(looking).dot(bearing) > .99999;
}
