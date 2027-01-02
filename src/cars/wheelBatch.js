import {
  BufferAttribute, BufferGeometry, CanvasTexture, DoubleSide, Mesh,
  MeshStandardNodeMaterial, SRGBColorSpace,
} from 'three/webgpu';
import { attribute } from 'three/tsl';

// Radial maps occupy separate halves. A white swatch in an unused corner
// keeps the rim's base colour independent of the tyre and rotor textures.
function wheelAtlas(parts) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  for (const { material } of parts) {
    if (material.map) ctx.drawImage(material.map.image, material.name === 'disc' ? 512 : 0, 0);
  }
  ctx.fillStyle = '#fff';
  ctx.fillRect(0,0,56,56);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 2;
  return map;
}

function wheelMaterial(parts, map) {
  const mat = new MeshStandardNodeMaterial();
  mat.name = 'rotor, rim and tyre';
  mat.vertexColors = true;
  mat.side = DoubleSide;
  mat.map = map;
  const surface = attribute('wheelSurface', 'vec4');
  mat.roughnessNode = surface.x;
  mat.metalnessNode = surface.y;
  const reflection = parts.find(p => p.material.name === 'rim').material.emissiveNode;
  if (reflection) mat.emissiveNode = reflection.mul(surface.z);
  return mat;
}

// Blender exports these primitives directly in axle space. Keep the caliper
// separate since it steers with the hub but does not spin with the rotor.
function join(parts) {
  const count = parts.reduce((n,p) => n + p.geometry.attributes.position.count,0);
  const indexCount = parts.reduce((n,p) => n + p.geometry.index.count,0);
  const index = count < 65535 ? new Uint16Array(indexCount) : new Uint32Array(indexCount);
  const position = new Float32Array(count*3);
  const normal = new Float32Array(count*3);
  const uv = new Float32Array(count*2);
  const color = new Float32Array(count*3);
  const surface = new Uint8Array(count*4);
  let base = 0, offset = 0;
  for (const { geometry, material } of parts) {
    const attrs = geometry.attributes;
    position.set(attrs.position.array, base*3);
    normal.set(attrs.normal.array, base*3);
    for (const i of geometry.index.array) index[offset++] = base+i;
    for (let i=0; i<attrs.position.count; i++) {
      const j = base+i;
      material.color.toArray(color, j*3);
      surface[j*4] = Math.round(material.roughness*255);
      surface[j*4+1] = Math.round(material.metalness*255);
      surface[j*4+2] = material.name === 'rim' ? 255 : 0;
      uv[j*2] = attrs.uv ? (attrs.uv.getX(i) + (material.name === 'disc' ? 1 : 0))*.5 : 28/1024;
      uv[j*2+1] = attrs.uv ? attrs.uv.getY(i) : 1-28/512;
    }
    base += attrs.position.count;
  }
  const g = new BufferGeometry();
  g.setIndex(new BufferAttribute(index,1));
  g.setAttribute('position',new BufferAttribute(position,3));
  g.setAttribute('normal',new BufferAttribute(normal,3));
  g.setAttribute('color',new BufferAttribute(color,3));
  g.setAttribute('wheelSurface',new BufferAttribute(surface,4,true));
  g.setAttribute('uv',new BufferAttribute(uv,2));
  return g;
}

export function batchWheels(fleet) {
  let map;
  for (const car of new Set(Object.values(fleet))) {
    if (!car.calipers) continue;
    let material;
    car.wheels.forEach((wheel,i) => {
      const parts = wheel.children.filter(p => p !== car.calipers[i]);
      map ??= wheelAtlas(parts);
      material ??= wheelMaterial(parts,map);
      const mesh = new Mesh(join(parts),material);
      mesh.castShadow = mesh.receiveShadow = true;
      wheel.remove(...parts);
      wheel.add(mesh);
    });
  }
}
