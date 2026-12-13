import { BufferGeometry, Color, Float32BufferAttribute } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import {
  fieldnotesBeds,
  fieldnotesCanopy,
  fieldnotesCanopyY,
  fieldnotesChair,
  fieldnotesColumnPoints,
  fieldnotesDesk,
  fieldnotesDisplayFrame,
  fieldnotesFolio,
  fieldnotesFolioPoint,
  fieldnotesProofPoint,
  fieldnotesMaterialNames,
  fieldnotesReturn,
  fieldnotesTable,
  fieldnotesStudio,
  fieldnotesTerraces,
  fieldnotesWall,
} from "./fieldnotes-layout.mjs";
import { addScriptorium } from "./fieldnotes-scriptorium.mjs";
import { buildFieldnotesPaving } from "./fieldnotes-surface.mjs";

const SOIL = [0.09, 0.055, 0.026];
const BOOKBINDING = Object.fromEntries(Object.entries({
  ink: "#343946",
  fold: "#5c5964",
  board: "#afb0a0",
  paper: "#e8d8b1",
  palePaper: "#f4e9cc",
  kraft: "#c4a87d",
  seal: "#a75450",
  line: "#74706e",
  chestnut: "#866545",
  chestnutEdge: "#654a36",
  cloth: "#42596a",
  clothEdge: "#314454",
  linenThread: "#ac7452",
  paperShadow: "#cdb88f",

}).map(([name, color]) => [name, new Color(color).toArray()]));

