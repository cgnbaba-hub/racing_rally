import { CanvasTexture, MirroredRepeatWrapping, SRGBColorSpace } from 'three/webgpu';

export function groundRandom(seed) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

const KINDS = {
  gravel: { base: '#beb9ad', spots: ['#ede7d9', '#777269', '#a5a094', '#d9d4c7'], count: 18000, size: 4, length: 1 },
  grass: { base: '#899160', spots: ['#a5aa76', '#586539', '#c6be86', '#757b4a', '#aba176'], count: 21000, size: 2, length: 4.5 },
};

export function groundTexture(kind) {
  const { base, spots, count, size, length } = KINDS[kind];
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const context = canvas.getContext('2d');
  context.fillStyle = base;
  context.fillRect(0, 0, 512, 512);
  const random = groundRandom(4711);
  for (let i = 0; i < 65; i++) {
    const [x, y, radius] = [random() * 512, random() * 512, 22 + random() * 70];
    const gradient = context.createRadialGradient(x, y, 0, x, y, radius);
    const shade = random() > 0.5 ? '255,248,212' : '32,35,18';
    gradient.addColorStop(0, `rgba(${shade},0.13)`);
    gradient.addColorStop(1, `rgba(${shade},0)`);
    context.fillStyle = gradient;
    context.fillRect(x - radius, y - radius, 2 * radius, 2 * radius);
  }
  context.globalAlpha = 0.46;
  for (let i = 0; i < count; i++) {
    context.fillStyle = spots[Math.floor(random() * spots.length)];
    context.fillRect(random() * 512, random() * 512, 0.65 + random() * size, 0.65 + random() * size * length);
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

const ROAD = {
  dry: { base: '#c6c5c2', fine: 1, dark: 0.18, tracks: 0.10, patches: 0.10, scatter: 0.15 },
  wet: { base: '#c5cbd0', fine: 1, dark: 0.17, tracks: 0.17, patches: 0.19, scatter: 0.10 },
  gravel: { base: '#d0ccc1', fine: 2.5, dark: 0.29, tracks: 0.16, patches: 0.09, scatter: 0.25 },
  snow: { base: '#edf2fa', fine: 1.5, dark: 0.10, tracks: 0.23, patches: 0.13, scatter: 0.16 },
  slush: { base: '#d0cacc', fine: 2, dark: 0.25, tracks: 0.27, patches: 0.21, scatter: 0.20 },
  ice: { base: '#d5e3ed', fine: 1.1, dark: 0.08, tracks: 0.16, patches: 0.24, scatter: 0.13 },
};

export function roadTexture(surface, winter, stage = true) {
  const { base, fine, dark, tracks, patches, scatter } = ROAD[surface];
  const canvas = document.createElement('canvas');
  const size = 512;
  canvas.width = canvas.height = size;
  const context = canvas.getContext('2d');
  const random = groundRandom(1733);
  context.fillStyle = base;
  context.fillRect(0, 0, size, size);

  // The long axis covers several metres of road, so patches are elongated in UV space.
  for (let i = 0; i < 75; i++) {
    const x = random() * size;
    const y = random() * size;
    const radius = 13 + random() * 83;
    context.save();
    context.translate(x, y);
    context.scale(1, 0.25 + random() * 0.75);
    const gradient = context.createRadialGradient(0, 0, 0, 0, 0, radius);
    const shade = random() > 0.48 ? '252,250,242' : '42,43,43';
    gradient.addColorStop(0, `rgba(${shade},${patches})`);
    gradient.addColorStop(1, `rgba(${shade},0)`);
    context.fillStyle = gradient;
    context.fillRect(-radius, -radius, 2 * radius, 2 * radius);
    context.restore();
  }

  for (let i = 0; i < 28000; i++) {
    const x = random() * size;
    const y = random() * size;
    const width = 0.45 + random() * fine;
    const illuminates = random() > 0.52;
    context.fillStyle = illuminates ? `rgba(255,255,247,${scatter})` : `rgba(43,39,35,${dark})`;
    context.fillRect(x, y, width, width * (0.4 + random() * 0.42));
  }

  if (stage) {
    const bands = context.createLinearGradient(0, 0, size, 0);
    for (const [offset, intensity] of [[0, 0], [0.17, 0], [0.27, 0.68], [0.32, 1], [0.39, 0.12], [0.5, 0], [0.61, 0.12], [0.68, 1], [0.73, 0.68], [0.83, 0], [1, 0]]) {
      bands.addColorStop(offset, `rgba(34,41,49,${tracks * intensity})`);
    }
    context.fillStyle = bands;
    context.fillRect(0, 0, size, size);
    for (const edge of [0, size]) {
      const inward = edge === 0 ? 1 : -1;
      for (let i = 0; i < 1450; i++) {
        const falloff = random() ** 2;
        const x = edge + inward * falloff * size * 0.13;
        const y = random() * size;
        const shade = winter ? '224,232,241' : '161,143,111';
        context.fillStyle = `rgba(${shade},${(1 - falloff) * (0.16 + random() * 0.26)})`;
        context.fillRect(x, y, 1 + random() * 3.6, 0.5 + random() * 2.8);
      }
    }
  }

  if (surface === 'dry' || surface === 'wet') {
    for (let i = 0; i < 5; i++) {
      let x = 20 + random() * (size - 40);
      let y = random() * size;
      context.beginPath();
      context.moveTo(x, y);
      for (let j = 0; j < 6; j++) {
        x += (random() - 0.5) * 13;
        y += 2 + random() * 4;
        context.lineTo(x, y);
      }
      context.strokeStyle = 'rgba(34,31,28,0.22)';
      context.lineWidth = 1.05;
      context.stroke();
    }
  }

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = texture.wrapT = MirroredRepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}
