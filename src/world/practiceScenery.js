import {
  BoxGeometry, CylinderGeometry, DodecahedronGeometry, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, PlaneGeometry,
} from 'three/webgpu';
import { groundRandom } from './ground.js';
import { TEST_WALLS } from '../vehicle.js';

export const PAD_OFFSET = 58;
export const PAD_Z = -54;
export const PAD_RADIUS = 24;
export const PIT_Z = -90;
const PADS = [-PAD_OFFSET, PAD_OFFSET];

export function addPracticeScenery(scene, summer, addProps, drawTexture) {
  const box = new BoxGeometry();
  const batches = new Map();
  const put = (color, x, y, z, sx, sy, sz, angle = 0) => {
    if (!batches.has(color)) batches.set(color, []);
    batches.get(color).push([x, y, z, sx, sy, sz, angle]);
  };

  const white = summer ? 0xc7c8ba : 0xa4b6be;
  const yellow = 0xbd963e;
  const steel = 0x4b5357;
  const siding = summer ? 0x776f60 : 0x777975;
  const roof = 0x374046;
  const glass = 0x33494f;
  const dark = 0x30383a;
  const concrete = 0x85837a;

  // Keep the 400 m sprint on the existing centreline, with the skidpads on either side.
  for (const x of [-8, 8]) put(white, x, 0.011, -197, 0.13, 0.005, 422);
  for (let z = -14; z > -397; z -= 10) put(white, 0, 0.011, z, 0.1, 0.005, 3.8);
  for (const z of [-4, -100, -200, -300]) put(white, 0, 0.013, z, 16, 0.006, z === -4 ? 0.32 : 0.15);
  for (let index = 0; index < 32; index++) {
    const x = -7.75 + index * 0.5;
    put(index % 2 ? dark : white, x, 0.013, -399.75, 0.5, 0.006, 0.5);
    put(index % 2 ? white : dark, x, 0.013, -400.25, 0.5, 0.006, 0.5);
  }
  for (const center of PADS) {
    for (let index = 0; index < 72; index++) {
      const angle = index / 72 * Math.PI * 2;
      const x = center + Math.cos(angle) * PAD_RADIUS;
      const z = PAD_Z + Math.sin(angle) * PAD_RADIUS;
      put(white, x, 0.012, z, 1.35, 0.005, 0.11, -angle - Math.PI / 2);
    }
  }
  const pit = (color, x, y, z, sx, sy, sz) => put(color, -x, y, z, sx, sy, sz);
  for (const x of [19, 24, 29, 34, 39, 44]) pit(yellow, x, 0.016, PIT_Z + 10, 0.11, 0.006, 6);
  pit(yellow, 31.5, 0.016, PIT_Z + 13, 25, 0.006, 0.11);
  pit(concrete, 33, 0.007, PIT_Z + 4, 30, 0.012, 15);
  for (const x of [20, 26, 32, 38, 44]) pit(steel, x, 0.017, PIT_Z + 7, 0.06, 0.007, 4.5);

  // The service shed stands between the sprint and the left skidpad behind the painted pit bays.
  pit(concrete, 32, 0.2, PIT_Z - 5, 25.4, 0.4, 9.3);
  pit(siding, 32, 2.05, PIT_Z - 5, 25, 3.7, 9);
  pit(roof, 32, 4.2, PIT_Z - 5.05, 26.1, 0.4, 9.95);
  pit(steel, 32, 3.48, PIT_Z - 0.32, 25.5, 0.36, 0.5);
  pit(roof, 32, 3.64, PIT_Z + 0.43, 25.5, 0.22, 1.94);
  for (const x of [19.6, 25.6, 31.6, 37.6, 44.4]) pit(steel, x, 1.8, PIT_Z + 1.15, 0.16, 3.58, 0.17);
  for (const x of [22.6, 28.6, 34.6]) {
    pit(steel, x, 1.65, PIT_Z - 0.46, 4.8, 2.72, 0.18);
    for (let y = 0.5; y < 2.94; y += 0.18) pit(y < 2.15 ? 0x657176 : glass, x, y, PIT_Z - 0.35, 4.55, 0.025, 0.075);
    pit(glass, x, 2.26, PIT_Z - 0.33, 4.44, 0.36, 0.055);
    for (let gap = -1.7; gap < 2; gap += 1.14) pit(steel, x + gap, 2.26, PIT_Z - 0.3, 0.055, 0.37, 0.05);
    pit(white, x, 3.15, PIT_Z - 0.2, 0.8, 0.065, 0.12);
  }
  pit(dark, 39.25, 1.28, PIT_Z - 0.43, 1.25, 2.17, 0.13);
  pit(glass, 42.05, 2.05, PIT_Z - 0.43, 3.06, 1.23, 0.13);
  pit(steel, 42.05, 2.05, PIT_Z - 0.34, 0.064, 1.25, 0.05);
  pit(steel, 42.05, 1.44, PIT_Z - 0.34, 3.1, 0.064, 0.15);
  for (let z = PIT_Z - 9.3; z < PIT_Z - 0.4; z += 0.28) {
    pit(0x69675c, 19.48, 2.1, z, 0.075, 3.55, 0.025);
    pit(0x69675c, 44.53, 2.1, z, 0.075, 3.55, 0.025);
  }
  if (!summer) {
    pit(0xd2dee5, 32, 4.45, PIT_Z - 5.3, 25.9, 0.12, 9.55);
    pit(0xc5d5de, 32, 3.79, PIT_Z + 0.42, 25.1, 0.085, 1.7);
  }

  // Low trackside signs remain outside the driving corridors.
  const signs = [
    { x: 10.4, z: -20, y: 1.7, width: 3.8, title: 'SPRINT', label: '400 m', angle: 0 },
    { x: -12, z: -23, y: 1.7, width: 4, title: 'FAHRDYNAMIK', label: 'SKIDPAD', angle: 0.12 },
    { x: -13, z: -65, y: 1.7, width: 3.6, title: '← SERVICE', label: 'BOXENGASSE', angle: 0.15 },
    { x: -32, z: PIT_Z + 1.42, y: 3.82, width: 8.2, height: 0.42, title: 'ALPINES TESTZENTRUM', label: '', angle: 0 },
    { x: 10.4, z: -400, y: 1.7, width: 3.55, title: 'ZIEL', label: '400 m', angle: 0 },
  ];
  addPracticeMarks(scene, summer, drawTexture);
  const signTexture = drawTexture(512, 512, (context) => {
    for (const [index, { title, label }] of signs.entries()) {
      const y = index * 96;
      context.fillStyle = '#26353b';
      context.fillRect(0, y, 512, 94);
      context.fillStyle = '#dca645';
      context.fillRect(0, y, 11, 94);
      context.fillStyle = '#ebece6';
      context.textAlign = 'center';
      context.font = 'bold 47px sans-serif';
      context.fillText(title, 261, y + (label ? 51 : 63), 472);
      if (label) {
        context.font = 'bold 23px sans-serif';
        context.fillText(label, 261, y + 79);
      }
    }
  });
  const signGeometry = new PlaneGeometry();
  const signMaterial = new MeshBasicMaterial({ map: signTexture });
  for (const [index, { x, z, y, width, height = width / 5.5, angle }] of signs.entries()) {
    const geometry = signGeometry.clone();
    const uv = geometry.attributes.uv;
    for (let vertex = 0; vertex < uv.count; vertex++) {
      const row = (index * 96 + 2 + (1 - uv.getY(vertex)) * 90) / 512;
      uv.setY(vertex, 1 - row);
    }
    const sign = new Mesh(geometry, signMaterial);
    sign.scale.set(width, height, 1);
    sign.position.set(x, y, z);
    sign.rotation.y = angle;
    scene.add(sign);
    if (index === 3) continue;
    for (const side of [-1, 1]) put(steel, x + side * width * 0.36, 0.86, z - 0.08, 0.075, 1.72, 0.075);
  }
  signGeometry.dispose();

  for (const [x, z, sx, sz] of TEST_WALLS) put(concrete, x, 0.19, z, sx * 2, 0.38, sz * 2);
  for (const x of [-140.08, 140.08]) {
    put(steel, x, 0.63, -247.5, 0.13, 0.27, 665);
    for (let z = -577; z < 85; z += 6) put(steel, x, 0.42, z, 0.17, 0.84, 0.13);
  }
  for (const z of [-580.07, 85.07]) {
    put(steel, 0, 0.63, z, 280, 0.27, 0.12);
    for (let x = -138; x < 140; x += 6) put(steel, x, 0.42, z, 0.14, 0.84, 0.16);
  }
  for (const [x, z] of [[16, -27], [48, -50], [-17, -83], [-12, -47], [11, -360]]) {
    put(steel, x, 3.7, z, 0.15, 7.4, 0.15);
    put(steel, x, 7.35, z + 0.48, 0.13, 0.12, 1.1);
    put(white, x, 7.29, z + 0.88, 0.3, 0.09, 0.45);
  }
  for (const [color, transforms] of batches) addProps(scene, box, color, transforms, false);

  const cones = [];
  for (const x of [-8.75, 8.75]) {
    for (const z of [-8, -13, -27, -43, -61, -100, -200, -300, -398, -402]) cones.push([x, z]);
  }
  for (const x of PADS) {
    for (let index = 0; index < 20; index++) {
      const angle = index * Math.PI / 10;
      cones.push([x + Math.sin(angle) * (PAD_RADIUS + 0.65), PAD_Z + Math.cos(angle) * (PAD_RADIUS + 0.65)]);
    }
  }
  addProps(scene, box, 0x2c3030, cones.map(([x, z]) => [x, 0.028, z, 0.42, 0.056, 0.42]), false);
  addProps(scene, new CylinderGeometry(0.033, 0.17, 0.52, 10), 0xe36b26,
    cones.map(([x, z]) => [x, 0.31, z]), false);
  addProps(scene, new CylinderGeometry(0.062, 0.086, 0.08, 10), 0xe3e0d4,
    cones.map(([x, z]) => [x, 0.42, z]), false);

  const random = groundRandom(2471);
  const stones = [];
  const banks = [];
  for (let index = 0; index < 140; index++) {
    const side = index % 2 ? 1 : -1;
    const x = side * (142 + random() * 3);
    const z = 84 - random() * 662;
    const width = 0.45 + random() * 2.3;
    stones.push([x, 0.04, z, width, 0.16 + random() * 0.56, width * 0.64, random() * Math.PI]);
    if (!summer) banks.push([x - side * random() * 1.4, 0.03, z + 2, width * 0.8, 0.18 + random() * 0.35, width * 1.7]);
  }
  if (!summer) {
    for (let index = 0; index < 24; index++) {
      banks.push([-19 - random() * 26, 0, PIT_Z - 10 - random() * 2, 0.6 + random() * 1.4, 0.11 + random() * 0.2, 0.35 + random() * 0.5]);
    }
  }
  const ballast = new DodecahedronGeometry(1, 0);
  addProps(scene, ballast, summer ? 0x67695e : 0x748089, stones, false);
  if (banks.length) addProps(scene, ballast, new MeshStandardMaterial({ color: 0xc9d9e4, roughness: 0.92 }), banks, false);
}

