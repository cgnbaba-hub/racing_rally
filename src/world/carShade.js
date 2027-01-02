import { Mesh, MeshBasicMaterial, PlaneGeometry } from 'three/webgpu';
import { drawTexture } from './world.js';

// All distances are in metres in the car's local XZ plane. Include a soft
// floor shadow and four much narrower contact patches in one transparent draw.
export function carShade(spec) {
  const { width, length, track, wheelbase } = spec;
  const span = width + 1.1, depth = length + 1.4;
  const map = drawTexture(192,320,ctx => {
    ctx.translate(96,160);
    ctx.scale(192/span,320/depth);
    function pool(x,z,rx,rz,density,core) {
      ctx.save();
      ctx.translate(x,z);
      ctx.scale(rx,rz);
      const gradient = ctx.createRadialGradient(0,0,0,0,0,1);
      gradient.addColorStop(0,'rgba(6,10,17,'+density+')');
      gradient.addColorStop(core,'rgba(8,12,20,'+density*.85+')');
      gradient.addColorStop(1,'rgba(14,21,31,0)');
      ctx.fillStyle = gradient;
      ctx.fillRect(-1,-1,2,2);
      ctx.restore();
    }
    pool(0,0,span*.49,depth*.5,.8,.54);
    for (const axle of [-1,1]) {
      const z = axle*wheelbase/2;
      pool(0,z,width*.63,(length-wheelbase)*.84,.73,.44);
      for (const side of [-1,1]) {
        const x = side*track/2;
        pool(x,z,.37,.48,.86,.28);
        pool(x,z,.19,.21,1,.47);
      }
    }
  });
  const shade = new Mesh(new PlaneGeometry(span,depth),
    new MeshBasicMaterial({ map, transparent:true, depthWrite:false }));
  shade.rotation.order = 'YXZ';
  shade.rotation.x = -Math.PI/2;
  return shade;
}
