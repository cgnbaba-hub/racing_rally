import { groundRandom } from './ground.js';

const TILE = 256;
const INSET = 4;
const CLUSTER = 48;
const SHAPES = [
  { width: 0.45, bark: '#685746', greens: ['#354d2b', '#496637', '#5a793e', '#708d48', '#8ba256'] },
  { width: 0.54, bark: '#75685a', greens: ['#3d512c', '#54693a', '#677c42', '#7f914d', '#9ba55e'] },
  { width: 0.38, bark: '#a29480', greens: ['#3c542d', '#506b38', '#658344', '#7c9850', '#98ad61'] },
  { width: 0.31, bark: '#686052', greens: ['#334c32', '#46633c', '#577546', '#708e51', '#8da65f'] },
];
const CROWNS = [
  [[-59, 142], [58, 144], [-81, 108], [80, 102], [-70, 73], [66, 72], [-42, 48], [36, 42], [2, 28]],
  [[-88, 157], [77, 139], [-91, 120], [91, 107], [-71, 76], [79, 73], [-49, 47], [40, 43], [-1, 31]],
  [[-57, 165], [57, 150], [-78, 120], [70, 116], [-64, 83], [59, 79], [-39, 51], [39, 51], [2, 27]],
  [[-55, 160], [62, 146], [-70, 117], [71, 110], [-62, 81], [54, 72], [-37, 49], [37, 42], [0, 25]],
];
const BRANCH_STARTS = [0.28, 0.36, 0.48, 0.45, 0.56, 0.63, 0.68, 0.73, 0.84];

export const URBAN_TREE_ATLAS_WIDTH = TILE * SHAPES.length;
export const URBAN_TREE_ATLAS_HEIGHT = TILE * 2;

export function urbanTreeAppearance(x, z) {
  let seed = Math.imul(Math.round(x * 10), 0x85ebca6b) ^ Math.imul(Math.round(z * 10), 0xc2b2ae35);
  seed = Math.imul(seed ^ (seed >>> 16), 0x7feb352d);
  seed = (seed ^ (seed >>> 15)) >>> 0;
  const variant = seed % SHAPES.length;
  const height = 6.5 + ((seed >>> 8) & 255) * 4.7 / 255;
  const halfWidth = height * SHAPES[variant].width;
  const angle = ((seed >>> 16) & 255) * Math.PI / 512;
  return { variant, height, halfWidth, angle };
}

export function urbanTreeUv(variant, view) {
  const left = variant * TILE + INSET;
  const top = view * TILE + INSET;
  return {
    u0: left / URBAN_TREE_ATLAS_WIDTH,
    u1: (left + TILE - 2 * INSET) / URBAN_TREE_ATLAS_WIDTH,
    v0: 1 - (top + TILE - 2 * INSET) / URBAN_TREE_ATLAS_HEIGHT,
    v1: 1 - top / URBAN_TREE_ATLAS_HEIGHT,
  };
}

function pointAlong(branch, t) {
  const { x, y, cx, cy, tipX, tipY } = branch;
  const rest = 1 - t;
  return [rest * rest * x + 2 * rest * t * cx + t * t * tipX, rest * rest * y + 2 * rest * t * cy + t * t * tipY];
}

function makeBranch(x, y, tipX, tipY, width, tipWidth, bend) {
  const length = Math.hypot(tipX - x, tipY - y);
  const nx = (y - tipY) / length;
  const ny = (tipX - x) / length;
  return {
    x, y, tipX, tipY, width, tipWidth, nx, ny, length,
    cx: (x + tipX) / 2 + bend * nx,
    cy: (y + tipY) / 2 + bend * ny,
  };
}

function paintBranch(ctx, branch, shape, winter, random) {
  const { x, y, tipX, tipY, width, tipWidth, nx, ny, cx, cy } = branch;
  const base = width / 2;
  const tip = tipWidth / 2;
  const center = (base + tip) / 2;
  ctx.beginPath();
  ctx.moveTo(x - base * nx, y - base * ny);
  ctx.quadraticCurveTo(cx - center * nx, cy - center * ny, tipX - tip * nx, tipY - tip * ny);
  ctx.lineTo(tipX + tip * nx, tipY + tip * ny);
  ctx.quadraticCurveTo(cx + center * nx, cy + center * ny, x + base * nx, y + base * ny);
  const winterBark = width > 2 ? '#68605c' : '#807772';
  ctx.fillStyle = winter ? winterBark : shape.bark;
  ctx.fill();

  if (width < 2) return;
  ctx.beginPath();
  const from = random() * 0.18;
  const to = 0.66 + random() * 0.28;
  for (let t = from; t < to; t += 0.08) {
    const [px, py] = pointAlong(branch, t);
    const offset = (base + t * (tip - base)) * 0.53;
    ctx.lineTo(px - offset * nx, py - offset * ny);
  }
  ctx.lineWidth = Math.max(0.75, width * 0.24);
  ctx.strokeStyle = winter ? '#b8bec0' : '#c9b69455';
  ctx.stroke();
}

