import {
  interactionCues,
  soundMix,
  soundPlaces,
  sensoryPreferences,
} from "./sensory-design.mjs";
import { playMorph } from "./morph-sound.mjs";
import { InteractionSounds } from "./interaction-sound.mjs";
import { voices } from "./sound-voices.mjs";
import { StreamingScore } from "./streaming-score.mjs";
import { playBayEntry, playEntranceSound } from "./entrance-sound.mjs";
import { TideAcoustics } from "./tide-acoustics.mjs";
import { tideCue } from "./tide-sound.mjs";
import { playLocalTouch } from "./tide-foley.mjs";
import { LineAcoustics } from "./line-acoustics.mjs";

function soften(parameter, value, now, time = 0.65) {
  if (parameter.cancelAndHoldAtTime) parameter.cancelAndHoldAtTime(now);
  else {
    parameter.cancelScheduledValues(now);
    parameter.setValueAtTime(parameter.value, now);
  }
  parameter.setTargetAtTime(value, now, time);
}

const RAIN_BED = "rain-window";

// One audio graph, with independently mixed atmosphere, score, and touch cues.
// Audible playback starts from an eligible gesture; a remembered mute wins.
export class SoundEngine {
  constructor(
    context,
    {
      place,
      preferences,
      reading = false,
      music = false,
      quiet = false,
      weather = null,
      onError = () => {},
      onDispose = () => {},
      createAudio,
    },
  ) {
    this.context = context;
    this.place = place;
    this.preferences = sensoryPreferences(preferences);
    this.focus = { reading, music, quiet };
    this.weatherState = weather;
    this.onError = onError;
    this.onDispose = onDispose;
    this.disposed = false;
    this.hidden = false;
    this.loaded = new Map();
    this.loops = new Map();
    this.nodes = new Set();
    this.cancelMorph = null;
    this.cancelIntroduction = null;
    this.introActive = false;
    this.abort = new AbortController();
    this.lastCue = -Infinity;
    this.lastMicroCue = -Infinity;
    this.master = context.createGain();
    // Synthesised interaction feedback must not wait for streamed ambience.
    const initialMix = soundMix(place, this.preferences, this.focus);
    this.master.gain.value = quiet ? 0 : initialMix.master;
    const limiter = context.createDynamicsCompressor();
    limiter.threshold.value = -8;
    limiter.knee.value = 6;
    limiter.ratio.value = 8;
    limiter.attack.value = 0.005;
    limiter.release.value = 0.18;
    this.master.connect(limiter).connect(context.destination);
    this.output = limiter;
    this.score = new StreamingScore(context, this.master, createAudio);
    this.effects = context.createGain();
    this.effects.gain.value = initialMix.effects;
    // Shape and compress only interaction sounds; music keeps its own dynamics.
    const effectsHighpass = context.createBiquadFilter();
    effectsHighpass.type = "highpass";
    effectsHighpass.frequency.value = 45;
    effectsHighpass.Q.value = 0.5;
    const effectsLowpass = context.createBiquadFilter();
    effectsLowpass.type = "lowpass";
    effectsLowpass.frequency.value = 1800;
    effectsLowpass.Q.value = 0.5;
    this.effectsCompressor = context.createDynamicsCompressor();
    this.effectsCompressor.threshold.value = -20;
    this.effectsCompressor.knee.value = 18;
    this.effectsCompressor.ratio.value = 3;
    this.effectsCompressor.attack.value = 0.012;
    this.effectsCompressor.release.value = 0.22;
    // Web Audio compression applies automatic makeup gain; compensate before
    // the shared mix so a softer envelope does not become a louder button.
    const effectsOutput = context.createGain();
    effectsOutput.gain.value = 0.35;
    this.effects
      .connect(effectsHighpass)
      .connect(effectsLowpass)
      .connect(this.effectsCompressor)
      .connect(effectsOutput)
      .connect(this.master);
    this.introBus = context.createGain();
    this.introBus.gain.value = this.preferences.music
      ? this.preferences.musicLevel
      : 0;
    this.introBus.connect(this.master);
    this.exterior = context.createGain();
    this.exterior.gain.value = 1;
    this.exterior.connect(this.master);
    this.weather = context.createGain();
    this.weather.gain.value = 0;
    this.weather.connect(this.exterior);
    // The city at home: a filtered street hum plus occasional bells and,
    // in fog, a foghorn. Synthesised, so it costs no download.
    this.city = context.createGain();
    this.city.gain.value = 0;
    this.city.connect(this.exterior);
    // The keynote crowd: a full house murmuring, and now and then applause.
    this.hall = context.createGain();
    this.hall.gain.value = 0;
    this.hall.connect(this.master);
    // A campfire on the trail: a low roar and scattered crackles.
    this.fire = context.createGain();
    this.fire.gain.value = 0;
    this.fire.connect(this.master);
    // A small diffused tail softens cues without making navigation echo.
    const room = context.createConvolver(),
      wet = context.createGain();
    const impulse = context.createBuffer(
      2,
      Math.floor(context.sampleRate * 0.55),
      context.sampleRate,
    );
    let seed = 4561;
    for (let c = 0; c < 2; c++) {
      const data = impulse.getChannelData(c);
      for (let i = 0; i < data.length; i++) {
        seed = (seed * 16807) % 2147483647;
        data[i] =
          ((seed / 2147483647) * 2 - 1) *
          Math.exp((-i / context.sampleRate) * 10);
      }
    }
    room.buffer = impulse;
    const tailFilter = context.createBiquadFilter();
    tailFilter.type = "lowpass";
    tailFilter.frequency.value = 900;
    tailFilter.Q.value = 0.5;
    wet.gain.value = 0.12;
    effectsOutput
      .connect(room)
      .connect(tailFilter)
      .connect(wet)
      .connect(this.master);
    this.noise = context.createBuffer(
      1,
      context.sampleRate,
      context.sampleRate,
    );
    const noise = this.noise.getChannelData(0);
    for (let i = 0; i < noise.length; i++) {
      seed = (seed * 16807) % 2147483647;
      noise[i] = (seed / 2147483647) * 2 - 1;
    }
    this.owned = [
      this.master,
      limiter,
      this.effects,
      effectsHighpass,
      effectsLowpass,
      this.effectsCompressor,
      effectsOutput,
      tailFilter,
      this.introBus,
      this.exterior,
      this.weather,
      this.city,
      this.hall,
      this.fire,
      room,
      wet,
    ];
    this.nextCityCue = context.currentTime + 6;
    this.cityClock = setInterval(() => this.cityCues(), 1000);
    this.thunder = setInterval(() => {
      // Thunder only when SF actually has a storm overhead.
      if (
        this.weatherState?.kind === "storm" &&
        !this.hidden &&
        !this.disposed &&
        context.state === "running" &&
        !this.focus.music
      )
        this.noiseCue(65, 5.5, 0.065, 1.8, this.weather);
    }, 31000);
  }