function bucket(colored = false) {
  return { positions: [], normals: [], colors: colored ? [] : null };
}
function addTri(target, a, b, c, normal, color) {
  const len = Math.hypot(normal[0], normal[1], normal[2]) || 1;
  const n = [normal[0] / len, normal[1] / len, normal[2] / len];
  target.positions.push(...a, ...b, ...c);
  for (let i = 0; i < 3; i++) target.normals.push(...n);
  if (target.colors && color)
    for (let i = 0; i < 3; i++) target.colors.push(...color);
}
function addQuad(target, a, b, c, d, direction, color) {
  const ux = b[0] - a[0],
    uy = b[1] - a[1],
    uz = b[2] - a[2];
  const vx = c[0] - a[0],
    vy = c[1] - a[1],
    vz = c[2] - a[2];
  let n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
  if (Math.hypot(...n) < 1e-10) {
    const wx = d[0] - a[0],
      wy = d[1] - a[1],
      wz = d[2] - a[2];
    n = [vy * wz - vz * wy, vz * wx - vx * wz, vx * wy - vy * wx];
  }
  const align = n[0] * direction[0] + n[1] * direction[1] + n[2] * direction[2];
  if (align >= 0) {
    addTri(target, a, b, c, n, color);
    addTri(target, a, c, d, n, color);
  } else {
    const outward = n.map((v) => -v);
    addTri(target, a, c, b, outward, color);
    addTri(target, a, d, c, outward, color);
  }
}
function addBox(target, cx, cy, cz, hx, hy, hz, color) {
  const x0 = cx - hx,
    x1 = cx + hx,
    y0 = cy - hy,
    y1 = cy + hy,
    z0 = cz - hz,
    z1 = cz + hz;
  addQuad(
    target,
    [x0, y0, z1],
    [x1, y0, z1],
    [x1, y1, z1],
    [x0, y1, z1],
    [0, 0, 1],
    color,
  );
  addQuad(
    target,
    [x1, y0, z0],
    [x0, y0, z0],
    [x0, y1, z0],
    [x1, y1, z0],
    [0, 0, -1],
    color,
  );
  addQuad(
    target,
    [x0, y1, z1],
    [x1, y1, z1],
    [x1, y1, z0],
    [x0, y1, z0],
    [0, 1, 0],
    color,
  );
  addQuad(
    target,
    [x0, y0, z0],
    [x1, y0, z0],
    [x1, y0, z1],
    [x0, y0, z1],
    [0, -1, 0],
    color,
  );
  addQuad(
    target,
    [x1, y0, z1],
    [x1, y0, z0],
    [x1, y1, z0],
    [x1, y1, z1],
    [1, 0, 0],
    color,
  );
  addQuad(
    target,
    [x0, y0, z0],
    [x0, y0, z1],
    [x0, y1, z1],
    [x0, y1, z0],
    [-1, 0, 0],
    color,
  );
}
function toGeometry(target) {
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    "position",
    new Float32BufferAttribute(target.positions, 3),
  );
  geometry.setAttribute(
    "normal",
    new Float32BufferAttribute(target.normals, 3),
  );
  const uv = [];
  for (let i = 0; i < target.positions.length; i += 3) {
    const ny = Math.abs(target.normals[i + 1]);
    uv.push(
      (Math.abs(target.normals[i]) > 0.5
        ? target.positions[i + 2]
        : target.positions[i]) * 0.35,
      (ny > 0.5 ? target.positions[i + 2] : target.positions[i + 1]) * 0.35,
    );
  }
  geometry.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  if (target.colors)
    geometry.setAttribute(
      "color",
      new Float32BufferAttribute(target.colors, 3),
    );
  geometry.computeBoundingSphere();
  return geometry;
}
function addCanopy(timber) {
  const {x0,x1,zFront,zBack,thickness} = fieldnotesCanopy;
  const corner=(x,z)=>[x,fieldnotesCanopyY(x,z)-thickness,z];
  addQuad(timber,corner(x0,zFront),corner(x1,zFront),corner(x1,zBack),corner(x0,zBack),
    [0,-1,0],BOOKBINDING.chestnut);
}
function addCopperDrip(copper) {
  const { x0, x1, zFront } = fieldnotesCanopy;
  const count = 10;
  for (let i = 0; i < count; i++) {
    const u0 = i / count,
      u1 = (i + 1) / count;
    const xA = x0 + (x1 - x0) * u0,
      xB = x0 + (x1 - x0) * u1;
    const yA = fieldnotesCanopyY(xA, zFront) - 0.09,
      yB = fieldnotesCanopyY(xB, zFront) - 0.09;
    addQuad(
      copper,
      [xA, yA - 0.012, zFront + 0.02],
      [xB, yB - 0.012, zFront + 0.02],
      [xB, yB, zFront + 0.02],
      [xA, yA, zFront + 0.02],
      [0, 0, 1],
    );
  }
}
function addWalls(stone) {
  // Continuous top edges meet the curved canopy; no staircase of box caps.
  const segment = (ax, az, bx, bz, nx, nz, thickness, start, end) => {
    const corners = [
      [ax + (nx * thickness) / 2, az + (nz * thickness) / 2],
      [bx + (nx * thickness) / 2, bz + (nz * thickness) / 2],
      [bx - (nx * thickness) / 2, bz - (nz * thickness) / 2],
      [ax - (nx * thickness) / 2, az - (nz * thickness) / 2],
    ];
    const bottom = corners.map(([x, z]) => [x, -0.04, z]);
    const top = corners.map(([x, z]) => [
      x,
      fieldnotesCanopyY(x, z) - fieldnotesCanopy.thickness,
      z,
    ]);
    for (const i of [0, 2, ...(start ? [3] : []), ...(end ? [1] : [])]) {
      const j = (i + 1) % 4;
      const dx = corners[j][0] - corners[i][0],
        dz = corners[j][1] - corners[i][1];
      addQuad(stone, bottom[i], bottom[j], top[j], top[i], [-dz, 0, dx]);
    }
    addQuad(stone, ...top, [0, 1, 0]);
  };
  const w = fieldnotesWall;
  for (let i = 0; i < 28; i++)
    segment(
      w.x0 + ((w.x1 - w.x0) * i) / 28,
      w.z,
      w.x0 + ((w.x1 - w.x0) * (i + 1)) / 28,
      w.z,
      0,
      1,
      w.thickness,
      i === 0,
      i === 27,
    );
  const r = fieldnotesReturn;
  for (let i = 0; i < 12; i++)
    segment(
      r.x,
      r.z0 + ((r.z1 - r.z0) * i) / 12,
      r.x,
      r.z0 + ((r.z1 - r.z0) * (i + 1)) / 12,
      1,
      0,
      r.thickness,
      i === 0,
      i === 11,
    );
}
function roundedBox(target, cx, cy, cz, width, height, depth, radius, color) {
  const g = new RoundedBoxGeometry(width, height, depth, 2, radius);
  const p = g.getAttribute("position"),
    n = g.getAttribute("normal");
  for (let i = 0; i < p.count; i++) {
    target.positions.push(p.getX(i) + cx, p.getY(i) + cy, p.getZ(i) + cz);
    target.normals.push(n.getX(i), n.getY(i), n.getZ(i));
    if (target.colors && color) target.colors.push(...color);
  }
  g.dispose();
}
function addColumns(charcoal, stone) {
  for (const column of fieldnotesColumnPoints()) {
    const soffit =
      fieldnotesCanopyY(column.x, column.z) - fieldnotesCanopy.thickness;
    const hy = (soffit + 0.02) / 2;
    addBox(
      charcoal,
      column.x,
      hy - 0.02,
      column.z,
      column.size / 2,
      hy,
      column.size / 2,
    );
    addBox(stone, column.x, 0, column.z, 0.11, 0.04, 0.11);
  }
}
function addDesk(timber, pages) {
  const desk = fieldnotesDesk;
  roundedBox(timber, desk.x, desk.top - 0.038, desk.z, desk.hx * 2,
    0.076, desk.hz * 2, 0.014, BOOKBINDING.chestnut);
  const footY = 0.03;
  const beamY = desk.top - 0.076;
  // Raked beech end frames and a single set-back stretcher give the book
  // press table a sturdy load path while leaving the reader's knees clear.
  for (const side of [-1, 1]) {
    const x = desk.x + side * 0.55;
    for (const end of [-1, 1]) {
      const lowerZ = desk.z + end * 0.262;
      const upperZ = desk.z + end * 0.183;
      const ring = (midZ, y, hz) => [
        [x - .036, y, midZ - hz], [x + .036, y, midZ - hz],
        [x + .036, y, midZ + hz], [x - .036, y, midZ + hz],
      ];
      const a = ring(lowerZ, footY, .047);
      const b = ring(upperZ, beamY + 0.002, .035);
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4;
        addQuad(timber, a[i], a[j], b[j], b[i],
          [[0, 0, -1], [1, 0, 0], [0, 0, 1], [-1, 0, 0]][i], BOOKBINDING.chestnutEdge);
      }
      addQuad(timber, ...a, [0, -1, 0], BOOKBINDING.chestnutEdge);
    }
    addBox(timber, x, .20, desk.z, .039, .032, .252, BOOKBINDING.chestnut);
  }
  addBox(timber, desk.x, .20, desk.z + .091, .55, .032, .035, BOOKBINDING.chestnutEdge);
  addFolio(pages);
}

