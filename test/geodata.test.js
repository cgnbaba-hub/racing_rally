import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import road from '../public/stage/road.json' with { type: 'json' };
import terrain from '../public/stage/terrain.json' with { type: 'json' };
import sources from '../public/stage/sources.json' with { type: 'json' };

test('the source manifest identifies all inputs of the current corridor', () => {
  for (const [layer, expected] of Object.entries({ osm: 4, alti: 45, photo: 45 })) {
    const files = sources[layer];
    assert.equal(files.length, expected);
    assert.equal(new Set(files.map((entry) => entry.file)).size, expected);
    for (const { url, sha256 } of files) {
      assert.equal(new URL(url).protocol, 'https:');
      assert.match(sha256, /^[a-f0-9]{64}$/);
    }
  }
});

test('the entire road from Kerns to Tannensee is covered by terrain', () => {
  assert.deepEqual(road.checkpoints.map((c) => c.name), [
    'Kerns', 'Melchtal', 'Stöckalp', 'Melchsee-Frutt', 'Distelboden', 'Tannensee',
  ]);
  for (const [i, elevation] of [564, 880, 1078, 1899, 1894, 1979].entries()) {
    const station = road.checkpoints[i].distance / road.step;
    assert.ok(Math.abs(road.points[station][1] - elevation) < 2);
  }
  const grid = new Set(terrain.tiles.map(([x, z]) => [x, z].join()));
  const tile = (value) => Math.floor(value / terrain.size) * terrain.size;
  for (const [i, [x, y, z, width]] of road.points.entries()) {
    assert.ok(grid.has([tile(x), tile(z)].join()), 'Missing tile at station ' + i);
    assert.ok(width >= 4.49 && width <= 6.21);
    if (!i) continue;
    const [a, b, c] = road.points[i - 1];
    const length = Math.hypot(x - a, y - b, z - c);
    assert.ok(length > 2.8 && length < 3.03);
    assert.ok(Math.abs(y - b) / length < 0.18);
  }
});

test('both terrain resolutions and adjacent tiles share elevations', () => {
  const data = readFileSync(new URL('../public/stage/height.bin', import.meta.url));
  const count = 49 * 49 + 17 * 17;
  assert.equal(data.length, terrain.tiles.length * count * 2);
  const borders = new Map();
  for (const [i, [x, z]] of terrain.tiles.entries()) {
    const get = (index) => data.readInt16LE((i * count + index) * 2);
    for (let v = 0; v <= 48; v++) {
      for (let u = 0; u <= 48; u++) {
        const height = get(v * 49 + u);
        if (u % 3 === 0 && v % 3 === 0) assert.equal(height, get(49 * 49 + (v / 3) * 17 + u / 3));
        if (u !== 0 && v !== 0 && u !== 48 && v !== 48) continue;
        const key = [x + 4 * u, z + 4 * v].join();
        if (borders.has(key)) assert.equal(height, borders.get(key));
        borders.set(key, height);
      }
    }
  }
});
