import {
  BoxGeometry,
  BufferGeometry,
  CircleGeometry,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshStandardMaterial,
  TorusGeometry,
  Vector3,
} from 'three/webgpu';

export function detailMaterial(color, options = {}) {
  return new MeshStandardMaterial({ color, metalness: 0.25, roughness: 0.45, side: DoubleSide, ...options });
}

export function addPart(group, geometry, material, name, position = [0, 0, 0]) {
  const mesh = new Mesh(geometry, material);
  mesh.name = name;
  mesh.position.set(...position);
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

export function partBox(group, material, name, position, size) {
  return addPart(group, new BoxGeometry(...size), material, name, position);
}

export function surface(group, material, name, points) {
  const positions = [];
  for (let i = 1; i < points.length - 1; i++) positions.push(...points[0], ...points[i], ...points[i + 1]);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return addPart(group, geometry, material, name);
}

export function loft(group, material, name, rows, closed = false) {
  const geometry = new BufferGeometry();
  const width = rows[0].length;
  const indices = [];
  for (let row = 1; row < rows.length; row++) {
    for (let i = 0; i < width - (closed ? 0 : 1); i++) {
      const j = (i + 1) % width;
      const a = (row - 1) * width;
      const b = row * width;
      indices.push(a + i, b + i, a + j, b + i, b + j, a + j);
    }
  }
  geometry.setAttribute('position', new Float32BufferAttribute(rows.flat(2), 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return addPart(group, geometry, material, name);
}

const glyphs = {
  A: '01110/10001/10001/11111/10001/10001/10001',
  B: '11110/10001/10001/11110/10001/10001/11110',
  C: '01111/10000/10000/10000/10000/10000/01111',
  D: '11110/10001/10001/10001/10001/10001/11110',
  E: '11111/10000/10000/11110/10000/10000/11111',
  F: '11111/10000/10000/11110/10000/10000/10000',
  G: '01111/10000/10000/10111/10001/10001/01111',
  H: '10001/10001/10001/11111/10001/10001/10001',
  I: '111/010/010/010/010/010/111',
  J: '00111/00010/00010/00010/00010/10010/01100',
  L: '10000/10000/10000/10000/10000/10000/11111',
  M: '10001/11011/10101/10101/10001/10001/10001',
  N: '10001/11001/10101/10011/10001/10001/10001',
  O: '01110/10001/10001/10001/10001/10001/01110',
  P: '11110/10001/10001/11110/10000/10000/10000',
  Q: '01110/10001/10001/10001/10101/10010/01101',
  R: '11110/10001/10001/11110/10100/10010/10001',
  S: '01111/10000/10000/01110/00001/00001/11110',
  T: '11111/00100/00100/00100/00100/00100/00100',
  U: '10001/10001/10001/10001/10001/10001/01110',
  W: '10001/10001/10001/10101/10101/11011/10001',
  Y: '10001/10001/01010/00100/00100/00100/00100',
  '0': '01110/10001/10011/10101/11001/10001/01110',
  '7': '11111/00001/00010/00100/01000/01000/01000',
  '1': '010/110/010/010/010/010/111',
  '2': '01110/10001/00001/00110/01000/10000/11111',
  '3': '11110/00001/00001/01110/00001/00001/11110',
  '4': '00010/00110/01010/10010/11111/00010/00010',
  '9': '01110/10001/10001/01111/00001/00001/01110',
};

export function rearBadge(group, material, label, [x, y, z], height, spacing = 2) {
  const letters = [...label].map((letter) => (glyphs[letter] ?? '000').split('/'));
  const pitch = height / 7;
  const width = letters.reduce((sum, glyph) => sum + glyph[0].length + spacing, -spacing);
  let start = x - width * pitch / 2;
  const vertices = [];
  for (const glyph of letters) {
    for (let row = 0; row < glyph.length; row++) {
      for (let column = 0; column < glyph[row].length; column++) {
        if (glyph[row][column] !== '1') continue;
        const left = start + column * pitch;
        const right = left + pitch;
        const top = y + height / 2 - row * pitch;
        const bottom = top - pitch;
        vertices.push(left, bottom, z, right, bottom, z, right, top, z, left, bottom, z, right, top, z, left, top, z);
      }
    }
    start += (glyph[0].length + spacing) * pitch;
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3));
  geometry.computeVertexNormals();
  return addPart(group, geometry, material, label);
}

export function roundOutlet(group, metal, dark, name, [x, y, z], radius, depth, red = null) {
  const lip = addPart(group, new TorusGeometry(radius, radius * 0.17, 6, 20), metal, name, [x, y, z]);
  addPart(group, new CircleGeometry(radius * 0.91, 20), dark, 'Recessed bore', [x, y, z - depth]);
  if (red) {
    addPart(group, new TorusGeometry(radius * 0.76, radius * 0.10, 5, 20), red, 'LED ring', [x, y, z + 0.005]);
    addPart(group, new CircleGeometry(radius * 0.28, 12), red, 'Lamp center', [x, y, z - depth / 2]);
  }
  return lip;
}

export function detailWheel(group, materials, radius, width, side, { spokes, rimRatio, split = false, centerLock = false, blocks = false }) {
  const { tyre, rim, dark, metal, caliper } = materials;
  const sections = [[-0.5, rimRatio], [-0.5, 0.81], [-0.43, 0.94], [-0.30, 0.99], [0, 1], [0.30, 0.99], [0.43, 0.94], [0.5, 0.81], [0.5, rimRatio]];
  const tyreRows = sections.map(([x, r]) => Array.from({ length: 32 }, (_, i) => {
    const angle = i * Math.PI / 16;
    return [x * width, Math.sin(angle) * r * radius, Math.cos(angle) * r * radius];
  }));
  loft(group, tyre, 'Rounded tyre carcass', tyreRows, true);
  const face = side * (width / 2 - 0.012);
  const rimRadius = radius * rimRatio;
  const cylinder = (r, thickness, material, x, name) => {
    const mesh = addPart(group, new CylinderGeometry(r, r, thickness, 24), material, name, [x, 0, 0]);
    mesh.rotation.z = Math.PI / 2;
  };
  cylinder(rimRadius * 0.97, 0.015, dark, face - side * width * 0.36, 'Inner wheel barrel');
  cylinder(rimRadius * 0.76, 0.015, metal, face - side * width * 0.23, 'Brake rotor');
  const rimLip = addPart(group, new TorusGeometry(rimRadius, radius * 0.028, 6, 28), rim, 'Machined rim lip', [face, 0, 0]);
  rimLip.rotation.y = Math.PI / 2;
  partBox(group, caliper, 'Brake caliper', [face - side * width * 0.18, radius * 0.41, radius * 0.18], [0.025, radius * 0.25, radius * 0.33]);
  const point = (x, angle, r) => new Vector3(x, Math.sin(angle) * r, Math.cos(angle) * r);
  for (let i = 0; i < spokes; i++) {
    const angle = 2 * Math.PI * i / spokes;
    for (const branch of split ? [-1, 1] : [0]) {
      const hub = point(face - side * 0.012, angle + branch * 0.045, rimRadius * 0.23);
      const edge = point(face - side * 0.002, angle + branch * 0.13 + 0.08, rimRadius);
      const center = hub.clone().lerp(edge, 0.5);
      const spoke = partBox(group, rim, 'Wheel spoke', center.toArray(), [rimRadius * 0.12, rimRadius * (split ? 0.076 : 0.14), hub.distanceTo(edge)]);
      spoke.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), edge.sub(hub).normalize());
    }
  }
  cylinder(rimRadius * 0.225, 0.025, rim, face - side * 0.005, 'Wheel hub');
  for (let i = 0; i < (centerLock ? 1 : 5); i++) {
    const angle = i * Math.PI * 0.4;
    const lock = addPart(group, new CylinderGeometry(rimRadius * (centerLock ? 0.12 : 0.041), rimRadius * (centerLock ? 0.12 : 0.041), 0.014, 6), metal, 'Wheel fastener',
      [face + side * 0.01, Math.sin(angle) * rimRadius * (centerLock ? 0 : 0.14), Math.cos(angle) * rimRadius * (centerLock ? 0 : 0.14)]);
    lock.rotation.z = Math.PI / 2;
  }
  if (blocks) {
    for (let i = 0; i < 22; i++) {
      const angle = i * Math.PI / 11;
      for (const shoulder of [-1, 1]) {
        const block = partBox(group, tyre, 'Shoulder tread block', [shoulder * width * 0.32, radius * 0.974 * Math.sin(angle), radius * 0.974 * Math.cos(angle)], [width * 0.24, radius * 0.11, radius * 0.043]);
        block.rotation.x = -angle;
      }
    }
  }
}

