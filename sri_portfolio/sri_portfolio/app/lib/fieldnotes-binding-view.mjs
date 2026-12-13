// A reader leans over the front edge of the desk. The wider writing camera
// remains outside the glazing and shows the whole room.
import { fieldnotesFolio, fieldnotesFolioPoint } from "./fieldnotes-layout.mjs";

const leafHeight = fieldnotesFolioPoint(1, 0.5, 0.5)[1];
const target = [fieldnotesFolio.x, leafHeight, fieldnotesFolio.z];
export const fieldnotesBindingView = {
  position: [target[0] - 0.21, target[1] + 0.81, target[2] - 0.64],
  target,
  fov: 46,
  portrait: {
    position: [target[0] - 0.10, target[1] + 0.84, target[2] - 0.80],
    target,
    fov: 72,
  },
};