function addFolio(pages) {
  const { x, z, halfDepth } = fieldnotesFolio;
  const top = fieldnotesDesk.top;
  const up = [0, 1, 0];
  const point = fieldnotesFolioPoint;
  const zFront = z - halfDepth - .017;
  const zBack = z + halfDepth + .017;
  // A single sloped oak cradle makes contact across the front run and
  // supports the raised cover. Its sides reveal the slanted anatomy.
  const cradle = (rear, xDelta, raise) => [
    x + xDelta, top + raise, rear ? zBack : zFront,
  ];
  const supportWidth = .294;
  const plate = [
    cradle(false, -supportWidth, .008), cradle(false, supportWidth, .008),
    cradle(true, supportWidth, .057), cradle(true, -supportWidth, .057),
  ];
  addQuad(pages, ...plate, up, BOOKBINDING.chestnut);
  for (const [i, outward] of [[0, [0, 0, -1]], [1, [1, 0, 0]],
    [2, [0, 0, 1]], [3, [-1, 0, 0]]]) {
    const j = (i + 1) % 4;
    const a = plate[i], b = plate[j];
    addQuad(pages, a, b, [b[0], top, b[2]], [a[0], top, a[2]],
      outward, BOOKBINDING.chestnutEdge);
  }
  addQuad(pages, ...plate.map(([px, , pz]) => [px, top, pz]), [0,-1,0], BOOKBINDING.chestnutEdge);
  for (const side of [-1, 1]) {
    const binding = (u, v, lift) => [
      x + side * (.002 + .303 * u),
      top + .007 + .049 * v + lift,
      v > 0 ? zBack : zFront,
    ];
    const cover = [binding(0,0,.011), binding(1,0,.011), binding(1,1,.011), binding(0,1,.011)];
    addQuad(pages, ...cover, up, BOOKBINDING.cloth);
    for (const [i, outward] of [[0, [0,0,-1]], [1, [side,0,0]], [2, [0,0,1]]]) {
      const j = (i + 1) % 4;
      addQuad(pages, cover[i], cover[j], [cover[j][0], cover[j][1]-.011, cover[j][2]],
        [cover[i][0], cover[i][1]-.011, cover[i][2]], outward, BOOKBINDING.clothEdge);
    }
    const bands = 9, depthBands = 6;
    const trimPoint = (u, v, fraction) => {
      const p = point(side, u, v);
      const bottom = top + .018 + .049 * v;
      p[1] = bottom + (p[1] - bottom) * fraction;
      return p;
    };
    // Visible groups of nested signatures on all three open edges.
    const bundling = [.2, .28, .45, .53, .72, .81, 1];
    for (const edge of [[0,[0,0,-1]], [1,[0,0,1]]]) {
      const [v, normal] = edge;
      for (let j = 0; j < bands; j++) {
        const a = j / bands, b = (j+1) / bands;
        let low = 0;
        for (let k = 0; k < bundling.length; k++) {
          const high = bundling[k];
          addQuad(pages, trimPoint(a,v,low), trimPoint(b,v,low), trimPoint(b,v,high),
            trimPoint(a,v,high), normal, k % 2 ? BOOKBINDING.paperShadow : BOOKBINDING.paper);
          low = high;
        }
      }
    }
    for (let j = 0; j < depthBands; j++) {
      const a = j / depthBands, b = (j+1) / depthBands;
      let low = 0;
      for (let k = 0; k < bundling.length; k++) {
        const high = bundling[k];
        addQuad(pages, trimPoint(1,a,low), trimPoint(1,b,low), trimPoint(1,b,high),
          trimPoint(1,a,high), [side,0,0], k % 2 ? BOOKBINDING.paperShadow : BOOKBINDING.paper);
        low = high;
      }
    }
    for (let j = 0; j < depthBands; j++) {
      const v = j / depthBands, nextV = (j+1) / depthBands;
      for (let k = 0; k < bands; k++) {
        const u = k / bands, nextU = (k+1) / bands;
        const grain = .991 + .008 * Math.sin(k * 13.1 + j * 6.7 + side);
        const tint = BOOKBINDING.palePaper.map((channel) => channel * grain);
        addQuad(pages, point(side,u,v), point(side,nextU,v), point(side,nextU,nextV),
          point(side,u,nextV), up, tint);
      }
    }
  }
  // Sewn linen loops turn across the cloth in the open gutter. Leave
  // the two page planes clear so the shape and paper are readable.
  const seam = (side, v, lift) => {
    const p = point(side, .012, v);
    p[1] += lift;
    return p;
  };
  for (let j = 0; j < 6; j++) {
    const a = j / 6, b = (j+1) / 6;
    addQuad(pages, seam(-1,a,-.002), seam(1,a,-.002), seam(1,b,-.002),
      seam(-1,b,-.002), up, BOOKBINDING.clothEdge);
  }
  for (const index of [1, 2, 3, 4, 5]) {
    const v = index / 6;
    addQuad(pages, seam(-1,v-.008,.0015), seam(1,v-.004,.0015),
      seam(1,v+.004,.0015), seam(-1,v+.002,.0015), up, BOOKBINDING.linenThread);
  }
}

