import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DataUtils } from 'three/webgpu';
import { reflectionProbe } from '../src/world/reflections.js';
import { finishFleet } from '../src/cars/finish.js';
import { loadFleetCar } from '../src/cars/fleet.js';
import { VEHICLES } from '../src/cars/specs.js';

test('HDR probes distinguish city blocks, alpine horizon and seasons', () => {
  const city = reflectionProbe(true,false).image;
  const winter = reflectionProbe(true,true).image;
  const mountains = reflectionProbe(false,false).image;
  assert.equal(city.width,city.height*2);
  assert.ok(city.data.some(x => DataUtils.fromHalfFloat(x) > 4));
  assert.ok(city.data.every(x => Number.isFinite(DataUtils.fromHalfFloat(x))));
  assert.ok(city.data.some((x,i) => x !== winter.data[i]));
  assert.ok(city.data.some((x,i) => x !== mountains.data[i]));
});

test('baked body shading, wheel coordinates and dynamic lamps survive both LODs', async t => {
  t.mock.method(globalThis, 'fetch', async url => new Response(readFileSync('public/'+url)));
  const old = globalThis.document;
  t.after(() => old ? globalThis.document=old : delete globalThis.document);
  const noop = () => {};
  const ctx = { translate:noop, fillRect:noop, beginPath:noop, arc:noop, stroke:noop,
    rotate:noop, fill:noop, fillText:noop };
  globalThis.document = {createElement: () => ({getContext:() => ctx})};
  const probe = reflectionProbe(false,false);
  for (const [id,spec] of Object.entries(VEHICLES)) {
    const fleet = await loadFleetCar(id);
    const lights = finishFleet(fleet,spec,probe);
    for (const [level, car] of Object.entries(fleet)) {
      const paint = car.shell.children.find(p => p.material.name === 'paint');
      const shade = paint.geometry.attributes.color;
      assert.equal(shade.count,paint.geometry.attributes.position.count,id);
      assert.ok(shade.normalized && shade.array.some(value => value < 210),id);
      assert.ok(level === 'high' ? paint.material.clearcoat > .9 : paint.material.emissiveNode,id);
      for (const wheel of car.wheels) {
        for (const material of ['disc','tyre']) {
          const mesh = wheel.children.find(p => p.material.name === material);
          assert.ok(mesh.material.map && mesh.geometry.attributes.uv.array.every(Number.isFinite),id);
        }
      }
      const lamp = car.shell.children.find(p => p.material.name === 'red').material;
      lights(false);
      const idle = lamp.emissiveIntensity;
      lights(true);
      assert.ok(lamp.emissiveIntensity > idle,id);
    }
  }
});
