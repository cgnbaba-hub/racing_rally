import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { before, test } from 'node:test';
import RAPIER from '@dimforge/rapier3d-compat';
import { VEHICLES } from '../src/cars/specs.js';
import { SEASONS, surfaceAt } from '../src/seasons.js';
import { Stage } from '../src/stage.js';
import { SURFACES } from '../src/surfaces.js';
import { Vehicle } from '../src/vehicle.js';

const DT = 1 / 120;
const IDLE = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };
const road = JSON.parse(readFileSync(new URL('../public/stage/road.json', import.meta.url)));

before(() => RAPIER.init());

function onPad(id, surface, season) {
  const car = new Vehicle(undefined, 0, id, season);
  car.override = surface;
  car.reset();
  for (let i = 0; i < 60; i++) car.step(IDLE);
  return car;
}

function sprint(id, surface, season) {
  const car = onPad(id, surface, season);
  for (let t = 0; t < 15; t += DT) {
    car.step({ ...IDLE, throttle: 1 });
    if (car.speed * 3.6 >= 100) return t;
  }
  return Infinity;
}

test('jeder Belag im Jahreszeitenprofil existiert', () => {
  for (const { profile, defaultSurface } of Object.values(SEASONS))
    for (const id of [defaultSurface, ...profile.map(([, surface]) => surface)]) assert.ok(SURFACES[id], id);
  assert.equal(surfaceAt('winter', 13000), 'snow');
  assert.equal(surfaceAt('summer', 13000), 'dry');
});

test('Sportwagen haben im Sommer Traktion, Rallyeautos sind auf Schotter schneller', () => {
  for (const id of ['gt3rs', 'huayra']) {
    assert.ok(sprint(id, 'dry', 'summer') < 4.2, id);
    assert.ok(sprint(id, 'gravel', 'summer') > sprint('yaris1', 'gravel', 'summer') + 1, id);
  }
});

test('alle Fahrzeuge erreichen im Sommer auf Asphalt 100 km/h unter 5 s', () => {
  for (const id of Object.keys(VEHICLES)) assert.ok(sprint(id, 'dry', 'summer') < 5, id);
});

test('ein gehaltener Drift endet mit ESP nicht im Dreher', () => {
  for (const id of Object.keys(VEHICLES))
    for (const [surface, season] of [['gravel', 'summer'], ['snow', 'winter']]) {
      const car = onPad(id, surface, season);
      while (car.speed < 14) car.step({ ...IDLE, throttle: 1 });
      let held = 0;
      let most = 0;
      for (let t = 0; t < 4; t += DT) {
        const angle = Math.abs(car.drift);
        const steer = t < 0.5 ? 1 : Math.max(-1, Math.min(1, (0.5 - angle) * 2.5));
        car.step({ ...IDLE, steer, handbrake: Number(t > 0.15 && t < 0.5), throttle: t < 0.5 ? 0 : 0.75 });
        most = Math.max(most, angle);
        if (-car.drift > 0.17) held += DT;
      }
      assert.ok(held > 1.5, `${id} ${surface}: nur ${held.toFixed(1)} s gedriftet`);
      assert.ok(most < 1.2, `${id} ${surface}: ${(most * 57.3).toFixed(0)}°`);
    }
});

test('Räder lassen sich auch im Stand am Berg einschlagen', () => {
  const stage = new Stage(road, 'winter');
  const car = new Vehicle(stage, 16995, 'yaris', 'winter');
  for (let i = 0; i < 120; i++) car.step({ ...IDLE, brake: 1, steer: 1 });
  assert.ok(car.steering > 0.3, String(car.steering));
});

// Einfacher Fahrer: zielt auf einen Punkt voraus und bremst vor Kurven.
for (const season of ['winter', 'summer'])
  test(`Autopilot schafft Stöckalp bis Kehren ohne Reset (${season})`, () => {
    const stage = new Stage(road, season);
    for (const id of ['yaris1', 'stratos', 'gt3rs']) {
      const car = new Vehicle(stage, 12960, id, season);
      let stuck = 0;
      let resets = 0;
      const reset = car.reset.bind(car);
      car.reset = (...args) => {
        resets++;
        reset(...args);
      };
      for (let t = 0; t < 150; t += DT) {
        const ahead = stage.pose(car.distance + 7 + car.speed * 0.45).position;
        const far = stage.pose(car.distance + 12 + car.speed * 1.5).position;
        const heading = (p) => Math.atan2(-(p.x - car.position.x), -(p.z - car.position.z));
        const forward = Math.atan2(car.previous.x - car.position.x, car.previous.z - car.position.z);
        const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
        const facing = car.speed > 1.5 ? forward : heading(ahead);
        const bend = Math.abs(wrap(heading(far) - facing));
        const target = Math.max(5, 17 - bend * 22);
        car.step({
          ...IDLE,
          steer: Math.max(-1, Math.min(1, -wrap(heading(ahead) - facing) * 2.2)),
          throttle: car.speed < target ? 0.6 : 0,
          brake: car.speed > target + 2 ? 0.45 : 0,
        });
        stuck = car.speed < 0.5 && t > 5 ? stuck + DT : 0;
        assert.ok(Number.isFinite(car.position.x + car.speed), `${id}: ungültiger Zustand`);
        assert.ok(stuck < 4, `${id}: steckt bei ${car.distance.toFixed(0)} m`);
      }
      assert.equal(resets, 0, `${id}: von der Strasse abgekommen`);
      assert.ok(car.distance > 13900, `${id}: nur bis ${car.distance.toFixed(0)} m`);
    }
  });