function addChair(charcoal) {
  const chair = fieldnotesChair;
  roundedBox(charcoal, chair.x, 0.44, chair.z + 0.03, 0.46, 0.04, 0.42, 0.016);
  roundedBox(charcoal, chair.x, 0.72, chair.z - 0.32, 0.46, 0.48, 0.04, 0.018);
  for (const sx of [-1, 1])
    for (const sz of [-0.16, 0.2])
      addBox(
        charcoal,
        chair.x + sx * 0.18,
        0.21,
        chair.z + sz,
        0.02,
        0.21,
        0.02,
      );
}
function addShoreProof(wood) {
  const out = [-1, 0, 0];
  const print = (points, tone, relief) =>
    addQuad(wood, ...points.map(([u, v]) => fieldnotesProofPoint(u, v, relief)), out, tone);
  // A two-colour shore linocut. The land falls into the book's centre fold,
  // with the same deep-V silhouette as the roof visible across this terrace.
  print([[0,0],[1,0],[1,1],[0,1]], BOOKBINDING.palePaper, 0);
  const lower = [[.07,.27],[.24,.31],[.39,.28],[.51,.18],[.62,.24],[.78,.29],[.93,.25]];
  const ridge = [[.07,.65],[.24,.72],[.39,.57],[.51,.32],[.62,.44],[.78,.62],[.93,.70]];
  const sun = [.75,.68], radius = .156;
  for (let i = 0; i < 20; i++) {
    const disc = (n) => {
      const angle = (n / 20) * Math.PI * 2;
      return fieldnotesProofPoint(sun[0] + radius * .79 / 1.16 * Math.cos(angle),
        sun[1] + radius * Math.sin(angle), .002);
    };
    addTri(wood, fieldnotesProofPoint(...sun, .002), disc(i), disc(i + 1), out, BOOKBINDING.seal);
  }
  for (let i = 0; i < lower.length - 1; i++) {
    const bank = i < 3 ? BOOKBINDING.clothEdge : BOOKBINDING.cloth;
    print([lower[i],lower[i+1],ridge[i+1],ridge[i]], bank, .004);
    const cut = (j, fraction) => [lower[j][0], lower[j][1] + fraction * (ridge[j][1] - lower[j][1])];
    for (const h of [.18,.68])
      print([cut(i,h),cut(i+1,h),cut(i+1,h+.039),cut(i,h+.028)], BOOKBINDING.paper, .006);
  }
  // Each heavy crop mark brackets one of the two ink blocks.
  for (const u of [.05,.95]) {
    const sign = u < .5 ? 1 : -1;
    for (const v of [.115,.855]) {
      const end = v < .5 ? .034 : -.034;
      print([[u,v],[u+.03*sign,v],[u+.03*sign,v+.009],[u,v+.009]], BOOKBINDING.ink, .002);
      print([[u,v],[u+.006*sign,v],[u+.006*sign,v+end],[u,v+end]], BOOKBINDING.ink, .002);
    }
  }
  const hem = [fieldnotesProofPoint(0,0),fieldnotesProofPoint(1,0)];
  addQuad(wood, hem[0], hem[1], [hem[1][0]-.018,hem[1][1]-.011,hem[1][2]],
    [hem[0][0]-.014,hem[0][1]-.007,hem[0][2]], out, BOOKBINDING.paperShadow);
}

