import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Box3, PerspectiveCamera, Quaternion, Vector3 } from 'three/webgpu';
import { finishFleet } from '../src/cars/finish.js';
import { CAR_SHADOW_LAYER, fleetShadow } from '../src/cars/shadow.js';
import { batchWheels } from '../src/cars/wheelBatch.js';
import { loadFleetCar, poseWheel } from '../src/cars/fleet.js';
import { VEHICLES } from '../src/cars/specs.js';
import { reflectionProbe } from '../src/world/reflections.js';

test('wheel batches preserve indexed vertices and fixed calipers at both detail levels', async t => {
  t.mock.method(globalThis, 'fetch', async url => new Response(readFileSync('public/'+url)));
  const old = globalThis.document;
  t.after(() => old ? globalThis.document=old : delete globalThis.document);
  const ctx = new Proxy({}, {get: () => () => {}});
  globalThis.document = {createElement: () => ({getContext:() => ctx})};
  const probe = reflectionProbe(false,false);
  for (const [id,spec] of Object.entries(VEHICLES)) {
    const fleet = await loadFleetCar(id);
    finishFleet(fleet,spec,probe);
    const source = new Map();
    for (const car of Object.values(fleet)) {
      car.wheels.forEach((w,i) => source.set(w,w.children.filter(p => p !== car.calipers[i])));
    }
    const bounds = new Box3().setFromObject(fleet.low.root,true);
    batchWheels(fleet);
    const shadow = fleetShadow(fleet);
    const camera = new PerspectiveCamera();
    assert.ok(!shadow.layers.test(camera.layers));
    camera.layers.enable(CAR_SHADOW_LAYER);
    assert.ok(shadow.layers.test(camera.layers));
    assert.ok(shadow.geometry.index.count <= 15000*3);
    assert.ok(shadow.castShadow);
    const castBounds = new Box3().setFromObject(shadow,true);
    assert.ok(bounds.min.distanceTo(castBounds.min)<1e-5);
    assert.ok(bounds.max.distanceTo(castBounds.max)<1e-5);
    fleet.high.root.traverse(p => assert.ok(!p.castShadow));
    for (const car of Object.values(fleet)) {
      car.wheels.forEach((wheel,i) => {
        assert.equal(wheel.children.length,2,id);
        const [brake, rotor] = wheel.children;
        assert.equal(brake,car.calipers[i]);
        assert.equal(rotor.material,car.wheels[0].children[1].material);
        const {index,attributes} = rotor.geometry;
        let base=0, offset=0;
        for (const part of source.get(wheel)) {
          part.updateMatrix();
          assert.deepEqual(part.matrix.elements, new part.matrix.constructor().elements);
          const g = part.geometry;
          for (const name of ['position','normal']) {
            const attr = g.attributes[name];
            assert.deepEqual(attributes[name].array.subarray(base*3,(base+attr.count)*3),attr.array);
          }
          for (const n of g.index.array) assert.equal(index.array[offset++],base+n);
          assert.ok(Math.abs(attributes.wheelSurface.getX(base)-part.material.roughness) < .002);
          assert.ok(Math.abs(attributes.wheelSurface.getY(base)-part.material.metalness) < .002);
          base += g.attributes.position.count;
        }
        assert.equal(offset,index.count);
        poseWheel(car,i,8.43,.25,.04);
        const expected = new Quaternion().setFromAxisAngle(new Vector3(0,1,0),i<2 ? -.25 : 0);
        assert.ok(brake.getWorldQuaternion(new Quaternion()).angleTo(expected)<1e-6);
      });
    }
  }
});
