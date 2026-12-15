// Render each one-shot once per context. A key has a low, damped case
// resonance and a much shorter contact sound. The dial adds a little hiss
// between stations. No persistent oscillators, downloads or playback timers.
const voices = {
  //           seconds,  Hz,   level, contact
  press: [0.077, 296, 0.084, 0.28],
  tune: [0.113, 238, 0.082, 0.42],
  confirm: [0.153, 440, 0.062, 0.14],
  type: [0.041, 740, 0.028, 0.32],
};

function sample(context, kind) {
  const [length, hz, level, contact] = voices[kind];
  const rate = context.sampleRate;
  const buffer = context.createBuffer(1, Math.ceil(length * rate), rate);
  const data = buffer.getChannelData(0);
  let seed = 1701,
    noise = 0;
  const smooth = 1 - Math.exp((-2 * Math.PI * 1800) / rate);
  const bend = kind === "confirm" ? 0.012 : 0.23;
  for (let i = 0; i < data.length; i++) {
    const t = i / rate;
    const u = t / length;
    const attack = Math.min(1, t / 0.0015);
    const envelope = attack * (1 - u) ** 5;
    const phase = 2 * Math.PI * hz * t;
    // A short downward bend on the spring and a quiet second partial.
    const body =
      Math.sin(phase * (1 - bend * u)) +
      0.24 * Math.sin(phase * 2.16) * (1 - u) ** 4;
    seed = (seed * 16807) % 2147483647;
    noise += smooth * (2 * (seed / 2147483647) - 1 - noise);
    let value = envelope * (body + contact * noise);
    if (kind === "tune") value += 0.31 * noise * Math.sin(Math.PI * u) ** 2;
    if (kind === "confirm" && t > 0.037) {
      const age = t - 0.037;
      value +=
        0.68 *
        Math.sin(2 * Math.PI * 659.26 * age) *
        Math.min(1, age / 0.004) *
        (1 - u) ** 2;
    }
    data[i] = level * value;
  }
  return buffer;
}

// First, middle and final letter. Finishing animations supply the clock so
// cancelled headings and reduced motion produce no phantom keystrokes.
export function glyphBeat(i, count) {
  return i === 0 || i === Math.floor(count / 2) || i === count - 1;
}

export class InteractionSounds {
  buffers = new Map();
  lastKey = -Infinity;
  lastPress = -Infinity;
  step = 0;

  constructor(context, output) {
    this.context = context;
    this.output = output;
  }

  play(kind) {
    const { context } = this;
    const now = context.currentTime;
    if (context.state !== "running" || !Object.hasOwn(voices, kind)) return;
    const key = kind === "type";
    // A settling letter never masks a real press. Coalesce native click +
    // immediate chapter changes, including drags that cross several presets.
    if (now - this.lastPress < (key ? 0.1 : 0.085)) return;
    if (key) {
      if (now - this.lastKey < 0.052) return;
      this.lastKey = now;
    } else this.lastPress = now;
    if (!this.buffers.has(kind)) this.buffers.set(kind, sample(context, kind));
    const source = context.createBufferSource();
    source.buffer = this.buffers.get(kind);
    if (key) source.playbackRate.value = [1, 0.91, 1.08, 0.97][this.step++ % 4];
    source.connect(this.output);
    source.onended = () => source.disconnect();
    source.start(now);
    return source;
  }
}