function addDisplay(wood, ivory, copper) {
  const frame = fieldnotesDisplayFrame();
  const { plinth, panel } = frame;
  const west = plinth.x - plinth.hx, east = plinth.x + plinth.hx;
  const z = plinth.z, top = plinth.hy * 2, side = plinth.hz;
  // Dadoed flat-file case. Its rear has three working shallow drawers and an
  // inset toe kick. Both cheeks, pulls and the cap fit the old padded footing.
  addBox(wood, plinth.x, .045, z, plinth.hx-.035,.045,side-.045, BOOKBINDING.ink);
  addBox(wood, plinth.x+.045, (top+.09)/2, z, plinth.hx-.045,(top-.09)/2,side-.03, BOOKBINDING.chestnutEdge);
  for (const end of [-1,1]) {
    addBox(wood,plinth.x,(top+.09)/2,z+end*(side-.018),plinth.hx-.009,(top-.09)/2,.016,BOOKBINDING.chestnut);
    for (const y of [.15,.34,.53]) {
      const outer = z + end * (side-.0005);
      addQuad(wood,[west+.014,y-.023,outer],[west+.122,y-.034,outer],
        [west+.122,y+.034,outer],[west+.014,y+.023,outer],[0,0,end],BOOKBINDING.chestnutEdge);
    }
  }
  for (const y of [.206,.389,.572]) {
    addBox(wood,west+.064,y,z,.026,.085,side-.041, BOOKBINDING.chestnut);
    for (const shift of [-.31,.31]) {
      addBox(wood,west+.029,y+.019,z+shift,.010,.031,.076, BOOKBINDING.chestnutEdge);
      addBox(wood,west+.019,y+.028,z+shift,.015,.009,.065, BOOKBINDING.kraft);
    }
  }
  addBox(wood,plinth.x,top-.023,z,plinth.hx,.023,side, BOOKBINDING.ink);
  // The public sign keeps its light backing on the east face. The west face
  // forms a mounted proof board with a timber jaw bearing against the sheet.
  addBox(wood,east-.012,panel.y,z,.012,panel.hy,panel.hz, BOOKBINDING.clothEdge);
  const [paperX,paperY] = fieldnotesProofPoint(.5,1);
  addBox(wood,paperX+.020,paperY+.006,z,.019,.035,.61,BOOKBINDING.chestnut);
  addShoreProof(wood);
  for (const offset of [-.43,.43]) {
    addBox(wood,paperX-.002,paperY-.008,z+offset,.014,.043,.039,BOOKBINDING.ink);
    addBox(wood,paperX-.017,paperY+.004,z+offset,.004,.013,.015,BOOKBINDING.kraft);
  }
  addBox(
    ivory,
    frame.panel.x,
    frame.panel.y,
    frame.panel.z,
    frame.panel.hx,
    frame.panel.hy,
    frame.panel.hz,
  );
  addBox(
    copper,
    frame.panel.x + frame.panel.hx - 0.004,
    frame.panel.y + frame.panel.hy - 0.012,
    frame.panel.z,
    0.006,
    0.012,
    frame.panel.hz,
  );
}
function addTable(timber, ivory) {
  const table = fieldnotesTable;
  const segments = 14;
  for (let i = 0; i < segments; i++) {
    const a0 = (i / segments) * Math.PI * 2;
    const a1 = ((i + 1) / segments) * Math.PI * 2;
    const ring = (radius, y) => [
      [table.x + Math.cos(a0) * radius, y, table.z + Math.sin(a0) * radius],
      [table.x + Math.cos(a1) * radius, y, table.z + Math.sin(a1) * radius],
    ];
    const [a, b] = ring(table.radius, table.top);
    const [c, d] = ring(table.radius, table.top - 0.04);
    addQuad(timber, a, b, d, c, [
      Math.cos((a0 + a1) / 2),
      0,
      Math.sin((a0 + a1) / 2),
    ]);
    addQuad(
      timber,
      [table.x, table.top, table.z],
      a,
      b,
      [table.x, table.top, table.z],
      [0, 1, 0],
    );
    const [e, f] = ring(0.08, table.top - 0.04);
    const [g, h] = ring(0.08, 0);
    addQuad(timber, e, f, h, g, [
      Math.cos((a0 + a1) / 2),
      0,
      Math.sin((a0 + a1) / 2),
    ]);
  }
  const cardZ = table.z - 0.22;
  addBox(ivory, table.x, 0.72, cardZ, 0.25, 0.22, 0.01);
}
function addGarden(garden, stone) {
  for (const bed of fieldnotesBeds) {
    addBox(garden, bed.x, 0.03, bed.z, bed.w / 2, 0.025, bed.d / 2, SOIL);
    const hx = bed.w / 2,
      hz = bed.d / 2;
    addBox(stone, bed.x, 0.045, bed.z - hz, hx, 0.03, 0.035);
    addBox(stone, bed.x, 0.045, bed.z + hz, hx, 0.03, 0.035);
    addBox(stone, bed.x - hx, 0.045, bed.z, 0.035, 0.03, hz);
    addBox(stone, bed.x + hx, 0.045, bed.z, 0.035, 0.03, hz);
  }
}

