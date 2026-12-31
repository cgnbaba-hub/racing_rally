// Rechnet Hörproben aller Motoren als WAV nach dist/sounds: Leerlauf, Hochdrehen durch die Gänge, Gaswegnehmen.
// Mit --check werden nur Pegel und Zündordnung ausgegeben.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { EngineSynth } from '../src/audio/engine.js';
import { decodeEngine, GrainPlayer } from '../src/audio/grains.js';
import { VOICES } from '../src/audio/voices.js';
import { VEHICLES } from '../src/cars/specs.js';

const RATE = 48000;
const BLOCK = 128;

const banks = {};
function bank(id) {
  const file = new URL(`../public/engines/${id}.json`, import.meta.url);
  banks[id] ??= existsSync(file) ? decodeEngine(JSON.parse(readFileSync(file, 'utf8'))) : false;
  return banks[id];
}

export function render(id, seconds, control, recorded = true) {
  const synth = new EngineSynth(VOICES[id], RATE, VEHICLES[id].limiter);
  if (recorded && bank(id)) synth.useGrains(new GrainPlayer(bank(id), RATE, () => synth.random()));
  const out = new Float32Array(Math.floor((seconds * RATE) / BLOCK) * BLOCK);
  for (let i = 0; i < out.length; i += BLOCK) {
    synth.target = { gear: 1, cut: false, ...control(i / RATE) };
    synth.process(out.subarray(i, i + BLOCK));
  }
  return out;
}

export const rms = (x) => Math.sqrt(x.reduce((s, v) => s + v * v, 0) / x.length);

// Anteil einer Frequenz (Goertzel).
export function amplitude(x, frequency) {
  let re = 0;
  let im = 0;
  for (let i = 0; i < x.length; i++) {
    const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / x.length);
    re += x[i] * w * Math.cos((2 * Math.PI * frequency * i) / RATE);
    im += x[i] * w * Math.sin((2 * Math.PI * frequency * i) / RATE);
  }
  return (4 * Math.hypot(re, im)) / x.length;
}

function drive(id) {
  const spec = VEHICLES[id];
  const pulls = [1.5, 1.9, 2.4];
  return (t) => {
    if (t < 1.2) return { rpm: 1000 + 25 * Math.sin(t * 9), load: 0.05 };
    let time = t - 1.2;
    let from = 1600;
    for (let g = 0; g < pulls.length; g++) {
      if (time < pulls[g]) {
        const rpm = from + (spec.shiftUp - from) * (time / pulls[g]) ** 0.85;
        return { rpm, load: 1, gear: g + 1 };
      }
      time -= pulls[g];
      const next = (spec.shiftUp * spec.ratios[g + 1]) / spec.ratios[g];
      if (time < spec.shiftSeconds)
        return { rpm: spec.shiftUp + ((next - spec.shiftUp) * time) / spec.shiftSeconds, load: 0, cut: true, gear: g + 2 };
      time -= spec.shiftSeconds;
      from = next;
    }
    return { rpm: Math.max(1400, from - 1500 * time), load: 0, gear: 4 };
  };
}

function wav(samples) {
  const buffer = Buffer.alloc(44 + samples.length * 2);
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + samples.length * 2, 4);
  buffer.write('WAVEfmt ', 8);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(RATE, 24);
  buffer.writeUInt32LE(RATE * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((v, i) => buffer.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v * 0.8)) * 32767), 44 + i * 2));
  return buffer;
}

if (process.argv[1]?.endsWith('render-sounds.mjs')) {
  mkdirSync('dist/sounds', { recursive: true });
  for (const id of Object.keys(VOICES)) {
    const spec = VEHICLES[id];
    const levels = [0.35, 0.65, 0.95].map((share) => {
      const rpm = share * spec.limiter;
      const steady = render(id, 1.2, () => ({ rpm, load: 1, gear: 3 })).subarray(RATE * 0.4);
      const crank = rpm / 60;
      const orders = [];
      for (let o = 0.5; o <= 12; o += 0.5) orders.push([o, amplitude(steady, o * crank)]);
      orders.sort((a, b) => b[1] - a[1]);
      return `${Math.round(rpm)}/min rms ${rms(steady).toFixed(3)} Ordnungen ${orders.slice(0, 4).map(([o]) => o).join(' ')}`;
    });
    console.log(id.padEnd(8), levels.join(' | '));
    if (process.argv.includes('--check')) continue;
    writeFileSync(`dist/sounds/${id}.wav`, wav(render(id, 9.5, drive(id))));
  }
}
