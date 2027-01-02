import { RepeatWrapping } from 'three/webgpu';
import { groundRandom } from './ground.js';
import { drawTexture } from './world.js';

export const BAYS = 8;
export const ROWS = 5;
export const SHOP_ROW = 25;
export const LOBBY_ROW = 26;
export const WORKSHOP_ROW = 27;
const BAY = 128;
const STOREY = 64;
const SIZE = 2048;
const ROOF = 256;

export function facadeV(row, edge) {
  return (row * STOREY + edge) / SIZE;
}

export function roofUV(style, x, z) {
  return [(style + 0.015 + 0.97 * x) / 4, 1 - (4 + (ROOF - 8) * z) / SIZE];
}

const styles = [
  // Render, trim, frame, architectural treatment.
  ['#eee7da', '#ddd3c3', '#e3e1d8', 'stone'],
  ['#f1ede4', '#d5d0c1', '#e8e4d9', 'shutters'],
  ['#eae5da', '#dcd6cc', '#c8c6bd', 'balconies'],
  ['#dce0df', '#b7c2c3', '#5d6465', 'office'],
  ['#e0ded7', '#c9c6bc', '#868880', 'brick'],
];

const shops = [
  ['BÄCKEREI', '#745444', '#d4ae82', 'bread'],
  ['VELO-WERKSTATT', '#315455', '#bcac70', 'cycles'],
  ['BLUMEN', '#53674d', '#d6bf98', 'flowers'],
  ['CAFÉ', '#753e3c', '#dec69c', 'cafe'],
];
const stoneTints = ['#4e3a2605', '#4e3a2609', '#4e3a260e', '#4e3a2615'];

