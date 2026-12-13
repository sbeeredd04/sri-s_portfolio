// Material sounds share the engine's one-second noise buffer and mixer. The
// caller owns timing, stereo placement and the lifetime of the destination.
// Each event leaves at most five short sources in the disposal registry.
function play(
  engine,
  output,
  texture,
  touch,
  { level = 1, night = false, random = Math.random },
) {
  const { context, preferences: mix } = engine;
  if (
    !output ||
    engine.disposed ||
    engine.hidden ||
    engine.focus.music ||
    context.state !== "running" ||
    !mix.enabled ||
    !mix.volume ||
    (touch ? !mix.effects || !mix.effectsLevel : !mix.environmentLevel) ||
    !Number.isFinite(level) ||
    level <= 0
  )
    return 0;

  const at = context.currentTime + 0.003;
  const amplitude = Math.min(1, level) * (0.91 + 0.09 * random());
  const scale = 0.965 + 0.07 * random();
  let count = 0;

  // Times are seconds relative to one audio-clock instant. Noise changes
  // colour during a stroke. Ringing partials can glide independently.
  function voice(noise, delay, hz, endHz, peak, attack, duration, q) {
    const start = at + delay,
      end = start + duration;
    const source = noise
      ? context.createBufferSource()
      : context.createOscillator();
    const envelope = context.createGain();
    const nodes = [source, envelope];
    let resonator = source;
    if (noise) {
      source.buffer = engine.noise;
      resonator = context.createBiquadFilter();
      resonator.type = "bandpass";
      resonator.Q.value = q;
      nodes.push(resonator);
      source.connect(resonator);
    }
    const frequency = resonator.frequency;
    frequency.setValueAtTime(hz, start);
    if (hz !== endHz) frequency.exponentialRampToValueAtTime(endHz, end);

    const gain = envelope.gain,
      top = peak * amplitude;
    gain.setValueAtTime(0, start);
    gain.linearRampToValueAtTime(top, start + attack);
    // Broad friction sounds have a body before they taper. A struck surface
    // decays immediately, then reaches zero before its oscillator stops.
    if (noise && duration > 0.11)
      gain.linearRampToValueAtTime(
        top * 0.62,
        start + attack + (duration - attack) * 0.49,
      );
    gain.exponentialRampToValueAtTime(top * 0.002, end - 0.004);
    gain.linearRampToValueAtTime(0, end);
    resonator.connect(envelope).connect(output);
    engine.track(source, nodes);
    if (noise) source.start(start, random() * (0.985 - duration));
    else source.start(start);
    source.stop(end + 0.003);
    count++;
  }

  const brush = (delay, from, to, volume, rise, length, q = 0.85) =>
    voice(true, delay, from * scale, to * scale, volume, rise, length, q);
  const ring = (delay, hz, volume, length, to = hz, rise = 0.004) =>
    voice(false, delay, hz, to, volume, rise, length);

  switch (texture) {
    case "harbor":
      if (touch) {
        brush(0, 780, 320, 0.13, 0.011, 0.16);
        ring(0.012, 263 * scale, 0.033, 0.115, 166);
      } else {
        // A wave pushes under the deck, breaks, then drains through the piles.
        brush(0, 175, 490, 0.146, 0.18, 0.89, 0.52);
        brush(0.21, 880, 1820, 0.058, 0.126, 0.68, 0.63);
        brush(0.57, 1440, 345, 0.071, 0.084, 0.72);
        if (random() < 0.4) ring(0.71, 824 * scale, 0.009, 0.4);
      }
      break;
    case "studio":
      if (touch) {
        brush(0, 1520, 605, 0.17, 0.003, 0.054, 1.25);
        ring(0, 346 * scale, 0.042, 0.067, 229);
        brush(0.047, 930, 1510, 0.09, 0.002, 0.039);
      } else {
        // Pencil changes direction twice, then sets down on the desk.
        brush(0, 1820, 930, 0.066, 0.021, 0.22, 1.44);
        brush(0.165, 1050, 2130, 0.058, 0.018, 0.155, 1.2);
        brush(0.29, 2040, 1190, 0.069, 0.019, 0.29, 1.38);
        ring(0.6, 411 * scale, 0.018, 0.095, 283);
      }
      break;
    case "coffee": {
      const strike = touch ? 0 : 0.49 + random() * 0.11;
      if (!touch) brush(0, 1140, 2490, 0.067, 0.172, 0.81, 0.6);
      // The cup and saucer have unrelated resonances.
      brush(strike, 475, 308, 0.11, 0.004, 0.105);
      ring(strike, 987 * scale, touch ? 0.033 : 0.018, 0.36);
      ring(strike + 0.005, 1644 * scale, 0.009, 0.23);
      ring(strike + 0.041, 711 * scale, 0.012, 0.17);
      break;
    }
    case "gallery":
      if (touch) {
        // Shutter curtain, mirror and return spring.
        brush(0, 2160, 1030, 0.135, 0.002, 0.048, 1.3);
        ring(0.014, 292 * scale, 0.035, 0.099, 170);
        brush(0.078, 590, 1980, 0.141, 0.006, 0.075);
      } else {
        brush(0, 740, 1440, 0.074, 0.087, 0.46);
        brush(0.32, 1240, 496, 0.066, 0.032, 0.24);
      }
      break;
    case "lab": {
      // Key cap and spring, followed by the switch's higher release.
      const release = touch ? 0.039 : 0.105 + random() * 0.1;
      brush(0, 2190, 870, 0.125, 0.002, 0.043);
      ring(0, 540 * scale, touch ? 0.044 : 0.022, 0.09, 395);
      ring(release, 916 * scale, touch ? 0.017 : 0.011, 0.065);
      brush(release, 1140, 2180, 0.074, 0.002, 0.038);
      if (!touch) brush(release + 0.109, 1000, 524, 0.081, 0.004, 0.061);
      break;
    }
    case "vinyl":
      if (touch) ring(0, 148 * scale, 0.058, 0.22, 84);
      brush(
        0,
        1550,
        610,
        touch ? 0.105 : 0.042,
        touch ? 0.007 : 0.095,
        touch ? 0.21 : 0.84,
      );
      for (let i = 0; i < 3; i++) {
        const offset = touch ? 0.038 : 0.2;
        brush(
          i * offset + random() * offset,
          880 + random() * 1300,
          510,
          0.102,
          0.001,
          0.023,
          0.58,
        );
      }
      break;
    case "piano":
      // D is shared by the waterfront scores. Keep only the key mechanics
      // when music is muted. The upper string pair beats very slowly.
      brush(0, 420, 240, 0.133, 0.006, 0.11, 0.65);
      if (mix.music && mix.musicLevel > 0) {
        const strength = (touch ? 0.047 : 0.02) * mix.musicLevel;
        ring(0.007, 293.66, strength, touch ? 0.52 : 1.35, 293.66, 0.014);
        ring(0.009, 587.94, strength * 0.4, 0.62);
        ring(0.011, 589.8, strength * 0.2, 0.57);
      }
      break;
    case "cinema":
      // Film passing a 24 fps gate, with a subdued pull-down every frame.
      if (!touch) brush(0, 225, 297, 0.118, 0.032, 0.39, 1.35);
      for (let i = 0; i < (touch ? 3 : 4); i++)
        brush(
          i / 24,
          1240,
          612,
          (touch ? 0.165 : 0.105) * (1 - i * 0.15),
          0.002,
          0.039,
          1.4,
        );
      break;
    case "paper": {
      const stretch = touch ? 0.5 : 1;
      brush(0, 914, 2470, 0.09, 0.061 * stretch, 0.314 * stretch);
      brush(0.11 * stretch, 1980, 447, 0.12, 0.046 * stretch, 0.36 * stretch);
      brush(0.314 * stretch, 620, 271, 0.145, 0.005, 0.134 * stretch, 0.52);
      break;
    }
    case "grove":
      brush(
        0,
        2205,
        1240,
        touch ? 0.111 : 0.055,
        touch ? 0.023 : 0.15,
        touch ? 0.17 : 0.87,
        0.69,
      );
      brush(touch ? 0.06 : 0.29, 765, 2210, 0.057, 0.055, touch ? 0.19 : 0.58);
      if (
        !touch &&
        !night &&
        engine.weatherState?.kind !== "storm" &&
        random() < 0.6
      ) {
        ring(0.18, 1860 * scale, 0.009, 0.135, 2610 * scale, 0.04);
        ring(0.34, 2360 * scale, 0.008, 0.215, 1410 * scale, 0.043);
      }
      break;
    case "lookout":
      // A loose halyard catches the mast, then falls back more quietly.
      brush(0, 883, 510, 0.103, 0.006, 0.104, 1.2);
      ring(0.004, 618 * scale, touch ? 0.039 : 0.015, 0.32);
      ring(0.007, 1523 * scale, 0.007, 0.27);
      if (!touch) ring(0.23 + random() * 0.17, 618 * scale, 0.01, 0.25);
      break;
  }
  return count;
}

export function playLocalAccent(engine, output, texture, options = {}) {
  return play(engine, output, texture, false, options);
}

export function playLocalTouch(engine, output, texture, options = {}) {
  return play(engine, output, texture, true, options);
}
