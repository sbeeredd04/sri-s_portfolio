"""Convert an original Higgsfield output to a browser plate and, for a surface, a repeatable material."""
import argparse
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter, ImageOps

APP = Path(__file__).resolve().parents[3]
PUBLIC = APP / "public"
# Runtime district assets use stable names so a regenerated image can retain its URL.
SURFACES = {
    ("home", 30): "home-paving", ("home", 31): "home-clapboard", ("home", 33): "home-car-floor",
    ("foundry", 29): "foundry-paving", ("foundry", 31): "foundry-ceramic",
    ("after-hours", 29): "rink-maple", ("after-hours", 30): "pier-teal",
    ("fieldnotes", 29): "press-shell-walk", ("fieldnotes", 31): "press-birch",
    ("out-there", 29): "forest-duff", ("out-there", 30): "wild-trail",
    ("out-there", 31): "wild-fescue", ("out-there", 32): "redwood-bark",
}

def write_webp(image, path, quality):
    path.parent.mkdir(parents=True, exist_ok=True)
    pending = path.with_suffix(".pending")
    image.save(pending, "WEBP", quality=quality, method=4)
    pending.replace(path)

def periodic(rgb):
    """Remove the smooth boundary component before wrapping (periodic-plus-smooth decomposition)."""
    height, width, _ = rgb.shape
    edge = np.zeros_like(rgb)
    edge[0] = rgb[-1] - rgb[0]
    edge[-1] = -edge[0]
    edge[:, 0] += rgb[:, -1] - rgb[:, 0]
    edge[:, -1] -= rgb[:, -1] - rgb[:, 0]
    y = 2 * np.cos(2 * np.pi * np.arange(height) / height)
    x = 2 * np.cos(2 * np.pi * np.arange(width) / width)
    laplacian = y[:, None] + x[None, :] - 4
    laplacian[0, 0] = 1
    smooth = np.fft.fft2(edge, axes=(0, 1)) / laplacian[:, :, None]
    smooth[0, 0] = 0
    return np.clip(rgb - np.fft.ifft2(smooth, axes=(0, 1)).real, 0, 1)

def build(source, district, number, kind):
    image = ImageOps.exif_transpose(Image.open(source)).convert("RGB")
    if image.width < 512 or image.height < 512:
        raise ValueError("A production plate requires at least 512 px on each side")
    folder = PUBLIC / "station-library" / district
    plate = image.copy()
    plate.thumbnail((1320, 1000), Image.Resampling.LANCZOS)
    write_webp(plate, folder / f"{number:02}.webp", 80)
    thumb = image.copy()
    thumb.thumbnail((250, 190), Image.Resampling.LANCZOS)
    write_webp(thumb, folder / f"{number:02}-small.webp", 72)
    if kind != "material":
        return
    key = SURFACES.get((district, number), f"{district}-{number:02}")
    build_surface(image, PUBLIC / "station-materials" / key, 1024)
    build_surface(image, PUBLIC / "station-materials" / "mobile" / key, 512)

def build_surface(image, folder, size):
    rgb = np.asarray(ImageOps.fit(image, (size, size), method=Image.Resampling.LANCZOS), dtype=float) / 255
    rgb = periodic(rgb)
    color = Image.fromarray(np.uint8(rgb * 255))
    write_webp(color, folder / "color.webp", 86)
    # Subtle microrelief and roughness approximations derived from the albedo;
    # keep authored large-scale geometry responsible for stones, joints and grain depth.
    luminance = np.asarray(color.convert("L").filter(ImageFilter.GaussianBlur(.7)), dtype=float) / 255
    dx = (np.roll(luminance, 1, 1) - np.roll(luminance, -1, 1)) * .65
    dy = (np.roll(luminance, -1, 0) - np.roll(luminance, 1, 0)) * .65
    normals = np.stack([dx, dy, np.ones_like(dx)], axis=-1)
    normals /= np.linalg.norm(normals, axis=2, keepdims=True)
    write_webp(Image.fromarray(np.uint8((normals * .5 + .5) * 255)), folder / "normal.webp", 89)
    roughness = np.clip(.78 + (luminance - luminance.mean()) * .22, .48, .96)
    roughness_map = Image.fromarray(np.uint8(roughness * 255))
    write_webp(roughness_map, folder / "roughness.webp", 87)
    # Ambient occlusion and exposed metal are supplied by the mesh where needed.
    white = Image.new("L", color.size, 255)
    black = Image.new("L", color.size, 0)
    write_webp(Image.merge("RGB", (white, roughness_map, black)), folder / "arm.webp", 90)

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("district")
    parser.add_argument("number", type=int)
    parser.add_argument("kind")
    args = parser.parse_args()
    build(args.source, args.district, args.number, args.kind)
