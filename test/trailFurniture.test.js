import { test } from 'node:test';
import assert from 'node:assert/strict';
import { trailFurniture } from '../src/world/trailFurniture.js';

function place(summer, overrides = {}) {
  const items = [];
  trailFurniture({
    start: 0, end: 5000, gates: [{distance: 0}, {distance: 5000}], summer,
    sample: at => ({x: 0, y: 900, z: -at, width: 5, tx: 0, tz: -1, rightX: 1, rightZ: 0, yaw: 0}),
    offset: (p, side, width) => ({ x: p.x + side * width, z: p.z }),
    terrainHeight: () => 900, turn: () => 0,
    add: (...args) => items.push(args), ...overrides,
  });
  return items;
}

test('Furniture is repeatable, seasonal and off the roadway', () => {
  const summer = place(true);
  const winter = place(false);
  assert.deepEqual(winter, place(false));
  assert.ok(winter.length > summer.length);
  for (const items of [summer, winter]) {
    assert.ok(items.some(([kind]) => kind === 'trailYellow'));
    assert.ok(items.some(([kind]) => kind === 'timber'));
    assert.equal(items.filter(([kind, at]) => at === 26 && kind === 'gatePillar').length, 2);
    for (const [kind, ...values] of items) {
      assert.ok(values.every(Number.isFinite), kind);
      const [at, x,,, width] = values;
      assert.ok(at < 5000 && Math.abs(x) - width / 2 > 3.85, kind);
    }
    assert.ok(items.length < 400);
  }
});

test('Furniture skips steep banks, missing terrain and tight bends', () => {
  for (const height of [undefined, 905, 895]) assert.deepEqual(place(false, {terrainHeight: () => height}), []);
  assert.deepEqual(place(true, {turn: () => .8, gates: []}), []);
});
