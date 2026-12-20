import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

// The independent buildings contain copies of the same material plates.
// Keep each texture's UV transform, colour space and sampler independent.
// Texture.clone() shares its Source, which Three can upload once for each
// compatible sampler. The desk and review canvases replace their source
// pixels while running, so those atlases must stay private.
function sharePlates(parser, batch) {
  const read = parser.loadImageSource.bind(parser);
  parser.loadImageSource = async (index, loader) => {
    const image = parser.json.images[index];
    if (
      !batch.active ||
      loader !== parser.textureLoader ||
      image.mimeType !== "image/webp" ||
      image.bufferView === undefined ||
      image.extras ||
      /^(display|programme|.* print)$/i.test(image.name)
    )
      return read(index, loader);

    const data = await parser.getDependency("bufferView", image.bufferView);
    const bytes = new Uint8Array(data);
    let bucket = batch.images.get(bytes.length);
    if (!bucket) {
      bucket = new Set();
      batch.images.set(bytes.length, bucket);
    }
    // Size only narrows the search. Similar names or sizes don't imply
    // identical material, and even a single-byte difference must survive.
    for (const entry of bucket) {
      if (equal(bytes, entry.bytes)) return (await entry.texture).clone();
    }
    const entry = { bytes, texture: read(index, loader) };
    bucket.add(entry);
    try {
      return (await entry.texture).clone();
    } catch (error) {
      bucket.delete(entry);
      throw error;
    }
  };
}

function equal(a, b) {
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

// Fiber caches the loader itself. Scope image promises to overlapping
// requests only, including the interval before each model starts parsing.
export class TideLoader extends GLTFLoader {
  #batch;

  constructor(manager) {
    super(manager);
    this.register((parser) => {
      if (this.#batch) sharePlates(parser, this.#batch);
      return { name: "TideMaterialPlates" };
    });
  }

  load(url, onLoad, onProgress, onError) {
    const batch = (this.#batch ??= { active: 0, images: new Map() });
    batch.active++;
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      if (--batch.active === 0) {
        batch.images.clear();
        this.#batch = undefined;
      }
    };
    try {
      return super.load(
        url,
        (result) => {
          finish();
          onLoad(result);
        },
        onProgress,
        (error) => {
          finish();
          if (onError) onError(error);
          else console.error(error);
        },
      );
    } catch (error) {
      finish();
      throw error;
    }
  }
}
