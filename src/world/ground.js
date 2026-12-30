import { CanvasTexture, SRGBColorSpace } from 'three/webgpu';

// Einfache, gerechnete Bodentexturen. `gravel` ist fast neutral grau und wird mit der Belagsfarbe
// multipliziert (Asphalt, Schotter), `grass` ist die Böschung im Sommer.
const KINDS = {
  gravel: { base: '#c9c8c5', spots: ['#ffffff', '#8f8d88', '#aeaca6', '#dedcd6'], count: 26000, size: 2.4, length: 1 },
  grass: { base: '#63793f', spots: ['#7f9550', '#4b6030', '#93a45c', '#6f7a45', '#a19a63'], count: 30000, size: 2, length: 5 },
};

export function groundTexture(kind) {
  const { base, spots, count, size, length } = KINDS[kind];
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const g = canvas.getContext('2d');
  g.fillStyle = base;
  g.fillRect(0, 0, 512, 512);
  let seed = 4711;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 90; i++) {
    const [x, y, r] = [random() * 512, random() * 512, 30 + random() * 90];
    const blob = g.createRadialGradient(x, y, 0, x, y, r);
    const shade = random() > 0.5 ? '255,255,235' : '20,24,10';
    blob.addColorStop(0, `rgba(${shade},0.09)`);
    blob.addColorStop(1, `rgba(${shade},0)`);
    g.fillStyle = blob;
    g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  g.globalAlpha = 0.42;
  for (let i = 0; i < count; i++) {
    g.fillStyle = spots[Math.floor(random() * spots.length)];
    g.fillRect(random() * 512, random() * 512, 0.6 + random() * size, 0.6 + random() * size * length);
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}
