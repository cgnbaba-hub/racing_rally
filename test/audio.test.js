import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EngineSynth } from '../src/audio/engine.js';
import { VOICES } from '../src/audio/voices.js';
import { VEHICLES } from '../src/cars/specs.js';
import { amplitude, render, rms } from '../scripts/render-sounds.mjs';

const RATE = 48000;

test('jedes Fahrzeug hat eine vollständige Stimme', () => {
  assert.deepEqual(Object.keys(VOICES).sort(), Object.keys(VEHICLES).sort());
  for (const [id, voice] of Object.entries(VOICES)) {
    assert.equal(voice.bank.length, voice.fire.length, id);
    assert.equal(voice.runner.length, voice.fire.length, id);
  }
});

test('der Klang folgt der Zündfrequenz, ist unter Last lauter und übersteuert nicht', () => {
  for (const id of Object.keys(VOICES)) {
    const rpm = 0.6 * VEHICLES[id].limiter;
    const steady = (load) => render(id, 1.2, () => ({ rpm, load, gear: 3 })).subarray(RATE * 0.5);
    const loaded = steady(1);
    const crank = rpm / 60;
    // Grundton: Zündungen pro Umdrehung, beim Boxer mit ungleichen Krümmern die Hälfte davon.
    const order = VOICES[id].fire.length / 2 / (id === 'impreza' ? 2 : 1);
    const tone = amplitude(loaded, order * crank);
    assert.ok(tone > 4 * amplitude(loaded, (order + 0.23) * crank), id);
    assert.ok(rms(loaded) > 1.5 * rms(steady(0)), id);
    assert.ok(loaded.every((v) => Number.isFinite(v) && Math.abs(v) < 0.99), id);
  }
});

test('die Klasse läuft auch losgelöst vom Modul, so wie im AudioWorklet', () => {
  const Copy = Function(`return ${EngineSynth.toString()}`)();
  const synth = new Copy(VOICES.gt3rs, RATE, 9000);
  synth.target = { rpm: 6000, load: 1, gear: 3, cut: false };
  const out = new Float32Array(4800);
  for (let i = 0; i < 4800 - 128; i += 128) synth.process(out.subarray(i, i + 128));
  assert.ok(rms(out) > 0.02);
});
