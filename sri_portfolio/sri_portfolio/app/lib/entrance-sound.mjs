// An original D-minor/add9 phrase. Chapter downbeats share the visual score's
// 900ms meter; the low D resolves as the travelling mark becomes Sri's period.
// Web Audio schedules the whole phrase on its audio clock, not JS timers.
export const entranceNotes = [
  [0, 36.71, 8.2, 0.24],
  [0, 73.42, 8.2, 0.09],
  [0, 146.83, 8.5, 0.045],
  [0, 220, 8.5, 0.035],
  [0.12, 293.66, 3.2, 0.045],
  [0.9, 82.41, 3.5, 0.08],
  [1.04, 329.63, 2.8, 0.04],
  [1.8, 87.31, 3.5, 0.08],
  [1.94, 349.23, 2.8, 0.04],
  [2.7, 65.41, 3.5, 0.08],
  [2.86, 392, 2.8, 0.04],
  [3.6, 73.42, 3.5, 0.08],
  [3.76, 440, 2.8, 0.045],
  [4.65, 36.71, 4.1, 0.22],
  [4.65, 27.5, 4.1, 0.07],
  [4.7, 146.83, 3.8, 0.055],
  [4.84, 220, 3.7, 0.045],
  [5, 293.66, 3.5, 0.04],
  [5.25, 587.33, 3.2, 0.025],
];

export function playEntranceSound(engine, position = 0) {
  const { context } = engine;
  const offset = Math.max(0, position / 1000);
  const bus = context.createGain();
  bus.gain.value = 1;
  bus.connect(engine.introBus);
  const sources = [];
  for (const [at, hz, duration, level] of entranceNotes) {
    if (at + duration <= offset) continue;
    const elapsed = Math.max(0, offset - at);
    const start = context.currentTime + Math.max(0, at - offset);
    const length = duration - elapsed;
    const source = context.createOscillator(),
      gain = context.createGain();
    source.type = hz < 100 || duration > 3 ? "sine" : "triangle";
    source.frequency.value = hz;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(
      level * Math.pow(0.0001 / level, elapsed / duration),
      start + Math.min(hz < 100 ? 0.18 : 0.12, length / 3),
    );
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    source.connect(gain).connect(bus);
    source.start(start);
    source.stop(start + length + 0.01);
    engine.track(source, [source, gain]);
    sources.push(source);
  }
  let cancelled = false;
  return (release = 0.18) => {
    if (cancelled) return;
    cancelled = true;
    // The final chord rings into the music; interruption still gets a soft exit.
    bus.gain.setTargetAtTime(0, context.currentTime, release / 4);
    for (const source of sources) {
      try {
        source.stop(context.currentTime + release);
      } catch {}
    }
    setTimeout(() => bus.disconnect(), release * 1000 + 50);
  };
}

// The opening and the district scores share D, A and E. The bell moves
// across the bay as the view opens, with a short, darker reflection from
// the opposite bank. All voices are clocked from the same audio sample.
export function playBayEntry(engine) {
  const { context, preferences, focus } = engine;
  if (
    engine.disposed ||
    engine.hidden ||
    focus.music ||
    focus.quiet ||
    !preferences.enabled ||
    !preferences.volume ||
    context.state !== "running"
  )
    return;

  const origin = context.currentTime + 0.008;
  function voice(at, hz, peak, attack, duration, pan, air = false) {
    const start = origin + at;
    const end = start + duration;
    const source = air
      ? context.createBufferSource()
      : context.createOscillator();
    const envelope = context.createGain();
    const nodes = [source, envelope];
    if (air) {
      source.buffer = engine.noise;
      const filter = context.createBiquadFilter();
      filter.type = "bandpass";
      filter.Q.value = 0.65;
      filter.frequency.setValueAtTime(hz, start);
      filter.frequency.exponentialRampToValueAtTime(1350, start + attack);
      filter.frequency.exponentialRampToValueAtTime(265, end);
      source.connect(filter).connect(envelope);
      nodes.push(filter);
    } else {
      source.type = "sine";
      source.frequency.setValueAtTime(hz, start);
      source.connect(envelope);
    }
    const level = envelope.gain;
    level.setValueAtTime(0, start);
    level.linearRampToValueAtTime(peak, start + attack);
    level.exponentialRampToValueAtTime(peak * 0.002, end - 0.01);
    level.linearRampToValueAtTime(0, end);
    const bus = air ? engine.effects : engine.introBus;
    if (pan && context.createStereoPanner) {
      const stereo = context.createStereoPanner();
      stereo.pan.setValueAtTime(pan, start);
      envelope.connect(stereo).connect(bus);
      nodes.push(stereo);
    } else envelope.connect(bus);
    engine.track(source, nodes);
    source.start(start);
    source.stop(end + 0.005);
  }

  if (preferences.music && preferences.musicLevel) {
    // A single glass chord with a quiet reflection, resolved before walking.
    voice(0, 146.83, 0.048, 0.09, 0.76, 0);
    voice(0, 293.66, 0.055, 0.024, 0.68, -0.24);
    voice(0.07, 440, 0.033, 0.045, 0.59, 0.24);
    voice(0.14, 659.26, 0.018, 0.023, 0.46, 0.15);
    voice(0.24, 293.66, 0.009, 0.055, 0.49, -0.32);
  }
  if (preferences.effects && preferences.effectsLevel)
    voice(0.035, 334, 0.032, 0.19, 0.63, 0, true);
}