  async loop(name) {
    if (this.loops.has(name)) return;
    if (this.loaded.has(name)) return this.loaded.get(name);
    const pending = (async () => {
      const response = await fetch(`/audio/${name}.mp3`, {
        signal: this.abort.signal,
      });
      if (!response.ok) throw new Error("The atmosphere could not load.");
      const data = await response.arrayBuffer();
      if (this.disposed || !this.requiredBeds().has(name)) return;
      const buffer = await this.context.decodeAudioData(data);
      if (this.disposed || !this.requiredBeds().has(name)) return;
      const source = this.context.createBufferSource(),
        gain = this.context.createGain();
      source.buffer = buffer;
      source.loop = true;
      gain.gain.value = 0;
      const warmth = this.context.createBiquadFilter();
      warmth.type = "lowshelf";
      warmth.frequency.value = 180;
      warmth.gain.value = 2.5;
      source.connect(warmth).connect(gain).connect(this.exterior);
      this.loops.set(name, { source, gain, warmth });
      source.start();
      this.mix();
    })();
    pending.finally(() => this.loaded.delete(name)).catch(() => {});
    this.loaded.set(name, pending);
    return pending;
  }

  // Live rain layers the rain bed over any outdoor place.
  rainLevel() {
    const rain = this.weatherState?.rain ?? 0;
    return rain > 0.05 ? Math.min(1, 0.35 + rain) : 0;
  }

