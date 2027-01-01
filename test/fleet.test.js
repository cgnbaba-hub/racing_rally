import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Box3, Vector3, Quaternion } from 'three/webgpu';
import { loadFleetCar, poseWheel } from '../src/cars/fleet.js';
import { VEHICLES } from '../src/cars/specs.js';

for (const [id, spec] of Object.entries(VEHICLES)) {
  test(id + ' fits the Blender budgets, axle positions and braking rig', async t => {
    t.mock.method(globalThis, 'fetch', async url => {
      assert.ok(['./vehicles/' + id + '.glb', './vehicles/' + id + '-low.glb'].includes(url));
      return new Response(readFileSync('public/' + url));
    });
    const fleet = await loadFleetCar(id);
    assert.notEqual(fleet.high, fleet.low);
    for (const [level, car] of Object.entries(fleet)) {
      assert.equal(car.label, 'Blender · ' + spec.name);
      assert.equal(car.root.children.length, 5);
      const bounds = new Box3().setFromObject(car.root, true);
      const size = bounds.getSize(new Vector3());
      assert.ok(Math.abs(size.z - spec.length) < .002);
      assert.ok(Math.abs(bounds.max.y - (id === 'gt3rs' ? 1.51 : spec.height)) < .002);
      assert.ok(Math.abs(bounds.min.y) < .002);
      // Outer mirrors are included in the exported geometry.
      assert.ok(size.x >= spec.width - .02 && size.x <= spec.width + .215);
      let meshes = 0, triangles = 0;
      const materials = new Map();
      car.root.traverse(part => {
        if (!part.isMesh) return;
        meshes++;
        materials.set(part.material.name, part.material);
        const g = part.geometry;
        for (const attr of Object.values(g.attributes)) assert.ok(attr.array.every(Number.isFinite));
        triangles += (g.index?.count ?? g.attributes.position.count) / 3;
      });
      assert.ok(meshes <= 40);
      assert.ok(triangles <= (level === 'high' ? 80000 : 15000));
      assert.ok(materials.get('paint').clearcoat > .5);
      assert.ok(materials.get('glass').transparent);
      car.wheels.forEach((wheel, i) => {
        const pivot = new Vector3((i%2-.5)*spec.track, spec.wheelRadius, (i < 2 ? -.5 : .5)*spec.wheelbase);
        assert.ok(wheel.position.distanceTo(pivot) < 1e-6);
        const caliper = car.calipers[i];
        assert.ok(caliper && caliper.position.length() < 1e-6);
        for (const spin of [1.7, -2.6, 109.1]) {
          poseWheel(car, i, spin, .31, .04);
          const q = caliper.getWorldQuaternion(new Quaternion());
          const expected = new Quaternion().setFromAxisAngle(new Vector3(0,1,0), i<2 ? -.31 : 0);
          assert.ok(expected.angleTo(q) < 1e-6);
          assert.ok(Math.abs(wheel.position.y - spec.wheelRadius - .04) < 1e-6);
          assert.equal(wheel.rotation.x, -spin);
        }
      });
    }
  });
}

test('JSON-wrapped models use the artifact path for both tiers', async t => {
  const paths = ['vehicles/yaris-low.glb','vehicles/yaris.glb'];
  globalThis.PACKED_ASSETS = paths;
  t.after(() => delete globalThis.PACKED_ASSETS);
  t.mock.method(globalThis, 'fetch', async url => {
    const path = paths.find(path => url === './' + path + '.json');
    return Response.json({ base64: readFileSync('public/' + path, 'base64') });
  });
  const fleet = await loadFleetCar('yaris');
  assert.notEqual(fleet.low, fleet.high);
});
