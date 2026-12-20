import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  DynamicDrawUsage,
  Mesh,
  ShaderMaterial,
} from "three";

// All coordinates are in metres. One strip with shared joins, plus small
// floor stamps at turns and at the destination. Fade long before the far
// end of the buffer so distant spans never read as a shortcut over water.
const horizon = 18;
const halfWidth = 0.24;
const segments = 32;
const distance = (a, b) => Math.hypot(b.x - a.x, b.z - a.z);

function guidanceLight() {
  const material = new ShaderMaterial({
    uniforms: {
      clock: { value: 0 },
      motion: { value: 0 },
      remaining: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    vertexShader: `
      attribute vec4 route;
      varying vec4 mark;
      void main() {
        mark = route;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      varying vec4 mark;
      uniform float clock, motion, remaining;
      float stroke(float d, float r, float aa) {
        return 1. - smoothstep(r-aa, r+aa, d);
      }
      void main() {
        float ahead = mark.w;
        float left = remaining - ahead;
        float farFade = 1. - smoothstep(10.5, ${horizon.toFixed(1)}, ahead);
        float nearFade = smoothstep(.27, 1.05, ahead);
        // Pin the brass line to the exhibit. Its moving highlight must
        // overtake even a 4.85 m/s sprint or it looks like it runs backwards.
        float wave = .5 + .5*cos(left*.76 + clock*4.46);
        float light = mix(.39, wave*wave*wave, motion);
        float across = abs(mark.x);
        float r = length(mark.xy);
        float aa = clamp(fwidth(mark.x)*.62, .002, .031);
        float az = clamp(fwidth(ahead)*.54, .004, .05);
        float ar = clamp(fwidth(r)*.52, .003, .029);
        float ink, rim, glow;
        if(mark.z < .5) {
          // Slim brass thread, edged for contrast over sunlit concrete.
          // Arrow tips point toward decreasing remaining distance.
          float size = mix(1., .88, smoothstep(9., 17., ahead));
          float lane = across/size;
          float phase = mod(left + .22, 2.45) - 1.225;
          float edge = max(abs(phase - lane*1.28)-.067, lane-.196);
          edge = max(edge, .57-left);
          ink = max(stroke(lane,.037,aa),stroke(edge,0.,az));
          rim = max(stroke(lane,.064,aa),stroke(edge,.033,az));
          glow = exp(-13.*min(lane,max(0.,edge)));
          farFade *= nearFade * smoothstep(.28,.4,left);
        } else {
          bool destination = mark.z > 1.5;
          // A pin on the turn, a larger two-ring landing at the exact stand.
          float ring = abs(r - (destination ? .293 : .128));
          ink = stroke(ring,.021,ar);
          if(destination){
            // A tightening ring marks the reachable goal as it approaches.
            float finish = smoothstep(.4,4.,ahead);
            ink = max(ink,stroke(r,.067,ar));
            ink = max(ink, stroke(abs(r-mix(.126,.223,finish)),.011,ar));
            light = .77 + motion*.23*sin(3.65*clock);
          } else {
            // Turn inlays point down the outgoing leg even on tight bends.
            float tip = max(abs(mark.y + across*1.21 - .057)-.023,across-.071);
            ink = max(ink,stroke(tip,0.,ar));
            light = mix(light,1.,1.-smoothstep(1.,4.,ahead));
            farFade *= nearFade;
          }
          float border = destination ? .333 : .164;
          rim = stroke(r, border, ar);
          glow = 1. - smoothstep(border, border+.037, r);
        }
        float shine = mix(.09,.36,light)*glow;
        float opacity = farFade*max(max(.68*rim,shine),.98*ink);
        vec3 amber = mix(vec3(1.13,.55,.121),vec3(2.8,1.91,.82),light);
        vec3 base = mix(vec3(.041,.018,.009),amber,1.-rim);
        gl_FragColor = vec4(mix(base,amber,ink),opacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  material.forceSinglePass = true;
  return material;
}

export function wayfinding(grade) {
  const geometry = new BufferGeometry();
  const material = guidanceLight();
  const group = new Mesh(geometry, material);
  group.name = "Waterfront route";
  group.raycast = () => {};
  group.frustumCulled = false;
  group.renderOrder = 4;
  group.visible = false;
  const capacity = segments * 8 + (grade ? 4 * horizon : 0);
  const attribute = (dimension) =>
    new BufferAttribute(
      new Float32Array(capacity * dimension),
      dimension,
    ).setUsage(DynamicDrawUsage);
  const position = attribute(3);
  const route = attribute(4);
  geometry.setAttribute("position", position);
  geometry.setAttribute("route", route);
  const triangles = [];
  for (let i = 0; i < capacity; i += 4)
    triangles.push(i, i + 1, i + 2, i + 2, i + 1, i + 3);
  geometry.setIndex(triangles);
  geometry.setDrawRange(0, 0);

  let cursor = 0;
  function edge(x, z, nx, nz, along) {
    position.setXYZ(
      cursor,
      x - nx,
      0.027 + (grade?.(x - nx, z - nz) ?? 0),
      z - nz,
    );
    route.setXYZW(cursor++, -halfWidth, 0, 0, along);
    position.setXYZ(
      cursor,
      x + nx,
      0.027 + (grade?.(x + nx, z + nz) ?? 0),
      z + nz,
    );
    route.setXYZW(cursor++, halfWidth, 0, 0, along);
  }
  function stamp({ x, z }, along, kind, radius, dx = 0, dz = 1) {
    for (let i = 0; i < 4; i++) {
      const u = i & 1 ? radius : -radius,
        v = i > 1 ? radius : -radius;
      position.setXYZ(
        cursor,
        x + u,
        0.029 + (grade?.(x + u, z + v) ?? 0),
        z + v,
      );
      // Rotate only the ink. The ground footprint stays inside the route.
      route.setXYZW(cursor++, u * dz - v * dx, u * dx + v * dz, kind, along);
    }
  }

  return {
    group,
    update(body, path, elapsed = 0, still = false) {
      if (!path?.length) {
        group.visible = false;
        geometry.setDrawRange(0, 0);
        return;
      }
      const end = path.at(-1);
      // The route solver often finishes with a sub-18 cm correction from
      // the last grid sample to the real stand. Avoid drawing a false U-turn.
      const count =
        path.length -
        (path.length > 1 && distance(path.at(-2), end) < 0.18 ? 1 : 0);
      let length = 0;
      for (let i = 0; i < count; i++) {
        length += distance(
          i ? path[i - 1] : body,
          i === count - 1 ? end : path[i],
        );
      }
      material.uniforms.remaining.value = length;
      material.uniforms.clock.value = still ? 0 : elapsed;
      material.uniforms.motion.value = still ? 0 : 1;
      cursor = 0;
      let a = body,
        run = 0,
        prior = -Infinity,
        ex = 0,
        ez = 0;
      for (let i = 0; i < count && i < segments && run < horizon; i++) {
        const b = i === count - 1 ? end : path[i];
        const d = distance(a, b);
        if (d < 0.0001) continue;
        const dx = (b.x - a.x) / d,
          dz = (b.z - a.z) / d;
        if (!cursor) {
          ex = -dz * halfWidth;
          ez = dx * halfWidth;
        }
        edge(a.x, a.z, ex, ez, run);
        const step = Math.min(horizon - run, d);
        // Each extra metre of strip gets its own edge on the arch.
        for (let m = 1; grade && m < step; m++) {
          const x = a.x + dx * m,
            z = a.z + dz * m;
          edge(x, z, -dz * halfWidth, dx * halfWidth, run + m);
          edge(x, z, -dz * halfWidth, dx * halfWidth, run + m);
        }
        run += step;
        ex = -dz * halfWidth;
        ez = dx * halfWidth;
        const c = i + 2 === count ? end : path[i + 1];
        let turn = false,
          outX,
          outZ;
        if (i + 1 < count && step === d) {
          const next = distance(b, c);
          if (next > 0.0001) {
            const ux = (c.x - b.x) / next,
              uz = (c.z - b.z) / next;
            outX = ux;
            outZ = uz;
            const dot = dx * ux + dz * uz;
            // Limit the mitre at sharp or very short bends to stay within
            // the navigable footprint and avoid a spike beyond the corner.
            const norm = Math.hypot(dz + uz, dx + ux);
            if (norm > 0.001) {
              const scale = Math.min(0.302 / norm, halfWidth / (1 + dot));
              ex = -(dz + uz) * scale;
              ez = (dx + ux) * scale;
            }
            turn = dot < 0.89 && run - prior > 1.45 && length - run > 1;
          }
        }
        edge(a.x + dx * step, a.z + dz * step, ex, ez, run);
        if (turn) {
          stamp(b, run, 1, 0.206, outX, outZ);
          prior = run;
        }
        a = b;
      }
      if (count <= segments && length < horizon) stamp(end, length, 2, 0.372);
      group.visible = cursor > 0;
      geometry.setDrawRange(0, (cursor / 4) * 6);
      position.needsUpdate = route.needsUpdate = true;
    },
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}