function addPracticeMarks(scene, summer, drawTexture) {
  const width = 176;
  const length = 123;
  const centerZ = -51;
  const map = drawTexture(1536, 1024, (context) => {
    context.translate(768, 512);
    context.scale(1536 / width, 1024 / length);
    const random = groundRandom(6161);
    for (const x of PADS) {
      for (let index = 0; index < 43; index++) {
        const start = random() * Math.PI * 2;
        const radius = PAD_RADIUS - 3.5 - random() * 7;
        context.beginPath();
        context.arc(x + (random() - 0.5) * 2, PAD_Z - centerZ, radius, start, start + 0.12 + random() * 1.6);
        context.lineWidth = 0.07 + random() * 0.19;
        context.strokeStyle = summer ? 'rgba(30,29,27,0.18)' : 'rgba(81,103,117,0.16)';
        context.stroke();
      }
    }
    for (const x of [-0.87, 0.87]) {
      for (let index = 0; index < 8; index++) {
        const wander = (random() - 0.5) * 1.3;
        const start = 49 - random() * 9;
        context.beginPath();
        context.moveTo(x + wander, start);
        context.bezierCurveTo(x + wander * 3, start - 8, x + wander * 2, start - 16, x, start - 22 - random() * 26);
        context.lineWidth = 0.07 + random() * 0.15;
        context.stroke();
      }
    }
  });
  const marks = new Mesh(new PlaneGeometry(width, length), new MeshBasicMaterial({
    map, transparent: true, depthWrite: false,
  }));
  marks.rotation.x = -Math.PI / 2;
  marks.position.set(0, 0.005, centerZ);
  scene.add(marks);
}
