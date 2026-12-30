import { SURFACES } from '../surfaces.js';
import { clamp } from '../tyre.js';
import { EngineSynth } from './engine.js';
import { VOICES } from './voices.js';
import { createEngineNode } from './worklet.js';

const LOOP_RPMS = [1000, 2000, 3000, 4000, 5000, 6000, 7000, 8000];
// Eigene Aufnahmen ersetzen die Synthese, sobald sie unter assets/audio/<Fahrzeug>/ liegen:
// load_1000.wav … load_8000.wav (unter Last) und coast_1000.wav … coast_8000.wav (im Schub).
const RECORDINGS = import.meta.glob('../../assets/audio/*/*.wav', { eager: true, query: '?url', import: 'default' });

const unit = (value) => clamp(Number.isFinite(value) ? value : 0, 0, 1);

export class CarAudio {
  context = null;
  master = null;
  engine = null;
  recorded = false;
  loops = [];
  tyres = {};
  volume = 1;
  sample = null;
  lastImpact = 0;
  starting = null;

  constructor(id, limiter) {
    this.id = id;
    this.limiter = limiter;
  }

  get enabled() {
    return this.context?.state === 'running';
  }

  get source() {
    return this.recorded ? 'Aufnahme' : 'Synthese';
  }

  glide(param, value, time = 0.035) {
    param.setTargetAtTime(value, this.context.currentTime, time);
  }

  setVolume(volume) {
    this.volume = unit(volume);
    if (this.master) this.glide(this.master.gain, this.sample?.paused ? 0 : this.volume);
  }

  // Der Browser erlaubt Ton erst nach einem Klick oder Tastendruck.
  async enable() {
    if (this.context) {
      await this.context.resume().catch(() => {});
      return this.starting;
    }
    if (!globalThis.AudioContext) return;
    this.context = new AudioContext({ latencyHint: 'interactive' });
    this.starting = this.build();
    await this.context.resume().catch(() => {});
    await this.starting;
    if (this.sample) this.update(this.sample);
  }

  async build() {
    const { context } = this;
    this.master = context.createGain();
    this.master.gain.value = this.volume;
    const limiter = context.createDynamicsCompressor();
    limiter.threshold.value = -10;
    limiter.knee.value = 6;
    limiter.ratio.value = 8;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.16;
    this.master.connect(limiter).connect(context.destination);
    this.buildNoises();
    this.engineGain = context.createGain();
    this.engineGain.gain.value = 1.5;
    this.engineGain.connect(this.master);
    try {
      this.recorded = await this.loadRecordings();
      if (this.recorded) return;
      const node = await createEngineNode(context, VOICES[this.id], this.limiter);
      node.connect(this.engineGain);
      this.engine = (state) => node.port.postMessage(state);
    } catch (error) {
      console.warn('AudioWorklet nicht verfügbar, Motorklang läuft im Hauptthread.', error);
      const synth = new EngineSynth(VOICES[this.id], context.sampleRate, this.limiter);
      const node = context.createScriptProcessor(1024, 0, 1);
      node.onaudioprocess = ({ outputBuffer }) => synth.process(outputBuffer.getChannelData(0));
      node.connect(this.engineGain);
      this.engine = (state) => (synth.target = state);
    }
  }

  buildNoises() {
    const { context } = this;
    const buffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const noise = context.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    noise.start();
    const channel = (type, frequency, q = 0.7) => {
      const filter = context.createBiquadFilter();
      filter.type = type;
      filter.frequency.value = frequency;
      filter.Q.value = q;
      const gain = context.createGain();
      gain.gain.value = 0;
      noise.connect(filter).connect(gain).connect(this.master);
      return gain.gain;
    };
    for (const [id, { tone }] of Object.entries(SURFACES))
      this.tyres[id] = channel('bandpass', tone.frequency, tone.q);
    // Abrollgeräusch: grober Schotter und Schnee sind schon ohne Rutschen zu hören.
    this.rolling = channel('lowpass', 520);
    this.wind = channel('lowpass', 950);
    this.crash = channel('lowpass', 240);
  }

  async loadRecordings() {
    const files = Object.entries(RECORDINGS).flatMap(([path, url]) => {
      const [, id, kind, rpm] = /\/audio\/([^/]+)\/(load|coast)_(\d{4})\.wav$/.exec(path) ?? [];
      return id === this.id && LOOP_RPMS.includes(+rpm) ? [{ kind, rpm: +rpm, url }] : [];
    });
    if (!files.some((file) => file.kind === 'load') || !files.some((file) => file.kind === 'coast')) return false;
    this.loops = await Promise.all(
      files.map(async ({ kind, rpm, url }) => {
        const source = this.context.createBufferSource();
        source.buffer = await this.context.decodeAudioData(await (await fetch(url)).arrayBuffer());
        source.loop = true;
        const gain = this.context.createGain();
        gain.gain.value = 0;
        source.connect(gain).connect(this.engineGain);
        source.start();
        return { kind, rpm, source, gain: gain.gain };
      }),
    );
    return true;
  }

  // Aufnahmen nach Drehzahl überblenden und auf die genaue Drehzahl stimmen.
  mixRecordings(rpm, load) {
    for (const kind of ['load', 'coast']) {
      const loops = this.loops.filter((loop) => loop.kind === kind).sort((a, b) => a.rpm - b.rpm);
      const above = loops.findIndex((loop) => loop.rpm >= rpm);
      const high = loops[above < 0 ? loops.length - 1 : above];
      const low = loops[above > 0 ? above - 1 : above < 0 ? loops.length - 1 : 0];
      const share = high === low ? 1 : (rpm - low.rpm) / (high.rpm - low.rpm);
      const strength = 0.3 * (kind === 'load' ? load : 1 - load);
      for (const loop of loops) {
        const part =
          loop === high ? Math.sin((share * Math.PI) / 2) : loop === low ? Math.cos((share * Math.PI) / 2) : 0;
        this.glide(loop.gain, part * strength);
        if (part) this.glide(loop.source.playbackRate, rpm / loop.rpm, 0.02);
      }
    }
  }

  update(sample) {
    this.sample = sample;
    if (!this.master) return;
    const { rpm, throttle, gear, cut, speed, slip, surface, impact, paused } = sample;
    this.glide(this.master.gain, paused ? 0 : this.volume);
    if (paused) return;
    const load = unit(throttle);
    if (this.recorded) this.mixRecordings(Math.max(1000, rpm), cut ? 0 : load);
    else this.engine?.({ rpm: Math.max(1000, rpm), load, gear: Math.abs(gear), cut });

    const moving = Math.min(1, speed / 6);
    const sliding = unit((slip - 0.08) * 1.3) * moving;
    for (const id in this.tyres)
      this.glide(this.tyres[id], id === surface ? sliding * SURFACES[id].tone.level * 0.8 : 0);
    const rough = { gravel: 1, snow: 0.45, slush: 0.6, wet: 0.3 }[surface] ?? 0.16;
    this.glide(this.rolling, rough * Math.min(1, speed / 25) * 0.3);
    this.glide(this.wind, Math.min(0.5, (speed / 50) ** 1.6 * 0.34));
    if (impact > 0.08 && this.lastImpact <= 0.08) {
      const now = this.context.currentTime;
      this.crash.cancelScheduledValues(now);
      this.crash.setValueAtTime(unit(impact) * 1.6, now);
      this.crash.setTargetAtTime(0, now + 0.02, 0.07);
    }
    this.lastImpact = impact;
  }
}