const ROAD_PROFILES = {
  gt3rs: {
    paint: 0xf1efeb, rim: 0x8e242a, caliper: 0xe6ae23,
    // Stations describe the nose, front wings, doors, wide rear hips and tapered tail.
    body: [
      [-0.5, 0.83, 0.28, 0.57], [-0.475, 0.91, 0.24, 0.64], [-0.4, 0.96, 0.23, 0.74],
      [-0.29, 0.97, 0.22, 0.83], [-0.15, 0.93, 0.22, 0.82], [0, 0.90, 0.21, 0.80],
      [0.14, 0.97, 0.22, 0.82], [0.27, 1, 0.22, 0.87], [0.39, 0.98, 0.23, 0.85],
      [0.465, 0.92, 0.27, 0.78], [0.5, 0.83, 0.31, 0.69],
    ],
    canopy: [[-1.04, 0.72, 0.8], [-0.57, 0.59, 1.18], [-0.17, 0.535, 1.30], [0.4, 0.52, 1.29], [0.86, 0.56, 1.14], [1.41, 0.64, 0.846]],
    wheelWidth: [0.275, 0.309], wheel: { spokes: 5, rimRatio: 0.74, split: true, centerLock: true },
  },
  huayra: {
    paint: 0x9d342a, rim: 0xb1a5a0, caliper: 0xc8442a,
    body: [
      [-0.5, 0.69, 0.21, 0.46], [-0.46, 0.86, 0.20, 0.55], [-0.36, 0.96, 0.19, 0.68],
      [-0.28, 0.97, 0.20, 0.74], [-0.12, 0.88, 0.19, 0.70], [0.02, 0.84, 0.18, 0.66],
      [0.17, 0.94, 0.18, 0.73], [0.30, 1, 0.19, 0.79], [0.41, 0.97, 0.21, 0.78],
      [0.475, 0.89, 0.24, 0.70], [0.5, 0.76, 0.27, 0.60],
    ],
    canopy: [[-1.10, 0.61, 0.71], [-0.62, 0.48, 1.01], [-0.24, 0.43, 1.15], [0.30, 0.42, 1.155], [0.80, 0.46, 1.05], [1.53, 0.60, 0.785]],
    wheelWidth: [0.255, 0.329], wheel: { spokes: 7, rimRatio: 0.73, split: true, centerLock: true },
  },
};

