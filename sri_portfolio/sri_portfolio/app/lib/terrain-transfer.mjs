import { BufferAttribute, BufferGeometry } from "three";

export function packTerrain(geometry) {
  return {
    position: geometry.attributes.position.array,
    normal: geometry.attributes.normal.array,
    uv: geometry.attributes.uv.array,
    index: geometry.index.array,
  };
}

export function unpackTerrain(data) {
  if (
    !(data?.position instanceof Float32Array) ||
    !(data.normal instanceof Float32Array) ||
    !(data.uv instanceof Float32Array) ||
    !(data.index instanceof Uint16Array || data.index instanceof Uint32Array) ||
    !data.position.length || data.position.length % 3 !== 0 ||
    !data.index.length || data.index.length % 3 !== 0 ||
    data.normal.length !== data.position.length ||
    data.uv.length * 3 !== data.position.length * 2
  ) throw new Error("Incomplete terrain worker result");

  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(data.position, 3));
  geometry.setAttribute("normal", new BufferAttribute(data.normal, 3));
  geometry.setAttribute("uv", new BufferAttribute(data.uv, 2));
  geometry.setIndex(new BufferAttribute(data.index, 1));
  return geometry;
}
