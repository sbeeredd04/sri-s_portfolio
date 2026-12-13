// The seafront shares the existing mixer, noise buffer and disposal registry.
// Nothing here creates an AudioContext, starts playback or requests an asset.
import { loft } from "./line-loft.mjs";
import { road } from "./night-walk.mjs";

const clamp = (x) => Math.max(0, Math.min(1, x));
const aim = (param, value, time, tau = 0.09) => {
  param?.setTargetAtTime(value, time, tau);
};

// Project a source in metres onto the listener's right vector. The denominator
// softens near-field movement instead of flipping the stereo field at a source.
function bearing(dx, dz, yaw) {
  return (dx * Math.cos(yaw) - dz * Math.sin(yaw)) / Math.hypot(dx, dz, 2);
}

export function harborMix(
  { view, x = 0, z = 0, yaw = 0, tramZ = 0, ride },
  weather,
  t,
) {
  const room = view === "studio";
  const map = view === "world";
  const air = clamp((weather?.wind ?? 3) / 15);
  const rain = clamp(weather?.rain ?? 0);
  const from = ((weather?.windDirection ?? 290) * Math.PI) / 180;
  const windPan = 0.47 * Math.sin(from + yaw);
  const waterPan = 0.68 * bearing(road.cliff - 6 - x, 0, yaw);
  const railPan = 0.55 * bearing(road.track - x, tramZ - z, yaw);
  const shore = map ? 0.45 : 0.36 + 0.64 * clamp(1 - (x - road.cliff) / 13);
  const [deskX, , deskZ] = loft.studioTarget;
  const desk = room
    ? 1 / (1 + 0.14 * ((deskX - x) ** 2 + (deskZ - z) ** 2))
    : 0;
  // Two independent, slow beats keep a constant wind from sounding looped.
  const gust = 0.9 + 0.17 * Math.sin(0.48 * t) + 0.09 * Math.sin(0.153 * t);
  const breakers =
    0.84 + 0.34 * Math.sin(0.93 * t) + 0.18 * Math.sin(1.4 * t + 0.83);
  return {
    cutoff: room ? 880 : map ? 3600 : 16500,
    outside: room ? 0.33 : map ? 0.68 : 1,
    wind: (0.019 + air * 0.143) * gust,
    windHz: 245 + 414 * air + 120 * rain,
    windPan,
    tide: shore * (0.083 + air * 0.031) * breakers,
    waterPan,
    desk: 0.068 * desk,
    deskPan: 0.46 * bearing(deskX - x, deskZ - z, yaw),
    railPan: ride ? 0.23 * railPan : railPan,
  };
}

// The rig travels 56 cm during the 60% stance part of its gait cycle. The
// animation phase is authoritative outdoors. First-person rooms use distance.
const halfStride = 0.56 / (0.6 * 2);
export class Footfalls {
  reset() {
    this.phase = null;
    this.distance = 0;
    this.last = -Infinity;
  }
  constructor() {
    this.reset();
  }
  advance({ dt, distance, speed, phase, view }, now) {
    if (!(
      dt > 0 &&
      dt < 0.25 &&
      speed > 0.08 &&
      distance > 0 &&
      distance < 0.8
    ))
      return false;
    let strike;
    if (view === "walk" && Number.isFinite(phase)) {
      const foot = phase < 0.5 ? 0 : 1;
      strike = this.phase !== null && this.phase !== foot;
      this.phase = foot;
    } else {
      this.distance += distance;
      strike = this.distance >= halfStride;
      if (strike) this.distance %= halfStride;
    }
    // At high playback rates emphasize the stronger contacts. Never emit a
    // catch-up burst after a stalled frame or a long step into another room.
    if (!strike || now - this.last < 0.225) return false;
    this.last = now;
    return true;
  }
}

export class LineAcoustics {
  constructor(engine, { railway = true } = {}) {
    this.engine = engine;
    const { context, master, effects, exterior, owned } = engine;
    const own = (node) => {
      owned.push(node);
      return node;
    };
    const gain = (target) => {
      const node = own(context.createGain());
      node.gain.value = 0;
      node.connect(target);
      return node;
    };
    // Only window-facing ambience goes through the low-pass. Score, controls,
    // footfalls and the indoor workstation never pass through the glass.
    this.window = own(context.createBiquadFilter());
    this.window.type = "lowpass";
    this.window.Q.value = -3;
    this.window.frequency.value = Math.min(16500, context.sampleRate / 2);
    exterior.disconnect();
    exterior.connect(this.window).connect(master);
    this.motion = gain(effects);
    this.sea = gain(exterior);
    this.room = gain(master);
    if (railway) this.car = gain(this.motion);
    this.pan = (dest) => {
      if (!context.createStereoPanner) return dest;
      const p = own(context.createStereoPanner());
      p.connect(dest);
      return p;
    };
    if (railway) this.tram = this.pan(this.car);
    this.left = this.pan(this.motion);
    this.right = this.pan(this.motion);
    if (this.left.pan) {
      this.left.pan.value = -0.085;
      this.right.pan.value = 0.085;
    }
    const bed = (destination, hz, rate, q) => {
      const pan = this.pan(destination);
      const level = gain(pan);
      const band = own(context.createBiquadFilter());
      band.type = "bandpass";
      band.frequency.value = hz;
      band.Q.value = q;
      const source = context.createBufferSource();
      source.buffer = engine.noise;
      source.loop = true;
      source.playbackRate.value = rate;
      source.connect(band).connect(level);
      source.start(0, Math.random() * 0.9);
      engine.track(source, [source]);
      return { band, pan: pan.pan, level: level.gain };
    };
    this.breeze = bed(this.sea, 350, 0.781, 0.65);
    this.surf = bed(this.sea, 625, 1.043, 0.54);
    this.fan = bed(this.room, 212, 0.923, 1.18);
    if (railway) this.rails = bed(this.tram, 130, 0.675, 1.16);
    this.steps = new Footfalls();
    this.lastBell = -Infinity;
    this.nextMix = 0;
    this.axleTravel = 0;
    this.frame = null;
  }