  requiredBeds() {
    if (!this.preferences.environmentLevel) return new Set();
    const profile = soundPlaces[this.place] || soundPlaces.planet;
    return new Set([profile.bed, ...(this.rainLevel() ? [RAIN_BED] : [])]);
  }

  activate() {
    this.mix();
    return this.score.play();
  }

  // This spatial graph is created only by the playable coast after the
  // visitor opts in. Other pages keep the original score and effects.
  drive(frame) {
    if (this.disposed || !this.preferences.enabled) return;
    if (!this.coast)
      this.coast = frame.waterfront
        ? new TideAcoustics(this)
        : new LineAcoustics(this);
    this.coast.drive(frame);
  }

  async prepare() {
    if (this.disposed) return;
    this.mix();
    const required = this.requiredBeds();
    // Old destinations used to run forever at zero gain and retain every PCM
    // buffer. Release them after a short fade; never accumulate visited rooms.
    for (const [name, loop] of this.loops) {
      if (required.has(name)) continue;
      this.loops.delete(name);
      soften(loop.gain.gain, 0, this.context.currentTime, 0.04);
      setTimeout(() => {
        try {
          loop.source.stop();
        } catch {}
        loop.source.disconnect();
        loop.gain.disconnect();
        loop.warmth.disconnect();
        loop.source.buffer = null;
      }, 180);
    }
    this.score.play().catch(() => {});
    await Promise.allSettled([...required].map((name) => this.loop(name)));
    if (!this.disposed) this.mix();
  }

  update({
    place = this.place,
    preferences = this.preferences,
    reading = this.focus.reading,
    music = this.focus.music,
    quiet = this.focus.quiet,
    weather = this.weatherState,
  } = {}) {
    if (this.disposed) return;
    this.place = place;
    this.weatherState = weather;
    this.preferences = sensoryPreferences(preferences);
    this.focus = { reading, music, quiet };
    if (!this.preferences.enabled || !this.preferences.effects)
      this.cancelMorph?.();
    this.mix();
    this.prepare().catch((error) => {
      if (!this.disposed) this.onError(error);
    });
  }

  mix() {
    if (this.disposed) return;
    this.coast?.refresh();
    const now = this.context.currentTime;
    const levels = soundMix(this.place, this.preferences, this.focus);
    const profile = soundPlaces[this.place] || soundPlaces.planet;
    const bed = profile.bed;
    const silent = this.hidden || this.focus.quiet;
    const track = profile.track || "somewhere-soft";
    const playing = Boolean(levels.score && !silent);
    // Preserve the single unlocked media element. During rapid scrubbing
    // only the final district should replace the current phrase.
    if (
      this.coast instanceof TideAcoustics &&
      playing &&
      this.score.enabled &&
      !this.score.audio.paused &&
      this.score.track !== track
    ) {
      if (!this.changeTrack) {
        soften(this.score.gain.gain, 0, now, 0.052);
        this.changeTrack = setTimeout(() => {
          this.changeTrack = null;
          if (this.disposed || this.hidden || this.focus.quiet) return;
          const target = soundPlaces[this.place];
          this.score.select(target?.track || "somewhere-soft", true);
          this.mix();
          this.score.play().catch(() => {});
        }, 260);
      }
    } else {
      clearTimeout(this.changeTrack);
      this.changeTrack = null;
      this.score.select(track, playing);
      soften(
        this.score.gain.gain,
        levels.score * (this.introActive ? 0.12 : 1),
        now,
        0.4,
      );
    }
    soften(
      this.master.gain,
      silent ? 0 : levels.master,
      now,
      silent ? 0.025 : 0.15,
    );
    soften(this.effects.gain, levels.effects, now, 0.06);
    soften(
      this.introBus.gain,
      this.preferences.music ? this.preferences.musicLevel : 0,
      now,
      0.025,
    );
    // Even an already-rumbling storm follows departure and reading/music focus.
    soften(
      this.weather.gain,
      this.weatherState?.kind === "storm"
        ? levels.environment / (profile.level || 0.3)
        : 0,
      now,
    );
    const cityLevel =
      profile.city || profile.chimes ? levels.environment / profile.level : 0;
    soften(this.city.gain, cityLevel, now);
    if (profile.city && cityLevel && !this.hum) this.startHum();
    // The street hum belongs to the city; the bus also carries garden chimes.
    if (this.humGain) soften(this.humGain.gain, profile.city ? 0.05 : 0, now);
    const hallLevel = profile.hall ? levels.environment / profile.level : 0;
    soften(this.hall.gain, hallLevel, now);
    if (hallLevel && !this.murmur) this.startMurmur();
    const fireLevel = profile.fire ? levels.environment / profile.level : 0;
    soften(this.fire.gain, fireLevel, now);
    if (fireLevel && !this.roar) this.startRoar();
    const rain = this.rainLevel();
    for (const [name, { gain }] of this.loops)
      soften(
        gain.gain,
        name === bed
          ? Math.max(levels.environment, name === RAIN_BED ? rain * 0.5 : 0)
          : name === RAIN_BED
            ? (levels.environment / (profile.level || 0.3)) * rain * 0.45
            : 0,
        now,
      );
  }

