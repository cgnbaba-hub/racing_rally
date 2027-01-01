import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { EXPANSION } from '../src/cars/expansion.js';
import { VEHICLES } from '../src/cars/specs.js';
import { statsMarkup, vehicleOptions } from '../src/cars/stats.js';
import times from '../src/cars/sprints.json' with { type: 'json' };

test('all cars have an offline preview, a unique option and a valid stats card', () => {
  assert.deepEqual(Object.keys(times).sort(), Object.keys(VEHICLES).sort());
  for (const [id, spec] of Object.entries(VEHICLES)) {
    const options = vehicleOptions(id);
    assert.equal(options.split(' selected').length, 2);
    assert.ok(options.includes(`value="${id}" selected`));
    assert.equal(options.split('<option ').length, Object.keys(VEHICLES).length + 1);
    const photo = `src/cars/previews/${id}.jpg`;
    assert.equal(readFileSync(photo).readUInt16BE(), 0xffd8);
    const sheet = statsMarkup(id, photo);
    assert.doesNotMatch(sheet, /NaN|undefined|Infinity/);
    assert.ok(sheet.includes(spec.name) && sheet.includes(spec.drive));
    assert.ok(sheet.includes(times[id].toFixed(2).replace('.', ',')));
    assert.ok(times[id] > 0 && times[id] < 5);
    if (spec.estimated?.powerKW) assert.ok(sheet.includes('≈' + spec.powerKW + ' kW'));
  }
});

test('expansion classes, reference URLs and torque envelopes are consistent', () => {
  const entries = Object.values(EXPANSION);
  for (const [kind, count] of Object.entries({ hyper: 5, gt: 5, rally: 4 })) {
    assert.equal(entries.filter(car => car.category === kind).length, count);
  }
  for (const car of entries) {
    assert.equal(new URL(car.source).protocol, 'https:');
    assert.equal(car.gears, car.ratios.length);
    assert.equal(Math.max(...car.torqueNmByRpm.map(([, torque]) => torque)), car.peakTorqueNm);
    let prev = -1;
    for (const [rpm, torque] of car.torqueNmByRpm) {
      assert.ok(rpm > prev && torque > 0, car.name);
      assert.ok(torque*rpm / 9549.3 <= car.powerKW + .01, car.name);
      prev = rpm;
    }
    assert.equal(prev, car.limiter);
  }
});
