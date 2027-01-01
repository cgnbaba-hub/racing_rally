import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Group, Texture } from 'three/webgpu';
import { addPracticeScenery } from '../src/world/practiceScenery.js';
import { addProps } from '../src/world/world.js';

test('Practice scenery shares instanced materials and keeps paint and panel costs bounded', () => {
  // Exercise atlas layout without a browser. Pixel output is reviewed in screenshots.
  const noop = () => {};
  const labels = new Set();
  const context = {
    fillRect: noop, fillText: text => labels.add(text), translate: noop, scale: noop, save: noop, restore: noop,
    transform: noop, arc: noop, beginPath: noop, moveTo: noop, lineTo: noop, fill: noop,
    bezierCurveTo: noop, stroke: noop, createLinearGradient: () => ({ addColorStop: noop }),
  };
  for (const summer of [true, false]) {
    labels.clear();
    const scene = new Group();
    let pixels = 0;
    addPracticeScenery(scene, summer, addProps, (width, height, draw) => {
      pixels += width * height;
      draw(context);
      return new Texture();
    });
    let triangles = 0;
    const materials = new Set();
    for (const mesh of scene.children) {
      const geometry = mesh.geometry;
      triangles += (geometry.index?.count ?? geometry.attributes.position.count) * mesh.count / 3;
      assert.ok(geometry.attributes.position.array.every(Number.isFinite));
      if (mesh.isInstancedMesh) {
        assert.equal(mesh.instanceColor.count, mesh.count);
        assert.ok(mesh.instanceMatrix.array.every(Number.isFinite));
        materials.add(mesh.material);
      } else {
        assert.ok(geometry.attributes.uv.array.every(v => v >= 0 && v <= 1));
        if (!mesh.material.transparent) {
          assert.ok(geometry.index.count >= 12 * 6);
          const vertices = geometry.attributes.position;
          assert.ok(geometry.index.array.every(index => index < vertices.count));
          const banners = new Set();
          for (let i = 0; i < vertices.count; i++) {
            const x = vertices.getX(i);
            const z = vertices.getZ(i);
            if (Math.abs(x) > 10 && vertices.getY(i) > 5) {
              banners.add(Math.sign(x) + '/' + Math.round(z / 5));
            }
          }
          assert.equal(banners.size, 8);
        }
      }
    }
    for (const id of ['01', '02', '03', '04']) assert.ok(labels.has(id));
    assert.equal(materials.size, 1);
    assert.ok(scene.children.length <= 7);
    assert.ok(triangles <= (summer ? 11000 : 14000));
    assert.ok(pixels <= 1700000);
  }
});
