import { BufferAttribute, BufferGeometry, Color, Vector3 } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { addResidentPortrait } from "./resident-portrait.mjs";
import { adultAppearances } from "./soft-human-rig.mjs";

const jackets = [
  "#294754",
  "#354a59",
  "#3e5550",
  "#304651",
  "#414954",
  "#3c505c",
];
export function residentJacket(variation) {
  return jackets[variation % jackets.length];
}

// Hysteresis lets an approaching neighbor stay detailed until they have passed.
// Camera and soles are both in the connected world's coordinate system.
export function residentWithinDetail(distanceSq, wasClose) {
  return distanceSq < (wasClose ? 6.5 ** 2 : 5 ** 2);
}

export function buildResidentDetail(body, variation) {
  return buildDetail(body, variation, "coat");
}

export function buildReaderPortrait(body, variation) {
  return buildDetail(body, variation);
}

export function buildBinderPortrait(body, variation) {
  return buildDetail(body, variation, "apron");
}

export function buildProjectionistPortrait(body, variation) {
  return buildDetail(body, variation, "cinema");
}

function buildDetail(body, variation, garment) {
  const appearance = adultAppearances[variation % adultAppearances.length];
  const p = [],
    idx = [],
    rgba = [],
    joints = [],
    weights = [];
  const bone = Object.fromEntries(
    body.skeleton.bones.map((b, i) => [b.name, i]),
  );
  const pigment = (hex) => new Color(hex);
  const shade = (color, k) => color.clone().multiplyScalar(k);
  let joint = bone.Head;
  function point(v, color) {
    p.push(...v);
    rgba.push(
      ...color.toArray().map((c) => Math.round(Math.min(1, c) * 255)),
      255,
    );
    joints.push(joint, 0, 0, 0);
    weights.push(255, 0, 0, 0);
    return p.length / 3 - 1;
  }
  function panel(points, color) {
    const ids = points.map((v) => point(v, color));
    for (let i = 1; i < ids.length - 1; i++)
      idx.push(ids[0], ids[i], ids[i + 1]);
  }
  function skinPatch(rows, color) {
    let previous;
    for (const row of rows) {
      const current = row.map(vertex => point(vertex, color));
      if (previous) {
        for (let i = 1; i < row.length; i++) {
          idx.push(previous[i-1],previous[i],current[i], previous[i-1],current[i],current[i-1]);
        }
      }
      previous = current;
    }
  }
  function oval(x, y, z, rx, ry, rz, color, slope = 0, n = 10) {
    const start = p.length / 3,
      m = 5;
    for (let j = 0; j <= m; j++)
      for (let i = 0; i < n; i++) {
        const lat = -Math.PI / 2 + (j * Math.PI) / m,
          lon = (2 * Math.PI * i) / n;
        const dx = rx * Math.cos(lat) * Math.cos(lon);
        point(
          [
            x + dx,
            y + ry * Math.sin(lat) + dx * slope,
            z + rz * Math.cos(lat) * Math.sin(lon),
          ],
          color,
        );
      }
    for (let j = 0; j < m; j++)
      for (let i = 0; i < n; i++) {
        const a = start + j * n + i,
          b = start + j * n + ((i + 1) % n);
        if (j > 0) idx.push(a, a + n, b);
        if (j < m - 1) idx.push(b, a + n, b + n);
      }
  }
  addResidentPortrait(panel, skinPatch, appearance, variation);
  if (garment === "coat") addWorkCoat();
  if (garment === "cinema") addCinemaUniform();
  if (garment === "apron") {
    // The maker's indigo apron follows the chest, waist and two lower folds.
    const cloth = pigment("#495861"), strap = pigment("#755844");
    joint = bone.Chest;
    for(const s of [-1,1]){
      panel([[s*.052,1.314,.109],[s*.070,1.318,.105],[s*.095,1.437,.065],
        [s*.073,1.445,.063]], strap);
    }
    skinPatch([[[-.145,1.083,.061],[0,1.083,.117],[.145,1.083,.061]],
      [[-.10,1.22,.104],[0,1.22,.129],[.10,1.22,.104]],
      [[-.074,1.345,.107],[0,1.346,.118],[.074,1.345,.107]]],cloth);
    joint = bone.Hips;
    skinPatch([[[-.139,.865,.068],[-.063,.879,.125],[.020,.863,.115],[.093,.876,.122],[.145,.871,.07]],
      [[-.153,1.116,.061],[-.063,1.116,.114],[.020,1.116,.126],[.093,1.116,.102],[.153,1.116,.061]]],cloth);
    joint = bone.Chest;
    panel([[.021,1.172,.129],[.069,1.168,.119],[.084,1.217,.117],[.022,1.222,.131]],shade(cloth,.75));
  }

  function addCinemaUniform() {
    const wool = pigment("#324351"), band = pigment("#28323a");
    const piping = pigment("#b29562"), linen = pigment("#d7cbb0");
    joint = bone.Head;
    // A fitted band, flared eight-panel crown and peaked leather visor.
    const rings = [
      [1.679,.092,.092], [1.697,.094,.095], [1.702,.107,.107],
      [1.727,.114,.112], [1.748,.101,.100], [1.757,.055,.058], [1.759,.001,.001],
    ];
    const headPoint = ([height,rx,rz], angle) => [
      rx*Math.sin(angle), height + .009*Math.cos(angle), -.007 + rz*Math.cos(angle),
    ];
    for (let i=0; i<16; i++) {
      const a = i*Math.PI/8, b = (i+1)*Math.PI/8;
      for (let j=0; j<rings.length-1; j++) {
        const tone = j===0 ? band : j===1 ? piping : shade(wool, 1+.07*Math.cos(i*Math.PI/4));
        panel([headPoint(rings[j],a),headPoint(rings[j],b),
          headPoint(rings[j+1],b),headPoint(rings[j+1],a)], tone);
      }
    }
    function visor(angle, outer) {
      const taper = Math.max(0, Math.cos(angle*Math.PI/2));
      return [.087*Math.sin(angle*1.18),1.680+.008*taper-(outer ? .012*taper : 0),
        -.006+.094*Math.cos(angle*1.18)+(outer ? .037*taper : 0)];
    }
    for (let i=0;i<10;i++) {
      const a = i/5-1, b = (i+1)/5-1;
      panel([visor(a,true),visor(b,true),visor(b,false),visor(a,false)],band);
    }
    // The starched shirt front and two lapels meet the waistcoat's V.
    joint = bone.Chest;
    skinPatch([[[-.014,1.257,.127],[.014,1.257,.127]],
      [[-.060,1.37,.107],[.060,1.37,.107]],
      [[-.061,1.435,.073],[.061,1.435,.073]]],linen);
    for (const side of [-1,1]) {
      const lapel = [[side*.012,1.254,.131],[side*.099,1.398,.090],
        [side*.075,1.427,.074],[side*.052,1.390,.105]];
      panel(side===1 ? lapel : lapel.reverse(),wool);
    }
    for (const y of [1.203,1.242]) oval(0,y,.127,.006,.006,.003,piping,0,6);
  }

  function addWorkCoat() {
    joint = bone.Chest;
    const jacket = pigment(residentJacket(variation)),
      yoke = shade(jacket, 1.47),
      edge = shade(jacket, 0.7);
    // Two cut shoulder panels, turned collar tips, storm placket and bellow
    // pocket follow the fitted chest profile; angles shed water at the yoke.
    const chestProfile = [
      [1.115, 0.16, 0.105, 0.002],
      [1.2, 0.171, 0.113, 0.004],
      [1.283, 0.187, 0.115, 0.003],
      [1.354, 0.201, 0.104, 0.002],
      [1.401, 0.196, 0.09, 0],
      [1.429, 0.164, 0.072, 0],
      [1.447, 0.102, 0.061, 0],
      [1.45, 0.064, 0.052, 0.001],
    ];
    function front(x, y, gap) {
      const next = chestProfile.findIndex((row) => row[0] >= y);
      const a = chestProfile[next - 1],
        b = chestProfile[next],
        t = (y - a[0]) / (b[0] - a[0]);
      const width = a[1] + (b[1] - a[1]) * t,
        depth = a[2] + (b[2] - a[2]) * t;
      return (
        a[3] +
        (b[3] - a[3]) * t +
        depth * Math.sqrt(Math.max(0, 1 - (x / width) ** 2)) +
        gap
      );
    }
    function seamBand(columns, tone, gap) {
      for (let i = 0; i < columns.length - 1; i++) {
        const [ax, al, ah] = columns[i],
          [bx, bl, bh] = columns[i + 1];
        panel(
          [
            [ax, al, front(ax, al, gap)],
            [bx, bl, front(bx, bl, gap)],
            [bx, bh, front(bx, bh, gap)],
            [ax, ah, front(ax, ah, gap)],
          ],
          tone,
        );
      }
    }
    for (const s of [-1, 1]) {
      seamBand(
        [
          [0, 1.348, 1.404],
          [s * 0.045, 1.344, 1.409],
          [s * 0.084, 1.336, 1.415],
          [s * 0.12, 1.335, 1.414],
          [s * 0.15, 1.34, 1.405],
          [s * 0.178, 1.354, 1.392],
        ],
        yoke,
        0.004,
      );
      seamBand(
        [
          [s * 0.018, 1.405, 1.44],
          [s * 0.041, 1.387, 1.442],
          [s * 0.068, 1.369, 1.44],
          [s * 0.092, 1.385, 1.428],
          [s * 0.119, 1.402, 1.412],
        ],
        shade(jacket, 1.72),
        0.012,
      );
    }
    seamBand(
      [
        [-0.009, 1.175, 1.3],
        [0.009, 1.175, 1.3],
      ],
      edge,
      0.006,
    );
    seamBand(
      [
        [-0.009, 1.3, 1.397],
        [0.009, 1.3, 1.397],
      ],
      edge,
      0.008,
    );
    const pocket = pigment("#586965");
    panel(
      [
        [0.046, 1.301, 0.119],
        [0.131, 1.31, 0.092],
        [0.132, 1.239, 0.091],
        [0.096, 1.219, 0.108],
        [0.048, 1.232, 0.119],
      ],
      shade(jacket, 1.22),
    );
    panel(
      [
        [0.042, 1.31, 0.12],
        [0.132, 1.319, 0.091],
        [0.135, 1.299, 0.093],
        [0.092, 1.282, 0.112],
        [0.044, 1.289, 0.122],
      ],
      pocket,
    );
    for (const [x, y, z] of [
      [0.09, 1.295, 0.113],
      [0, 1.355, 0.113],
      [0, 1.236, 0.123],
    ])
      oval(x, y, z, 0.004, 0.004, 0.002, pigment("#a18e67"), 0, 6);
    for (const s of [-1, 1]) {
      joint = bone[s === 1 ? "Forearm_L" : "Forearm_R"];
      // Use the same forearm bone as the visible cuff, well clear of the hand.
      const start = p.length / 3,
        n = 10;
      for (const y of [0.86, 0.884])
        for (let i = 0; i < n; i++) {
          const a = (i * Math.PI * 2) / n;
          point(
            [s * 0.277 + 0.0445 * Math.cos(a), y, 0.029 + 0.045 * Math.sin(a)],
            shade(jacket, 0.65),
          );
        }
      for (let i = 0; i < n; i++) {
        const a = start + i,
          b = start + ((i + 1) % n);
        idx.push(a, a + n, b, b, a + n, b + n);
      }
    }
  }

  const detail = new BufferGeometry();
  detail.setAttribute("position", new BufferAttribute(new Float32Array(p), 3));
  detail.setIndex(idx);
  detail.computeVertexNormals();
  const normals = detail.attributes.normal;
  const packed = new Int8Array(normals.count * 3),
    v = new Vector3();
  for (let i = 0; i < normals.count; i++) {
    v.fromBufferAttribute(normals, i);
    packed.set(
      v.toArray().map((n) => Math.round(n * 127)),
      3 * i,
    );
  }
  detail.setAttribute("normal", new BufferAttribute(packed, 3, true));
  detail.setAttribute(
    "color",
    new BufferAttribute(new Uint8Array(rgba), 4, true),
  );
  detail.setAttribute(
    "skinIndex",
    new BufferAttribute(new Uint8Array(joints), 4),
  );
  detail.setAttribute(
    "skinWeight",
    new BufferAttribute(new Uint8Array(weights), 4, true),
  );
  const merged = mergeGeometries([body.geometry, detail]);
  detail.dispose();
  return merged;
}
