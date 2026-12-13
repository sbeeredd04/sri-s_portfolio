import sharp from "sharp";

// A local UV sheet for the boat's timber and working clothes. Roof cloth,
// metal and the separate compass face sample the neutral top margin.
export async function launchSurfaceImage(portrait) {
  const width = 384,
    height = 192,
    data = Buffer.alloc(width * height * 3);
  const hash = (x, y) => {
    let k = Math.imul(x + 1, 374761393) + Math.imul(y + 3, 668265263);
    k = Math.imul(k ^ (k >>> 13), 1274126177);
    return ((k ^ (k >>> 16)) >>> 0) / 4294967295;
  };
  const noise = (x, y) => {
    const a = Math.floor(x),
      b = Math.floor(y);
    let u = x - a,
      v = y - b;
    u *= u * (3 - 2 * u);
    v *= v * (3 - 2 * v);
    return (
      (hash(a, b) * (1 - u) + hash(a + 1, b) * u) * (1 - v) +
      (hash(a, b + 1) * (1 - u) + hash(a + 1, b + 1) * u) * v
    );
  };
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const u = x / width,
        v = y / height;
      let value = 255,
        warm = 0;
      if (v > 0.52) {
        const across = (v - 0.52) / 0.48;
        const knot = Math.exp(
          -((u - 0.68) ** 2 / 0.0038 + (across - 0.36) ** 2 / 0.055),
        );
        const warp =
          2.25 * noise(u * 4, across * 3) +
          0.68 * noise(u * 12, across * 10) +
          2.4 * knot;
        const course = across * 24 + warp;
        const latewood = Math.max(0, Math.cos(course * Math.PI * 2)) ** 4;
        const fine = noise(u * 26, across * 65);
        value =
          237 +
          8 * noise(u * 8, across * 11) -
          20 * latewood -
          9 * (1 - fine) -
          8 * knot;
        warm = 3;
      } else if (v > 0.15 && v < 0.495) {
        const fibre = noise(u * 46, v * 137);
        const cross = (x % 3 === 0 ? 1 : 0) + (y % 4 === 0 ? 1 : 0);
        value = 235 + 14 * fibre - 6 * cross + 3 * noise(u * 9, v * 17);
      }
      const at = (y * width + x) * 3;
      data[at] = value;
      data[at + 1] = value - warm * 0.5;
      data[at + 2] = value - warm;
    }
  const face=await sharp(portrait).resize(104,104).modulate({saturation:.83}).png().toBuffer();
  return sharp(data, { raw: { width, height, channels: 3 } })
    .composite([{input:face,left:278,top:4}])
    .jpeg({quality:90,chromaSubsampling:"4:4:4"})
    .toBuffer();
}