  refresh() {
    if (!this.frame) return;
    const {
      context,
      preferences: p,
      focus,
      hidden,
      disposed,
      exterior,
      weatherState,
      place,
    } = this.engine;
    const now = context.currentTime;
    const { paused, ride } = this.frame;
    const on = !paused && !hidden && !disposed && !focus.music && p.enabled;
    const ambience = on ? p.environmentLevel * (focus.reading ? 0.45 : 1) : 0;
    const movement = on && p.effects && p.effectsLevel > 0;
    this.enabled = movement;
    const mix = harborMix(this.frame, weatherState, now);
    // A reading sheet may have its own bed, independent of the paused scene.
    const otherPlace = place !== "studio" && place !== "planet";
    aim(
      this.window.frequency,
      Math.min(otherPlace ? 16500 : mix.cutoff, context.sampleRate / 2),
      now,
      0.17,
    );
    aim(exterior.gain, otherPlace ? 1 : mix.outside, now, 0.19);
    aim(this.sea.gain, ambience, now, on ? 0.13 : 0.018);
    aim(this.room.gain, ambience, now, on ? 0.13 : 0.018);
    aim(this.motion.gain, movement ? 1 : 0, now, 0.016);
    aim(this.car.gain, ride ? 0.57 : 0, now, ride ? 0.01 : 0.075);
    aim(this.breeze.level, mix.wind, now, 0.19);
    aim(this.breeze.pan, mix.windPan, now);
    aim(this.breeze.band.frequency, mix.windHz, now);
    aim(this.surf.level, mix.tide, now, 0.17);
    aim(this.surf.pan, mix.waterPan, now);
    aim(this.tram.pan, mix.railPan, now);
    aim(this.fan.level, mix.desk, now, 0.25);
    aim(this.fan.pan, mix.deskPan, now);
    const rolling = ride ? clamp(this.trainSpeed / 5.5) : 0;
    aim(this.rails.level, 0.28 * rolling, now);
    aim(this.rails.band.frequency, 91 + rolling * 93, now);
    this.nextMix = now + 0.09;
  }

  // A rounded heel transient, a short sole scuff, then a quieter wet grit
  // layer outside. Change the resonance and decay on the studio's timber.
  step(wood, speed, wet = true) {
    const { engine } = this;
    const { context } = engine;
    const t = context.currentTime;
    this.foot = !this.foot;
    const out = this.foot ? this.left : this.right;
    const energy = 0.74 + 0.26 * clamp(speed / 4);
    const pitch = 0.965 + Math.random() * 0.07;
    const duration = wood ? 0.164 : 0.105;
    const heel = context.createOscillator(),
      envelope = context.createGain();
    heel.frequency.setValueAtTime((wood ? 191 : 126) * pitch, t);
    heel.frequency.exponentialRampToValueAtTime(wood ? 119 : 66, t + duration);
    envelope.gain.setValueAtTime(0, t);
    envelope.gain.linearRampToValueAtTime(0.044 * energy, t + 0.006);
    envelope.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    heel.connect(envelope).connect(out);
    heel.start(t);
    heel.stop(t + duration + 0.01);
    engine.track(heel, [heel, envelope]);
    engine.noiseCue(
      (wood ? 715 : 1090) * pitch,
      wood ? 0.12 : 0.154,
      0.117 * energy,
      0.009,
      out,
    );
    const rain = clamp(engine.weatherState?.rain ?? 0);
    if (wet && !wood && rain > 0.05)
      engine.noiseCue(1750 * pitch, 0.208, rain * 0.112, 0.035, out);
  }

  drive(frame) {
    const e = this.engine,
      now = e.context.currentTime;
    const old = this.frame;
    this.frame = frame;
    const changed =
      !old ||
      old.view !== frame.view ||
      old.paused !== frame.paused ||
      old.ride !== frame.ride;
    if (changed) {
      this.steps.reset();
      this.axleTravel = 0;
    }
    const distance =
      frame.ride && old?.ride && frame.dt > 0
        ? Math.abs(frame.tramZ - old.tramZ)
        : 0;
    this.trainSpeed = distance ? distance / frame.dt : 0;
    if (changed || now >= this.nextMix) this.refresh();
    if (
      !this.enabled ||
      e.hidden ||
      e.disposed ||
      e.context.state !== "running" ||
      e.nodes.size > 26
    )
      return;
    if (frame.ride) {
      if (!old?.ride && now - this.lastBell > 2) {
        this.lastBell = now;
        e.bell(now + 0.025, this.tram, 2);
        e.nextCityCue = now + 28;
      }
      this.axleTravel += distance;
      if (this.axleTravel >= 3.9) {
        this.axleTravel %= 3.9;
        e.noiseCue(183, 0.18, 0.169, 0.007, this.tram);
        e.noiseCue(695, 0.148, 0.065, 0.018, this.tram);
      }
    } else if (
      (frame.view === "walk" || frame.view === "studio") &&
      this.steps.advance(frame, now)
    ) {
      this.step(frame.view === "studio", frame.speed);
    }
  }
}
