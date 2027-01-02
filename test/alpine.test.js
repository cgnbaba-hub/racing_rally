import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Group, MeshStandardMaterial } from 'three/webgpu';
import { asphaltDetailTextures } from '../src/world/ground.js';
import { addAlpineBuildings, guardrailGeometry } from '../src/world/alpineScenery.js';
import terrain from '../public/stage/terrain.json' with { type: 'json' };

test('Alpine details reuse one building mesh per occupied tile in each season', () => {
  const cells = new Map();
  for (const house of terrain.houses) {
    const key = [house[0],house[2]].map(n => Math.floor(n/terrain.size)).join('/');
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(house);
  }
  const material = new MeshStandardMaterial();
  for (const summer of [true,false]) {
    const scene = new Group();
    for (const houses of cells.values()) addAlpineBuildings(scene, houses, material, summer);
    assert.equal(scene.children.length, cells.size);
    let triangles = 0;
    for (const mesh of scene.children) {
      assert.equal(mesh.material, material);
      const g = mesh.geometry;
      assert.ok(g.index.array.every(i => i < g.attributes.position.count));
      assert.ok(g.attributes.position.array.every(Number.isFinite));
      assert.ok(g.attributes.normal.array.every(Number.isFinite));
      assert.ok(g.boundingSphere.radius > 0);
      const { position, uv } = g.attributes;
      assert.equal(uv.count, position.count);
      assert.ok(uv.array.every(v => v > 0 && v < 1));
      assert.ok(uv.array.some(v => v !== .5));
      triangles += g.index.count / 3;
    }
    assert.ok(triangles <= (summer ? 150000 : 155000));
  }
  assert.ok(guardrailGeometry().attributes.normal.array.every(Number.isFinite));
});

test('Dry asphalt has distinct, repeatable relief and higher roughness than wet asphalt', () => {
  const dry = asphaltDetailTextures('dry');
  const wet = asphaltDetailTextures('wet');
  assert.deepEqual(dry.normalMap.image.data, asphaltDetailTextures('dry').normalMap.image.data);
  assert.notDeepEqual(dry.normalMap.image.data, wet.normalMap.image.data);
  const sum = map => map.image.data.reduce((total, v, i) => i%4 === 1 ? total + v : total, 0);
  assert.ok(sum(dry.roughnessMap) > sum(wet.roughnessMap));
});
