import { LineAcoustics } from "./line-acoustics.mjs";
import { playLocalAccent } from "./tide-foley.mjs";
import { ExhibitCue, localTexture } from "./tide-sound.mjs";

const ease = (param, value, time, tau = 0.14) =>
  param?.setTargetAtTime(value, time, tau);
const clamp = (x) => Math.max(0, Math.min(1, x));

export function waterfrontMix(listener, weather, t, night, studyGust) {
  const { indoor, presence, pan, waterPan, yaw, shore } = listener;
  const wind = clamp((weather?.wind ?? 3) / 15);
  const rain = clamp(weather?.rain ?? 0);
  const studio = Number.isFinite(studyGust);
  const exposure = (1 - indoor) * clamp(wind * 4);
  const gust = studio
    ? 0.84 + (studyGust - 0.5) * 0.36 * exposure
    : 0.88 + 0.17 * Math.sin(0.48 * t) + 0.09 * Math.sin(0.153 * t);
  const wave =
    0.91 + 0.32 * Math.sin(0.93 * t) + 0.21 * Math.sin(1.4 * t + 0.8);
  const texture = localTexture(listener);
  const mechanical = ["lab", "cinema", "vinyl"].includes(texture);
  return {
    texture,
    cutoff: 15800 * Math.pow(0.07, indoor),
    outside: 1 - 0.68 * indoor,
    breeze: (0.023 + 0.095 * wind) * gust * (night ? 0.8 : 1),
    hz:
      245 +
      414 * wind +
      120 * rain +
      (studio ? (studyGust - 0.5) * 136 * exposure : 0),
    windPan:
      0.48 * Math.sin(((weather?.windDirection ?? 290) * Math.PI) / 180 + yaw),
    surf: (0.02 + 0.07 * shore + 0.019 * wind) * wave,
    waterPan: 0.76 * waterPan,
    localPan: texture === "harbor" ? 0.68 * waterPan : 0.72 * pan,
    fan: indoor * (0.018 + (mechanical ? 0.066 : 0.014) * presence),
    level:
      texture === "harbor"
        ? (0.26 + 0.62 * shore) * (1 - 0.87 * indoor)
        : Math.sqrt(presence) *
          (studio && texture === "grove"
            ? 0.5 + 0.42 * exposure * studyGust
            : 1),
  };
}

// Three continuous bands share the existing one-second noise buffer. All
// other events are short-lived voices. The render clock owns their schedule.
export class TideAcoustics extends LineAcoustics {
  constructor(engine) {
    super(engine, { railway: false });
    this.local = this.pan(this.room);
    this.previewAt = -Infinity;
    this.exhibit = new ExhibitCue();
  }

  refresh() {
    if (!this.frame) return;
    const e = this.engine,
      p = e.preferences;
    const { waterfront, paused, night } = this.frame;
    const now = e.context.currentTime;
    const on =
      !paused &&
      !e.hidden &&
      !e.disposed &&
      !e.focus.quiet &&
      !e.focus.music &&
      p.enabled;
    const ambience = on ? p.environmentLevel : 0;
    this.enabled = on && p.effects && p.effectsLevel > 0;
    const mix = waterfrontMix(
      waterfront,
      e.weatherState,
      now,
      night,
      this.frame.studyGust,
    );
    if (this.mix?.texture !== mix.texture || (!this.ambient && ambience))
      this.nextAccent = now + 1.1 + Math.random() * 0.6;
    this.mix = mix;
    this.ambient = ambience;
    ease(
      this.window.frequency,
      Math.min(mix.cutoff, e.context.sampleRate / 2),
      now,
    );
    ease(e.exterior.gain, mix.outside, now);
    ease(this.sea.gain, ambience, now, ambience ? 0.13 : 0.018);
    ease(this.room.gain, ambience, now, ambience ? 0.12 : 0.018);
    ease(this.motion.gain, this.enabled ? 1 : 0, now, 0.016);
    ease(this.breeze.level, mix.breeze, now);
    ease(this.breeze.pan, mix.windPan, now);
    ease(this.breeze.band.frequency, mix.hz, now);
    ease(this.surf.level, mix.surf, now);
    ease(this.surf.pan, mix.waterPan, now);
    ease(this.fan.level, mix.fan, now);
    ease(this.fan.pan, mix.localPan, now);
    ease(this.local.pan, mix.localPan, now);
    this.nextMix = now + 0.09;
  }

  accent(texture) {
    const e = this.engine,
      now = e.context.currentTime;
    const preview = !!texture;
    if (
      !this.ambient ||
      e.focus.quiet ||
      e.nodes.size > 26 ||
      now - this.previewAt < 0.9
    )
      return;
    if (preview) this.previewAt = now;
    const kind = texture || this.mix.texture;
    const voices = playLocalAccent(e, this.local, kind, {
      level: preview ? 1 : this.mix.level,
      night: this.frame.night,
    });
    const spacing =
      kind === "harbor" ? 5 : kind === "gallery" || kind === "piano" ? 16 : 8;
    this.nextAccent = now + spacing * (1 + Math.random() * 0.72);
    return voices;
  }

  drive(frame) {
    const e = this.engine,
      now = e.context.currentTime;
    const changed =
      this.frame?.view !== frame.view || this.frame?.paused !== frame.paused;
    const windChanged =
      Number.isFinite(this.frame?.studyGust) !==
      Number.isFinite(frame.studyGust);
    this.frame = frame;
    if (changed) this.steps.reset();
    if (changed || windChanged || now >= this.nextMix) this.refresh();
    if (
      e.disposed ||
      e.hidden ||
      e.focus.quiet ||
      e.context.state !== "running" ||
      e.nodes.size > 26
    )
      return;
    if (this.enabled && this.exhibit.advance(frame, now)) e.cue("nearby");
    // Let a passing front lift the existing leaf brush. Bound the wait
    // so a motionless scene still gets an occasional soft rustle.
    if (this.ambient && now >= this.nextAccent) {
      const waiting =
        this.mix.texture === "grove" &&
        Number.isFinite(frame.studyGust) &&
        frame.studyGust < 0.56 &&
        now < this.nextAccent + 2;
      if (!waiting) this.accent();
    }
    if (
      this.enabled &&
      frame.view === "walk" &&
      this.steps.advance(frame, now)
    ) {
      const { surface, indoor } = frame.waterfront;
      this.step(surface === "timber", frame.speed, indoor < 0.35);
      if (surface === "gravel") {
        const foot = this.foot ? this.left : this.right;
        e.noiseCue(2040 + Math.random() * 620, 0.146, 0.082, 0.022, foot);
        e.noiseCue(3780, 0.096, 0.052, 0.048, foot);
      }
    }
  }
}
