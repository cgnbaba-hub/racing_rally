import { groundTexture } from './ground.js';
import {
  BoxGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  DataTexture,
  DataUtils,
  DirectionalLight,
  FogExp2,
  HalfFloatType,
  HemisphereLight,
  InstancedMesh,
  LinearSRGBColorSpace,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  Quaternion,
  RGBAFormat,
  MirroredRepeatWrapping,
  SRGBColorSpace,
  TextureLoader,
  Vector3,
} from 'three/webgpu';
import { assetUrl } from '../assets.js';
import { createStageWorld } from '../world/stageWorld.js';
import { TEST_WALLS } from '../vehicle.js';
import { SURFACES } from '../surfaces.js';
export function drawTexture(e, t, n) {
  let r = document.createElement(`canvas`);
  r.width = e;
  r.height = t;
  n(r.getContext(`2d`));
  let i = new CanvasTexture(r);
  i.colorSpace = SRGBColorSpace;
  i.anisotropy = 4;
  return i;
}
export function addProps(e, t, n, r, i = true) {
  let a = new InstancedMesh(
    t,
    typeof n == `number`
      ? new MeshStandardMaterial({
          color: n,
        })
      : n,
    r.length,
  );
  let o = new Object3D();
  r.forEach(([e, t, n, r = 1, i = 1, s = 1, c = 0], l) => {
    o.position.set(e, t, n);
    o.rotation.y = c;
    o.scale.set(r, i, s);
    o.updateMatrix();
    a.setMatrixAt(l, o.matrix);
  });
  a.castShadow = i;
  a.receiveShadow = true;
  e.add(a);
  return a;
}
export async function createWorld(e, t, season = 'winter') {
  const summer = season === 'summer';
  let n = new TextureLoader();
  let [r, i, a] = await Promise.all(
    (summer ? ['alps-summer', null, 'pine-summer'] : ['alps', 'snow', 'pine']).map((name) =>
      name ? n.loadAsync(assetUrl(`/test/${name}.webp`)) : groundTexture('gravel'),
    ),
  );
  r.colorSpace = i.colorSpace = SRGBColorSpace;
  r.wrapS = MirroredRepeatWrapping;
  r.repeat.x = 4;
  r.offset.x = 0.64;
  e.background = new Color(3637701);
  let o = new Mesh(
    new CylinderGeometry(810, 810, 356, 160, 1, true),
    new MeshBasicMaterial({
      map: r,
      side: 1,
      fog: false,
      depthWrite: false,
    }),
  );
  o.scale.x = -1;
  o.renderOrder = 10;
  e.add(o);
  e.fog = new FogExp2(12834537, 0.0027);
  i.wrapS = i.wrapT = MirroredRepeatWrapping;
  i.repeat.set(40, 90);
  i.anisotropy = 2;
  let s = new Mesh(
    new PlaneGeometry(320, 720),
    new MeshStandardMaterial({
      map: i,
      bumpMap: i,
      bumpScale: 0.025,
      roughness: 0.88,
    }),
  );
  s.rotation.x = -Math.PI / 2;
  s.position.z = -250;
  s.receiveShadow = true;
  if (!t) {
    e.add(s);
  }
  let c = new DirectionalLight(16773080, 2.05);
  c.castShadow = true;
  c.shadow.mapSize.set(1024, 1024);
  Object.assign(c.shadow.camera, {
    left: -16,
    right: 16,
    bottom: -16,
    top: 16,
    near: 0.5,
    far: 90,
  });
  c.shadow.camera.updateProjectionMatrix();
  c.shadow.normalBias = 0.018;
  c.shadow.bias = -0.0003;
  e.add(c, c.target, summer ? new HemisphereLight(0xe2efff, 0x8d9a6c, 1.7) : new HemisphereLight(15003647, 12242409, 1.66));
  let l = (function () {
    let e = new Uint16Array(131072);
    let t = new Vector3(-24, 18, -12).normalize();
    let n = new Vector3();
    let r = new Color(0.24, 0.47, 0.92);
    let i = new Color(1.3, 1.5, 1.75);
    let a = new Color(0.67, 0.74, 0.88);
    let o = new Color();
    let s = 0;
    for (let c = 0; c < 128; c++) {
      let l = ((c + 0.5) / 128 - 0.5) * Math.PI;
      for (let c = 0; c < 256; c++) {
        let u = ((c + 0.5) / 256 - 0.5) * 2 * Math.PI;
        n.set(Math.cos(l) * Math.cos(u), Math.sin(l), Math.cos(l) * Math.sin(u));
        let d = Math.max(0, n.dot(t));
        let f = d ** 3800 * 80 + d ** 30 * 1.6;
        o.copy(i).lerp(n.y > 0 ? r : a, Math.sqrt(Math.abs(n.y)));
        for (let t of [o.r + f, o.g + f * 0.91, o.b + f * 0.77, 1]) {
          e[s++] = DataUtils.toHalfFloat(t);
        }
      }
    }
    let c = new DataTexture(e, 256, 128, RGBAFormat, HalfFloatType);
    c.mapping = 303;
    c.colorSpace = LinearSRGBColorSpace;
    c.needsUpdate = true;
    return c;
  })();
  e.environmentIntensity = 0.22;
  let u;
  let d = t ? await createStageWorld(e, t, i, a, season) : null;
  if (t) {
    const air = summer ? 0xbdd6ea : 13229808;
    e.fog = new FogExp2(air, summer ? 0.0036 : 0.0065);
    e.background = new Color(air);
  } else {
    (function (e) {
      let t = [];
      for (let t of [-100, -200, -400]) {
        let n = [];
        for (let e = -24; e < 24; e++) {
          n.push([e + 0.5, 0.009, t, 0.92, 0.012, t === -400 ? 0.7 : 0.24]);
        }
        addProps(e, new BoxGeometry(), t === -400 ? 14818098 : 1461896, n, false);
      }
      for (let e = 0; e < 28; e++) {
        let n = Math.sin(e * 0.5) * 8;
        for (let r of [-1, 1]) {
          t.push([n + r * 5.5, 0, -e * 17 - 4]);
        }
      }
      for (let e of [-1, 1]) {
        for (let n = 0; n < 20; n++) {
          let r = (n * Math.PI) / 10;
          t.push([e * 58 + Math.sin(r) * 26, 0, Math.cos(r) * 26 - 43]);
        }
      }
      let n = new BoxGeometry();
      addProps(
        e,
        n,
        2698032,
        t.map(([e, , t]) => [e, 0.033, t, 0.43, 0.066, 0.43, 0.15]),
      );
      addProps(
        e,
        new CylinderGeometry(0.041, 0.17, 0.62, 16),
        16730888,
        t.map(([e, , t]) => [e, 0.37, t]),
      );
      for (let n of [0.31, 0.5]) {
        let r = 0.174 - (n - 0.06) * 0.208;
        addProps(
          e,
          new CylinderGeometry(r - 0.01, r + 0.01, 0.1, 16),
          16777215,
          t.map(([e, , t]) => [e, n, t]),
        );
      }
      let r = drawTexture(256, 1024, (e) => {
        e.fillStyle = `#e92330`;
        e.fillRect(0, 0, 256, 1024);
        e.fillStyle = `white`;
        e.translate(170, 947);
        e.rotate(-Math.PI / 2);
        e.font = `italic 900 164px sans-serif`;
        e.fillText(`RALLY`, 0, 0, 600);
        e.transform(1, 0, -0.32, 1, 0, 0);
        for (let t = 0; t < 3; t++) {
          e.fillRect(665 + t * 58, -120, 38, 120);
        }
      });
      let i = new MeshBasicMaterial({
        map: r,
        side: 2,
      });
      let a = [];
      for (let t of [-1, 1]) {
        for (let n of [9, 25, 47, 100, 210, 320, 430]) {
          let r = t * (n < 50 ? 9.5 : 16) - 2;
          let o = new Mesh(new PlaneGeometry(1.04, 4.16), i);
          o.position.set(r + 0.54, 2.9, -n);
          o.rotation.y = 0.16;
          e.add(o);
          a.push([r, 2.5, -n]);
        }
      }
      addProps(e, new CylinderGeometry(0.025, 0.038, 5, 8), 3424594, a);
      addProps(
        e,
        n,
        16120575,
        TEST_WALLS.map(([e, t, n, r]) => [e, 0.65, t, n * 2, 1.3, r * 2]),
      );
      let o = [];
      for (let e = -578; e < 85; e += 8) {
        for (let t of [-1, 1]) {
          o.push([t * 139.95, 0.72, e, 0.11, 0.34, 4]);
        }
      }
      for (let e = -138; e < 140; e += 8) {
        for (let t of [-579.95, 84.95]) {
          o.push([e, 0.72, t, 4, 0.34, 0.11]);
        }
      }
      addProps(e, n, 14891824, o, false);
    })(e);
    u = (function (e, t) {
      let n = 37;
      let r = () => (n = (n * 16807) % 2147483647) / 2147483647;
      let i = [];
      for (let e = 0; e < 950; e++) {
        let t = r() > 0.5 ? 1 : -1;
        let n = e < 700 ? t * (145 + r() * 70) : (r() - 0.5) * 390;
        let a = e < 700 ? -610 + r() * 730 : (t > 0 ? 95 : -590) + t * 60 * r();
        let o = 6 + r() * 13;
        let s = (e < 700 ? Math.PI / 2 : 0) + (r() - 0.5) * 0.7;
        i.push([n, o / 2 - 0.5, a, o * (0.39 + r() * 0.16), o, 1, s]);
      }
      let a = new MeshBasicMaterial({
        map: t,
        alphaTest: 0.42,
        side: 2,
      });
      t.colorSpace = SRGBColorSpace;
      return addProps(e, new PlaneGeometry(), a, i, false);
    })(e, a);
    (function (e) {
      let t = drawTexture(1024, 1024, (e) => {
        e.strokeStyle = `rgba(53,69,88,0.26)`;
        e.lineWidth = 2.1;
        for (let t of [0, 1]) {
          for (let n of [504, 520]) {
            e.beginPath();
            e.moveTo(n + t * 4, 1024);
            e.bezierCurveTo(n + t * 3, 700, n + 15, 520, n + t * 22, 330);
            e.bezierCurveTo(n + 50, 160, n + 75, 80, n + 50, 0);
            e.stroke();
          }
        }
        e.strokeStyle = `rgba(75,95,115,0.21)`;
        for (let t = 0; t < 7; t++) {
          e.beginPath();
          e.arc(720 + t * 6, 400 + t * 8, 250 + (t % 2) * 16, 0.9, 5.6);
          e.stroke();
        }
      });
      let n = new Mesh(
        new PlaneGeometry(100, 100),
        new MeshBasicMaterial({
          transparent: true,
          map: t,
          depthWrite: false,
        }),
      );
      n.rotation.x = -Math.PI / 2;
      n.position.set(-0.7, 0.006, -24);
      e.add(n);
    })(e);
  }
  let f = drawTexture(128, 256, (e) => {
    e.filter = `blur(9px)`;
    e.fillStyle = `#081529`;
    e.fillRect(21, 25, 86, 206);
  });
  let p = new Mesh(
    new PlaneGeometry(2.6, 5.1),
    new MeshBasicMaterial({
      map: f,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    }),
  );
  p.rotation.x = -Math.PI / 2;
  e.add(p);
  let m = drawTexture(160, 256, (e) => {
    e.filter = `blur(5px)`;
    e.fillStyle = `#152947`;
    e.beginPath();
    e.roundRect(17, 15, 126, 226, 26);
    e.fill();
  });
  let h = new Mesh(
    new PlaneGeometry(2.7, 5.1),
    new MeshBasicMaterial({
      map: m,
      transparent: true,
      depthWrite: false,
      opacity: 0.32,
    }),
  );
  e.add(h);
  let g = new Vector3(-24, 18, -12);
  let _ = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2);
  let v = new Quaternion();
  let y = new Vector3(0, 1, 0);
  let b = new Quaternion();
  let x = s.material;
  let S = i.clone();
  S.anisotropy = 1;
  let C = new MeshStandardMaterial({
    map: S,
  });
  return (n, r, i, a, f, m, S) => {
    let w = !f.shadowSize;
    d?.(n, m, f, S);
    if (u) {
      u.count = Math.round(u.instanceMatrix.count * f.density);
    }
    e.environment = f.post ? l : null;
    c.castShadow = !w;
    if (!w) {
      c.shadow.mapSize.setScalar(f.shadowSize);
    }
    s.material = w ? C : x;
    s.material.color.set(SURFACES[i].color);
    s.material.roughness = i === `ice` || i === `wet` ? 0.24 : 0.88;
    let T = t?.contact(n, m);
    p.position.set(n.x, (T?.height ?? 0) + 0.025, n.z);
    v.setFromUnitVectors(y, T?.normal ?? y);
    p.quaternion.copy(v).multiply(b.setFromAxisAngle(y, r)).multiply(_);
    h.visible = w;
    if (w) {
      h.quaternion.copy(p.quaternion);
      h.position.set(0.83, 0, 0.415).applyQuaternion(v).add(p.position);
    }
    c.target.position.copy(n);
    c.position.copy(n).add(g);
    o.position.copy(a.position).y += 147;
  };
}
