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
