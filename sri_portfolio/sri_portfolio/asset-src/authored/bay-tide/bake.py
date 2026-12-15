"""Build a periodic wind-wave slope and crest field for the Explore study.

    python3 -m pip install numpy==2.0.2 Pillow==11.3.0
    python3 asset-src/authored/bay-tide/bake.py

Packed as linear data. R and G are the signed surface normal offsets in
+X and +Z, B is signed height. Read from the first row up (flipY=false).
"""
from pathlib import Path

import numpy as np
from PIL import Image

pixels = 256
span = 18.0  # metres for the longest-wavelength sample
output = Path(__file__).resolve().parents[3] / "public/tide/study/water/swell.webp"


def field():
    # Start in real space for conjugate symmetry. Shape a Phillips spectrum
    # with a narrow fetch and a weaker crossing swell. Filter high frequencies
    # before taking the slope so even oblique closeups stay smooth.
    rng = np.random.default_rng(39117)
    noise = np.fft.fft2(rng.standard_normal((pixels, pixels)))
    freq = np.fft.fftfreq(pixels, span / pixels) * (2 * np.pi)
    x, z = np.meshgrid(freq, freq)
    k2 = x*x + z*z
    k2[0, 0] = 1
    fetch = ((0.43*x + 0.903*z)**6 + 0.15*(0.95*x - 0.312*z)**6) / k2**3
    power = fetch * np.exp(-16 / k2 - 0.0026 * k2) / k2**2
    power[0, 0] = 0
    surface = noise * np.sqrt(power)

    def sample(spectrum):
        return np.fft.ifft2(spectrum).real

    dx = sample(-1j*x * surface)
    dz = sample(-1j*z * surface)
    elevation = sample(surface)
    scale = 3.65 * max(dx.std(), dz.std())
    data = np.stack((dx / scale, dz / scale, elevation / (3.65 * elevation.std())), axis=-1)
    return np.rint(127.5 + 127.5 * data).clip(0, 255).astype("uint8")


if __name__ == "__main__":
    output.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(field()).save(output, lossless=True, method=6)
    print(f"{output.name}: {output.stat().st_size:,} bytes")
