import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three/webgpu';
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
    addStreets(scene, stage, winter);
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
    trees(spawn, low);
    assert.ok(foliage.count < nearCount && !foliage.castShadow);
    blocks({x: 0,z: 0}, low);
    assert.equal(detail.visible, false);
    blocks(spawn, high);
    trees(spawn, high);
    assert.ok(detail.visible && foliage.count === nearCount);
    assert.equal(scene.children.length, count);
  });
}