function addLibrary(wood, glass, books, charcoal) {
  const room = fieldnotesStudio;
  const sill = 0.09,
    head = 2.96;
  // Clear glass sits between ink-coloured mullions. The west doorway is an actual
  // opening rather than a transparent collision panel over the walking spur.
  const pane = (ax, az, bx, bz) => {
    addQuad(
      glass,
      [ax, sill, az],
      [bx, sill, bz],
      [bx, head, bz],
      [ax, head, az],
      [bz - az, 0, ax - bx],
    );
  };
  const upright = (x, z) =>
    addBox(wood, x, (head + sill) / 2, z, 0.035, (head - sill) / 2, 0.035, BOOKBINDING.ink);
  // The writing desk is framed by one clear central pane; mullions sit
  // beside the library bays instead of bisecting the close reading view.
  const frontBays = [room.xWest, -3.6, -0.8, room.xEast];
  for (let i = 0; i < frontBays.length - 1; i++) {
    const x0 = frontBays[i];
    const x1 = frontBays[i + 1];
    pane(x0 + 0.035, room.front, x1 - 0.035, room.front);
    upright(x0, room.front);
  }
  upright(room.xEast, room.front);
  for (let i = 0; i < 4; i++) {
    const z0 = room.front + ((room.back - room.front) * i) / 4;
    const z1 = room.front + ((room.back - room.front) * (i + 1)) / 4;
    pane(room.xEast, z0 + 0.035, room.xEast, z1 - 0.035);
    upright(room.xEast, z1);
  }
  pane(room.xWest, room.door.z1, room.xWest, 2.3);
  upright(room.xWest, room.door.z1);
  // Head/sill rails. No threshold across the west entrance.
  for (const y of [sill, head]) {
    addBox(
      wood,
      (room.xWest + room.xEast) / 2,
      y,
      room.front,
      (room.xEast - room.xWest) / 2,
      0.032,
      0.038,
      BOOKBINDING.ink,
    );
    addBox(
      wood,
      room.xEast,
      y,
      (room.front + room.back) / 2,
      0.038,
      0.032,
      (room.back - room.front) / 2,
      BOOKBINDING.ink,
    );
  }
  addBox(
    wood,
    room.xWest,
    head,
    (room.front + room.back) / 2,
    0.038,
    0.032,
    (room.back - room.front) / 2,
    BOOKBINDING.ink,
  );
  // Pale lining continues the folded canopy into the reading room.
  addBox(wood, -2.45, 3.015, 1.98, 2.57, 0.022, 2.12, BOOKBINDING.chestnut);
  for (let i = 0; i < 26; i++) {
    const x = -5.1 + ((i + 0.5) * 5.3) / 26;
    addBox(wood, x, 0.026, 2.06, 5.3 / 52 - 0.003, 0.004, 2.26,
      i % 4 === 0 ? BOOKBINDING.kraft : BOOKBINDING.paper);
  }
  // The study library leaves a central niche for Sri's existing writing sign
  // and keeps all shelving behind / beside the existing desk and chair.
  const palette = [
    "#a75450",
    "#c7ae78",
    "#546759",
    "#546979",
    "#6d586f",
    "#d4c49f",
  ];
  let number = 0;
  for (const [left, right] of room.shelfBays) {
    const mid = (left + right) / 2,
      half = (right - left) / 2;
    if (right === room.shelfBays[1][1]) {
      // The narrow bay holds rolled charts and flat plans. The roller and
      // cloth tapes support the hanging shore survey above the drawer fronts.
      addBox(wood, mid, .72, 3.79, half, .55, .20, BOOKBINDING.board);
      for (let row=0; row<6; row++) {
        const y=.30+row*.17;
        addBox(wood,mid,y,3.565,half-.025,.077,.042,BOOKBINDING.chestnut);
        for(const offset of [-.24,.24])
          addBox(wood,mid+offset,y+.017,3.508,.061,.012,.019,BOOKBINDING.kraft);
      }
      addBox(wood,mid,1.30,3.72,half,.026,.24,BOOKBINDING.ink);
      addBox(wood,mid,2.39,3.80,half-.022,.027,.036,BOOKBINDING.chestnutEdge);
      addBox(wood,mid,1.463,3.80,half-.04,.011,.020,BOOKBINDING.kraft);
      for(const offset of [-.34,.34])
        addBox(wood,mid+offset,2.44,3.86,.022,.055,.077,BOOKBINDING.cloth);
      continue;
    }
    addBox(wood, mid, 1.46, 3.96, half, 1.28, 0.11, BOOKBINDING.board);
    for (const x of [left, right])
      addBox(wood, x, 1.46, 3.74, 0.028, 1.28, 0.24, BOOKBINDING.ink);
    for (let row = 0; row < 5; row++) {
      const base = 0.22 + row * 0.5;
      addBox(wood, mid, base, 3.74, half, 0.024, 0.24, BOOKBINDING.fold);
      let x = left + 0.075;
      while (x < right - 0.09) {
        const width = 0.055 + ((number * 13) % 9) * 0.009;
        const height = 0.24 + ((number * 7) % 8) * 0.022;
        const depth = 0.16 + ((number * 3) % 5) * 0.015;
        if (x + width > right - 0.055) break;
        const color = new Color(palette[number % palette.length]).toArray();
        addBox(
          books,
          x + width / 2,
          base + 0.026 + height / 2,
          3.52 + depth / 2,
          width / 2 - 0.003,
          height / 2,
          depth / 2,
          color,
        );
        // Small paper bands at a believable book scale, not random bright dots.
        if (number % 3 === 0)
          addBox(
            books,
            x + width / 2,
            base + 0.11,
            3.515,
            width * 0.36,
            0.009,
            0.002,
            new Color("#d5c6a4").toArray(),
          );
        x += width + 0.012;
        number++;
      }
    }
    addBox(wood, mid, 2.75, 3.74, half, 0.035, 0.24, BOOKBINDING.ink);
  }
  // A thin bronze door pull marks the open, parked leaf beside the entrance.
  addBox(charcoal, room.xWest - 0.045, 1.08, 2.15, 0.022, 0.18, 0.012);
  // Continuous timber deck beneath the four-seat conversation circle.
  for (let i = 0; i < 20; i++)
    addBox(
      wood,
      -1.95 + ((i + 0.5) * 4.1) / 20,
      0.026,
      -2.12,
      4.1 / 40 - 0.003,
      0.004,
      1.5,
      BOOKBINDING.kraft,
    );
}

