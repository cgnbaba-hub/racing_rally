import { test } from 'node:test';
import assert from 'node:assert/strict';
import RAPIER from '@dimforge/rapier3d-compat';
import { City } from '../src/city.js';
import { Vehicle } from '../src/vehicle.js';
import { Run } from '../src/run.js';
import city from '../public/stage/schlieren.json' with { type: 'json' };

await RAPIER.init();

test('Schlieren has a paved launch, side streets, off-road grip and building collisions', () => {
  for (const season of ['summer', 'winter']) {
    const stage = new City(city, season);
    const car = new Vehicle(stage, 0, 'yaris', season);
    const run = new Run('free', car);
    const start = car.position.clone();
    assert.equal(stage.contact(start).street, 'Badenerstrasse');
    assert.ok(Math.hypot(start.x + 700.8, start.z + 55.5) < 15, `Start ${start.x}, ${start.z}`);
    assert.equal(car.surface, season === 'summer' ? 'dry' : 'wet');
    assert.ok(stage.segments.some((s) => s.road.name === 'Badenerstrasse'));
    assert.equal(stage.contact({x: 1049, z: 849}).surface, season === 'summer' ? 'gravel' : 'snow');
    for (let i = 0; i < 350; i++) run.step(car, { throttle: 0.65, steer: 0, brake: 0, handbrake: 0 });
    assert.ok(start.distanceTo(car.position) > 12);
    assert.equal(run.ticks, 0);
    assert.equal(run.finished, false);
    assert.equal(car.resets, 1);
    const at = car.position.clone();
    run.reset(car);
    assert.ok(car.position.distanceTo(at) < 5);
    assert.ok(car.world.colliders.len() >= 7);
    car.dispose();
  }
});
