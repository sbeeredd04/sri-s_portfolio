// Section profiles use the existing surveyed 1 x 1 x 1 placement envelope.
// The imported material study runs with the length of each member.
import { BufferGeometry, Color, Float32BufferAttribute, Vector3 } from "three";

const wood = new Color("#c9ab89"),
  endGrain = new Color("#af916d");
const iron = new Color("#4d5250"),
  wornEdge = new Color("#9b9d8e");

export function timberMemberGeometry(post, distant = false) {
  const positions = [],
    colors = [],
    uvs = [];
  function face(a, b, c, tone) {
    for (const [x, y, z] of [a, b, c]) {
      positions.push(x, y, z);
      colors.push(tone.r, tone.g, tone.b);
      uvs.push(post ? y + 0.5 : z + 0.5, (x + z * 0.15 + y * 0.3) * 0.2 + 0.5);
    }
  }
  const chamfer = 0.115;
  const section = [
    [-0.5 + chamfer, -0.5],
    [0.5 - chamfer, -0.5],
    [0.5, -0.5 + chamfer],
    [0.5, 0.5 - chamfer],
    [0.5 - chamfer, 0.5],
    [-0.5 + chamfer, 0.5],
    [-0.5, 0.5 - chamfer],
    [-0.5, -0.5 + chamfer],
  ];
  // The post has a sloped cap above a galvanized shoe. Beam ends carry the
  // darker end grain and ease into a chamfer where visitors rest their hands.
  const fullRings = post
    ? [
        [-0.5, 0.98, iron],
        [-0.42, 0.98, wornEdge],
        [-0.417, 0.91, wood],
        [0.455, 0.91, wood],
        [0.485, 0.91, endGrain],
        [0.5, 0.6, endGrain],
      ]
    : [
        [-0.5, 0.92, endGrain],
        [-0.496, 1, wood],
        [0.496, 1, wood],
        [0.5, 0.92, endGrain],
      ];
  // The moving cabin resolves the timber section, shoe and tapered cap.
  // Use the same eight corners; the through-bolts and short end bevels
  // are below a pixel at this distance. Keep dark end grain on the caps.
  const rings = !distant ? fullRings : post
    ? [fullRings[0], fullRings[2], fullRings[3], fullRings[5]]
    : [[-.5, 1, wood], [.5, 1, wood]];
  const at = (q, row) =>
    post
      ? [q[0] * row[1], row[0], -q[1] * row[1]]
      : [q[0] * row[1], q[1] * row[1], row[0]];
  for (let i = 0; i < section.length; i++) {
    const first = section[i],
      next = section[(i + 1) % section.length];
    for (let j = 0; j < rings.length - 1; j++) {
      const a = at(first, rings[j]),
        b = at(next, rings[j]),
        c = at(next, rings[j + 1]),
        d = at(first, rings[j + 1]);
      face(a, b, c, rings[j][2]);
      face(a, c, d, rings[j][2]);
    }
    const bottom = rings[0],
      top = rings.at(-1);
    face(
      at([0, 0], bottom),
      at(next, bottom),
      at(first, bottom),
      post ? iron : endGrain,
    );
    face(at([0, 0], top), at(first, top), at(next, top), endGrain);
  }
  if (post && !distant) {
    // Recessed through-fixings secure the rail shoulders on both sides.
    for (const side of [-1, 1])
      for (const level of [0.25, -0.1]) {
        const along = new Vector3(side, 0, 0),
          up = new Vector3(0, 1, 0),
          across = new Vector3(0, 0, side);
        const bolt = (radius, depth, angle) =>
          along
            .clone()
            .multiplyScalar(depth)
            .addScaledVector(up, level + radius * 0.1 * Math.cos(angle))
            .addScaledVector(across, radius * Math.sin(angle))
            .toArray();
        for (let j = 0; j < 6; j++) {
          const a = (j * Math.PI) / 3,
            b = ((j + 1) * Math.PI) / 3;
          const rim = bolt(0.15, 0.457, a),
            next = bolt(0.15, 0.457, b),
            head = bolt(0.106, 0.485, a),
            nextHead = bolt(0.106, 0.485, b);
          face(rim, next, nextHead, iron);
          face(rim, nextHead, head, iron);
          face(bolt(0, 0.485, 0), head, nextHead, wornEdge);
        }
      }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}
