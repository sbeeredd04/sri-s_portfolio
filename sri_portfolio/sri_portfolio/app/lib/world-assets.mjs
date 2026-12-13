// Shared first-view resources. Warm the browser cache during the introduction,
// without decoding models or starting GPU work on the animation's main thread.
export const startupAssets = [
  "/station-materials/grass/color.webp",
  "/station-materials/grass/normal.webp",
  "/station-materials/grass/arm.webp",
  "/atmosphere/cloud-noise-64.bin",
  "/station-materials/walnut-albedo.webp",
  "/models/compact/tree-small-broadleaf.glb",
  "/models/compact/tree-broadleaf.glb",
  "/models/compact/tree-pine-dense.glb",
  "/models/compact/tree-fir.glb",
];

// Home and Foundry render their vegetation and ground from authored island
// models. Other districts retain their own tree and PBR texture loaders.
const authoredIslandAssets = startupAssets.filter(
  (url) => !url.startsWith("/models/compact/") && !url.startsWith("/station-materials/grass/"),
);

export function startupAssetsForTier(tier, entryBiome) {
  const assets = entryBiome === "studio" || entryBiome === "projects"
    ? authoredIslandAssets
    : startupAssets;
  return tier === "low"
    ? assets.map((url) =>
        url.startsWith("/station-materials/grass/")
          ? url.replace("/station-materials/", "/station-materials/mobile/")
          : url,
      )
    : assets;
}

const compactModels = new Set(
  startupAssets
    .filter((url) => url.includes("/compact/"))
    .map((url) => url.replace("/compact/", "/")),
);
export function modelSource(src, lod) {
  return lod > 0 && compactModels.has(src)
    ? src.replace("/models/", "/models/compact/")
    : src;
}

export function createAssetPreloader({
  assets = startupAssets,
  fetchAsset = (...args) => fetch(...args),
  onProgress = () => {},
} = {}) {
  let pending;
  return () =>
    (pending ||= (async () => {
      let next = 0,
        loaded = 0;
      const worker = async () => {
        while (next < assets.length) {
          const url = assets[next++];
          try {
            const response = await fetchAsset(url);
            if (!response.ok) continue;
            await response.arrayBuffer();
            onProgress({ downloads: ++loaded, downloadTotal: assets.length });
          } catch {
            // The real scene loader can retry; a failed preload is not completion.
          }
        }
      };
      await Promise.all(
        Array.from({ length: Math.min(3, assets.length) }, worker),
      );
    })());
}

export function createEntrancePreloader(options = {}) {
  const preloaders = new Map();
  return (tier, entryBiome) => {
    const assets = startupAssetsForTier(tier, entryBiome);
    const key = assets.join("\n");
    if (!preloaders.has(key)) {
      preloaders.set(key, createAssetPreloader({ ...options, assets }));
    }
    return preloaders.get(key)();
  };
}
