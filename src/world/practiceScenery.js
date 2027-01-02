import {
  BoxGeometry, BufferGeometry, Color, CylinderGeometry, Float32BufferAttribute,
  IcosahedronGeometry, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, PlaneGeometry,
} from 'three/webgpu';
import { groundRandom } from './ground.js';
import { TEST_WALLS } from '../vehicle.js';

export const PAD_OFFSET = 58;
export const PAD_Z = -54;
export const PAD_RADIUS = 24;
export const PIT_Z = -90;
const PADS = [-PAD_OFFSET, PAD_OFFSET];
const FLAGS = [-13.5, -32, -383, -405].flatMap(z => [-1, 1].map(side => ({x: 11 * side, z, side})));

export function addPracticeScenery(scene, summer, addProps, drawTexture) {
  const box = new BoxGeometry();
  const paint = [];
  const structures = [];
  const put = (color, x, y, z, sx, sy, sz, angle = 0) => {
    // The top of a painted line is all that is visible from the car.
    if (y < 0.02 && sy < 0.02) paint.push([x, y + sy / 2, z, sx, 1, sz, angle, color]);
    else structures.push([x, y, z, sx, sy, sz, angle, color]);
  };

  const white = summer ? 0xc7c8ba : 0xa4b6be;
  const yellow = 0xbd963e;
  const steel = 0x4b5357;
  const siding = summer ? 0x776f60 : 0x777975;
  const roof = 0x374046;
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
  // Start boxes, distance reference lines and kerb paint.
  const red = 0xb23331;
  for (const side of [-1, 1]) {
    for (const x of [1.7, 5.7]) put(white, side * x, 0.013, -1, 0.12, 0.006, 5.8);
    for (const z of [-3.9, 1.9]) put(white, side * 3.7, 0.013, z, 4.1, 0.006, 0.13);
    for (let i = 0; i < 24; i++) {
      for (const start of [0, 370]) put(i % 2 ? red : white, side * 8.47, 0.013, -start - i * 1.5, 0.72, 0.006, 1.5);
    }
    for (const z of [-100, -200, -300]) {
      for (let i = 1; i <= -z / 100; i++) put(yellow, side * 7, 0.013, z + i * 0.55, 1.65, 0.006, 0.23);
    }
  }
  const pit = (color, x, y, z, sx, sy, sz) => put(color, -x, y, z, sx, sy, sz);
  for (const x of [19, 24, 29, 34, 39, 44]) pit(yellow, x, 0.016, PIT_Z + 10, 0.11, 0.006, 6);
  pit(yellow, 31.5, 0.016, PIT_Z + 13, 25, 0.006, 0.11);
  pit(concrete, 33, 0.007, PIT_Z + 4, 30, 0.012, 15);
  for (const x of [20, 26, 32, 38, 44]) pit(steel, x, 0.017, PIT_Z + 7, 0.06, 0.007, 4.5);

  // The service shed stands between the sprint and the left skidpad behind the painted pit bays.
  pit(concrete, 32, 0.2, PIT_Z - 5, 25.4, 0.4, 9.3);
  pit(siding, 32, 2.15, PIT_Z - 5, 25, 3.8, 9);
  pit(roof, 32, 4.2, PIT_Z - 5.05, 26.1, 0.4, 9.95);
  pit(steel, 32, 3.48, PIT_Z - 0.32, 25.5, 0.36, 0.5);
  pit(roof, 32, 3.64, PIT_Z + 0.43, 25.5, 0.22, 1.94);
  for (const x of [19.6, 25.6, 31.6, 37.6, 44.4]) pit(steel, x, 1.8, PIT_Z + 1.15, 0.16, 3.58, 0.17);
  for (const x of [22.6, 28.6, 34.6]) {
    pit(steel, x, 1.65, PIT_Z - 0.46, 4.8, 2.72, 0.18);
    pit(white, x, 3.15, PIT_Z - 0.2, 0.8, 0.065, 0.12);
  }
  pit(dark, 41.1, 1.65, PIT_Z - 0.46, 5.5, 2.72, 0.18);
  for (const x of [19.42, 44.58]) {
    for (const z of [PIT_Z - 1, PIT_Z - 9]) pit(steel, x, 2.12, z, 0.14, 3.72, 0.13);
  }
  if (!summer) {
    pit(0xd2dee5, 32, 4.45, PIT_Z - 5.3, 25.9, 0.12, 9.55);
    pit(0xc5d5de, 32, 3.79, PIT_Z + 0.42, 25.1, 0.085, 1.7);
  }

  // A banner across the acceleration lane, with concrete feet off the asphalt.
  const gateZ = -16;
  put(roof, 0, 5.53, gateZ, 18.94, 1.93, 0.55);
  put(steel, 0, 6.52, gateZ, 19.1, 0.08, 0.69);
  for (const side of [-1, 1]) {
    const x = side * 9.22;
    put(concrete, x, 0.29, gateZ, 1.12, 0.58, 1.3);
    for (const offset of [-0.36, 0.36]) put(steel, x, 2.53, gateZ + offset, 0.2, 4.1, 0.2);
    for (let i = 0; i < 4; i++) put(steel, x, 1.05 + i, gateZ, 0.16, 0.1, 0.73);
    put(red, x, 1.51, gateZ + 0.5, 0.55, 1.87, 0.11);
    for (let y = 1; y < 2.4; y += 0.5) put(white, x, y, gateZ + 0.56, 0.55, 0.18, 0.02);
  }

  // Feather flags use the same box instances for their ballast and mast.
  for (const { x, z } of FLAGS) {
    put(dark, x, .086, z, .78, .17, .78);
    put(steel, x, 2.13, z, .061, 4.26, .061);
  }

  // Low trackside signs remain outside the driving corridors.
  const signs = [
    { x: 10.4, z: -20, y: 1.7, width: 3.8, title: 'SPRINT', label: '400 m', angle: 0 },
    { x: -12, z: -23, y: 1.7, width: 4, title: 'FAHRDYNAMIK', label: 'SKIDPAD', angle: 0.12 },
    { x: -13, z: -65, y: 1.7, width: 3.6, title: '← SERVICE', label: 'BOXENGASSE', angle: 0.15 },
    { x: -32, z: PIT_Z + 1.42, y: 3.82, width: 8.2, height: 0.42, title: 'ALPINES TESTZENTRUM', label: '', angle: 0 },
    { x: 10.4, z: -400, y: 1.7, width: 3.55, title: 'ZIEL', label: '400 m', angle: 0 },
  ];
  addPracticeMarks(scene, summer, drawTexture, gateZ);
  addPanels(scene, drawTexture, signs, gateZ);
  for (const { x, z, width, angle, label } of signs) {
    if (!label) continue;
    for (const side of [-1, 1]) {
      const shift = side * width * 0.36;
      put(steel, x + shift * Math.cos(angle), 0.86, z - 0.08 - shift * Math.sin(angle), 0.075, 1.72, 0.075);
    }
  }

  for (const [x, z, sx, sz] of TEST_WALLS) put(concrete, x, 0.19, z, sx * 2, 0.38, sz * 2);
  for (const x of [-140.08, 140.08]) {
    put(steel, x, 0.63, -247.5, 0.13, 0.27, 665);
    for (let z = -577; z < 85; z += 7) put(steel, x, 0.42, z, 0.17, 0.84, 0.13);
  }
  for (const z of [-580.07, 85.07]) {
    put(steel, 0, 0.63, z, 280, 0.27, 0.12);
    for (let x = -138; x < 140; x += 7) put(steel, x, 0.42, z, 0.14, 0.84, 0.16);
  }
  for (const [x, z] of [[16, -27], [48, -50], [-17, -83], [-12, -47], [11, -360]]) {
    put(steel, x, 3.7, z, 0.15, 7.4, 0.15);
    put(steel, x, 7.35, z + 0.48, 0.13, 0.12, 1.1);
    put(white, x, 7.29, z + 0.88, 0.3, 0.09, 0.45);
  }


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
  for (const [x, z] of cones) put(0x2c3030, x, 0.028, z, 0.42, 0.056, 0.42);
  // One instance buffer per shape, independent of the number of paint colours.
  const color = new Color();
  const material = new MeshStandardMaterial();
  const batch = (geometry, items, tint) => {
    const mesh = addProps(scene, geometry, material, items, false);
    items.forEach((item, i) => mesh.setColorAt(i, color.setHex(tint ?? item[7])));
  };
  batch(box, structures);
  batch(new PlaneGeometry().rotateX(-Math.PI / 2), paint);
  batch(new CylinderGeometry(0.033, 0.17, 0.52, 7, 1, true), cones.map(([x, z]) => [x, 0.31, z]), 0xe36b26);
  batch(new CylinderGeometry(0.064, 0.086, 0.08, 7, 1, true), cones.map(([x, z]) => [x, 0.42, z]), 0xe3e0d4);

  const random = groundRandom(2471);
  const stones = [];
  for (let index = 0; index < 140; index++) {
    const side = index % 2 ? 1 : -1;
    const x = side * (142 + random() * 3);
    const z = 84 - random() * 662;
    const width = 0.45 + random() * 2.3;
    stones.push([x, 0.04, z, width, 0.16 + random() * 0.56, width * 0.64, random() * Math.PI, summer ? 0x67695e : 0x748089]);
    if (!summer) stones.push([x - side * random() * 1.4, 0.03, z + 2, width * 0.8, 0.18 + random() * 0.35, width * 1.7, 0, 0xc9d9e4]);
  }
  if (!summer) {
    for (let index = 0; index < 24; index++) {
      stones.push([-19 - random() * 26, 0, PIT_Z - 10 - random() * 2, 0.6 + random() * 1.4, 0.11 + random() * 0.2, 0.35 + random() * 0.5, 0, 0xc9d9e4]);
    }
  }
  batch(new IcosahedronGeometry(1, 0), stones);
}