export function buildRoadCar(id, spec, batch) {
  const profile = ROAD_PROFILES[id];
  const root = new Group();
  root.name = spec.name;
  const shell = new Group();
  shell.name = 'Hideable body';
  root.add(shell);
  const paint = detailMaterial(profile.paint, { metalness: 0.43, roughness: 0.31 });
  const carbon = detailMaterial(0x1e2329, { roughness: 0.58 });
  const dark = detailMaterial(0x090b0d, { roughness: 0.85 });
  const metal = detailMaterial(0xc1c9ca, { metalness: 0.72, roughness: 0.25 });
  const glass = detailMaterial(0x1e333b, { metalness: 0.48, roughness: 0.16 });
  const tail = detailMaterial(0xd91a24, { emissive: 0xd00d18, emissiveIntensity: 0.85 });
  const smoked = detailMaterial(0x482229, { roughness: 0.21 });
  const lamp = detailMaterial(0xecf4f4, { emissive: 0xc5d9df, emissiveIntensity: 0.45 });
  const box = (material, name, position, size) => partBox(shell, material, name, position, size);
  const poly = (material, name, points) => surface(shell, material, name, points);
  const halfWidth = spec.width / 2;
  const front = -spec.length / 2;
  const rear = -front;
  const axles = [-spec.wheelbase / 2, spec.wheelbase / 2];
  const arch = spec.wheelRadius + 0.032;
  const stations = profile.body.map(([z, width, sill, crown]) => [z * spec.length, width * halfWidth, sill, crown]);
  const at = (z) => {
    let i = 0;
    while (i < stations.length - 2 && z > stations[i + 1][0]) i++;
    const from = stations[i];
    const to = stations[i + 1];
    const t = (z - from[0]) / (to[0] - from[0]);
    return from.slice(1).map((value, index) => value + (to[index + 1] - value) * t);
  };
  const samples = new Set(stations.map(([z]) => z));
  for (const axle of axles) {
    for (let i = 0; i <= 16; i++) samples.add(axle - arch * Math.cos(i * Math.PI / 16));
    samples.add(axle - arch - 0.008);
    samples.add(axle + arch + 0.008);
  }
  const rings = [...samples].filter((z) => z >= front && z <= rear).sort((a, b) => a - b).map((z) => {
    const [w, sill, crown] = at(z);
    const distance = Math.min(...axles.map((axle) => Math.abs(z - axle)));
    const cut = distance <= arch + 1e-7;
    const low = cut ? spec.wheelRadius + Math.sqrt(Math.max(0, arch ** 2 - distance ** 2)) : sill;
    const corner = Math.max(crown - 0.082, low + 0.035);
    const inner = cut ? spec.track / 2 - 0.19 : w * 0.88;
    const half = [[inner, sill], [inner, low + 0.013], [w * 0.98, low], [w, corner - 0.027], [w * 0.93, corner], [w * 0.72, crown], [w * 0.38, crown + 0.003]];
    return [...half.map(([x, y]) => [-x, y, z]), [0, crown + 0.004, z], ...half.reverse().map(([x, y]) => [x, y, z])];
  });
  loft(shell, paint, 'Continuous sculpted body', rings, true);
  poly(paint, 'Nose', rings[0]);
  poly(paint, 'Tail', rings.at(-1));
  const canopyRows = profile.canopy.map(([z, width, height]) => Array.from({ length: 13 }, (_, i) => {
    const u = i / 6 - 1;
    const bow = 1 - u * u;
    return [u * width, height - 0.025 * u * u, z + 0.07 * z * bow];
  }));
  loft(shell, glass, 'Curved windscreen and fastback glazing', [canopyRows[0], canopyRows[1], canopyRows[2]]);
  loft(shell, paint, 'Crowned roof', [canopyRows[2], canopyRows[3]]);
  loft(shell, glass, 'Curved rear glazing', [canopyRows[3], canopyRows[4], canopyRows[5]]);
  for (const side of [-1, 1]) {
    const edge = canopyRows.map((row) => row[side < 0 ? 0 : 12]);
    const lower = edge.map(([x, y, z], i) => [side * Math.max(Math.abs(x), 0.63 + (1 - Math.abs(z)) * 0.034), i === 0 || i === 5 ? y - 0.047 : at(z)[2] - 0.018, z]);
    loft(shell, glass, 'Side window', [lower, edge]);
    if (id === 'gt3rs') {
      const band = canopyRows.slice(3).map((row) => row[side < 0 ? 1 : 11].map((v,i) => i===1 ? v+0.008 : v));
      loft(shell, paint, 'Rear window surround', [band,edge.slice(3),lower.slice(3)]);
    }
    const pillar = (from, to, thickness, name) => {
      const a = new Vector3(...from);
      const b = new Vector3(...to);
      const mesh = box(carbon, name, a.clone().lerp(b, 0.5).toArray(), [thickness, thickness, a.distanceTo(b)]);
      mesh.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), b.sub(a).normalize());
    };
    pillar(edge[2], lower[2], 0.027, 'Glazing pillar');
    pillar(edge[4], lower[4], 0.031, 'Quarter-window pillar');
    const mirrorY = id === 'huayra' ? 0.96 : 0.92;
    const mirrorZ = id === 'huayra' ? -0.88 : -0.69;
    pillar([side * 0.62, 0.76, mirrorZ + 0.12], [side * 0.85, mirrorY, mirrorZ], 0.022, 'Mirror stalk');
    const mirror = box(paint, 'Mirror cap', [side * 0.86, mirrorY, mirrorZ], [0.15, 0.058, 0.12]);
    mirror.rotation.y = -side * 0.24;
    box(carbon, 'Sill aero blade', [side * halfWidth * 0.89, 0.225, 0], [0.13, 0.055, spec.wheelbase - 0.74]);
    box(carbon, 'Flush door handle', [side * (at(0.44)[0] + 0.002), at(0.44)[2] - 0.137, 0.44], [0.011, 0.023, 0.132]);
  }
  const wheels = axles.flatMap((z, axle) => [-1, 1].map((side) => {
    const wheel = new Group();
    wheel.name = ['Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR'][axle * 2 + (side === 1 ? 1 : 0)];
    wheel.position.set(side * spec.track / 2, spec.wheelRadius, z);
    wheel.rotation.order = 'YXZ';
    root.add(wheel);
    return wheel;
  }));
  const wheelMaterials = {
    tyre: detailMaterial(0x17181a, { metalness: 0, roughness: 0.96 }),
    rim: detailMaterial(profile.rim, { metalness: 0.64, roughness: 0.34 }),
    caliper: detailMaterial(profile.caliper), dark, metal,
  };
  for (const [index, wheel] of wheels.entries()) {
    detailWheel(wheel, wheelMaterials, spec.wheelRadius, profile.wheelWidth[Math.floor(index / 2)], index % 2 === 0 ? -1 : 1, profile.wheel);
  }
  const z = rear + 0.012;
  box(carbon, 'Rear diffuser', [0, 0.273, rear - 0.08], [halfWidth * 1.65, 0.13, 0.16]);
  for (const x of [-0.62, -0.38, 0.38, 0.62]) box(carbon, 'Diffuser strake', [x, 0.235, rear - 0.09], [0.025, 0.14, 0.24]);
  box(carbon, 'Front splitter', [0, 0.205, front + 0.12], [halfWidth * 1.72, 0.06, 0.25]);
  if (id === 'gt3rs') {
    // The engine cover follows the rear deck and drops toward the light bar.
    const deck = (x, dz, lift = 0) => [x, at(rear+dz)[2]+0.013+lift, rear+dz];
    poly(carbon, 'Engine cover recess', [deck(-0.5,-0.735),deck(0.5,-0.735),deck(0.505,-0.28,0.014),deck(-0.505,-0.28,0.014)]);
    for (let i=-10; i<=10; i++) {
      const x=i*0.0455;
      poly(dark, 'Vertical engine vent', [deck(x,-0.72,0.016),deck(x+0.023,-0.72,0.016),deck(x+0.023,-0.303,0.034),deck(x,-0.303,0.034)]);
    }
    for (const side of [-1,1]) {
      box(tail,'Center brake lamp',[side*0.018,0.859,rear-0.496],[0.015,0.025,0.296]).rotation.x=0.21;
      box(carbon,'Rear vent lip',[side*0.396,0.757,rear-0.151],[0.725,0.04,0.156]).rotation.z=-side*0.04;
    }
    const wing = [[-0.90, 1.365, rear - 0.61], [0.90, 1.365, rear - 0.61], [0.90, 1.43, rear - 0.17], [-0.90, 1.43, rear - 0.17]];
    poly(carbon, 'High swan-neck main wing plane', wing);
    box(carbon, 'Trailing edge', [0,1.50,rear-0.111],[1.765,0.023,0.038]);
    poly(carbon, 'Separate adjustable wing flap', [[-0.88, 1.466, rear - 0.29], [0.88, 1.466, rear - 0.29], [0.88, 1.51, rear - 0.11], [-0.88, 1.51, rear - 0.11]]);
    for (const side of [-1, 1]) {
      const tip = side * 0.90;
      poly(carbon, 'Wing endplate', [[tip, 1.34, rear - 0.62], [tip, 1.41, rear - 0.15], [tip, 1.49, rear - 0.094], [tip, 1.48, rear - 0.50]]);
      const mountProfile = [[0.787, -0.65], [0.82, -0.75], [1.39, -0.71], [1.47, -0.60], [1.49, -0.48], [1.445, -0.42], [1.36, -0.51], [1.355, -0.59]];
      const mount = [-0.024, 0.024].map((offset) =>
        mountProfile.map(([y, dz]) => [side * 0.39 + offset, y, rear + dz]),
      );
      loft(shell, carbon, 'Swan-neck wing mount', mount, true);
      for (const face of mount) {
        poly(carbon, 'Wing mount side', face.slice(0, 3).concat(face.slice(6)));
        poly(carbon, 'Wing mount elbow', face.slice(2));
      }
      for (let i = 0; i < 5; i++) {
        const fz = front + 0.9 + i * 0.072;
        box(carbon, 'Fender pressure vent', [side * 0.70, at(fz)[2] + 0.005, fz], [0.21, 0.016, 0.039]).rotation.z = -side * 0.24;
      }
      const head = addPart(shell, new CircleGeometry(1, 20), dark, 'Oval headlight housing', [side * 0.637, 0.717, front + 0.27]);
      head.scale.set(0.139, 0.18, 1);
      head.rotation.x = 0.78;
      const optic = addPart(shell, new TorusGeometry(1, 0.095, 6, 24), lamp, 'Oval headlight reflector', [side * 0.637, 0.727, front + 0.264]);
      optic.scale.set(0.104, 0.141, 0.13);
      optic.rotation.x = 0.78;
      for (const dx of [-0.048, 0.048]) {
        for (const dy of [-0.071, 0.039]) box(lamp, 'Four point headlight', [side * 0.637 + dx, 0.733 + dy, front + 0.244 - dy], [0.02, 0.019, 0.018]);
      }
      box(dark, 'Front brake intake', [side * 0.59, 0.37, front + 0.041], [0.35, 0.17, 0.074]);
      for (let i = 0; i < 3; i++) box(carbon, 'Front intake grille rib', [side * 0.59, 0.319 + i * 0.048, front], [0.32, 0.012, 0.02]);
      roundOutlet(shell, metal, dark, 'Central GT exhaust', [side * 0.123, 0.274, z + 0.02], 0.055, 0.014);
      poly(smoked, 'Wraparound tail light', [[side * 0.52, 0.622, z], [side * 0.76, 0.611, z], [side * 0.87, 0.625, rear - 0.15], [side * 0.85, 0.665, rear - 0.15], [side * 0.52, 0.655, z]]);
      poly(tail, 'Outer tail light blade', [[side * 0.48, 0.639, z + 0.003], [side * 0.76, 0.630, z + 0.003], [side * 0.864, 0.65, rear - 0.14], [side * 0.77, 0.649, z], [side * 0.48, 0.652, z + 0.003]]);
    }
    box(smoked, 'Full-width rear lens', [0, 0.642, z], [1.48, 0.039, 0.019]);
    box(tail, 'Red rear light strip', [0, 0.65, z + 0.013], [1.52, 0.013, 0.011]);
    box(carbon, 'Lower bumper panel', [0, 0.43, z + 0.002], [1.28, 0.20, 0.022]);
    for (let i = 0; i < 5; i++) box(dark, 'Rear cooling grille', [0, 0.38 + i * 0.028, z + 0.015], [1.19, 0.013, 0.014]);
    rearBadge(shell, metal, 'PORSCHE', [0, 0.57, z + 0.013], 0.055, 4);
    rearBadge(shell, metal, 'GT3 RS', [0, 0.493, z + 0.027], 0.036, 2);
  } else {
    box(dark, 'Rear mesh and exhaust backing', [0, 0.468, z], [1.30, 0.34, 0.028]);
    for (let i = 0; i < 7; i++) box(carbon, 'Rear grille slat', [0, 0.34 + i * 0.04, z + 0.017], [1.25, 0.012, 0.012]);
    for (const side of [-1, 1]) {
      const x = side * 0.73;
      roundOutlet(shell, smoked, dark, 'Upper round tail lamp', [x, 0.632, z + 0.025], 0.055, 0.009, tail);
      for (const dx of [-0.069, 0.062]) roundOutlet(shell, smoked, dark, 'Lower round tail lamp', [x + dx, 0.534, z + 0.024], 0.044, 0.009, tail);
      for (const y of [0.503, 0.613]) roundOutlet(shell, metal, dark, 'Quad center exhaust', [side * 0.056, y, z + 0.038], 0.043, 0.017);
      poly(carbon, 'Rear active aero flap', [[side * 0.32, 0.73, rear - 0.34], [side * 0.85, 0.758, rear - 0.34], [side * 0.77, 0.642, z], [side * 0.26, 0.64, z]]);
      poly(carbon, 'Side intercooler intake', [[side * 0.879, 0.37, 0.16], [side * 0.911, 0.56, 0.39], [side * 0.955, 0.65, 0.78], [side * 0.954, 0.36, 0.76]]);
      const head = [[side * 0.44, 0.548, front + 0.13], [side * 0.72, 0.586, front + 0.15], [side * 0.80, 0.704, front + 0.52], [side * 0.58, 0.66, front + 0.49]];
      poly(dark, 'Swept black headlamp pod', head);
      for (let i = 0; i < 3; i++) {
        const optic = addPart(shell, new CircleGeometry(0.029, 14), lamp, 'Round projector lens', [side * (0.54 + i * 0.093), 0.584 + i * 0.037, front + 0.235 + i * 0.077]);
        optic.rotation.x = 0.88;
      }
    }
    poly(dark, 'Central mouth intake', [[-0.62, 0.31, front - 0.006], [0.62, 0.31, front - 0.006], [0.54, 0.441, front - 0.006], [-0.54, 0.441, front - 0.006]]);
    box(carbon, 'Carbon exhaust cradle', [0, 0.555, z + 0.018], [0.24, 0.24, 0.013]);
    rearBadge(shell, metal, 'PAGANI', [0, 0.401, z + 0.024], 0.045, 3);
    rearBadge(shell, metal, 'HUAYRA', [0, 0.349, z + 0.024], 0.031, 2);
  }
  for (const group of [shell, ...wheels]) batch(group);
  return { root, shell, wheels };
}
