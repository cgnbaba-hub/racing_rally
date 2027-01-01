import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test, { before } from 'node:test';
import RAPIER from '@dimforge/rapier3d-compat';
import { Vector3 } from 'three/webgpu';
import { City } from '../src/city.js';
import { CITY_STARTS, decodeCity } from '../src/cityData.js';
import { Driver, HUDS } from '../src/driver.js';
import { Places, distanceText, turnText } from '../src/navigator.js';
import { Vehicle } from '../src/vehicle.js';

const DT = 1 / 120;
const zurich = decodeCity(JSON.parse(readFileSync(new URL('../public/stage/zuerich.json', import.meta.url))));
const gas = { steer: 0, want: 0, turn: 0, throttle: 1, brake: 0, handbrake: 0 };
const ahead = (car) => new Vector3(0, 0, -1).applyQuaternion(car.rotation).setY(0).normalize();

before(() => RAPIER.init());

function ride(start, scheme, season = 'summer') {
  const city = new City(zurich, season, CITY_STARTS[start].place);
  const car = new Vehicle(city, 0, 'yaris', season);
  const driver = new Driver();
  Object.assign(driver.settings, { scheme, help: 0.8, brakes: true, straight: true });
  driver.bind(car);
  return { city, car, driver };
}

test('die Karte reicht von Schlieren bis an den Zürichsee', () => {
  const city = new City(zurich, 'summer');
  for (const { name, place: [x, z] } of Object.values(CITY_STARTS)) {
    const hit = city.nearest({ x, z }, true);
    assert.ok(hit.gap < 40, `${name}: ${hit.gap.toFixed(0)} m bis zur Strasse`);
    assert.equal(hit.segment.road.walk, false, name);
  }
  assert.equal(city.wet({ x: 7200, z: 3700 }), true);
  assert.equal(city.wet({ x: -700, z: -55 }), false);
});

test('die Navigation verbindet alle Startorte', () => {
  const { car, driver } = ride('schlieren', 'line');
  for (const [id, { place: [x, z] }] of Object.entries(CITY_STARTS).slice(1)) {
    assert.ok(driver.navigator.set({ name: id, x, z }, car, ahead(car)), id);
    const { route, rest, turns } = driver.navigator;
    for (let i = 1; i < route.length; i++) {
      const from = route[i - 1].road.points[route[i - 1].index + route[i - 1].sign];
      assert.deepEqual(from, route[i].road.points[route[i].index], `${id}: Lücke bei ${i}`);
    }
    assert.ok(rest[0] < 1.7 * Math.hypot(x + 700, z + 55), `${id}: Umweg, ${distanceText(rest[0])}`);
    assert.ok(turns.at(-1).arrive);
  }
});

test('beim Erkunden fährt das Auto selbst bis ans Ziel', () => {
  const { car, driver } = ride('hauptbahnhof', 'line');
  const [x, z] = CITY_STARTS.buerkliplatz.place;
  assert.ok(driver.navigator.set({ name: 'Bürkliplatz', x, z }, car, ahead(car)));
  let hits = 0;
  let time = 0;
  for (; time < 240 && !driver.way?.arrived; time += DT) {
    car.step(driver.step(car, gas, DT));
    hits += car.impact > 0;
  }
  assert.ok(driver.way?.arrived, `nach ${time.toFixed(0)} s nicht angekommen`);
  assert.equal(hits, 0);
});

test('ohne Lenken bleibt das Auto auf der geraden Strasse', () => {
  const leaves = (straight) => {
    const { city, car, driver } = ride('schlieren', 'classic');
    driver.settings.straight = straight;
    const { segment: { dx, dz, length }, px, pz } = city.nearest({ x: -700, z: -55 }, true);
    // Four degrees off the road.
    const [c, s] = [Math.cos(0.07), Math.sin(0.07)];
    car.place(px, pz, [(dx * c - dz * s) / length, (dz * c + dx * s) / length]);
    for (let time = 0; time < 10; time += DT) {
      car.step(driver.step(car, { ...gas, throttle: car.speed < 15 ? 1 : 0.2 }, DT));
      if (!city.contact(car.position).street) return true;
    }
    return false;
  };
  assert.equal(leaves(false), true);
  assert.equal(leaves(true), false);
});

test('Suche und Ansagen sind verständlich', () => {
  const places = new Places(zurich);
  const first = (text) => places.search(text, { x: 0, z: 0 })[0]?.name;
  assert.match(first('haupt'), /Hauptbahnhof/);
  assert.match(first('burkli'), /Bürkli/);
  assert.equal(first('langstrasse'), 'Langstrasse');
  assert.equal(places.search('   ', { x: 0, z: 0 }).length, 0);
  assert.equal(turnText({ angle: -1.5, name: 'Langstrasse' }), 'links abbiegen, Langstrasse');
  assert.equal(turnText({ angle: 0.6, name: '' }), 'halb rechts');
  assert.equal(distanceText(1234), '1,2 km');
  assert.equal(distanceText(87), '90 m');
});

test('die Anzeige ist ohne gespeicherte Wahl aufgeräumt', () => {
  assert.equal(new Driver().settings.hud, 'race');
  assert.deepEqual(Object.keys(HUDS), ['mini', 'race', 'full']);
});