function growBranch(ctx, branch, shape, winter, random, depth, foliage) {
  paintBranch(ctx, branch, shape, winter, random);
  if (depth === 0) {
    foliage.push([branch.tipX, branch.tipY]);
    return;
  }

  const angle = Math.atan2(branch.tipX - branch.x, branch.y - branch.tipY);
  const side = random() < 0.5 ? -1 : 1;
  const shoots = depth === 2 ? 3 : 2;
  for (let j = 0; j < shoots; j++) {
    const [x, y] = pointAlong(branch, 0.39 + (j + random() * 0.35) * 0.22);
    const direction = j % 2 === 0 ? side : -side;
    const heading = Math.max(-1.35, Math.min(1.35, angle * 0.65 + direction * (0.35 + random() * 0.53)));
    const reach = Math.min(35, branch.length * (0.27 + random() * 0.21)) + 4;
    const tipX = Math.max(12, Math.min(TILE - 12, x + Math.sin(heading) * reach));
    const tipY = Math.max(12, y - Math.cos(heading) * reach);
    const width = Math.max(0.95, branch.width * (j === 0 ? 0.42 : 0.32));
    const child = makeBranch(x, y, tipX, tipY, width, 0.55, direction * reach * 0.13);
    growBranch(ctx, child, shape, winter, random, depth - 1, foliage);
  }
  foliage.push([branch.tipX, branch.tipY]);
}

// Rasterize small groups of leaves once, then layer them over the branch tips.
function foliageBrushes(document) {
  const canvas = document.createElement('canvas');
  canvas.width = CLUSTER * 9;
  canvas.height = CLUSTER * SHAPES.length;
  const ctx = canvas.getContext('2d');
  for (const [variant, { greens }] of SHAPES.entries()) {
    for (let sprite = 0; sprite < 9; sprite++) {
      const random = groundRandom(4021 + variant * 2831 + sprite * 2083);
      const x = (sprite + 0.5) * CLUSTER;
      const y = (variant + 0.5) * CLUSTER;
      const light = Math.floor(sprite / 3);
      for (let layer = 0; layer < 3; layer++) {
        ctx.beginPath();
        for (let i = 0; i < 55; i++) {
          const angle = random() * Math.PI * 2;
          const spread = (19 - layer * 2) * Math.sqrt(random()) * (0.83 + 0.17 * Math.cos(angle * 3 + sprite));
          const px = x + Math.cos(angle) * spread - layer * 1.3;
          const py = y + Math.sin(angle) * spread * 0.74 - layer;
          const size = 1.3 + random() * (3.8 - layer * 0.6);
          const rotation = random() * Math.PI;
          ctx.moveTo(px + size * Math.cos(rotation), py + size * Math.sin(rotation));
          ctx.ellipse(px, py, size, size * 0.58, rotation, 0, Math.PI * 2);
        }
        ctx.fillStyle = greens[light + layer];
        ctx.fill();
      }
    }
  }
  return canvas;
}

function paintFoliage(ctx, brushes, variant, foliage, random, back = false) {
  for (const [x, y] of foliage.sort((a, b) => b[1] - a[1])) {
    const light = back ? 0 : Math.min(2, Math.floor((TILE - y) / 88));
    const sprite = light * 3 + Math.floor(random() * 3);
    const size = 18 + random() * 32;
    ctx.drawImage(brushes, sprite * CLUSTER, variant * CLUSTER, CLUSTER, CLUSTER,
      x - size / 2, y - size / 2, size, size);
  }
}

export function paintUrbanTreeAtlas(ctx, winter) {
  const brushes = winter ? null : foliageBrushes(ctx.canvas.ownerDocument);
  for (const [variant, shape] of SHAPES.entries()) {
    for (let view = 0; view < 2; view++) {
      const random = groundRandom(21413 + variant * 23143 + view * 5971);
      const leafRandom = groundRandom(75821 + variant * 1301 + view * 2081);
      ctx.save();
      ctx.translate(variant * TILE, view * TILE);
      ctx.beginPath();
      ctx.rect(INSET, INSET, TILE - 2 * INSET, TILE - 2 * INSET);
      ctx.clip();
      ctx.lineCap = 'round';
      const foliage = [];
      const bend = (random() - 0.5) * 44;
      const trunk = makeBranch(128, TILE - INSET, 128 + bend * 0.8, 48, variant === 1 ? 13 : 9, 1.1, bend);
      if (brushes) {
        const interior = Array.from({ length: 28 }, () => {
          const angle = leafRandom() * Math.PI * 2;
          const spread = Math.sqrt(leafRandom());
          return [128 + Math.cos(angle) * spread * 61, 96 + Math.sin(angle) * spread * 50];
        });
        paintFoliage(ctx, brushes, variant, interior, leafRandom, true);
      }
      paintBranch(ctx, trunk, shape, winter, random);
      for (const [index, [offset, y]] of CROWNS[variant].entries()) {
        const [x, rootY] = pointAlong(trunk, BRANCH_STARTS[index] + random() * 0.055);
        const tipX = 128 + offset * 0.87 + (random() - 0.5) * 26;
        const tipY = y + 7 + (random() - 0.5) * 21;
        const width = (1 - index * 0.07) * (5.4 + random() * 2 + Number(variant === 1));
        const branch = makeBranch(x, rootY, tipX, tipY, width, 0.8, offset * (0.08 + random() * 0.13));
        growBranch(ctx, branch, shape, winter, random, 2, foliage);
      }
      if (brushes) paintFoliage(ctx, brushes, variant, foliage, leafRandom);
      ctx.restore();
    }
  }
}

export function paintUrbanTreeShadows(ctx, trees, winter) {
  ctx.fillStyle = winter ? '#182c4028' : '#182a304b';
  for (const [x, z] of trees) {
    const { height, halfWidth, angle } = urbanTreeAppearance(x, z);
    const radius = halfWidth * (winter ? 0.28 : 0.56);
    const dx = Math.min(7.9 - radius, height * 0.43);
    const dz = dx / 2;
    ctx.beginPath();
    ctx.ellipse(x + dx, z + dz, radius, radius * 0.69, angle + 0.3, 0, Math.PI * 2);
    ctx.moveTo(x + dx * 0.72 + radius * 0.65, z + dz * 0.76);
    ctx.ellipse(x + dx * 0.72, z + dz * 0.76, radius * 0.65, radius * 0.63, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}
