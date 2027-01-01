import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { Input, SteeringLesson } from '../src/input.js';
import { QualityControl } from '../src/quality.js';
import { StallLog } from '../src/stalls.js';
import { parseReport } from '../src/switchPro.js';
import { drag, steerReach } from '../src/touch.js';

let pads = [];
const stored = new Map();
Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => pads }, configurable: true });
Object.defineProperty(globalThis, 'localStorage', {
  value: { getItem: (k) => stored.get(k) ?? null, setItem: (k, v) => stored.set(k, v) },
  configurable: true,
});

const pad = (axes, { buttons = {}, mapping = 'standard', id = 'Pro Controller (057e 2009)' } = {}) => ({
  index: 0,
  connected: true,
  id,
  mapping,
  axes,
  buttons: Array.from({ length: 18 }, (_, i) => ({ value: buttons[i] ?? 0, pressed: !!buttons[i] })),
});
const rest = (input, axes, options) => {
  pads = [pad(axes, options)];
  for (let i = 0; i < 40; i++) input.sample();
};

beforeEach(() => {
  pads = [];
  stored.clear();
});

test('beide Sticks lenken nach links und rechts', () => {
  for (const axis of [0, 2]) {
    const input = new Input();
    rest(input, [0, 0, 0, 0]);
    const axes = [0, 0, 0, 0];
    axes[axis] = -1;
    pads = [pad(axes)];
    assert.equal(input.sample().steer, -1);
    axes[axis] = 1;
    pads = [pad(axes)];
    assert.equal(input.sample().steer, 1);
  }
});

test('verschobene Mitte und kurzer Stickweg geben trotzdem vollen Einschlag', () => {
  const input = new Input();
  rest(input, [0.12, 0, 0, 0]);
  assert.equal(input.sample().steer, 0);
  pads = [pad([-0.65, 0, 0, 0])];
  assert.ok(input.sample().steer < -0.95);
});

test('eine alte, falsche Lenkachse wird nicht übernommen, die Tasten schon', () => {
  stored.set('racing-rally.input.v1', JSON.stringify({ axis: 7, axisBindings: { steering: 7 }, buttons: { throttle: 5 } }));
  const input = new Input();
  assert.equal(input.buttons.throttle, 5);
  rest(input, [0, 0, 0, 0]);
  pads = [pad([1, 0, 0, 0])];
  assert.equal(input.sample().steer, 1);
});

test('das Steuerkreuz lenkt, als Tasten und als Hat-Achse', () => {
  const input = new Input();
  rest(input, [0, 0, 0, 0]);
  pads = [pad([0, 0, 0, 0], { buttons: { 14: 1 } })];
  assert.equal(input.sample().steer, -1);
  const hat = new Input();
  const axes = Array(10).fill(0);
  axes[9] = 1.2857;
  rest(hat, axes, { mapping: '' });
  assert.equal(hat.sample().steer, 0);
  axes[9] = -0.4286;
  pads = [pad(axes, { mapping: '' })];
  assert.equal(hat.sample().steer, 1);
});

test('Einlernen findet eine beliebige, auch umgekehrte Achse und wird gespeichert', () => {
  const lesson = new SteeringLesson();
  const run = (value, seconds) => {
    for (let t = 0; t < seconds; t += 0.016) lesson.update([0, 0, 0, 0, 0, value], 0.016);
  };
  run(0.05, 1);
  assert.equal(lesson.phase, 'left');
  run(0.8, 0.6);
  assert.equal(lesson.phase, 'right');
  run(-0.7, 0.6);
  assert.equal(lesson.done.axis, 5);
  const input = new Input();
  input.steering = lesson.done;
  input.save();
  const again = new Input();
  pads = [pad([0, 0, 0, 0, 0, 0.8])];
  assert.equal(again.sample().steer, -1);
  pads = [pad([0, 0, 0, 0, 0, -0.7])];
  assert.equal(again.sample().steer, 1);
});

test('Einlernen ohne Bewegung endet mit einem Fehler statt endlos', () => {
  const lesson = new SteeringLesson();
  for (let i = 0; i < 1000; i++) lesson.update([0, 0, 0, 0], 0.016);
  assert.ok(lesson.failed);
});

test('Rohberichte des Switch Pro', () => {
  const full = new Uint8Array(48);
  full[2] = 0x80; // ZR
  full.set([0xff, 0x0f, 0x80], 5); // linker Stick ganz rechts, y mittig
  full.set([0x00, 0x08, 0x80], 8);
  const state = parseReport(0x30, full);
  assert.equal(state.buttons[7], 1);
  assert.ok(state.axes[0] > 1.2 && Math.abs(state.axes[1]) < 0.01);
  assert.equal(state.axes[2], 0);
  assert.equal(parseReport(0x21, full), null);
});

test('die Grafikautomatik schaltet während der Fahrt nie auf High', () => {
  const quality = new QualityControl(12, 2);
  quality.viewport(1600, 900);
  for (let i = 0; i < 60 * 180; i++) {
    quality.frame(1 / 60);
    assert.equal(quality.level, 'medium');
  }
  for (let i = 0; i < 25 * 60; i++) quality.frame(1 / 25);
  assert.equal(quality.level, 'low');
});

test('Hänger werden mit Ursache gezählt, Tabwechsel nicht', () => {
  const log = new StallLog();
  log.frame(0.016, 0.004, 'a');
  log.frame(60, 0.004, 'b');
  assert.equal(log.count, 0);
  log.frame(2.5, 0.01, 'km 3,1');
  assert.match(log.text, /1 Hänger.*2,5 s.*Browser\/Grafik.*km 3,1/);
});

test('Touch: Lenken, Pedale und Loslassen', () => {
  const input = new Input();
  Object.assign(input.touch, { steer: -1, throttle: 1, handbrake: 1 });
  const state = input.sample();
  assert.deepEqual([state.steer, state.throttle, state.brake, state.handbrake], [-1, 1, 0, 1]);
  assert.ok(input.pedals(state, 1 / 120).throttle < 0.1, 'Gas wird weich eingeblendet');
  Object.assign(input.touch, { steer: 0, throttle: 0, handbrake: 0 });
  assert.equal(input.sample().steer, 0);
});

test('the thumb steers from wherever it lands', () => {
  const reach = steerReach(844);
  for (const start of [40, 180, 390]) {
    const finger = { middle: start };
    assert.equal(drag(finger, start, reach), 0);
    assert.equal(drag(finger, start + 4, reach), 0, 'a trembling thumb does not steer');
    assert.ok(Math.abs(drag(finger, start + reach / 2, reach) - 0.47) < 0.03);
    assert.equal(drag(finger, start + reach * 3, reach), 1);
    // Turning back works at once, without first returning to the start.
    assert.ok(drag(finger, start + reach * 2, reach) < 0.2);
  }
});

test('Handys rendern schärfer, bleiben aber im Pixelbudget', () => {
  const phone = new QualityControl(8, 3, true);
  phone.viewport(844, 390);
  assert.ok(phone.profile.pixelRatio > 1.5);
  assert.ok(844 * 390 * phone.profile.pixelRatio ** 2 <= 1050000 + 1);
  for (let i = 0; i < 30 * 60; i++) phone.frame(1 / 30);
  assert.ok(phone.profile.pixelRatio >= 0.9);
});
