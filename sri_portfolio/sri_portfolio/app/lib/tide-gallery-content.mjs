import { history as career } from "../json/personal.js";
import { neighborhood } from "./tide-neighborhood.mjs";

// Print proportions match the gallery's frames in the exported GLB.
// Rows use the same ordering in the notes, the artwork and pointer tests.
export const gallery = Object.fromEntries(
  neighborhood.stops
    .filter((stop) => ["experience", "college"].includes(stop.id))
    .map((stop) => {
      const experience = stop.id === "experience";
      const records = (experience ? [0, 2, 5] : [1, 3, 4]).map(
        (i) => career[i],
      );
      return [
        stop.id,
        {
          center: stop.target,
          title: experience ? "Experience" : "Arizona State",
          ink: experience ? "#133940" : "#692e30",
          accent: experience ? "#aaccc6" : "#fcc382",
          width: 2.019,
          height: 1.258,
          records,
        },
      ];
    }),
);
