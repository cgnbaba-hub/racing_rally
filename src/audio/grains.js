// Plays short passages of an engine recording at any engine speed. Every grain spans whole engine
// cycles, starts at the same crank angle as the running grain and comes from a random place with
// a similar speed, so neither loops nor pitch steps become audible.
// The worklet serializes this class into a Blob, so it must have no external dependencies.
export class GrainPlayer {
  constructor({ samples, rate, cycles }, sampleRate, random) {
    this.samples = samples;
    this.rate = sampleRate;
    this.source = rate;
    this.random = random;
    this.at = Float64Array.from(cycles, (cycle) => cycle[0]);
    // Usable starting points per kind (0 lift, 1 load), sorted by engine speed.
    this.starts = [0, 1].map((kind) =>
      cycles
        .flatMap(([, rpm, load], index) => {
          let room = 0;
          while (cycles[index + room]?.[1]) room++;
          return rpm && load === kind && room > 2 ? [{ index, rpm, room }] : [];
        })
        .sort((a, b) => a.rpm - b.rpm),
    );
    this.turn = 0;
    this.last = 0;
    this.voices = [0, 1].map(() => [this.voice(), this.voice()]);
  }

  voice() {
    return { first: 0, turn: 0, age: 1, length: 1 };
  }

  // A random start among the closest engine speeds.
  pick(kind, rpm) {
    const list = this.starts[kind];
    let low = 0;
    let high = list.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (list[middle].rpm < rpm) low = middle + 1;
      else high = middle;
    }
    let from = low;
    let to = low;
    while (to - from < Math.min(list.length, 24)) {
      const below = from > 0 ? rpm / list[from - 1].rpm : Infinity;
      const above = to < list.length ? list[to].rpm / rpm : Infinity;
      if (to - from >= 7 && Math.min(below, above) > 1.06) break;
      if (below < above) from--;
      else to++;
    }
    return list[from + Math.floor(this.random() * (to - from))];
  }

  begin(voice, kind, rpm, age) {
    const start = this.pick(kind, rpm);
    const seconds = 0.13 + 0.07 * this.random();
    voice.length = Math.max(2, Math.min(start.room - 1, Math.round((seconds * rpm) / 60)));
    voice.first = start.index;
    voice.turn = this.turn;
    voice.age = age;
  }

  // phase: position in the 720 degree cycle, step: advance per output sample.
  next(phase, step, rpm, load) {
    if (phase < this.last) this.turn++;
    this.last = phase;
    let out = 0;
    for (let kind = 0; kind < 2; kind++) {
      const share = Math.sqrt(kind ? load : 1 - load);
      const pair = this.voices[kind];
      for (let i = 0; i < 2; i++) {
        const voice = pair[i];
        voice.age += step / voice.length;
        if (voice.age >= 1) {
          // The partner is halfway through, which keeps the sum of both windows constant.
          const partner = pair[1 - i];
          this.begin(voice, kind, rpm, partner.age >= 1 ? 0 : Math.max(0, partner.age - 0.5));
        }
        if (share < 0.02) continue;
        const cycle = Math.min(voice.first + this.turn - voice.turn, this.at.length - 2);
        const from = this.at[cycle];
        const position = from + phase * (this.at[cycle + 1] - from);
        const n = position | 0;
        const a = this.samples[n] ?? 0;
        const b = this.samples[n + 1] ?? 0;
        const window = 0.5 - 0.5 * Math.cos(2 * Math.PI * voice.age);
        out += share * window * (a + (b - a) * (position - n));
      }
    }
    return out;
  }
}

// Standard IMA ADPCM tables.
const STEPS = [
  7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 19, 21, 23, 25, 28, 31, 34, 37, 41, 45, 50, 55, 60, 66, 73, 80, 88, 97,
  107, 118, 130, 143, 157, 173, 190, 209, 230, 253, 279, 307, 337, 371, 408, 449, 494, 544, 598, 658, 724,
  796, 876, 963, 1060, 1166, 1282, 1411, 1552, 1707, 1878, 2066, 2272, 2499, 2749, 3024, 3327, 3660, 4026,
  4428, 4871, 5358, 5894, 6484, 7132, 7845, 8630, 9493, 10442, 11487, 12635, 13899, 15289, 16818, 18500,
  20350, 22385, 24623, 27086, 29794, 32767,
];
const SHIFT = [-1, -1, -1, -1, 2, 4, 6, 8];

// Unpack public/engines/<car>.json, written by scripts/engine-grains.py.
export function decodeEngine({ rate, emphasis, gain, cycles, adpcm }) {
  const bytes = Uint8Array.from(atob(adpcm), (char) => char.charCodeAt(0));
  const samples = new Float32Array(bytes.length * 2);
  let value = 0;
  let index = 0;
  let last = 0;
  for (let i = 0; i < samples.length; i++) {
    const code = i & 1 ? bytes[i >> 1] >> 4 : bytes[i >> 1] & 15;
    const step = STEPS[index];
    let change = step >> 3;
    if (code & 4) change += step;
    if (code & 2) change += step >> 1;
    if (code & 1) change += step >> 2;
    value = Math.max(-32768, Math.min(32767, code & 8 ? value - change : value + change));
    index = Math.max(0, Math.min(88, index + SHIFT[code & 7]));
    last = (value / 32767) * gain + emphasis * last;
    samples[i] = last;
  }
  return { samples, rate, cycles };
}
