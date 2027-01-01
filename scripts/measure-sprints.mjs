// Repeatable, simulated 0–100 km/h times for the setup panel.
import { writeFileSync } from 'node:fs';
import RAPIER from '@dimforge/rapier3d-compat';
import { Vehicle } from '../src/vehicle.js';
import { VEHICLES } from '../src/cars/specs.js';
import { STEP } from '../src/run.js';

await RAPIER.init();
const times = {};
const pedal = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };
for (const id of Object.keys(VEHICLES)) {
  const car = new Vehicle(undefined, 0, id, 'summer');
  car.override = 'dry';
  car.reset();
  for (let tick = 0; tick < 60; tick++) car.step(pedal);
  const gas = { ...pedal, throttle: 1 };
  for (let tick = 1; tick <= 15 / STEP; tick++) {
    car.step(gas);
    if (car.speed * 3.6 >= 100) {
      times[id] = Number((tick * STEP).toFixed(2));
      break;
    }
  }
  car.dispose();
  if (!times[id]) throw Error('Sprint failed for ' + id);
}
console.table(times);
writeFileSync(new URL('../src/cars/sprints.json', import.meta.url), JSON.stringify(times, null, 2) + '\n');