function addPracticeMarks(scene, summer, drawTexture, gateZ) {
  const width = 176;
  const length = 123;
  const centerZ = -51;
  const map = drawTexture(1280, 896, (context) => {
    context.translate(640, 448);
    context.scale(1280 / width, 896 / length);
    // Project static shadows along the same light direction as the car.
    context.fillStyle = 'rgba(17, 32, 55, 0.3)';
    context.save();
    context.transform(1, 0, 2, 1, 0, gateZ - centerZ);
    context.fillRect(-9.47, 3.04, 18.94, 1.29);
    for (const x of [-9.22, 9.22]) context.fillRect(x - 0.2, 0, 0.4, 3.04);
    context.restore();
    context.textAlign = 'center';
    context.font = 'bold 3px sans-serif';
    for (const side of [-1, 1]) {
      context.fillStyle = summer ? '#d7d5bfba' : '#607991a6';
      context.fillText(side < 0 ? '01' : '02', side * 3.7, -centerZ);
      for (let i = 0; i < 10; i++) {
        const z = -centerZ - 3 - i * 1.18;
        context.beginPath();
        context.moveTo(side * 5.8, z);
        context.lineTo(side * 7.95, z - 0.75);
        context.lineTo(side * 7.95, z - 0.39);
        context.lineTo(side * 5.8, z + 0.36);
        context.fill();
      }
    }
    // Printed pad IDs, dashed inner targets and launch arrows use the same decal.
    for (const side of [-1, 1]) {
      const x = side * PAD_OFFSET;
      const z = PAD_Z - centerZ;
      context.font = 'bold 8px sans-serif';
      context.fillText(side < 0 ? '03' : '04', x, z + 2.8);
      context.strokeStyle = summer ? '#e6d6a58c' : '#60799187';
      context.lineWidth = .25;
      for (let k = 0; k < 12; k++) {
        const a = k * Math.PI / 6;
        context.beginPath();
        context.arc(x, z, 9, a, a + .32);
        context.stroke();
      }
      const lane = side * 3.7;
      for (const start of [-12, -29]) {
        const y = start - centerZ;
        context.fillRect(lane - .16, y + 1, .32, 2.7);
        context.beginPath();
        context.moveTo(lane, y);
        context.lineTo(lane + 1.1, y + 1.8);
        context.lineTo(lane, y + 1.25);
        context.lineTo(lane - 1.1, y + 1.8);
        context.fill();
      }
    }
    context.fillStyle = 'rgba(17, 32, 55, 0.26)';
    for (const {x, z, side} of FLAGS) {
      if (z < centerZ - length / 2) continue;
      context.save();
      context.transform(1, 0, 2, 1, x, z - centerZ);
      context.fillRect(-.06, 0, .12, 2.12);
      context.fillRect(0, .54, side * 1.16, 1.59);
      context.restore();
    }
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

// Static details share one opaque atlas and a single indexed draw, including the garage.
function addPanels(scene, drawTexture, signs, gateZ) {
  const positions = [], uvs = [], indices = [];
  function panel(x, y, z, width, height, angle, left, top, w, h) {
    const first = positions.length / 3;
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      const a = (u - 0.5) * width;
      positions.push(x + a * Math.cos(angle), y + (v - 0.5) * height, z - a * Math.sin(angle));
      uvs.push((left + 2 + u * (w - 4)) / 1024, 1 - (top + 2 + (1 - v) * (h - 4)) / 512);
    }
    indices.push(first, first+1, first+2, first, first+2, first+3);
  }
  const map = drawTexture(1024, 512, (ctx) => {
    const rect = (color, ...args) => {
      ctx.fillStyle = color;
      ctx.fillRect(...args);
    };
    function text(word, x, y, size, width) {
      ctx.fillStyle = '#f4f3ec';
      ctx.font = 'bold ' + size + 'px sans-serif';
      ctx.fillText(word, x, y, width);
    }
    ctx.textAlign = 'center';
    for (const [i, { title, label, x, y, z, width, height = width / 5.5, angle }] of signs.entries()) {
      const row = i * 80;
      rect('#26353b', 0, row, 512, 80);
      rect('#dca645', 0, row, 11, 80);
      text(title, 261, row + (label ? 44 : 55), 43, 472);
      if (label) text(label, 261, row + 69, 21, 472);
      panel(x, y, z, width, height, angle, 0, row, 512, 80);
    }
    // Roller shutters, observation windows, numbered doors and reflective hazard strips.
    for (let i = 0; i < 4; i++) {
      const x = 512 + i % 2 * 256, y = Math.floor(i / 2) * 148;
      const shade = ctx.createLinearGradient(0, y, 0, y + 148);
      shade.addColorStop(0, '#30393c');
      shade.addColorStop(0.32, '#737e82');
      shade.addColorStop(1, '#566268');
      rect(shade, x, y, 256, 148);
      for (let k = 4; k < 148; k += 8) {
        rect('#344046', x, y + k, 256, 1);
        rect('#ffffff40', x, y + k + 1, 256, 1);
      }
      for (const edge of [x, x + 244]) {
        rect('#293130', edge, y, 12, 148);
        for (let k = 82; k < 148; k += 14) rect('#cb9f34', edge, y + k, 12, 7);
      }
      for (let j = 0; j < 4; j++) {
        const w = x + 16 + j * 57;
        const h = i === 3 ? 60 : 22;
        rect('#232d31', w, y+26, 54, h+5);
        rect('#839aac', w+2, y+28, 50, h);
        rect('#3d5157', w+2, y+28+h/2, 50, h/2);
      }
      if (i === 3) {
        rect('#313b41', x+188, y+18, 48, 130);
        rect('#788d95', x+193, y+26, 38, 65);
        rect('#b2b4ae', x+192, y+96, 11, 3);
      } else text('0' + (3-i), x+128, y+115, 53, 96);
      panel(i === 3 ? -41.1 : -22.6 - 6*i, 1.65, PIT_Z-0.36, i === 3 ? 5.47 : 4.76, 2.69, 0, x, y, 256, 148);
    }
    rect('#615f57', 512, 296, 192, 104);
    for (let i = 512; i < 704; i += 6) {
      rect('#474940', i, 296, 3, 104);
      rect('#938c78', i+3, 296, 2, 104);
    }
    for (const side of [-1,1]) {
      panel(-32+side*12.52, 2.13, PIT_Z-5, 8.98, 3.48, side*Math.PI/2, 512, 296, 192, 104);
    }
    // Use a sideways slice of the cladding atlas for all eight flags.
    const silk = ctx.createLinearGradient(704, 296, 704, 400);
    for (const [offset, color] of [[0, '#851322'], [.22, '#ec4250'], [.64, '#ac172b'], [1, '#f03e43']]) {
      silk.addColorStop(offset, color);
    }
    rect(silk, 704, 296, 320, 104);
    rect('#481b24', 704, 296, 320, 7);
    rect('#fff9ec', 887, 339, 58, 18);
    rect('#fff9ec', 907, 318, 18, 60);
    for (let k = 0; k < 6; k++) {
      rect('#fff9ec', 762 + (k % 2) * 16, 303 + k * 16, 16, 16);
    }
    for (const { x, z, side } of FLAGS) {
      // Rows follow the bent mast at the crown and curl in the wind.
      const rows = [[0, 0, .06], [.14, 0, .98], [.43, 0, 1], [.78, 0, .99],
        [.9, .08, .98], [.97, .34, .97], [1, .74, .96]];
      for (const [j, [t, inner, outer]] of rows.entries()) {
        const i = positions.length / 3;
        for (const u of [inner, outer]) {
          positions.push(x + side * 1.18 * u, .55 + 4.6 * t, z + .14 * u * Math.sin(9 * t));
          uvs.push((706 + t * 316) / 1024, 1 - (298 + u * 100) / 512);
        }
        // Reverse winding for the return run without changing the sign material.
        if (j) indices.push(i-2, i-1, i, i, i-1, i+1, i, i-1, i-2, i+1, i-1, i);
      }
    }
    rect('#17232c', 0, 400, 1024, 112);
    rect('#c32b38', 0, 404, 152, 104);
    rect('#fbf9ed', 66, 423, 20, 66);
    rect('#fbf9ed', 43, 446, 66, 20);
    rect('#c32b38', 152, 498, 872, 10);
    text('ALPINES TESTZENTRUM', 490, 469, 52, 620);
    text('400 m', 923, 468, 34, 135);
    for (let i = 0; i < 4; i++) rect(i % 2 ? '#faf4de' : '#c32b38', 818 + 8*i, 422, 6, 54);
    panel(0, 5.53, gateZ + 0.28, 18.9, 1.9, 0, 0, 400, 1024, 112);
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  scene.add(new Mesh(geometry, new MeshBasicMaterial({ map })));
}
