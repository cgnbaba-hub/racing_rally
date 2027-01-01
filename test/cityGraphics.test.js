import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three/webgpu';
import { createCityWorld } from '../src/world/cityWorld.js';
import { City } from '../src/city.js';
import { addBuildings } from '../src/world/cityBuildings.js';
import { addCityTrees } from '../src/world/cityTrees.js';
import { addSquare, planting } from '../src/world/citySquare.js';
import { addStreets } from '../src/world/cityStreet.js';
import { addTransit } from '../src/world/cityTransit.js';
import city from '../public/stage/schlieren.json' with { type: 'json' };
import roofs from '../public/stage/kesslerplatz.json' with { type: 'json' };

// Exercise the actual geometry builders. Pixel output is checked in Chromium.
const ctx = new Proxy({}, { get: (obj, key) => obj[key] ?? (() => ctx) });
const low = { distance: 300, density: .32, shadowSize: 0 };
const high = { distance: 460, density: .82, shadowSize: 1024 };
const spawn = { x: -704, z: -56 };

for (const season of ['winter', 'summer']) {
  test('Kesslerplatz scenery is finite and reuses buffers across LOD changes in ' + season, t => {
    globalThis.document = { createElement: () => ({ getContext: () => ctx }) };
    t.after(() => delete globalThis.document);
    const stage = new City(city, season);
    const winter = season === 'winter';
    const scene = new T.Scene();
    const blocks = addBuildings(scene, stage, winter, roofs, new T.Texture());
    const trees = addCityTrees(scene, stage, winter);
    addSquare(scene, winter);
    addTransit(scene, stage, winter);
    const streets = addStreets(scene, stage, winter);
    streets(spawn, high);
    for (const [x,z] of planting) assert.ok(stage.nearest({x,z}, true).gap > 3);
    blocks(spawn, high);
    trees(spawn, high);
    const count = scene.children.length;
    assert.ok(count <= 40, 'batch city props by material');
    for (const mesh of scene.children) {
      const g = mesh.geometry;
      assert.ok(g.attributes.position.count > 0);
      for (const attr of Object.values(g.attributes)) assert.ok(attr.array.every(Number.isFinite), mesh.name);
      if (g.index) assert.ok(g.index.array.every(i => i < g.attributes.position.count), mesh.name);
      if (mesh.isInstancedMesh) assert.ok(mesh.instanceMatrix.array.every(Number.isFinite), mesh.name);
    }
    const paving = scene.getObjectByName('Kesslerplatz paving');
    assert.ok(paving.geometry.attributes.normal.getY(0) > .99);
    assert.ok(scene.getObjectByName('Tram and railway rails').count > 10);
    const facade = scene.getObjectByName('Kesslerplatz stepped facade');
    facade.geometry.computeBoundingBox();
    assert.equal(facade.geometry.boundingBox.max.y, 17.5);
    const foliage = scene.getObjectByName('Tree canopies');
    const detail = scene.getObjectByName('Window surrounds and balconies');
    const nearCount = foliage.count;
    assert.ok(nearCount >= planting.length && detail.visible && foliage.castShadow);
    const trimCount = detail.geometry.drawRange.count;
    const paint = scene.getObjectByName('Road markings');
    const paintCount = paint.count;
    const paintStart = paint.instanceMatrix.array.slice(0, 16 * paintCount);
    const paintColors = paint.instanceColor.array.slice(0, 3 * paintCount);
    const index = detail.geometry.index;
    const faces = index.array.slice(0, trimCount);
    trees(spawn, low);
    streets(spawn, low);
    blocks(spawn, low);
    assert.ok(detail.geometry.drawRange.count < trimCount);
    assert.ok(paint.count < paintCount);
    streets({x: 630, z: 25}, low);
    assert.ok(foliage.count < nearCount && !foliage.castShadow);
    blocks({x: 0,z: 0}, low);
    assert.equal(detail.visible, false);
    blocks(spawn, high);
    trees(spawn, high);
    streets(spawn, high);
    assert.equal(detail.geometry.index, index);
    assert.equal(detail.geometry.drawRange.count, trimCount);
    assert.deepEqual(index.array.subarray(0, trimCount), faces);
    assert.equal(paint.count, paintCount);
    assert.deepEqual(paint.instanceMatrix.array.subarray(0, 16 * paintCount), paintStart);
    assert.deepEqual(paint.instanceColor.array.subarray(0, 3 * paintCount), paintColors);
    assert.ok(detail.visible && foliage.count === nearCount);
    assert.equal(scene.children.length, count);
  });
}

test('City lighting follows the graphics profile and reuses the environment', async t => {
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) };
  t.after(() => delete globalThis.document);
  t.mock.method(T.TextureLoader.prototype, 'loadAsync', async () => new T.Texture());
  t.mock.method(globalThis, 'fetch', async url => {
    assert.equal(url, './stage/kesslerplatz.json');
    return Response.json(roofs);
  });
  const stage = new City(city, 'summer');
  const scene = new T.Scene();
  const update = await createCityWorld(scene, stage, 'summer');
  const sun = scene.children.find(m => m.isDirectionalLight);
  const camera = new T.PerspectiveCamera();
  const position = new T.Vector3(spawn.x, 0, spawn.z);
  const set = profile => update(position, 0, 'dry', camera, profile);
  set(low);
  assert.equal(scene.environment, null);
  assert.equal(sun.castShadow, false);
  set({ ...high, post: true });
  assert.ok(sun.castShadow && sun.target.position.distanceTo(position) < .1);
  assert.equal(sun.shadow.mapSize.x, 1024);
  const probe = scene.environment;
  assert.equal(probe.mapping, T.EquirectangularReflectionMapping);
  position.x += 100;
  set({ ...high, post: true, shadowSize: 2048 });
  assert.equal(scene.environment, probe);
  assert.equal(sun.shadow.mapSize.x, 2048);
  assert.ok(sun.target.position.distanceTo(position) < .05);
  set(low);
  assert.equal(scene.environment, null);
  assert.equal(sun.castShadow, false);
});
