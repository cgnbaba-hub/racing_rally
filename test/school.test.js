import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { before, test } from 'node:test';
import RAPIER from '@dimforge/rapier3d-compat';
import { City } from '../src/city.js';
import { Keyboard } from '../src/drift.js';
import { geographic } from '../src/map.js';
import { RacingLine, review, smoothest } from '../src/racingLine.js';
import { StageLine } from '../src/roadLine.js';
import { STEP } from '../src/run.js';
import { LESSONS, School } from '../src/school.js';
import { Stage } from '../src/stage.js';
import { Vehicle } from '../src/vehicle.js';

const read = (file) => JSON.parse(readFileSync(new URL(`../public/${file}`, import.meta.url)));
const road = read('stage/road.json');
const schlieren = read('stage/schlieren.json');
before(() => RAPIER.init());

test('the ideal line runs outside, inside, outside and brakes before the bend', () => {
  const points = [];
  for (let s = -40; s < 80; s++) {
    const a = Math.max(0, Math.min(Math.PI / 2, (s * 3) / 30));
    const over = Math.max(0, s * 3 - 30 * (Math.PI / 2));
    const x = 30 - 30 * Math.cos(a) + over;
    const z = s < 0 ? -s * 3 : -30 * Math.sin(a);
    points.push({ x, z, y: 0, tx: Math.sin(a), tz: -Math.cos(a), width: 8, surface: 'dry' });
  }
  const shift = smoothest(points, 2);
  const apex = shift.indexOf(Math.max(...shift));
  assert.ok(shift[apex] > 1.5, 'inside at the apex');
  assert.ok(Math.min(...shift.slice(0, apex)) < -1 && Math.min(...shift.slice(apex)) < -1, 'outside before and after');
  assert.ok(shift.every((each) => Math.abs(each) <= 2.001));
  const vehicle = { season: 'summer', spec: new Vehicle(new City(schlieren, 'summer'), 0, 'yaris', 'summer').spec };
  const line = new RacingLine(points, 2).tune(vehicle);
  assert.equal(line.corners.length, 1);
  assert.equal(line.corners[0].side, 1);
  const fast = line.brakePoint(0, 40);
  const slow = line.brakePoint(0, 25);
  assert.ok(fast < slow && slow < line.corners[0].apex, 'faster cars brake earlier');
});

test('the whole stage has a line inside the road', () => {
  const line = new RacingLine(new StageLine(new Stage(road, 'summer')).points, 1.9);
  for (const { shift, width } of line.points) assert.ok(Math.abs(shift) <= Math.max(0, width / 2 - 1.9) + 1e-6);
});

test('the review names the most important mistake', () => {
  const bend = { target: 10, allowed: 12, entry: 11, slowest: 9.5, closest: 0.2, hit: false };
  assert.equal(review(bend).stars, 3);
  assert.match(review({ ...bend, entry: 18 }).text, /Zu schnell hinein/);
  assert.match(review({ ...bend, closest: 2 }).text, /Scheitel um 2,0 m/);
  assert.equal(review({ ...bend, hit: true }).stars, 0);
});

for (const season of ['summer', 'winter'])
  test(`the keys of the instructor pass every lesson (${season})`, () => {
    const car = new Vehicle(new City(schlieren, season), 0, 'yaris', season);
    LESSONS.forEach(({ id }, index) => {
      const school = new School();
      school.start(car, index);
      school.ready('drive');
      const keyboard = new Keyboard();
      for (let time = 0; time < 30 && school.mode === 'drive'; time += STEP)
        car.step(school.step(car, keyboard.input(school.keys, STEP), STEP));
      assert.equal(school.mode, 'result');
      assert.ok(school.result.stars >= 2, `${id}: ${school.result.text}`);
    });
  });

test('whoever stops in a lesson gets an answer soon', () => {
  const car = new Vehicle(new City(schlieren, 'summer'), 0, 'yaris', 'summer');
  for (const index of LESSONS.keys()) {
    const school = new School();
    school.start(car, index);
    school.ready('drive');
    let time = 0;
    for (; time < 12 && school.mode === 'drive'; time += STEP)
      car.step(school.step(car, { steer: 0, throttle: Number(time < 2.2), brake: Number(time >= 2.2), handbrake: 0 }, STEP));
    assert.equal(school.mode, 'result', LESSONS[index].id);
  }
  // Gas against the handbrake looks like a frozen game, so the reason is shown.
  const school = new School();
  school.start(car, 2);
  school.ready('drive');
  for (let time = 0; time < 1.5; time += STEP) car.step(school.step(car, { steer: 0, throttle: 1, brake: 0, handbrake: 1 }, STEP));
  assert.match(school.hint, /Handbremse loslassen/);
  assert.equal(school.pace, 1);
});

test('positions match the real world', () => {
  // Checked against the published LV95 example of swisstopo: 2 700 000 / 1 100 000.
  const { lat, lon } = geographic({ data: { origin: [2664000, 1195000] } }, 36000, 95000);
  assert.ok(Math.abs(lat - 46.0441) < 2e-4 && Math.abs(lon - 8.7305) < 2e-4);
  const city = geographic({ data: schlieren }, 0, 0);
  assert.deepEqual([city.lon, city.lat], schlieren.origin);
});

test('every map tile exists', () => {
  for (const area of ['schlieren', 'zuerich', 'frutt'])
    read(`map/${area}.json`).levels.forEach(({ tiles }, level) => {
      assert.ok(tiles.length);
      for (const id of tiles) assert.ok(readFileSync(new URL(`../public/map/${area}/${level}-${id}.webp`, import.meta.url)).length > 500);
    });
});
