import assert from 'node:assert/strict';
import { test } from 'node:test';
import { grove } from '../src/world/cityWorld.js';
import { paintUrbanTreeAtlas, paintUrbanTreeShadows, urbanTreeAppearance, urbanTreeUv } from '../src/world/urbanTrees.js';

test('a city tree uses both atlas views in twelve indices and keeps its base on the ground', () => {
  const material = {};
  const trees = [[210, 163, 1], [214, 164, 2], [217, 165, 3]];
  const stage = { nearest: ({ x }) => ({ gap: x === 214 ? 0.2 : 2 }) };
  const mesh = grove({ trees, x: 160, z: 160 }, stage, material);
  assert.equal(mesh.material, material);
  const { index, attributes: { position, uv } } = mesh.geometry;
  assert.equal(index.count, 24);
  assert.equal(position.count, 16);
  assert.deepEqual(Array.from(index.array.slice(0, 12)), [0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);

  for (const [tree, [x, z]] of [trees[0], trees[2]].entries()) {
    const { variant, height } = urbanTreeAppearance(x, z);
    for (let view = 0; view < 2; view++) {
      const first = tree * 8 + view * 4;
      const { u0, u1, v0, v1 } = urbanTreeUv(variant, view);
      assert.deepEqual(Array.from(uv.array.slice(first * 2, first * 2 + 8)), [u0, v0, u1, v0, u1, v1, u0, v1]);
      assert.equal(position.getY(first), 0);
      assert.ok(Math.abs(position.getY(first + 2) - height) < 1e-5);
      assert.ok(Math.abs((position.getX(first) + position.getX(first + 1)) / 2 - (x - 160)) < 1e-5);
    }
  }
});

function treeCanvas() {
  const calls = { clips: [], ellipses: [], curves: [], foliage: [] };
  const empty = () => {};
  const document = { createElement: () => ({ getContext: () => treeCanvas().context }) };
  const context = {
    canvas: { ownerDocument: document },
    save: empty, restore: empty, translate: empty, beginPath: empty,
    clip: empty, fill: empty, stroke: empty, moveTo: empty, lineTo: empty,
    rect: (...values) => calls.clips.push(values),
    ellipse: (...values) => calls.ellipses.push(values),
    quadraticCurveTo: (...values) => calls.curves.push(values),
    drawImage: (...values) => calls.foliage.push(values),
  };
  return { context, calls };
}

test('seasonal atlases share the same tree skeletons and omit foliage in winter', () => {
  const summer = treeCanvas();
  const winter = treeCanvas();
  paintUrbanTreeAtlas(summer.context, false);
  paintUrbanTreeAtlas(winter.context, true);
  assert.equal(summer.calls.clips.length, 8);
  assert.deepEqual(summer.calls.clips, winter.calls.clips);
  assert.deepEqual(summer.calls.curves, winter.calls.curves);
  assert.ok(summer.calls.curves.flat().every(Number.isFinite));
  assert.ok(summer.calls.foliage.length > 0);
  assert.equal(winter.calls.foliage.length, 0);
});

test('seasonal tree shadows stay inside the ground tile overlap', () => {
  const summer = treeCanvas();
  const winter = treeCanvas();
  const trees = Array.from({ length: 80 }, (_, i) => [120 + i * 13.7, 31 - i * 5.1]);
  paintUrbanTreeShadows(summer.context, trees, false);
  paintUrbanTreeShadows(winter.context, trees, true);
  assert.equal(new Set(trees.map(([x, z]) => urbanTreeAppearance(x, z).variant)).size, 4);
  for (const [i, [x, z]] of trees.entries()) {
    const [sx, sz, radius] = summer.calls.ellipses[i * 2];
    assert.ok(sx - x + radius < 8 && sz - z + radius < 8);
    assert.ok(winter.calls.ellipses[i * 2][2] < radius);
  }
});
