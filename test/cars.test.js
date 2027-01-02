import assert from 'node:assert/strict';
import test from 'node:test';
import { Box3, Vector3 } from 'three/webgpu';
import { loadCar } from '../src/cars/models.js';
import { VEHICLES } from '../src/cars/specs.js';

const identifiers = {
  chiron: ['BUGATTI', 'CHIRON', 'Horseshoe grille', 'Chiron light bar'],
  jesko: ['KOENIGSEGG', 'JESKO', 'Attack wing'],
  laferrari: ['FERRARI', 'LAFERRARI', 'Flying buttress', 'Ferrari ring lamp'],
  p1: ['MCLAREN', 'P1', 'P1 tail arc', 'High central exhaust'],
  spyder918: ['PORSCHE', '918 SPYDER', 'Top pipe'],
  pista: ['FERRARI', '488 PISTA', 'Pista racing stripe', 'Ferrari ring lamp'],
  '720s': ['MCLAREN', '720S', 'High twin exhaust'],
  sto: ['LAMBORGHINI', 'STO', 'Dorsal fin'],
  amgblack: ['MERCEDES AMG', 'GT BLACK', 'Vertical grille vane', 'Upper wing plane'],
  gtr: ['NISSAN', 'GT R', 'Outer GT-R lamp', 'Inner GT-R lamp'],
  puma: ['FORD', 'PUMA', 'Puma roof wing'],
  i20: ['HYUNDAI', 'I20 N', 'Angular hatch lamp'],
  t16: ['PEUGEOT', '205 T16', 'Rear quarter cooling duct'],
  evo6: ['MITSUBISHI', 'EVO VI', 'Evolution deck wing'],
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
