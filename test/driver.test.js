import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { before, test } from 'node:test';
import RAPIER from '@dimforge/rapier3d-compat';
import { City } from '../src/city.js';
import { Driver, rate } from '../src/driver.js';
import { Input } from '../src/input.js';
import { StageLine, noteText, paceNotes } from '../src/roadLine.js';
import { Stage } from '../src/stage.js';
import { Vehicle } from '../src/vehicle.js';

const DT = 1 / 120;
const GAS = { throttle: 1, brake: 0, steer: 0, handbrake: 0 };
const load = (name) => JSON.parse(readFileSync(new URL(`../public/stage/${name}.json`, import.meta.url)));
const road = load('road');
const streets = load('schlieren');

before(() => RAPIER.init());

function ride(stage, distance, settings, id = 'yaris') {
  const car = new Vehicle(stage, distance, id, stage?.season ?? 'summer');
  const driver = new Driver();
  Object.assign(driver.settings, { help: 1, brakes: true, preview: 'ideal' }, settings);
  driver.bind(car);
  const go = (seconds, input = GAS) => {
    for (let t = 0; t < seconds; t += DT) car.step(driver.step(car, input, DT));
  };
  return { car, driver, go };
}

test('ein kurzer Tastendruck lenkt wenig, ein langer voll', () => {
  const input = new Input();
  const press = (seconds) => {
    input.turned = 0;
    let steer = 0;
    for (let t = 0; t < seconds; t += DT) ({ steer } = input.pedals({ steer: 1, stick: 0, turn: 1, throttle: 0, brake: 0 }, DT));
    return steer;
  };
  assert.ok(press(0.05) < 0.35);
  assert.ok(press(0.15) < 0.6);
  assert.equal(press(0.8), 1);
  // Der Stick ist um die Mitte ruhig, lenkt am Anschlag aber voll und ohne Verzögerung.
  input.turned = 0;
  const stick = (value) => input.pedals({ steer: value, stick: value, turn: 0, throttle: 0, brake: 0 }, DT).steer;
  assert.equal(stick(0.03), 0);
  assert.ok(stick(0.2) < 0.1);
  assert.equal(stick(1), 1);
  assert.equal(stick(-1), -1);
});

test('die Fahrlinie hält das Auto nur mit Gas auf der Kehrenstrecke', () => {
  for (const season of ['summer', 'winter']) {
    const { car, go } = ride(new Stage(road, season), 16995, { scheme: 'line' });
    const before = car.resets;
    go(35);
    assert.equal(car.resets, before, season);
    assert.ok(car.distance > 17300, `${season}: ${car.distance}`);
  }
});

test('die Pfeile verschieben die Linie und lassen sie dort', () => {
  for (const side of [-1, 1]) {
    const { car, driver, go } = ride(new Stage(road, 'summer'), 200, { scheme: 'line' });
    go(4);
    go(0.5, { ...GAS, steer: side });
    go(2);
    assert.ok(driver.lane * side > 0.8, String(driver.lane));
    assert.ok(Math.abs(car.stage.contact(car.position, car.distance).lateral - driver.lane) < 0.8);
  }
});

test('der Zielpunkt lenkt zur gezeigten Seite', () => {
  for (const side of [-1, 1]) {
    const { car, driver, go } = ride(undefined, 0, { scheme: 'aim' });
    go(2);
    const x = car.position.x;
    for (let i = 0; i < 60; i++) driver.pointAt(side * 0.5, 20, DT);
    go(1.5);
    assert.ok((car.position.x - x) * side > 2);
  }
});

test('die Ansagen passen zur Strasse', () => {
  const notes = paceNotes(new StageLine(new Stage(road, 'summer')).points);
  assert.ok(notes.length > 100);
  assert.ok(notes.some(({ grade }) => grade === 'Kehre'));
  for (let i = 1; i < notes.length; i++) assert.ok(notes[i].start >= notes[i - 1].end - 3);
  assert.equal(noteText({ side: -1, grade: 3, extra: 'macht zu' }), 'Links 3, macht zu');
  assert.deepEqual([0.1, 0.4, 0.8, -0.7].map(rate), ['perfect', 'good', 'early', 'late']);
});

test('der Beifahrer belohnt gutes Timing mit Tempo', () => {
  const time = (skill) => {
    const { car, driver } = ride(new Stage(road, 'summer'), 16995, { scheme: 'codriver' });
    let seconds = 0;
    for (; car.distance < 17500 && seconds < 90; seconds += DT) {
      const [note] = driver.note;
      const close = skill && note && Math.abs(note.start - driver.here) / Math.max(6, car.speed) < 0.1;
      car.step(driver.step(car, { ...GAS, steer: close ? note.side : 0 }, DT));
    }
    return { seconds, score: driver.score };
  };
  const good = time(true);
  const none = time(false);
  assert.ok(good.seconds < none.seconds * 0.95, `${good.seconds} ${none.seconds}`);
  assert.ok(good.score.best >= 3);
  assert.equal(none.score.points, 0);
});

test('in Schlieren biegt das Auto auf Wunsch ab und wendet in Sackgassen', () => {
  const { car, driver, go } = ride(new City(streets, 'summer'), 0, { scheme: 'line' });
  const line = driver.line;
  go(4);
  let turned = false;
  for (let i = 0; i < 40 && !turned; i++) {
    go(0.5, { ...GAS, steer: i % 2 ? 0 : 1 });
    turned = !!line.turn?.node;
  }
  assert.ok(turned);
  go(8);
  assert.ok(car.stage.contact(car.position).street);

  const heading = car.rotation.clone();
  car.turnAround();
  assert.ok(Math.abs(heading.angleTo(car.rotation)) > 2.5);
});