function facadePainter(ctx, winter) {
  function rect(fill, x, y, w, h) {
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, w, h);
  }

  function poly(fill, points) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    for (const [x, y] of points) ctx.lineTo(x, y);
    ctx.fill();
  }

  function mortar(style, y, height, random, pitch) {
    for (let row = 0; y < height; row++, y += pitch) {
      const step = style === 'brick' ? 16 : 32;
      for (let x = row % 2 ? -step / 2 : 0; x < BAY; x += step) {
        rect(stoneTints[Math.floor(random() * stoneTints.length)], x, y, step - 0.7, pitch - 0.8);
      }
      rect('#fffbef28', 0, y, BAY, 0.75);
      rect('#62584f42', 0, y + pitch - 0.7, BAY, 0.7);
    }
  }

  function plaster(base, trim, treatment, level, random) {
    rect(base, 0, 0, BAY, STOREY);
    const wash = ctx.createLinearGradient(0, 0, 0, STOREY);
    wash.addColorStop(0, '#353b442d');
    wash.addColorStop(0.2, '#fffdf000');
    wash.addColorStop(0.8, '#fff9ec13');
    wash.addColorStop(1, '#47444328');
    rect(wash, 0, 0, BAY, STOREY);
    for (const tint of ['#fffdf331', '#62564629']) {
      ctx.fillStyle = tint;
      for (let i = 0; i < 25; i++) {
        ctx.fillRect(random() * BAY, random() * STOREY, 0.6 + random() * 1.8, 0.65);
      }
    }
    if (treatment === 'brick') mortar(treatment, 0, STOREY, random, 5.5);
    if (treatment === 'stone' || !level) mortar(treatment, 0, STOREY, random, level ? 16 : 12);
    if (treatment === 'stone') {
      rect(trim, 0, 0, 8, STOREY);
      rect(trim, BAY - 8, 0, 8, STOREY);
      for (let y = 11; y < STOREY; y += 12) {
        rect('#6c615458', 0, y, 8, 0.7);
        rect('#6c615458', BAY - 8, y, 8, 0.7);
      }
    }
    if (treatment === 'office') {
      for (const x of [4, 124]) {
        rect('#5e656a4c', x, 0, 1, STOREY);
        rect('#fffbef55', x + 1, 0, 1, STOREY);
      }
    }
    if (!level) {
      rect('#a09b91', 0, 55, BAY, 9);
      rect('#e9e3d6', 0, 55, BAY, 1.4);
      rect('#55544b50', 0, 61, BAY, 3);
    }
    rect('#faf5e96e', 0, 1.5, BAY, 1.2);
    rect('#38322d35', 0, 0, BAY, 1.5);
  }

  function glass(x, y, w, h, random, interior) {
    const sky = ctx.createLinearGradient(x, y, x + w * 0.28, y + h);
    sky.addColorStop(0, winter ? '#91a4b1' : '#849dab');
    sky.addColorStop(0.38, winter ? '#647882' : '#5e7889');
    sky.addColorStop(0.8, interior ? '#444b46' : '#435361');
    sky.addColorStop(1, '#242e37');
    rect(sky, x, y, w, h);
    const band = interior ? 0.25 : 0.48;
    const seam = y + h * band;
    const skyline = [[x, y + h], [x, seam + h * 0.19]];
    for (let start = 0; start < w; start += 8) {
      const edge = seam + h * random() * 0.18;
      const offset = x + start;
      skyline.push([offset, edge], [Math.min(x + w, offset + 8), edge]);
    }
    skyline.push([x + w, y + h]);
    poly(interior ? '#2026246c' : '#202b3553', skyline);
    const slope = 0.2 + random() * 0.38;
    poly('#e3edf02b', [[x, y], [x + w * 0.12, y], [x + w * 0.88, y + h * slope], [x + w * 0.62, y + h * (slope - 0.08)], [x, y + h * 0.08]]);
    rect('#18232a6e', x, y, w, 2.5);
    rect('#1e272d5c', x, y, 2, h);
  }

  function opening(x, y, w, h, frame, random, {door = false, arch = false, office = false, blind = 0} = {}) {
    if (arch) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(x - 4, y + 8);
      ctx.quadraticCurveTo(x + w / 2, y - 13, x + w + 4, y + 8);
      ctx.lineTo(x + w + 4, y + h + 9);
      ctx.lineTo(x - 4, y + h + 9);
      ctx.clip();
    }
    rect('#fbf3de85', x - 4, y - 3, w + 8, h + 6);
    rect('#605e57', x - 2.5, y - 2.5, w + 5, h + 4);
    rect('#333a3e', x - 1, y - 1, w + 2, h + 2);
    rect(frame, x, y, w, h);
    glass(x + 2, y + 2, w - 4, h - 4, random);
    if (blind > 0) {
      const length = 5 + blind * (h - 10);
      rect(office ? '#b6babc' : '#d1cabe', x + 2, y + 2, w - 4, length);
      for (let i = 4; i < length; i += 3) rect('#6f726c75', x + 2, y + i, w - 4, 0.7);
      rect('#deddd5', x + 2, y + length, w - 4, 1);
    } else if (random() < 0.37) {
      const tint = random() < 0.7 ? '#dfd6c091' : '#9d9ca467';
      poly(tint, [[x + 2, y + 2], [x + w * .3, y + 2], [x + w * .18, y + h - 2], [x + 2, y + h - 2]]);
      poly(tint, [[x + w - 2, y + 2], [x + w * .72, y + 2], [x + w * .83, y + h - 2], [x + w - 2, y + h - 2]]);
    }
    if (office) {
      for (const part of [0.33, 0.67]) rect(frame, x + w * part, y + 1, 1.6, h - 2);
      rect(frame, x, y + h * 0.78, w, 1.8);
    } else {
      rect(frame, x + w * 0.5 - 1, y, 2, h);
      rect(frame, x, y + h * 0.32, w, 2);
      rect('#201b1759', x, y + h * 0.32 + 2, w, 1);
    }
    if (door) {
      rect('#c0ac89', x + w * 0.54 + 2, y + h * 0.63, 1.5, 4);
      rect('#777771', x - 4, y + h, w + 8, 2);
      rect('#d5cbb6', x - 6, y + h + 2, w + 12, 1);
    } else {
      rect('#312e2c44', x - 5, y + h + 1, w + 10, 4);
      rect(winter ? '#f4f9fc' : '#e4ddd0', x - 5, y + h, w + 10, 1.8);
      rect('#b4a897', x - 5, y + h + 1.8, w + 10, 1.6);
    }
    if (arch) ctx.restore();
  }

  function shutters(x, y, h, bay) {
    const colors = ['#596e5d', '#778379', '#605b53', '#68636d'];
    rect('#3c3e3770', x + 2, y + 2, 14, h + 1);
    rect(colors[bay % 4], x, y, 14, h);
    for (let d = 3; d < h - 2; d += 3) {
      rect('#f3eee64a', x + 2, y + d, 10, 0.75);
      rect('#15231c56', x + 2, y + d + 1, 10, 0.8);
    }
    for (const d of [5, h - 6]) rect('#3a4440', x + 1, y + d, 4, 1.5);
  }

  function balcony(bay, random) {
    const x = bay % 3 === 0 ? 24 : 12, w = BAY - x * 2;
    poly('#25314047', [[x - 2, 48], [x + w + 2, 48], [x + w + 7, 60], [x + 7, 60]]);
    rect('#746b5e', x, 50, w, 5);
    rect(winter ? '#f6f9f9' : '#d9d0c1', x - 2, 49, w + 4, 2.3);
    if (bay % 4 === 1) {
      rect('#9aa9a38a', x, 35, w, 14);
      rect('#dbe3d52e', x, 36, w, 2);
    }
    rect('#394240', x, 34, w, 1.7);
    rect('#414542', x, 46, w, 1);
    for (let a = x; a <= x + w - 1; a += bay % 4 === 1 ? 19 : 5) rect('#474844', a, 35, 1.4, 14);
    if (!winter && bay % 3 !== 1) {
      for (let i = 0; i < 13; i++) {
        const shade = ['#60724c', '#486247', '#879260', '#b96d64'][i % 4];
        rect(shade, x + 7 + random() * 25, 31 + random() * 6, 3 + random() * 6, 2 + random() * 4);
      }
      rect('#765247', x + 8, 36, 29, 4.5);
    }
  }

  function upper(style, level, bay, random) {
    const [base, trim, frame, treatment] = styles[style];
    plaster(base, trim, treatment, level, random);
    const blind = random() < 0.38 ? 0.13 + random() * 0.79 : 0;
    if (treatment === 'office') {
      opening(12, 8, 104, 40, frame, random, {office: true, blind});
      rect('#a3adad', 11, 51, 106, 4);
      rect('#e3e6e1', 11, 50, 106, 1);
    } else if (treatment === 'balconies' && bay % 3 !== 2) {
      opening(27, 7, 74, 43, frame, random, {door: true, blind});
      balcony(bay, random);
    } else if (treatment === 'shutters') {
      for (const x of [15, 97]) shutters(x, 9, 39, bay);
      opening(31, 9, 66, 40, frame, random, {blind});
    } else if (treatment === 'brick' || (treatment === 'stone' && bay % 3 === 1)) {
      for (const x of [21, 74]) opening(x, 9, 33, 39, frame, random, {blind: x === 21 ? blind : 0});
    } else {
      opening(31, 9, 66, 40, frame, random, {arch: treatment === 'stone', blind});
      if (treatment === 'stone') rect('#d7cbbc', 59, 5, 10, 6);
    }
  }

  function entrance(style, bay, random) {
    const [base, trim, frame, treatment] = styles[style];
    plaster(base, trim, treatment, 0, random);
    if (bay % 3 === 1) {
      opening(36, 12, 56, 49, treatment === 'stone' ? '#53473b' : '#596159', random, {door: true, arch: treatment === 'stone'});
      rect('#b8b2a3', 99, 35, 5, 7);
      rect('#444947', 100, 37, 3, 1.4);
      rect('#eee8dc', 96, 26, 8, 5);
      text(String(4 + bay * 7), 100, 30, '#45463f', '4.5px sans-serif');
    } else if (treatment === 'office') {
      opening(13, 14, 102, 38, frame, random, {office: true, blind: .4});
    } else {
      opening(34, 16, 60, 32, frame, random, {arch: style === 0, blind: random() > 0.5 ? 0.77 : 0});
      rect('#7c787241', 43, 57, 42, 4);
      rect('#646661', 46, 56, 36, 1.6);
      for (let x = 48; x < 80; x += 4) rect('#5d635d', x, 58, 1.8, 2);
    }
  }

  function text(label, x, y, fill, font) {
    ctx.fillStyle = fill;
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.fillText(label, x, y);
  }

  function display(product, random, x, w) {
    const warm = ctx.createLinearGradient(0, 29, 0, 59);
    warm.addColorStop(0, '#ffd5904a');
    warm.addColorStop(1, '#d9b57c0a');
    rect(warm, x, 29, w, 30);
    for (let k = 0; k < 3; k++) {
      rect('#e8c18c', x + 10 + k * (w - 20) / 2, 29, 4, 1.8);
    }
    if (product === 'cycles') {
      ctx.strokeStyle = '#a6aaa0';
      ctx.lineWidth = 0.9;
      for (let k = 0; k < 2; k++) {
        const a = x + 8 + k * 26;
        ctx.beginPath();
        ctx.arc(a, 53, 4, 0, Math.PI * 2);
        ctx.moveTo(a + 16, 53);
        ctx.arc(a + 12, 53, 4, 0, Math.PI * 2);
        ctx.moveTo(a, 53);
        ctx.lineTo(a + 5, 46);
        ctx.lineTo(a + 12, 53);
        ctx.lineTo(a, 53);
        ctx.stroke();
      }
    } else {
      for (let k = x + 4; k < x + w - 3; k += 7) {
        const h = 3 + random() * 7;
        rect(product === 'flowers' ? ['#a6848c','#b6a67e','#79865b'][Math.floor(random() * 3)] : '#b89565', k, 53 - h, 3.5 + random() * 2, h);
        if (product === 'flowers' || product === 'cafe') rect('#e2c8a2', k + 1, 51, 3.3, 4);
      }
    }
    rect('#968269', x, 54, w, 1.8);
    rect('#b0d2df13', x, 31, w, 24);
  }

  function storefront(bay, random) {
    const [label, color, ink, product] = shops[bay >> 1];
    plaster('#e4ded3', '#d2c9b7', 'stone', 0, random);
    rect('#50463d70', 5, 7, 119, 54);
    rect(color, 7, 6, 114, 55);
    rect('#fff4dd59', 7, 6, 114, 1);
    const entry = bay % 2;
    glass(11, 25, 106, 31 + 4 * entry, random, true);
    display(product, random, entry ? 59 : 15, entry ? 54 : 98);
    for (const x of entry ? [51,85] : [45,82]) rect(color, x, 25, 2, 35);
    rect('#eedfbd76', 11, 25, 106, 1);
    if (entry) {
      rect('#2b3537', 14, 56, 34, 4);
      rect('#cabc9f', 43, 43, 1.5, 7);
      rect('#e0d8be', 24, 36, 12, 5);
      text('OFFEN', 30, 40, '#444844', '3.3px sans-serif');
    } else {
      text(label, 64, 16.3, ink, 'bold 9px sans-serif');
      rect('#f3dfbb59', 13, 18.5, 102, 0.65);
    }
    if (product !== 'cycles') {
      // Canvas valances cast a narrow shadow onto the transom.
      poly('#252b2f69', [[7, 21], [121, 21], [125, 29], [9, 29]]);
      poly(color, [[8, 20], [120, 20], [123, 26], [5, 26]]);
      for (let x = 9; x < 119; x += 12) poly(ink, [[x, 20], [x + 4, 20], [x + 4, 25.5], [x - 1, 25.5]]);
      rect(winter ? '#f7faf9' : '#fff6d85c', 8, 20, 112, winter ? 1.4 : 0.7);
    } else {
      rect('#474b47', 7, 21, 114, 3);
    }
  }

  function lobby(bay, random) {
    plaster('#d5d9d7', '#c2c8c7', 'office', 0, random);
    opening(11, 17, 106, 43, '#666b68', random, {office: true, door: bay % 2 === 0});
    rect('#363f43', 10, 12, 108, 5);
    rect('#acb2ab', 10, 11, 108, 1.5);
    rect('#c6b597', 17, 22, 93, 1);
    if (bay % 2 === 0) {
      rect('#727c78', 5, 3, 118, 7);
      text(['ATELIER', 'QUARTIERLADEN', 'KIOSK', 'COIFFEUR'][bay >> 1], 64, 8.2, '#f6eee1', 'bold 6.5px sans-serif');
    } else {
      rect('#e8e2d5', 75, 41, 23, 12);
      rect('#bfb4a5', 77, 43, 19, 2);
      rect('#847e75', 77, 47, 19, 1);
    }
  }

  function workshop(bay, random) {
    plaster('#d9d7cf', '#c6c3b8', 'brick', 0, random);
    if (bay % 2 === 0) {
      rect('#807c71', 11, 12, 106, 50);
      rect('#aba99d', 15, 15, 98, 45);
      for (let y = 18; y < 60; y += 4) {
        rect('#5a5a5259', 15, y, 98, 1);
        rect('#ffffe94e', 15, y + 1, 98, 0.7);
      }
      for (const x of [35, 58, 81]) glass(x, 28, 14, 4, random, false);
      rect('#32353062', 15, 15, 98, 4);
      rect('#222d31', 11, 7, 106, 5);
      text(['WERKSTATT', 'ANLIEFERUNG', 'VELO-SERVICE', 'GARAGE'][bay >> 1], 64, 11.2, '#f3ede0', 'bold 5px sans-serif');
    } else {
      opening(13, 16, 66, 33, '#70746c', random, {office: true, blind: .33});
      opening(91, 28, 23, 33, '#656963', random, {door: true});
    }
  }

  function roof(style, random) {
    const materials = winter ? ['#c7c4bd','#bdc5ca','#b1b6bb','#b8bcba'] : ['#8f6453','#929b9d','#787b7c','#9a978e'];
    rect(materials[style], 0, 0, ROOF, ROOF);
    if (style === 0) {
      for (let y = 0; y < ROOF; y += 8) {
        rect('#2a25234a', 0, y, ROOF, 1.3);
        rect('#fff4da41', 0, y + 1.3, ROOF, 0.9);
        for (let x = -4 + y % 16 / 2; x < ROOF; x += 8) {
          rect(random() > 0.5 ? '#fae7da25' : '#312a2538', x, y + 2, 7, 5.5);
          rect('#453a353f', x, y + 2, 0.9, 6);
        }
      }
    } else if (style === 1) {
      for (let x = 3; x < ROOF; x += 13) {
        rect('#353a3a48', x, 0, 1.7, ROOF);
        rect('#fbffff54', x + 1.7, 0, 1.15, ROOF);
      }
    } else {
      for (let i = 0; i < 1850; i++) {
        rect(i % 3 ? '#25252329' : '#fbf6e845', random() * ROOF, random() * ROOF, 1 + 2 * random(), 1 + 2 * random());
      }
      for (let x = 5; x < ROOF; x += 28) rect('#53565763', x, 0, 1, ROOF);
    }
    if (winter) {
      for (let j = 0; j < 18; j++) {
        const x = ROOF * random(), y = ROOF * random(), r = 8 + 28 * random();
        const drift = ctx.createRadialGradient(x, y, 1, x, y, r);
        drift.addColorStop(0, '#f1f5f5b2');
        drift.addColorStop(1, '#f1f5f500');
        rect(drift, x - r, y - r, r * 2, r * 2);
      }
    }
    if (style >= 2) {
      rect('#222b326f', 137, 102, 38, 29);
      rect('#b4b7b4', 130, 96, 38, 29);
      rect('#727977', 132, 98, 34, 25);
      for (let y = 102; y < 121; y += 3) rect('#505954', 136, y, 26, 1.4);
      rect('#222b326f', 74, 159, 12, 14);
      rect('#c1c0b4', 70, 155, 12, 13);
    }
  }

  return {roof, upper, entrance, storefront, lobby, workshop};
}

