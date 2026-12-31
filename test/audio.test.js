import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { EngineSynth } from '../src/audio/engine.js';
import { decodeEngine, GrainPlayer } from '../src/audio/grains.js';
import { VOICES } from '../src/audio/voices.js';
import { VEHICLES } from '../src/cars/specs.js';
import { amplitude, render, rms } from '../scripts/render-sounds.mjs';

const RATE = 48000;

test('every vehicle has a complete voice and valid exhaust routing', () => {
  assert.deepEqual(Object.keys(VOICES).sort(), Object.keys(VEHICLES).sort());
  for (const [id, voice] of Object.entries(VOICES)) {
    assert.equal(voice.bank.length, voice.fire.length, id);
    assert.equal(voice.runner.length, voice.fire.length, id);
    assert.ok(voice.bank.every((bank) => Number.isInteger(bank) && bank >= 0 && bank < voice.pipe.length), id);
  }
});

test('every voice follows its firing order and gets louder under load without clipping', () => {
  for (const id of Object.keys(VOICES)) {
    const rpm = 0.6 * VEHICLES[id].limiter;
    const steady = (load) => render(id, 1.2, () => ({ rpm, load, gear: 3 })).subarray(RATE * 0.5);
    const loaded = steady(1);
    const crank = rpm / 60;
    // The unequal-length Subaru manifold emphasizes half the firing frequency.
    const order = VOICES[id].fire.length / 2 / (id === 'impreza' ? 2 : 1);
    const tone = amplitude(loaded, order * crank);
    assert.ok(tone > 4 * amplitude(loaded, (order + 0.23) * crank), id);
    assert.ok(rms(loaded) > 1.5 * rms(steady(0)), id);
    assert.ok(loaded.every((v) => Number.isFinite(v) && Math.abs(v) < 0.99), id);
  }
});

const window = (samples, start, end) => samples.subarray(Math.round(start * RATE), Math.round(end * RATE));
const edgeRms = (samples) => rms(samples.subarray(1).map((value, i) => value - samples[i]));

test('camera changes favor drivetrain in the cockpit and induction near the hood', () => {
  const rpm = 5500;
  const gear = 3;
  const steady = (camera) => window(render('yaris', 1.25, () => ({ rpm, gear, load: 1, camera })), 0.6, 1.2);
  const chase = steady(0);
  const hood = steady(1);
  const cockpit = steady(2);
  const meshHz = (13 + 2.6 * gear) * rpm / 60;
  assert.ok(amplitude(cockpit, meshHz) > 1.7 * amplitude(chase, meshHz));
  assert.ok(edgeRms(hood) / rms(hood) > 1.3 * edgeRms(cockpit) / rms(cockpit));
  assert.deepEqual(steady(undefined), chase);
});

test('boosted engines release a brief airflow burst on lift', () => {
  const response = (id) => {
    const samples = render(id, 2.25, (time) => ({ rpm: 5500, load: time < 1.3 ? 1 : 0, gear: 3, camera: 1 }));
    return {
      boost: edgeRms(window(samples, 0.9, 1.2)),
      lift: edgeRms(window(samples, 1.32, 1.46)),
      coast: edgeRms(window(samples, 1.95, 2.2)),
    };
  };
  for (const id of ['s1e2', 'huayra']) {
    const { boost, lift, coast } = response(id);
    assert.ok(lift > 1.25 * boost, id);
    assert.ok(lift > 5 * coast, id);
  }
  const natural = response('gt3rs');
  assert.ok(natural.lift < natural.boost);
});

test('ignition cuts reduce power and the engine recovers after a shift', () => {
  const samples = render('yaris', 1.8, (time) => ({
    rpm: time < 0.8 ? 6150 : 4800,
    load: 1,
    gear: time < 0.8 ? 2 : 3,
    cut: time >= 0.8 && time < 0.95,
  }));
  const cut = rms(window(samples, 0.9, 0.94));
  const restored = rms(window(samples, 1.45, 1.75));
  assert.ok(restored > 2 * cut);
  assert.ok(samples.every((sample) => Number.isFinite(sample) && Math.abs(sample) < 0.99));
});

test('the engine class runs outside its module, as it does in the AudioWorklet', () => {
  const Copy = Function(`return ${EngineSynth.toString()}`)();
  const synth = new Copy(VOICES.gt3rs, RATE, 9000);
  synth.target = { rpm: 6000, load: 1, gear: 3, cut: false };
  const out = new Float32Array(4800);
  for (let i = 0; i < 4800 - 128; i += 128) synth.process(out.subarray(i, i + 128));
  assert.ok(rms(out) > 0.02);
});

test('recorded engine cycles follow any engine speed without gaps or clipping', () => {
  for (const [id, voice] of Object.entries(VOICES)) {
    if (!voice.recorded) continue;
    const bank = decodeEngine(JSON.parse(readFileSync(new URL(`../public/engines/${id}.json`, import.meta.url), 'utf8')));
    assert.ok(bank.cycles.every(([at], i) => !i || at > bank.cycles[i - 1][0] || !bank.cycles[i - 1][1]), id);
    const player = new GrainPlayer(bank, RATE, Math.random);
    assert.ok(player.starts.every((starts) => starts.length > 20), id);
    for (const share of [0.12, 0.4, 0.7, 0.98]) {
      const rpm = share * VEHICLES[id].limiter;
      const sound = render(id, 2, () => ({ rpm, load: 1, gear: 3 })).subarray(RATE * 0.5);
      const order = voice.fire.length / 2 / (id === 'impreza' ? 2 : 1);
      const firing = amplitude(sound, (order * rpm) / 60);
      assert.ok(firing > 3 * amplitude(sound, ((order + 0.23) * rpm) / 60), `${id} ${rpm}`);
      // Compare at least three engine cycles at a time, single cycles differ as on a real engine.
      const size = Math.round(RATE * Math.max(0.1, 360 / rpm));
      const parts = Array.from({ length: Math.floor(sound.length / size) }, (_, i) => rms(sound.subarray(i * size, (i + 1) * size)));
      assert.ok(Math.min(...parts) > 0.45 * Math.max(...parts), `${id} ${rpm} schwankt: ${parts.map((v) => v.toFixed(3))}`);
      assert.ok(sound.every((v) => Number.isFinite(v) && Math.abs(v) < 0.99), id);
    }
  }
});
