import assert from 'node:assert/strict';
import test from 'node:test';
import { Box3, Vector3 } from 'three/webgpu';
import { loadCar } from '../src/cars/models.js';
import { VEHICLES } from '../src/cars/specs.js';

const identifiers = {
  yaris: ['TOYOTA', 'GR YARIS', 'RALLY2', 'Connected rear light strip'],
  yaris1: ['TOYOTA', 'GR YARIS', 'Slim Rally1 tail light'],
  s1e2: ['AUDI', 'QUATTRO', 'Quattro tail lamp rib'],
  deltas4: ['LANCIA', 'DELTA S4', 'Delta S4 reverse lens'],
  impreza: ['SUBARU', 'IMPREZA', 'Boot panel seam'],
  stratos: ['LANCIA', 'STRATOS', 'Stratos rear mesh rib'],
  gt3rs: ['PORSCHE', 'GT3 RS', 'Separate adjustable wing flap', 'Central GT exhaust'],
  huayra: ['PAGANI', 'HUAYRA', 'Quad center exhaust', 'Rear active aero flap'],
};

for (const [id, spec] of Object.entries(VEHICLES)) {
  test(`${id} has a hideable detailed shell and four correctly aligned wheels`, async () => {
    const { root, shell, wheels } = await loadCar(id);
    assert.deepEqual(root.children, [shell, ...wheels]);
    assert.equal(wheels.length, 4);
    for (const [index, wheel] of wheels.entries()) {
      const expected = new Vector3(
        (index % 2 ? 1 : -1) * spec.track / 2,
        spec.wheelRadius,
        (index < 2 ? -1 : 1) * spec.wheelbase / 2,
      );
      assert.ok(wheel.position.distanceTo(expected) < 1e-8);
      assert.equal(wheel.rotation.order, 'YXZ');
      assert.equal(wheel.quaternion.w, 1);
      assert.deepEqual(wheel.scale.toArray(), [1, 1, 1]);
      assert.ok(wheel.children.some((part) => part.name.includes('Wheel spoke')));
    }

    const names = shell.children.flatMap((part) => part.name.split(' / '));
    for (const name of identifiers[id]) assert.ok(names.includes(name), `Missing ${name}`);

    let triangles = 0;
    let meshes = 0;
    root.traverse((part) => {
      if (!part.isMesh) return;
      meshes++;
      const positions = part.geometry.getAttribute('position');
      assert.ok(positions.array.every(Number.isFinite));
      triangles += (part.geometry.index?.count ?? positions.count) / 3;
    });
    assert.ok(meshes <= 40, `${meshes} meshes`);
    assert.ok(triangles <= 15_000, `${triangles} triangles`);

    const bounds = new Box3().setFromObject(root, true);
    const size = bounds.getSize(new Vector3());
    assert.ok(Math.abs(size.x - spec.width) < 0.09, `width is ${size.x}`);
    assert.ok(Math.abs(size.z - spec.length) < 0.09, `length is ${size.z}`);
    assert.ok(Math.abs(bounds.min.y) < 0.015, `ground clearance is ${bounds.min.y}`);
    // The GT3 RS wing extends above the roof height in the chassis specification.
    const expectedHeight = id === 'gt3rs' ? 1.51 : spec.height;
    assert.ok(Math.abs(bounds.max.y - expectedHeight) < 0.08, `height is ${bounds.max.y}`);
  });
}

test('GT3 RS variants preserve fit, brake pivots, surface normals and the graphics budget', async () => {
  const base = await loadCar('gt3rs');
  const spec = VEHICLES.gt3rs;
  for (const high of [false, true]) {
    const car = base.variant(high);
    assert.equal(car.variant(high), car);
    assert.equal(car.variant(false), base);
    assert.deepEqual(car.root.children, [car.shell, ...car.wheels]);
    assert.equal(car.shell.name, 'Body');
    assert.deepEqual(car.wheels.map(w => w.name), ['Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR']);
    const names = car.shell.children.flatMap(part => part.name.split(' / '));
    for (const name of [...identifiers.gt3rs, 'Laminated windscreen', 'Wheel well liner', 'Headlight cover', 'Bucket seat']) {
      assert.ok(names.includes(name), name);
    }
    for (const [i, wheel] of car.wheels.entries()) {
      assert.ok(wheel.position.equals(base.wheels[i].position));
      assert.equal(car.calipers[i].parent, wheel);
      assert.ok(car.calipers[i].position.length() === 0);
    }
    let meshes = 0;
    let triangles = 0;
    car.root.traverse(part => {
      if (!part.isMesh) return;
      meshes++;
      const {position, normal} = part.geometry.attributes;
      assert.ok(position.array.every(Number.isFinite));
      assert.equal(position.count, normal.count);
      const v = new Vector3();
      for (let i = 0; i < normal.count; i++) {
        assert.ok(Math.abs(v.fromBufferAttribute(normal, i).lengthSq() - 1) < 0.001);
      }
      triangles += (part.geometry.index?.count ?? position.count) / 3;
    });
    assert.ok(meshes <= 40, meshes);
    assert.ok(triangles <= (high ? 80_000 : 15_000), triangles);
    const size = new Box3().setFromObject(car.root, true).getSize(new Vector3());
    assert.ok(Math.abs(size.z - spec.length) < 0.001);
    assert.ok(Math.abs(size.x - spec.width) < 0.09);
    assert.ok(Math.abs(size.y - 1.51) < 0.08);
  }
});
