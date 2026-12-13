// File names mirror the Higgsfield receipts. The Home quay studio belongs to a
// separate shoreline address and has no numbered plate in the original book.
export const modernIslandArt = {
  home: {
    theme: "Pacific waterfront modernism",
    assets: [["home-quay-01", "Quay live-work studio"], ["original-home-07", "Ferry dispatch canopy"]],
  },
  foundry: {
    theme: "Contemporary industrial precision",
    assets: [["original-foundry-08", "Calibration hall"], ["original-foundry-19", "Diffraction lightbox"]],
  },
  "after-hours": {
    theme: "Cyberpunk cinema waterfront",
    assets: [["original-after-hours-05", "Scenic print shop"], ["original-after-hours-04", "Cinema projection house"]],
  },
  "out-there": {
    theme: "Pacific Northwest alpine modernism",
    assets: [["original-out-there-02", "Redwood survey lodge"], ["original-out-there-19", "Bellows field camera"]],
  },
  fieldnotes: {
    theme: "Editorial modernism",
    assets: [["original-fieldnotes-03", "Papermaking wet room"], ["original-fieldnotes-18", "Deckle and mould"]],
  },
};

export function modernArtFile(id) {
  return "/station-library/modern/" + id + ".webp";
}

// The original plate links circulated before the full-scale buildings opened.
// Preserve visits to the small workshops when entered from their own district.
const rebuiltPlates = {
  home: {7:["lantern-row-07","pier-shelter"]},
  "after-hours": {4:["b-side-pier-04","cinema"],5:["b-side-pier-05","scenery-shop"]},
  "out-there": {2:["shake-lodge","survey-lodge"]},
  fieldnotes: {3:["proof-lane-03","wet-room"],18:["proof-lane-18","paper-mill"]},
};

export function modernPlateStop(district,plate,requested) {
  const pair=rebuiltPlates[district]?.[plate];
  return pair && (requested===undefined || requested===pair[0]) ? pair[1] : requested;
}
