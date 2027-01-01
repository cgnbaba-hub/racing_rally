import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import RAPIER from '@dimforge/rapier3d-compat';
import { City } from '../src/city.js';
import { decodeCity } from '../src/cityData.js';
import { Driver } from '../src/driver.js';
import { softTurn } from '../src/input.js';
import { STEP } from '../src/run.js';
import { Vehicle } from '../src/vehicle.js';

const DEG = 180 / Math.PI;
const zuerich = decodeCity(JSON.parse(readFileSync(new URL('../public/stage/zuerich.json', import.meta.url))));
before(() => RAPIER.init());

// Full gas and a thumb that changes sides all the time, on wet winter streets.
for (const id of ['yaris', 'gt3rs', 'huayra'])
  test(`${id}: exploring by thumb never throws the rear out`, () => {
    const vehicle = new Vehicle(new City(zuerich, 'winter'), 0, id, 'winter');
    const driver = new Driver();
    driver.bind(vehicle);
    let turned = 0;
    let worst = 0;
    for (let n = 0; n < 30 / STEP; n++) {
      const turn = n % 360 < 60 ? (Math.floor(n / 360) % 3 ? 1 : -1) : 0;
      turned = softTurn(turned, turn, STEP);
      vehicle.step(driver.step(vehicle, { steer: turned, want: turn, turn, throttle: 1, brake: 0, handbrake: 0 }, STEP));
      if (vehicle.forwardSpeed > 3) worst = Math.max(worst, Math.abs(vehicle.drift) * DEG);
    }
    assert.ok(vehicle.distance > 250, `${vehicle.distance}`);
    assert.ok(worst < 11, `${worst}°`);
    vehicle.dispose();
  });

test('calm keeps the rear in line, the handbrake still starts a drift', () => {
  const slide = (calm, handbrake) => {
    const vehicle = new Vehicle(null, 0, 'gt3rs', 'winter');
    vehicle.assists.calm = calm;
    let worst = 0;
    for (let t = 0; t < 7; t += STEP) {
      const turning = t > 4;
      vehicle.step({ steer: turning ? 1 : 0, throttle: turning && handbrake ? 0 : 1, brake: 0, handbrake: Number(handbrake && t > 4.2 && t < 4.9) });
      worst = Math.max(worst, Math.abs(vehicle.drift) * DEG);
    }
    vehicle.dispose();
    return worst;
  };
  assert.ok(slide(true, false) < 8);
  assert.ok(slide(true, true) > 20);
});

// A straight street, the car slightly askew and a thumb that trembles around a place beside the middle.
for (const scheme of ['classic', 'aim'])
  test(`${scheme}: a resting thumb keeps the car on a straight street`, () => {
    const city = new City(zuerich, 'winter');
    const vehicle = new Vehicle(city, 0, 'gt3rs', 'winter');
    const driver = new Driver();
    Object.assign(driver.settings, { scheme, grip: 'calm' });
    driver.bind(vehicle);
    const road = zuerich.roads.find(({ walk, width, points: [[x, z], ...rest] }) => {
      const [dx, dz] = [rest.at(-1)[0] - x, rest.at(-1)[1] - z];
      const length = Math.hypot(dx, dz);
      return !walk && width > 6 && length > 220 && rest.every(([a, b]) => Math.abs((a - x) * dz - (b - z) * dx) / length < 0.5);
    });
    const [[x, z], [x1, z1]] = road.points;
    const length = Math.hypot(x1 - x, z1 - z);
    const [dx, dz] = [(x1 - x) / length, (z1 - z) / length];
    vehicle.place(x + dx * 6, z + dz * 6, [dx - dz * 0.03, dz + dx * 0.03]);
    const start = vehicle.position.clone();
    for (let n = 0; n < 20 / STEP && vehicle.position.distanceTo(start) < 190; n++) {
      const hand = 0.05 + 0.12 * Math.sin(n / 23) * Math.sin(n / 71);
      if (scheme === 'aim') driver.pointAt(hand, 28, STEP);
      const steer = scheme === 'aim' ? 0 : hand;
      vehicle.step(driver.step(vehicle, { steer, want: steer, throttle: Number(vehicle.speed < 17), brake: 0, handbrake: 0 }, STEP));
      const aside = Math.abs((vehicle.position.x - x) * -dz + (vehicle.position.z - z) * dx);
      assert.ok(aside < road.width / 2, `${aside} m`);
    }
    assert.ok(vehicle.position.distanceTo(start) > 185);
    vehicle.dispose();
  });

test('the target point steers in reverse', () => {
  for (const side of [-1, 1]) {
    const vehicle = new Vehicle(new City(zuerich, 'summer'), 0, 'yaris', 'summer');
    const driver = new Driver();
    driver.settings.scheme = 'aim';
    driver.bind(vehicle);
    vehicle.reverse();
    const before = vehicle.rotation.clone();
    for (let t = 0; t < 2; t += STEP) {
      driver.pointAt(side * 0.6, 20, STEP);
      vehicle.step(driver.step(vehicle, { steer: 0, throttle: 1, brake: 0, handbrake: 0 }, STEP));
    }
    assert.ok(vehicle.forwardSpeed < -2);
    assert.ok(Math.sign(vehicle.steering) === side);
    assert.ok(before.angleTo(vehicle.rotation) > 0.4);
    vehicle.dispose();
  }
});