  track(source, nodes) {
    this.nodes.add(source);
    source.onended = () => {
      this.nodes.delete(source);
      for (const node of nodes) node.disconnect();
    };
  }

  introduction({ playing, position = 0 }) {
    // Let the resolved phrase ring into the world score. Replay/Skip use a
    // shorter release; neither hard-cuts the low waveform at a visual boundary.
    this.cancelIntroduction?.(position >= 5900 ? 1.8 : 0.18);
    this.cancelIntroduction = null;
    this.introActive = Boolean(
      playing && !this.disposed && this.preferences.enabled,
    );
    if (this.introActive)
      this.cancelIntroduction = playEntranceSound(this, position);
    this.mix();
  }

  noiseCue(
    frequency,
    duration,
    level,
    attack = 0.007,
    destination = this.effects,
  ) {
    const { context } = this;
    const now = context.currentTime;
    const source = context.createBufferSource(),
      filter = context.createBiquadFilter(),
      gain = context.createGain();
    source.buffer = this.noise;
    source.loop = duration > 1;
    filter.type = frequency < 100 ? "lowpass" : "bandpass";
    filter.frequency.value = frequency;
    filter.Q.value = 0.65;
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(level, now + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    source.connect(filter).connect(gain).connect(destination);
    this.track(source, [source, filter, gain]);
    source.start(now);
    source.stop(now + duration + 0.02);
  }

  cityCues() {
    const { context } = this;
    const profile = soundPlaces[this.place] || soundPlaces.planet;
    if (
      !(profile.city || profile.hall || profile.fire || profile.chimes) ||
      this.hidden ||
      this.disposed ||
      context.state !== "running" ||
      this.focus.music ||
      !this.preferences.enabled ||
      !this.preferences.effects
    )
      return;
    const now = context.currentTime;
    // The fire crackles every second; the other places cue now and then.
    if (profile.fire) return this.crackle(now + 0.05);
    if (now < this.nextCityCue) return;
    if (profile.chimes) {
      this.chimes(now + 0.05);
      this.nextCityCue = now + 9 + Math.random() * 16;
      return;
    }
    if (profile.hall) {
      this.applause(now + 0.05);
      this.nextCityCue = now + 34 + Math.random() * 36;
      return;
    }
    const foggy = (this.weatherState?.fog ?? 0) > 0.3;
    if (foggy && Math.random() < 0.45) this.foghorn(now + 0.05);
    // In the playable street, boarding the actual car rings its bell.
    else if (!this.coast) this.bell(now + 0.05);
    this.nextCityCue = now + 24 + Math.random() * 30;
  }

  cue(kind, { destination, texture } = {}) {
    const { context } = this;
    if (["morph", "travel", "cancel-morph"].includes(kind))
      this.cancelMorph?.();
    if (kind === "cancel-morph" || this.focus.quiet) return;
    if (kind === "bay-entry") {
      playBayEntry(this);
      return;
    }
    if (kind === "audition") {
      if (
        this.coast?.accent?.(texture) &&
        this.score.enabled &&
        !this.changeTrack
      ) {
        // Bring a quiet detail, such as the stylus, out of the music. Gain
        // automation is cancelled by the next volume or scene change.
        const t = context.currentTime;
        const level = soundMix(this.place, this.preferences, this.focus).score;
        soften(this.score.gain.gain, level * 0.18, t, 0.021);
        this.score.gain.gain.setTargetAtTime(level, t + 1.05, 0.25);
      }
      return;
    }
    if (
      this.disposed ||
      this.hidden ||
      context.state !== "running" ||
      !this.preferences.enabled ||
      !this.preferences.effects
    )
      return;
    const now = context.currentTime;
    if (this.nodes.size > 32) return;
    if (
      kind === "glyph" ||
      (kind === "type" && this.place?.startsWith("bay-"))
    ) {
      if (
        this.focus.music ||
        !this.preferences.effectsLevel ||
        !this.preferences.volume ||
        now - this.lastCue < 0.1
      )
        return;
      this.keys ??= new InteractionSounds(context, this.effects);
      const source = this.keys.play("type");
      if (source) this.track(source, [source]);
      return;
    }
    // Micro feedback cannot swallow the next intentional click. A ceiling also
    // bounds rapid navigation and release tails on slower devices.
    const reveal = kind === "reveal" || kind === "nearby";
    if (reveal && (this.focus.music || !this.preferences.effectsLevel)) return;
    const micro = kind === "type" || kind === "hover" || reveal;
    if (micro) {
      if (now - this.lastMicroCue < 0.12 || now - this.lastCue < 0.1) return;
      this.lastMicroCue = now;
    } else {
      if (kind !== "morph" && now - this.lastCue < 0.09) return;
      this.lastCue = now;
    }
    if (kind === "exhibit") {
      playLocalTouch(this, this.effects, texture, {
        night: this.coast?.frame?.night,
      });
      return;
    }
    if (kind === "harbor-bell") {
      if (this.focus.music) return;
      // A broad, slow bronze decay, lower than the cable car's warning chime.
      for (const [hz, level, decay] of [
        [294, 0.076, 3.8],
        [585, 0.054, 3],
        [703, 0.035, 2.1],
        [880, 0.022, 1.8],
        [1234, 0.016, 0.92],
      ]) {
        const tone = context.createOscillator(),
          gain = context.createGain();
        tone.frequency.setValueAtTime(hz, now);
        gain.gain.setValueAtTime(0, now);
        gain.gain.linearRampToValueAtTime(level, now + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + decay);
        tone.connect(gain).connect(this.effects);
        tone.start(now);
        tone.stop(now + decay + 0.03);
        this.track(tone, [tone, gain]);
      }
      return;
    }
    if (kind === "morph") {
      this.cancelMorph = playMorph(this, destination || this.place);
      return;
    }
    if (["welcome", "travel", "open", "close"].includes(kind)) {
      this.bodyCue(kind, now);
      this.noiseCue(kind === "close" ? 280 : 480, 0.34, 0.006, 0.045);
    }
    if (["swish", "volley-hit", "basket-bounce", "ball-catch"].includes(kind)) {
      this.noiseCue(
        kind === "swish" ? 4200 : kind === "basket-bounce" ? 290 : 850,
        kind === "swish" ? 0.23 : 0.12,
        kind === "swish" ? 0.025 : 0.08,
      );
      if (kind !== "basket-bounce") return;
      kind = "press";
    }
    const local = tideCue(this.place, kind);
    if (
      local &&
      kind === "press" &&
      !this.focus.music &&
      this.preferences.effectsLevel
    ) {
      // A little key contact precedes the softer pitched district response.
      this.noiseCue(1250, 0.031, 0.049, 0.0018);
    }
    const cue = local || interactionCues[kind] || interactionCues.press;
    cue.notes.forEach((hz, i) => {
      const source = context.createOscillator(),
        gain = context.createGain();
      const start = now + 0.006 + i * cue.spacing;
      source.type = "sine";
      const pitch = (soundPlaces[this.place] || soundPlaces.planet).pitch || 1;
      source.frequency.setValueAtTime(hz * pitch, start);
      if (kind === "press")
        source.frequency.exponentialRampToValueAtTime(
          hz * pitch * 0.94,
          start + cue.duration,
        );
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(
        cue.gain * (cue.weights?.[i] ?? 1 / (1 + i * 0.5)),
        start + cue.attack,
      );
      gain.gain.exponentialRampToValueAtTime(0.0001, start + cue.duration);
      source.connect(gain).connect(this.effects);
      this.track(source, [source, gain]);
      source.start(start);
      source.stop(start + cue.duration + 0.02);
    });
  }

  bodyCue(kind, now) {
    const duration = kind === "welcome" ? 1.35 : kind === "travel" ? 0.8 : 0.38;
    // A mono low fundamental with an audible octave, so phone speakers retain
    // some body. Both follow the effects mixer and the existing master limiter.
    [36.71, 73.42, 146.83].forEach((hz, i) => {
      const source = this.context.createOscillator();
      const gain = this.context.createGain();
      source.type = "sine";
      source.frequency.setValueAtTime(hz * (kind === "close" ? 0.75 : 1), now);
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(
        [0.07, 0.11, 0.055][i] *
          (kind === "open" || kind === "close" ? 0.55 : 1),
        now + 0.035,
      );
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      source.connect(gain).connect(this.effects);
      source.start(now);
      source.stop(now + duration + 0.03);
      this.track(source, [source, gain]);
    });
  }

  // Tap the limited output once, only when a visible control needs it.
  // The analyser has no route back to the speakers.
  levels() {
    if (this.hidden || this.disposed || !this.context.createAnalyser)
      return null;
    if (!this.meter) {
      this.meter = this.context.createAnalyser();
      this.meter.fftSize = 512;
      this.meter.minDecibels = -92;
      this.meter.maxDecibels = -24;
      this.meter.smoothingTimeConstant = 0.46;
      this.spectrum = new Uint8Array(this.meter.frequencyBinCount);
      this.bands = new Float32Array(5);
      this.output.connect(this.meter);
      this.owned.push(this.meter);
    }
    this.meter.getByteFrequencyData(this.spectrum);
    const edges = [0, 2, 5, 11, 26, 74];
    for (let i = 0; i < this.bands.length; i++) {
      let peak = 0;
      for (let j = edges[i]; j < edges[i + 1]; j++)
        peak = Math.max(peak, this.spectrum[j]);
      this.bands[i] = peak / 255;
    }
    return this.bands;
  }

  async setHidden(hidden) {
    if (this.disposed) return;
    this.hidden = hidden;
    this.coast?.refresh();
    clearTimeout(this.suspendTimer);
    if (hidden) {
      this.cancelMorph?.();
      this.score.pause();
      soften(this.master.gain, 0, this.context.currentTime, 0.015);
      this.suspendTimer = setTimeout(() => {
        if (this.hidden && !this.disposed)
          this.context.suspend().catch(this.onError);
      }, 90);
    } else {
      const resume = this.context.resume();
      this.mix();
      this.score.play().catch(() => {});
      await resume;
      if (!this.disposed && !this.hidden) this.mix();
    }
  }

  destroy(immediate = false) {
    if (this.disposed) return;
    this.disposed = true;
    this.cancelMorph?.();
    this.cancelIntroduction?.();
    clearInterval(this.thunder);
    clearInterval(this.cityClock);
    clearTimeout(this.suspendTimer);
    clearTimeout(this.changeTrack);
    this.abort.abort();
    this.score.destroy();
    const dispose = () => {
      for (const source of this.nodes) {
        try {
          source.stop();
        } catch {}
      }
      for (const { source, gain, warmth } of this.loops.values()) {
        try {
          source.stop();
        } catch {}
        source.disconnect();
        gain.disconnect();
        warmth.disconnect();
        source.buffer = null;
      }
      for (const node of this.owned) node.disconnect();
      this.loops.clear();
      this.loaded.clear();
      this.nodes.clear();
      this.context
        .close()
        .catch(() => {})
        .finally(this.onDispose);
    };
    if (immediate || this.context.state !== "running") dispose();
    else {
      soften(this.master.gain, 0, this.context.currentTime, 0.025);
      setTimeout(dispose, 140);
    }
  }
}

Object.assign(SoundEngine.prototype, voices);
