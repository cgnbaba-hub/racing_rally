import { EXTRA_VOICES } from "./extraVoices.js";
// Exhaust events span a four-stroke cycle (0–1 = 720 degrees). Runner delays in ms
// produce interference where the exhaust branches meet. Dimensions, acoustic
// resonances [Hz, Q, dB], and layer levels are tuned synthesis parameters.
const even = (count) => Array.from({ length: count }, (_, i) => i / count);

export const VOICES = {
  ...EXTRA_VOICES,
  yaris: {
    fire: even(3), bank: [0, 0, 0], runner: [0, 0.5, 0.9], pipe: [2.12],
    pulse: 0.19, rasp: 0.8, drive: 1.9, intake: 0.42, tone: [[145, 0.85, 5], [510, 1.1, 3], [1780, 1.1, 2]], reflection: 0.42, intakeHz: 380, airHz: 2700,
    cutoff: 6000, turbo: 0.78, surge: 0.24, pops: 0.65, whine: 0.82, blower: 0, gain: 1.22, recorded: 0.67,
  },
  yaris1: {
    fire: even(4), bank: [0, 0, 0, 0], runner: [0, 0.35, 0.3, 0.75], pipe: [2.0],
    pulse: 0.15, rasp: 0.95, drive: 2, intake: 0.47, tone: [[210, 0.9, 4], [760, 1.2, 4], [2360, 1.1, 3]], reflection: 0.47, intakeHz: 580, airHz: 3500,
    cutoff: 7600, turbo: 0.6, surge: 0.3, pops: 1, whine: 0.75, blower: 0, gain: 1, recorded: 0.81,
  },
  s1e2: {
    fire: even(5), bank: [0, 0, 0, 0, 0], runner: [0, 0.7, 1.5, 0.4, 1.1], pipe: [1.7],
    pulse: 0.145, rasp: 0.86, drive: 2.15, intake: 0.63, tone: [[240, 1, 5], [660, 1.3, 4], [1660, 1.2, 4]], reflection: 0.43, intakeHz: 560, airHz: 4100,
    cutoff: 7400, turbo: 1.04, surge: 0.94, pops: 0.83, whine: 0.4, blower: 0, gain: 1.05, recorded: 0.77,
  },
  deltas4: {
    fire: even(4), bank: [0, 0, 0, 0], runner: [0, 0.4, 0.4, 0.8], pipe: [1.2],
    pulse: 0.155, rasp: 0.89, drive: 1.9, intake: 0.63, tone: [[195, 1, 3], [960, 1.3, 4], [2020, 1.1, 3]], reflection: 0.45, intakeHz: 720, airHz: 3200,
    cutoff: 7200, turbo: 0.75, surge: 0.8, pops: 0.6, whine: 0.5, blower: 0.8, gain: 1.1, recorded: 0.74,
  },
  impreza: {
    fire: even(4), bank: [0, 0, 0, 0], runner: [0, 4.2, 0.5, 5.1], pipe: [2.9],
    pulse: 0.21, rasp: 0.61, drive: 1.75, intake: 0.37, tone: [[90, 0.9, 7], [310, 1.1, 4], [1190, 1.2, 1.5]], reflection: 0.45, intakeHz: 305, airHz: 2480,
    cutoff: 5200, turbo: 0.6, surge: 0.5, pops: 0.7, whine: 0.5, blower: 0, gain: 1.35, recorded: 0.60,
  },
  stratos: {
    fire: even(6), bank: [0, 1, 0, 1, 0, 1], runner: [0, 0.3, 0.5, 0.8, 0.2, 0.6], pipe: [1.3, 1.45],
    pulse: 0.15, rasp: 0.73, drive: 1.54, intake: 0.93, tone: [[255, 0.92, 4], [870, 1.2, 5], [2050, 1.1, 3]], reflection: 0.49, intakeHz: 720, airHz: 3000,
    cutoff: 8200, turbo: 0, surge: 0, pops: 0.35, whine: 0.35, blower: 0, gain: 0.95, recorded: 0.86,
  },
  gt3rs: {
    fire: even(6), bank: [0, 1, 0, 1, 0, 1], runner: [0, 0.15, 0.25, 0.4, 0.1, 0.3], pipe: [2.0, 2.1],
    pulse: 0.108, rasp: 0.37, drive: 1.42, intake: 1.18, tone: [[410, 0.95, 5.5], [1180, 1.15, 6], [2550, 1.1, 4.5]], reflection: 0.26, intakeHz: 1240, airHz: 4150,
    cutoff: 9900, turbo: 0, surge: 0, pops: 0.12, whine: 0.12, blower: 0, gain: 1.13, recorded: 0.72,
  },
  huayra: {
    fire: even(12), bank: [0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1],
    runner: [0, 0.2, 0.3, 0.5, 0.15, 0.4, 0.1, 0.35, 0.25, 0.45, 0.05, 0.3], pipe: [2.6, 2.7],
    pulse: 0.14, rasp: 0.35, drive: 1.54, intake: 0.58, tone: [[165, 0.85, 5], [510, 1, 3], [1240, 1.1, 2]], reflection: 0.29, intakeHz: 525, airHz: 3600,
    cutoff: 4800, turbo: 1.22, surge: 0.67, pops: 0.08, whine: 0.08, blower: 0, gain: 1.65, recorded: 0.49,
  },
};
