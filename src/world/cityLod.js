import * as T from 'three/webgpu';

// Keep one draw per material. Bin static triangles once and only refresh the
// visible index prefix when the car crosses a cell or the profile changes.
export function cityLod(mesh, detail = false) {
  const geometry = mesh.geometry;
  const vertices = geometry.attributes.position;
  const cells = new Map();
  const source = geometry.index?.array;
  const count = source?.length ?? vertices.count;
  const size = detail ? 20 : 64;
  for (let i = 0; i < count; i += 3) {
    const a = source ? source[i] : i;
    const b = source ? source[i+1] : i+1;
    const c = source ? source[i+2] : i+2;
    const x = Math.floor(vertices.getX(a) / size);
    const z = Math.floor(vertices.getZ(a) / size);
    const key = x * 10000 + z;
    let cell = cells.get(key);
    if (!cell) {
      cell = { indices: [], bounds: new T.Box3() };
      cells.set(key, cell);
    }
    cell.indices.push(a,b,c);
    for (const v of [a,b,c]) cell.bounds.expandByPoint(point.fromBufferAttribute(vertices, v));
  }
  const ArrayType = vertices.count >= 65535 ? Uint32Array : Uint16Array;
  const index = new T.BufferAttribute(new ArrayType(count), 1).setUsage(T.DynamicDrawUsage);
  geometry.setIndex(index);
  let prevX, prevZ, prevRange;
  return (position, profile) => {
    const range = detail ? (profile.density < .5 ? 32 : profile.density < .8 ? 65 : 170) : profile.distance;
    const x = Math.floor(position.x / 16), z = Math.floor(position.z / 16);
    if (x === prevX && z === prevZ && range === prevRange) return;
    prevX = x;
    prevZ = z;
    prevRange = range;
    point.set(x * 16 + 8, 0, z * 16 + 8);
    let offset = 0;
    for (const {indices, bounds} of cells.values()) {
      if (bounds.distanceToPoint(point) > range + 12) continue;
      index.array.set(indices, offset);
      offset += indices.length;
    }
    geometry.setDrawRange(0, offset);
    if (offset) {
      index.clearUpdateRanges();
      index.addUpdateRange(0, offset);
      index.needsUpdate = true;
    }
  };
}

const point = new T.Vector3();

// Restrict large instanced batches (paint, rails, streetlights) to the area
// around the car. Preserve transforms and colours when packing the prefix.
export function streetLod(mesh) {
  const matrices = mesh.instanceMatrix.array.slice();
  const colors = mesh.instanceColor.array.slice();
  const count = mesh.count;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.instanceColor.setUsage(T.DynamicDrawUsage);
  mesh.frustumCulled = false;
  let lastX = Infinity, lastZ = Infinity, lastDistance;
  return (position, profile) => {
    if (lastDistance === profile.distance &&
        (lastX-position.x)**2 + (lastZ-position.z)**2 < 400) return;
    lastX = position.x;
    lastZ = position.z;
    lastDistance = profile.distance;
    const range = lastDistance * .77;
    let n = 0;
    for (let i=0; i<count; i++) {
      const base = i*16;
      const dx = matrices[base+12] - lastX, dz = matrices[base+14] - lastZ;
      const radius = Math.max(Math.abs(matrices[base]),Math.abs(matrices[base+10]),Math.abs(matrices[base+8]));
      if (dx*dx + dz*dz > (range + radius)**2) continue;
      for(let j=0;j<16;j++)mesh.instanceMatrix.array[16*n+j] = matrices[base+j];
      for(let j=0;j<3;j++)mesh.instanceColor.array[3*n+j] = colors[i*3+j];
      n++;
    }
    mesh.count = n;
    for(const attr of [mesh.instanceMatrix,mesh.instanceColor]){
      if(!n)continue;
      attr.clearUpdateRanges();
      attr.addUpdateRange(0, n * attr.itemSize);
      attr.needsUpdate = true;
    }
  };
}