export function buildFieldnotesGeometry() {
  const stone = bucket(),
    timber = bucket(true),
    charcoal = bucket(),
    copper = bucket(),
    garden = bucket(true);
  const desk = bucket(true),
    chair = bucket(),
    pages = bucket(true),
    plinth = bucket(true),
    panel = bucket(),
    trim = bucket(),
    table = bucket(),
    hello = bucket();
  const terraces = bucket();
  const windows = bucket(true), pressFrame = bucket(true), handle = bucket(true), shoe = bucket(true);
  const interiorWood = bucket(true),
    glass = bucket(),
    books = bucket(true);
  for (const terrace of fieldnotesTerraces)
    addBox(
      terraces,
      terrace.x,
      -0.011,
      terrace.z,
      terrace.width / 2,
      0.033,
      terrace.depth / 2,
    );
  addWalls(stone);
  addColumns(charcoal, stone);
  addScriptorium({ timber, windows, pressFrame, handle, shoe }, { quad:addQuad, box:addBox, tri:addTri });
  addCanopy(timber);
  addCopperDrip(copper);
  addDesk(desk, pages);
  addChair(chair);
  addDisplay(plinth, panel, trim);
  addTable(table, hello);
  addGarden(garden, stone);
  addLibrary(interiorWood, glass, books, charcoal);
  return {
    paving: buildFieldnotesPaving(),
    terraces: toGeometry(terraces),
    stone: toGeometry(stone),
    timber: toGeometry(timber),
    guildWindows: toGeometry(windows),
    pressFrame: toGeometry(pressFrame),
    pressBar: toGeometry(handle),
    pressShoe: toGeometry(shoe),
    charcoal: toGeometry(charcoal),
    copper: toGeometry(copper),
    garden: toGeometry(garden),
    desk: toGeometry(desk),
    chair: toGeometry(chair),
    pages: toGeometry(pages),
    plinth: toGeometry(plinth),
    panel: toGeometry(panel),
    trim: toGeometry(trim),
    table: toGeometry(table),
    hello: toGeometry(hello),
    interiorWood: toGeometry(interiorWood),
    glass: toGeometry(glass),
    books: toGeometry(books),
  };
}

export function triangleCount(geometry) {
  const index = geometry.getIndex();
  return index ? index.count / 3 : geometry.getAttribute("position").count / 3;
}

export function fieldnotesMeshBudget(built = buildFieldnotesGeometry()) {
  let triangles = 0,
    bytes = 0;
  for (const geometry of Object.values(built)) {
    triangles += triangleCount(geometry);
    for (const attribute of Object.values(geometry.attributes))
      bytes += attribute.array.byteLength;
    if (geometry.index) bytes += geometry.index.array.byteLength;
  }
  return {
    triangles,
    bytes,
    materials: fieldnotesMaterialNames.length,
  };
}

export function disposeFieldnotes(built) {
  for (const geometry of Object.values(built)) geometry.dispose();
}
