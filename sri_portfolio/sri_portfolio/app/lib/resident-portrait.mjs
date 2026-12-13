import { Color } from "three";

// Y, half width, half depth and Z centre in the original Blender head's bind pose.
// The eyes, mouth and folds follow its curvature all the way around the cheek.
const profile = [
  [1.531, .047, .051, .022], [1.551, .061, .066, .013],
  [1.585, .074, .075, .005], [1.622, .081, .077, -.003],
  [1.668, .079, .075, -.007], [1.704, .063, .061, -.007],
];
function facePoint(x, y, relief) {
  const next = profile.findIndex(row => row[0] >= y);
  const a = profile[next - 1], b = profile[next];
  const t = (y - a[0]) / (b[0] - a[0]);
  const width = a[1] + (b[1] - a[1]) * t;
  const depth = a[2] + (b[2] - a[2]) * t;
  return [x, y, a[3] + (b[3] - a[3]) * t + depth * Math.sqrt(Math.max(0, 1 - (x / width) ** 2)) + relief];
}

export function addResidentPortrait(panel, skinPatch, appearance, variation) {
  const skin = new Color(appearance.skin), hair = new Color(appearance.hair);
  const ink = new Color("#292329"), cream = new Color("#e6d8be");
  const brow = hair.clone().lerp(ink, .27), iris = hair.clone().lerp(ink, .71);
  const lip = skin.clone().lerp(new Color("#873f43"), .45);
  const parity = variation % 2 ? -1 : 1;

  // Connected strips preserve both eyelid corners and the smile's lifted ends.
  // Each column is x, bottom, top, relief, with all measurements in metres.
  function strip(columns, tone) {
    const rows = columns.map(([x, bottom, top, relief]) =>
      [facePoint(x, bottom, relief), facePoint(x, top, relief)]);
    for (let i = 1; i < rows.length; i++)
      panel([rows[i-1][0], rows[i][0], rows[i][1], rows[i-1][1]], tone);
  }
  function oval(cx, cy, width, height, relief, tone, skew = 0) {
    const center = facePoint(cx, cy, relief + .0012);
    const outline = Array.from({length: 12}, (_, i) => {
      const angle = i * Math.PI / 6, dx = Math.cos(angle) * width;
      return facePoint(cx + dx, cy + Math.sin(angle) * height + dx * skew, relief);
    });
    for (let i = 0; i < outline.length; i++)
      panel([center, outline[i], outline[(i + 1) % outline.length]], tone);
  }
  for (const side of [-1, 1]) {
    const cx = .033 * side, cy = 1.621, sweep = .055 * side;
    const open = variation % 3 === 2 ? .010 : .012;
    oval(cx, cy, .020, open, .0025, brow, sweep);
    oval(cx, cy - .001, .018, open * .75, .0044, cream, sweep);
    oval(cx + .0009 * parity, cy, .0086, open * .79, .0065, iris);
    oval(cx + .003, cy + .0034, .0026, .0026, .0085, cream);
    const rise = side === parity ? .002 : 0;
    const swept = [[-.020,.000,.002],[-.012,.003,.008],[0,.005,.011],[.011,.004,.009],[.021,.000,.003]];
    strip(swept.map(([x, bottom, top]) => [cx + x, 1.639 + bottom + side*x*.07 + rise,
      1.639 + top + side*x*.07 + rise, .0038]), brow);
    const ear = [.082 * side, 1.600, -.009];
    const earShadow = skin.clone().multiplyScalar(.69);
    const fold = [[.007,.010],[.003,.015],[-.005,.005],[-.003,-.009],[.003,-.011]]
      .map(([z,y]) => [ear[0] + .0105*side, ear[1]+y, ear[2]+z]);
    panel(side > 0 ? fold.reverse() : fold, earShadow);
  }

  // The bridge runs into a round tip and two shorter alae. The shade under
  // the tip stays relative to the visitor's skin at every palette value.
  const nose = [
    [1.582, .008, .003, .0015], [1.586, .017, .009, .0065],
    [1.592, .018, .025, .0125], [1.598, .014, .024, .013],
    [1.609, .010, .011, .0045], [1.631, .005, .002, .001],
  ];
  skinPatch(nose.map(([y, width, ridge, wing]) => [
    facePoint(-width,y,0), facePoint(-width*.59,y,wing), facePoint(0,y,ridge),
    facePoint(width*.59,y,wing), facePoint(width,y,0),
  ]), skin);

  const smile = (variation % 3 + 2) * .0016;
  const seam = [[-.025,1.568+smile,1.570+smile],[-.016,1.565,1.569],
    [-.005,1.563,1.567],[.004,1.563,1.567],[.016,1.566,1.570],[.025,1.569+smile,1.570+smile]];
  strip(seam.map(([x,b,t]) => [x,b,t,.004]), lip.clone().multiplyScalar(.57));
  strip([[-.016,1.564,1.565,.003],[-.005,1.559,1.563,.004],
    [.004,1.559,1.563,.004],[.016,1.565,1.566,.003]], lip);

  // Sweep a continuous lock around the actual cap. Variable weight in the
  // front and a tucked temple give each cut a silhouette, including in profile.
  const tuck = variation % 3;
  const rows = [];
  for (let i = 0; i <= 20; i++) {
    const theta = (i/20-.5)*Math.PI, across = Math.sin(theta), front = Math.cos(theta);
    const sweep = (across * parity + 1) * .5;
    const part = Math.sin(Math.PI*sweep) ** 2;
    const wave = tuck === 1 ? .006*Math.cos(sweep*Math.PI*5) : .004*Math.sin(sweep*Math.PI*2);
    const edge = 1.616 + front*.068 - part*.021 + .017*across*parity + wave*front;
    const crown = 1.684 + front*.029;
    const at = (xRad,zRad,y) => [xRad*across,y,-.006+zRad*front];
    rows.push([at(.080,.077,edge+.001),at(.085,.085,edge+.005),
      at(.087,.087,edge+(crown-edge)*.52),at(.080,.081,crown)]);
  }
  const strand = [hair.clone().multiplyScalar(.89),hair.clone().multiplyScalar(1.11),hair];
  for (let i = 1; i < rows.length; i++)
    for (let j = 0; j < strand.length; j++)
      panel([rows[i-1][j],rows[i][j],rows[i][j+1],rows[i-1][j+1]], strand[j]);
}
