import {
  CanvasTexture, Float32BufferAttribute, MeshStandardNodeMaterial, SRGBColorSpace,
} from 'three/webgpu';
import { equirectUV, normalView, positionViewDirection, reflectVector, texture } from 'three/tsl';

// Both faces of each disc use the same radial coordinates, centred on the axle.
// Circular tool marks, drilled rows and moulded sidewall bands need no extra meshes.
export function radialUV(geometry, radius) {
  const p = geometry.attributes.position;
  const uv = new Float32Array(2*p.count);
  for (let i=0; i<p.count; i++) {
    uv[i*2] = .5 + p.getZ(i)/radius*.49;
    uv[i*2+1] = .5 + p.getY(i)/radius*.49;
  }
  geometry.setAttribute('uv', new Float32BufferAttribute(uv,2));
}

function wheelMap(disc) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.translate(256,256);
  ctx.fillStyle = disc ? '#cacaca' : '#e5e5e5';
  ctx.fillRect(-256,-256,512,512);
  const arc = (radius, shade, width) => {
    ctx.beginPath();
    ctx.arc(0,0,radius,0,Math.PI*2);
    ctx.lineWidth = width;
    ctx.strokeStyle = shade;
    ctx.stroke();
  };
  if (disc) {
    for (let r=42; r<252; r+=2) arc(r, r%6 ? '#ffffff55' : '#22283044',1);
    arc(65,'#555963',54);
    for (let i=0; i<34; i++) {
      ctx.rotate(Math.PI/17);
      for (let j=0; j<4; j++) {
        ctx.fillStyle='#1c1d21';
        ctx.beginPath();
        ctx.arc(125+26*j,j*j*2.7,4.1,0,2*Math.PI);
        ctx.fill();
      }
    }
  } else {
    for (const r of [172,179,221,227,237,245]) arc(r,'#878788',2);
    for (let i=0; i<80; i++) {
      ctx.rotate(Math.PI/40);
      ctx.fillStyle='#a5a5a5';
      ctx.fillRect(229,0,13,2);
      if(i%20===0) {
        ctx.rotate(Math.PI/2);
        ctx.font='bold 14px sans-serif';
        ctx.textAlign='center';
        ctx.fillStyle='#ffffff';
        ctx.fillText(i%40 ? 'RADIAL' : 'SPORT',0,-194);
        ctx.rotate(-Math.PI/2);
      }
    }
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 2;
  return map;
}

// Compact tier: a single world-space lookup with a Fresnel term, restricted to
// reflective trim. No scene-wide PMREM lighting or extra pass on mobile.
function compactCoat(material, probe, glass) {
  const coat = new MeshStandardNodeMaterial().copy(material);
  const angle = normalView.dot(positionViewDirection).abs().oneMinus().pow(4);
  const fresnel = angle.mul(glass ? .61 : .36).add(glass ? .105 : .036);
  coat.emissiveNode = texture(probe, equirectUV(reflectVector)).rgb.mul(fresnel);
  return coat;
}

export function finishFleet(fleet, spec, probe) {
  const maps = new Map();
  const lamps = new Set();
  for (const [level, car] of Object.entries(fleet)) {
    if (!car.label.startsWith('Blender · ')) continue;
    const compact = level === 'low';
    const tuned = new Map();
    car.root.traverse(part => {
      if (!part.isMesh) return;
      const original = part.material;
      const name = original.name;
      if (name === 'tyre' || name === 'disc') {
        let radius = spec.wheelRadius;
        if (name === 'disc') {
          const pos = part.geometry.attributes.position;
          radius = .001;
          for (let i=0; i<pos.count; i++) radius = Math.max(radius,Math.hypot(pos.getY(i),pos.getZ(i)));
        }
        radialUV(part.geometry,radius);
        if (!maps.has(name)) maps.set(name,wheelMap(name === 'disc'));
        original.map = maps.get(name);
      }
      if (tuned.has(original)) {
        part.material = tuned.get(original);
        return;
      }
      const glass = name === 'glass' || name === 'crystal';
      const paint = name === 'paint' || name.startsWith('#');
      if (glass) {
        original.roughness = .085;
        original.metalness = .19;
        original.opacity = name === 'glass' ? .67 : .29;
        original.color.setHex(name === 'glass' ? 0x172434 : 0x9eb5c2);
      } else if (paint) {
        original.metalness = compact ? .28 : .44;
        original.roughness = name === 'paint' ? .235 : .29;
        if (original.isMeshPhysicalMaterial) {
          original.clearcoat = 1;
          original.clearcoatRoughness = .085;
        }
      } else if (name === 'rim' || name === 'steel') {
        original.metalness = compact ? .53 : .86;
        original.roughness = .255;
      } else if (name === 'red') {
        lamps.add(original);
        original.emissive.setHex(0xff0712);
        original.emissiveIntensity = .42;
        original.roughness = .18;
      } else if (name === 'tyre') {
        original.color.setHex(0x27272b);
        original.roughness = .81;
      }
      if (compact && (glass || paint || name === 'rim' || name === 'steel')) {
        part.material = compactCoat(original,probe,glass);
      }
      tuned.set(original,part.material);
    });
  }
  return braking => {
    for (const lamp of lamps) lamp.emissiveIntensity = braking ? 2.85 : .42;
  };
}
