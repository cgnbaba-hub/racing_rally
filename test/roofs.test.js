import { test } from 'node:test';
import assert from 'node:assert/strict';
import city from '../public/stage/schlieren.json' with { type: 'json' };
import roofs from '../public/stage/kesslerplatz.json' with { type: 'json' };

test('Kesslerplatz roofs share the original building IDs and use local metres', () => {
  const ids = new Set(city.buildings.map(([id]) => id));
  assert.ok(Object.keys(roofs).length >= 190);
  assert.ok(roofs[114025374][0] > 35, 'Badenerstrasse 57 tower');
  for (const [id, [height, points, indices]] of Object.entries(roofs)) {
    assert.ok(ids.has(Number(id)));
    assert.ok(height > 2 && height < 85);
    assert.ok(indices.length >= 3);
    assert.equal(indices.length % 3, 0);
    for (const i of indices) assert.ok(Number.isInteger(i) && points[i]);
    for (const [x, y, z] of points) {
      assert.ok(Math.hypot(x + 704, z + 56) < 380);
      assert.ok(y >= height && y < 90);
    }
  }
});
