import {
  CanvasTexture, DataTexture, LinearFilter, LinearMipmapLinearFilter,
  MirroredRepeatWrapping, SRGBColorSpace,
} from 'three/webgpu';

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
    // A compacted shoulder breaks up the ruler-straight edge. The texture is
    // mirrored along the road, so all details run to the ends of the tile.
    for (const edge of [0, size]) {
      const inward = edge === 0 ? 1 : -1;
      const packed = surface === 'snow' || surface === 'slush' || surface === 'ice';
      for (let row = 0; row < size; row++) {
        const shoulder = 12 + 4 * Math.sin(.04 * row + edge) + 6 * random();
        context.fillStyle = packed ? '#eaf6ff7d' : '#b0956a59';
        context.fillRect(edge, row, inward * shoulder, 1);
        context.fillStyle = packed ? '#46516732' : '#392b1b44';
        context.fillRect(edge + inward * shoulder, row, inward * (3 + random()*6), 1);
      }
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

  if (stage) {
    // Tyre grooves in compressed snow, fainter rubber and tar streaks in summer.
    const snow = surface === 'snow' || surface === 'slush';
    for (const center of [159, 353]) {
      for (let i = 0; i < 36; i++) {
        const x = center + (random() - .5) * 49;
        const y = random() * 450;
        context.fillStyle = snow ? '#34435929' : '#18192012';
        context.fillRect(x, y, .5 + random()*2.1, 36 + random()*140);
        context.fillStyle = snow ? '#ffffff50' : '#c3bdb82c';
        context.fillRect(x+2, y, .8, 34 + random()*120);
      }
    }
  }
  if (surface === 'dry' || surface === 'wet') {
    // Patch repairs and winding tar seams baked into the road on every map.
    for (let i=0; i<3; i++) {
      const x=32+random()*310, y=36+random()*290;
      const w=23+random()*67, h=46+random()*94;
      context.fillStyle='rgba(52,50,46,.065)';
      context.fillRect(x,y,w,h);
      context.strokeStyle='rgba(49,44,41,.135)';
      context.lineWidth=.85;
      context.strokeRect(x,y,w,h);
    }
    for (let i=0; i<4; i++) {
      let x=65+random()*380, y=25+random()*325;
      context.beginPath();
      context.moveTo(x,y);
      for (let j=0; j<18; j++) {
        x+=random()*12-6;
        y+=random()*8;
        context.lineTo(x,y);
      }
      context.strokeStyle='rgba(33,32,38,.23)';
      context.lineWidth=1.2;
      context.stroke();
    }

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

export function asphaltDetailTextures(surface) {
  const size = 256;
  const random = groundRandom(7477);
  const height = new Float32Array(size * size);
  const normal = new Uint8Array(size * size * 4);
  const roughness = new Uint8Array(normal.length);
  const wet = surface === 'wet';
  const at = (x, y) => (y & (size - 1)) * size + (x & (size - 1));

  for (let index = 0; index < height.length; index++) height[index] = random() * 0.14;
  for (let index = 0; index < 7200; index++) {
    const x = Math.floor(random() * size);
    const y = Math.floor(random() * size);
    const radius = 0.8 + random() ** 2 * 2;
    const rise = 0.07 + random() * 0.24;
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const weight = Math.max(0, 1 - Math.hypot(dx, dy * 1.18) / radius);
        const pixel = at(x + dx, y + dy);
        height[pixel] = Math.max(height[pixel], rise * weight);
      }
    }
  }

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const pixel = at(x, y);
      const channel = pixel * 4;
      const patch = Math.sin((x + y * 2) / size * Math.PI * 2)
        * Math.sin((x * 3 - y) / size * Math.PI * 2);
      const relief = wet ? 0.9 - patch * 0.22 : 1.45;
      const dx = (height[at(x - 1, y)] - height[at(x + 1, y)]) * relief;
      const dy = (height[at(x, y - 1)] - height[at(x, y + 1)]) * relief;
      const length = Math.hypot(dx, dy, 1);
      normal[channel] = 128 + 127 * dx / length;
      normal[channel + 1] = 128 + 127 * dy / length;
      normal[channel + 2] = 128 + 127 / length;
      normal[channel + 3] = 255;
      const grit = height[pixel];
      const sheen = wet ? 130 + patch * 48 + grit * 164 : 215 + patch * 13 + grit * 68;
      roughness[channel] = roughness[channel + 1] = roughness[channel + 2] = sheen;
      roughness[channel + 3] = 255;
    }
  }

  function makeTexture(data) {
    const texture = new DataTexture(data, size, size);
    texture.wrapS = texture.wrapT = MirroredRepeatWrapping;
    texture.minFilter = LinearMipmapLinearFilter;
    texture.magFilter = LinearFilter;
    texture.generateMipmaps = true;
    // The colour map keeps full filtering. Sub-pixel relief can use cheaper mip samples.
    texture.anisotropy = 2;
    texture.needsUpdate = true;
    return texture;
  }

  return { normalMap: makeTexture(normal), roughnessMap: makeTexture(roughness) };
}
