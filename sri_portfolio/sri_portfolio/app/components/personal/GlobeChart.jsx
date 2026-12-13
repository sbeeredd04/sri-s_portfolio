"use client";
import { useLayoutEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { globeProjectionGLSL } from "../../lib/globe-chart.mjs";

const clipVertex = /gl_Position\s*=\s*projectionMatrix\s*\*\s*mvPosition\s*;/;
const wakeClip = /projectionMatrix\s*\*\s*modelViewMatrix\s*\*\s*vec4\(\s*position\s*,\s*1\.?0*\s*\)/;
const transformedVertex = `
  vec3 chart=transpose(mat3(viewMatrix))*mvPosition.xyz+cameraPosition;
  mvPosition=viewMatrix*vec4(stationGlobePoint(chart),1.);
  #if !defined(FLAT_SHADED) && (defined(STANDARD) || defined(PHONG) || defined(LAMBERT))
    vec3 radial=stationGlobeNormal(chart);
    vec3 axis=cross(vec3(0.,1.,0.),radial);
    vec3 n=inverseTransformDirection(vNormal,viewMatrix);
    n+=cross(axis,n)+cross(axis,cross(axis,n))/max(.01,1.+radial.y);
    vNormal=normalize(mat3(viewMatrix)*n);
  #endif
  gl_Position=projectionMatrix*mvPosition;
`;

function bendShader(shader) {
  // Pigment, position animation and instancing must finish before projection.
  // A material may delegate compilation to another streamed material.
  if (shader.vertexShader.includes("vec3 stationGlobePoint(")) return;
  const vertex = shader.vertexShader;
  const project = "#include <project_vertex>";
  if (vertex.includes(project) || clipVertex.test(vertex)) {
    const projected = vertex.includes(project)
      ? vertex.replace(project, project + "\n" + transformedVertex)
      : vertex.replace(clipVertex, transformedVertex);
    shader.vertexShader = globeProjectionGLSL + projected.replace("#include <worldpos_vertex>", `
      #include <worldpos_vertex>
      #if defined(USE_ENVMAP) || defined(DISTANCE) || defined(USE_SHADOWMAP) || defined(USE_TRANSMISSION) || NUM_SPOT_LIGHT_COORDS > 0
        worldPosition.xyz=stationGlobePoint(worldPosition.xyz);
      #endif
    `);
  } else if (wakeClip.test(vertex)) {
    shader.vertexShader = globeProjectionGLSL + vertex.replace(wakeClip,
      "projectionMatrix*viewMatrix*vec4(stationGlobePoint((modelMatrix*vec4(position,1.)).xyz),1.)");
  }
}

// Keep material identity intact. District streaming and pigment effects retain
// references to these same materials when they install a close finish or unload.
export default function GlobeChart({ active, children }) {
  const root = useRef();
  const refresh = useRef(null);
  const invalidate = useThree(state => state.invalidate);
  useLayoutEffect(() => {
    if (!active || !root.current) return;
    const materials = new Map();
    const nodes = new Set();
    const culling = new Map();

    function bind(material) {
      if (!material || materials.has(material)) return;
      const previousHook = material.onBeforeCompile;
      const previousKey = material.customProgramCacheKey;
      const programKey = previousKey.call(material);
      function compile(shader, renderer) {
        previousHook.call(this, shader, renderer);
        bendShader(shader);
      }
      material.onBeforeCompile = compile;
      material.customProgramCacheKey = () => programKey + "/globe";
      material.needsUpdate = true;
      materials.set(material, () => {
        if (material.onBeforeCompile !== compile) return;
        material.onBeforeCompile = previousHook;
        material.customProgramCacheKey = previousKey;
        material.needsUpdate = true;
      });
    }
    function bindObject(node) {
      if (Array.isArray(node.material)) node.material.forEach(bind);
      else bind(node.material);
    }
    function visit(node) {
      if (nodes.has(node)) return;
      nodes.add(node);
      node.addEventListener("childadded", added);
      node.addEventListener("childremoved", removed);
      if (!node.material) return;
      culling.set(node, node.frustumCulled);
      node.frustumCulled = false;
      bindObject(node);
    }
    function release(node) {
      nodes.delete(node);
      node.removeEventListener("childadded", added);
      node.removeEventListener("childremoved", removed);
      if (!culling.has(node)) return;
      node.frustumCulled = culling.get(node);
      culling.delete(node);
    }
    function added(event) { event.child.traverse(visit); invalidate(); }
    function removed(event) { event.child.traverse(release); }
    root.current.traverse(visit);
    let elapsed = 0;
    refresh.current = dt => {
      elapsed += dt;
      if (elapsed < .25) return;
      elapsed = 0;
      for (const node of culling.keys()) bindObject(node);
    };
    invalidate();
    return () => {
      refresh.current = null;
      for (const node of nodes) release(node);
      for (const restore of materials.values()) restore();
      invalidate();
    };
  }, [active, invalidate]);
  useFrame((_, dt) => refresh.current?.(dt));
  return <group ref={root}>{children}</group>;
}
