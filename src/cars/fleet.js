import { assetUrl } from '../assets.js';
import { loadCar, parseCar } from './models.js';
import { VEHICLES } from './specs.js';

async function vehicleBytes(filename) {
  const packed = globalThis.PACKED_ASSETS?.includes(filename);
  const response = await fetch(assetUrl('/' + filename + (packed ? '.json' : '')));
  if (!response.ok) throw Error('Cannot open ' + filename);
  if (!packed) return response.arrayBuffer();
  const { base64 } = await response.json();
  return Uint8Array.from(atob(base64), c => c.charCodeAt(0)).buffer;
}

// Both variants are ready before the first draw. Auto stays in the compact
// tier. Only an explicit graphics change in Setup can swap the meshes.
async function loadVariants(id, override) {
  if (override) {
    const car = await loadCar(id, override);
    return { high: car, low: car };
  }
  async function variant(suffix) {
    const bytes = await vehicleBytes('vehicles/' + id + suffix + '.glb');
    const car = await parseCar(bytes, VEHICLES[id]);
    car.label = 'Blender · ' + VEHICLES[id].name;
    // The brake material also occurs on harnesses. Only classify it inside
    // a wheel. These local centres coincide with the exported wheel pivots.
    car.calipers = car.wheels.map(wheel => wheel.children.find(part => part.material?.name === 'brake'));
    car.shell.traverse(part => {
      if (part.material?.transparent) {
        part.castShadow = false;
        part.material.depthWrite = false;
        part.material.forceSinglePass = true;
      }
    });
    return car;
  }
  try {
    const [low, high] = await Promise.all([variant('-low'), variant('')]);
    return { low, high };
  } catch (error) {
    console.warn('Unable to use bundled vehicle GLB', error);
    const car = await loadCar(id);
    return { high: car, low: car };
  }
}

export async function loadFleetCar(id, override) {
  const variants = await loadVariants(id, override);
  for (const car of new Set(Object.values(variants))) {
    car.restHeight = car.wheels.map(wheel => wheel.position.y);
  }
  return variants;
}

export function poseWheel(car, index, spin, steering, compression) {
  const wheel = car.wheels[index];
  wheel.rotation.x = -spin;
  wheel.rotation.y = index < 2 ? -steering : 0;
  wheel.position.y = car.restHeight[index] + compression;
  const brake = car.calipers?.[index];
  if (brake) brake.rotation.x = spin;
}