export function cityFacadeAtlas(winter) {
  const map = drawTexture(BAYS * BAY, SIZE, ctx => {
    const painter = facadePainter(ctx, winter);
    for (let style = 0; style < 4; style++) {
      ctx.save();
      ctx.translate(style * ROOF, 0);
      ctx.beginPath();
      ctx.rect(0, 0, ROOF, ROOF);
      ctx.clip();
      painter.roof(style, groundRandom(9181 + style * 111));
      ctx.restore();
    }
    for (let row = 0; row <= WORKSHOP_ROW; row++) {
      const level = row % ROWS, style = Math.floor(row / ROWS);
      for (let bay = 0; bay < BAYS; bay++) {
        const random = groundRandom(39286 + row * 3761 + bay * 721);
        ctx.save();
        ctx.translate(bay * BAY, SIZE - (row + 1) * STOREY);
        ctx.beginPath();
        ctx.rect(0, 0, BAY, STOREY);
        ctx.clip();
        if (row === SHOP_ROW) painter.storefront(bay, random);
        else if (row === LOBBY_ROW) painter.lobby(bay, random);
        else if (row === WORKSHOP_ROW) painter.workshop(bay, random);
        else if (level) painter.upper(style, level, bay, random);
        else painter.entrance(style, bay, random);
        ctx.restore();
      }
    }
  });
  map.wrapS = RepeatWrapping;
  return map;
}
