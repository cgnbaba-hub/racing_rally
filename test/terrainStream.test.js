import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Scene, Texture, TextureLoader } from 'three/webgpu';
import { Stage } from '../src/stage.js';
import { createStageWorld } from '../src/world/stageWorld.js';
import terrain from '../public/stage/terrain.json' with { type: 'json' };
import road from '../public/stage/road.json' with { type: 'json' };

test('the alpine tile cache matches a full scan after jumps, turns and view changes', async t => {
  // Keep real elevations and chunk geometry. Pixel colours do not affect tile selection.
  const empty = () => {};
  const context = new Proxy({
    createLinearGradient: () => ({ addColorStop: empty }),
    createRadialGradient: () => ({ addColorStop: empty }),
    getImageData: () => ({ data: new Uint8ClampedArray(terrain.atlasSize ** 2 * 4).fill(180) }),
  }, { get: (obj, key) => obj[key] ?? empty });
  const oldDocument = globalThis.document;
  globalThis.document = { createElement: () => ({ getContext: () => context }) };
  t.after(() => {
    if (oldDocument === undefined) delete globalThis.document;
    else globalThis.document = oldDocument;
  });
  t.mock.method(globalThis, 'fetch', async url => new Response(readFileSync('public/' + url)));
  t.mock.method(TextureLoader.prototype, 'loadAsync', async () => new Texture());
  const scene = new Scene();
  const stage = new Stage(road, 'summer');
  const update = await createStageWorld(scene, stage, null, new Texture(), 'summer');
  const key = (x, z) => x + '/' + z;
  const half = terrain.size / 2;
  for (const [d, range] of [[0,300],[13000,370],[15400,600],[15400,300],[13250,460],[20697,370],[0,300]]) {
    const { position, distance } = stage.pose(d);
    const expected = terrain.tiles.filter(([x,z]) =>
      Math.hypot(position.x - x - half, position.z - z - half) < range
    ).map(([x,z]) => key(x,z)).sort();
    for (let step = 0; step < 8; step++) update(position, distance, { distance: range, density: .64 });
    const visible = [];
    scene.traverseVisible(object => {
      if (!object.material?.aoMap) return;
      const xyz = object.geometry.attributes.position;
      visible.push(key(xyz.getX(0),xyz.getZ(0)));
      assert.equal(object.matrixAutoUpdate, false);
    });
    assert.deepEqual(visible.sort(), expected);
  }
});
