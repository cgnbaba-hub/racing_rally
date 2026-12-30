import { groundTexture } from './ground.js';
import {
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  MirroredRepeatWrapping,
  SRGBColorSpace,
  TextureLoader,
  Uint8BufferAttribute,
  Vector3,
} from 'three/webgpu';
import { assetUrl } from '../assets.js';
import { SURFACES } from '../surfaces.js';
export function signTexture(e, t, n = `#ffffff`) {
  let r = document.createElement(`canvas`);
  r.width = 1024;
  r.height = 256;
  let i = r.getContext(`2d`);
  i.fillStyle = t;
  i.fillRect(0, 0, r.width, r.height);
  i.strokeStyle = n;
  i.lineWidth = 8;
  i.strokeRect(15, 15, r.width - 30, r.height - 30);
  i.fillStyle = n;
  i.font = `bold ${e.length > 18 ? 92 : e.length > 12 ? 112 : 140}px Arial, sans-serif`;
  i.textAlign = `center`;
  i.textBaseline = `middle`;
  i.fillText(e, 512, 132, 940);
  let a = new CanvasTexture(r);
  a.colorSpace = SRGBColorSpace;
  a.anisotropy = 4;
  return a;
}
export function chevronTexture(e) {
  let t = document.createElement(`canvas`);
  t.width = 512;
  t.height = 224;
  let n = t.getContext(`2d`);
  n.fillStyle = `#f5f6f1`;
  n.fillRect(0, 0, 512, 224);
  n.strokeStyle = `#b61825`;
  n.lineWidth = 34;
  for (let t = -130; t < 670; t += 165) {
    n.beginPath();
    if (e > 0) {
      n.moveTo(t, -30);
      n.lineTo(t + 110, 112);
      n.lineTo(t, 254);
    } else {
      n.moveTo(t + 110, -30);
      n.lineTo(t, 112);
      n.lineTo(t + 110, 254);
    }
    n.stroke();
  }
  n.strokeStyle = `#38424b`;
  n.lineWidth = 12;
  n.strokeRect(6, 6, 500, 212);
  let r = new CanvasTexture(t);
  r.colorSpace = SRGBColorSpace;
  r.anisotropy = 4;
  return r;
}
export async function loadStageFile(e) {
  let t = await fetch(assetUrl(`/stage/${e}`));
  if (!t.ok) {
    throw Error(`${e} ${t.status}`);
  }
  return t;
}
export function makeGeometry(e, t, n) {
  let r = new BufferGeometry();
  r.setAttribute(`position`, new Float32BufferAttribute(e, 3));
  r.setAttribute(`uv`, new Float32BufferAttribute(t, 2));
  r.setIndex(n);
  r.computeVertexNormals();
  return r;
}
export function addInstances(e, t, n, r) {
  if (!r.length) {
    return;
  }
  let i = new InstancedMesh(t, n, r.length);
  let a = new Object3D();
  r.forEach(([e, t, n, r, o, s, c], l) => {
    a.position.set(e, t, n);
    a.scale.set(r, o, s);
    a.rotation.y = c;
    a.updateMatrix();
    i.setMatrixAt(l, a.matrix);
  });
  e.add(i);
  return i;
}
export async function createStageWorld(e, t, n, r, season = 'winter') {
  const summer = season === 'summer';
  let [i, a, o] = await Promise.all([
    loadStageFile(`terrain.json`).then((e) => e.json()),
    loadStageFile(`height.bin`).then((e) => e.arrayBuffer()),
    new TextureLoader().loadAsync(assetUrl(`/stage/ortho.jpg`)),
  ]);
  let s = (function (e, t, n) {
    let r = [...t].sort((e, t) => e.distance - t.distance);
    if (r.length < 2) {
      return () => {};
    }
    let i = r[0].distance;
    let a = r[r.length - 1].distance;
    let o = [];
    let s = (e) => {
      let t = Math.max(0, Math.floor((e - i) / 240));
      while (o.length <= t) {
        let e = i + o.length * 240;
        o.push({
          group: new Group(),
          from: e,
          to: e + 240,
          batches: new Map(),
        });
      }
      return o[t];
    };
    let c = (e, t, n, r, i, a = 1, o = 1, c = 1, l = 0, u = 0) => {
      let d = s(t);
      let f = d.batches.get(e);
      if (!f) {
        d.batches.set(e, (f = []));
      }
      f.push({
        x: n,
        y: r,
        z: i,
        sx: a,
        sy: o,
        sz: c,
        yaw: l,
        pitch: u,
      });
    };
    let l = (e, t, n) => ({
      x: e.x + e.rightX * t * n,
      z: e.z + e.rightZ * t * n,
    });
    let u = (e) => {
      let t = Math.max(i, Math.min(a, e));
      let n = 0;
      let o = r.length - 1;
      while (n + 1 < o) {
        let e = (n + o) >>> 1;
        if (r[e].distance <= t) {
          n = e;
        } else {
          o = e;
        }
      }
      let s = r[n];
      let c = r[o];
      let l = Math.max(0.001, c.distance - s.distance);
      let u = Math.max(0, Math.min(1, (t - s.distance) / l));
      let d = r[Math.max(0, n - 2)];
      let f = r[Math.min(r.length - 1, o + 2)];
      let p = f.x - d.x;
      let m = f.z - d.z;
      let h = Math.hypot(p, m) || 1;
      let g = p / h;
      let _ = m / h;
      return {
        x: s.x + (c.x - s.x) * u,
        y: s.y + (c.y - s.y) * u,
        z: s.z + (c.z - s.z) * u,
        width: s.width + (c.width - s.width) * u,
        distance: t,
        tx: g,
        tz: _,
        rightX: -_,
        rightZ: g,
        yaw: Math.atan2(-g, -_),
      };
    };
    let d = (e) => {
      let t = u(e - 15);
      let n = u(e + 15);
      return Math.atan2(t.tx * n.tz - t.tz * n.tx, t.tx * n.tx + t.tz * n.tz);
    };
    let f = new BoxGeometry(1, 1, 1);
    let p = new CylinderGeometry(0.5, 0.5, 1, 8);
    let m = {
      reflector: new MeshStandardMaterial({
        color: 15132639,
        roughness: 0.76,
      }),
      black: new MeshStandardMaterial({
        color: 2106922,
        roughness: 0.85,
      }),
      red: new MeshStandardMaterial({
        color: 13050156,
        roughness: 0.69,
      }),
      amber: new MeshStandardMaterial({
        color: 15833915,
        roughness: 0.38,
        emissive: 5316608,
      }),
      steel: new MeshStandardMaterial({
        color: 9542560,
        metalness: 0.76,
        roughness: 0.35,
      }),
      darkSteel: new MeshStandardMaterial({
        color: 3949899,
        metalness: 0.62,
        roughness: 0.48,
      }),
    };
    let h = {
      post: [f, m.reflector],
      postBlack: [f, m.black],
      reflector: [f, m.amber],
      snowPole: [p, m.red],
      snowPoleTip: [p, m.reflector],
      railBeam: [f, m.steel],
      railLip: [f, m.darkSteel],
      railPost: [f, m.darkSteel],
      signPost: [p, m.darkSteel],
      gatePillar: [f, m.red],
      gateStripe: [f, m.reflector],
      gateTop: [f, m.darkSteel],
    };
    for (let e = i + 16; e < a - 6; e += 27) {
      let t = u(e);
      for (let n of [-1, 1]) {
        let r = l(t, n, t.width / 2 + 1.15);
        c(`post`, e, r.x, t.y + 0.55, r.z, 0.115, 1.28, 0.115, t.yaw);
        c(`postBlack`, e, r.x, t.y + 1.04, r.z, 0.12, 0.23, 0.12, t.yaw);
        let i = l(t, n, t.width / 2 + 1.08);
        c(`reflector`, e, i.x, t.y + 1.07, i.z, 0.095, 0.1, 0.035, t.yaw);
      }
    }
    for (let e = i + 38; e < a - 5; e += 54) {
      let t = u(e);
      for (let n of [-1, 1]) {
        let r = l(t, n, t.width / 2 + 1.65);
        if (summer) {
          continue;
        }
        c(`snowPole`, e, r.x, t.y + 0.92, r.z, 0.035, 1.84, 0.035);
        c(`snowPoleTip`, e, r.x, t.y + 1.75, r.z, 0.042, 0.15, 0.042);
      }
    }
    let g = 0;
    for (let e = i + 15; e < a - 15; e += 8) {
      let t = d(e);
      let n = Math.abs(t) > 0.25 ? -Math.sign(t) : 0;
      if (!n) {
        g = 0;
        continue;
      }
      let r = u(e);
      let i = u(Math.min(a, e + 8));
      let o = l(r, n, r.width / 2 + 1.32);
      let s = l(i, n, i.width / 2 + 1.32);
      let f = Math.atan2(-(s.x - o.x), -(s.z - o.z));
      let p = Math.atan2(i.y - r.y, Math.hypot(s.x - o.x, s.z - o.z));
      let m = Math.hypot(s.x - o.x, s.z - o.z, i.y - r.y) + 0.12;
      let h = (o.x + s.x) / 2;
      let _ = (o.z + s.z) / 2;
      let v = (r.y + i.y) / 2;
      c(`railBeam`, e, h, v + 0.78, _, 0.14, 0.31, m, f, p);
      c(`railLip`, e, h, v + 0.97, _, 0.18, 0.055, m, f, p);
      c(`railPost`, e, o.x, r.y + 0.43, o.z, 0.12, 0.88, 0.12);
      if (g !== n) {
        c(`railPost`, e, s.x, i.y + 0.43, s.z, 0.12, 0.88, 0.12);
      }
      g = n;
    }
    let _ = {
      '-1': new MeshBasicMaterial({
        map: chevronTexture(-1),
        side: 2,
      }),
      1: new MeshBasicMaterial({
        map: chevronTexture(1),
        side: 2,
      }),
    };
    let v = -Infinity;
    for (let e = i + 20; e < a - 20; e += 12) {
      let t = d(e);
      if (Math.abs(t) < 0.49 || e - v < 27) {
        continue;
      }
      let n = u(e);
      let r = l(n, -Math.sign(t), n.width / 2 + 2.15);
      let i = new Mesh(new PlaneGeometry(1.85, 0.82), _[String(Math.sign(t))]);
      i.position.set(r.x, n.y + 1.25, r.z);
      i.rotation.y = n.yaw;
      s(e).group.add(i);
      for (let t of [-0.61, 0.61]) {
        let i = r.x + n.rightX * t;
        let a = r.z + n.rightZ * t;
        c(`signPost`, e, i, n.y + 0.48, a, 0.042, 0.96, 0.042);
      }
      v = e;
    }
    let y = [...n].filter((e) => Number.isFinite(e.distance)).sort((e, t) => e.distance - t.distance);
    if (!y.some((e) => /tannensee/i.test(e.name))) {
      y.push({
        name: `Tannensee`,
        distance: a,
      });
    }
    let b = new MeshBasicMaterial({
      map: (function () {
        let e = document.createElement(`canvas`);
        e.width = 256;
        e.height = 256;
        let t = e.getContext(`2d`);
        t.fillStyle = `#c81d2c`;
        t.fillRect(0, 0, 256, 256);
        t.fillStyle = `#ffffff`;
        t.fillRect(104, 48, 48, 160);
        t.fillRect(48, 104, 160, 48);
        let n = new CanvasTexture(e);
        n.colorSpace = SRGBColorSpace;
        return n;
      })(),
      side: 2,
    });
    for (let e of y) {
      let t = Math.max(i, Math.min(a - 3, e.distance + 16));
      let n = u(t);
      let r = n.width / 2 + 1.35;
      let o = /tannensee|ziel|finish/i.test(e.name) || t >= a - 5 ? `ZIEL · TANNENSEE` : e.name.toUpperCase();
      let d = new Mesh(
        new PlaneGeometry(r * 2 + 0.7, 0.82),
        new MeshBasicMaterial({
          map: signTexture(o, `#ba1e2b`),
          side: 2,
        }),
      );
      d.position.set(n.x, n.y + 4.25, n.z);
      d.rotation.y = n.yaw;
      s(t).group.add(d);
      c(`gateTop`, t, n.x, n.y + 4.25, n.z, r * 2 + 0.9, 0.94, 0.12, n.yaw);
      d.position.x -= n.tx * 0.07;
      d.position.z -= n.tz * 0.07;
      for (let e of [-1, 1]) {
        let i = l(n, e, r);
        c(`gatePillar`, t, i.x, n.y + 2.2, i.z, 0.24, 4.4, 0.24, n.yaw);
        for (let e of [0.8, 1.8, 2.8, 3.8]) {
          c(`gateStripe`, t, i.x, n.y + e, i.z, 0.255, 0.16, 0.255, n.yaw);
        }
        let a = l(n, e, r + 0.52);
        c(`signPost`, t, a.x, n.y + 2.05, a.z, 0.045, 4.1, 0.045);
        let o = new Mesh(new PlaneGeometry(0.66, 0.66), b);
        o.position.set(a.x + n.rightX * e * 0.34, n.y + 3.72, a.z + n.rightZ * e * 0.34);
        o.rotation.y = n.yaw;
        s(t).group.add(o);
      }
      let f = Math.max(i + 8, t - 36);
      if (f < t - 6) {
        let t = u(f);
        let n = l(t, 1, t.width / 2 + 2.25);
        c(`signPost`, f, n.x, t.y + 1.12, n.z, 0.055, 2.24, 0.055);
        let r = new Mesh(
          new PlaneGeometry(2.35, 0.62),
          new MeshBasicMaterial({
            map: signTexture(e.name, `#164f94`),
            side: 2,
          }),
        );
        r.position.set(n.x, t.y + 2.05, n.z);
        r.rotation.y = t.yaw;
        s(f).group.add(r);
      }
    }
    let x = new Object3D();
    let S = new MeshStandardMaterial({
      roughness: 0.62,
    });
    for (let e of o) {
      for (let t of [f, p]) {
        let n = [...e.batches].filter(([e]) => h[e][0] === t);
        let r = n.reduce((e, [, t]) => e + t.length, 0);
        if (!r) {
          continue;
        }
        let i = new InstancedMesh(t, S, r);
        let a = 0;
        for (let [e, t] of n) {
          let n = h[e][1].color;
          for (let e of t) {
            x.position.set(e.x, e.y, e.z);
            x.rotation.set(e.pitch, e.yaw, 0, `YXZ`);
            x.scale.set(e.sx, e.sy, e.sz);
            x.updateMatrix();
            i.setMatrixAt(a, x.matrix);
            i.setColorAt(a++, n);
          }
        }
        i.instanceMatrix.needsUpdate = true;
        i.castShadow = false;
        i.receiveShadow = true;
        e.group.add(i);
      }
      e.batches.clear();
    }
    return (t, n = 400) => {
      for (let r of o) {
        let i = r.to >= t - 85 && r.from <= t + n;
        if (i && !r.group.parent) {
          e.add(r.group);
        } else if (!i && r.group.parent) {
          e.remove(r.group);
        }
      }
    };
  })(e, t.points, t.checkpoints);
  let c = (function (e, t, n) {
    let r = document.createElement(`canvas`);
    r.width = r.height = 1024;
    let i = r.getContext(`2d`);
    i.drawImage(n.image, 0, 0, 1024, 1024);
    if (!summer) {
      i.fillStyle = `rgba(68,86,107,0.19)`;
      i.fillRect(0, 0, 1024, 1024);
    }
    for (let e of [340, 684]) {
      let t = i.createLinearGradient(e - 100, 0, e + 100, 0);
      for (let [e, n] of [
        [0, 0],
        [0.25, 0.1],
        [0.33, 0.3],
        [0.4, 0.2],
        [0.6, 0.2],
        [0.68, 0.28],
        [0.8, 0.1],
        [1, 0],
      ]) {
        t.addColorStop(e, summer ? `rgba(28,27,25,${n})` : `rgba(35,55,79,${n})`);
      }
      i.fillStyle = t;
      i.fillRect(e - 100, 0, 200, 1024);
    }
    let a = i.createLinearGradient(0, 0, 1024, 0);
    for (let [e, t] of [
      [0, 0.36],
      [0.1, 0.05],
      [0.25, 0],
      [0.75, 0],
      [0.9, 0.05],
      [1, 0.36],
    ]) {
      a.addColorStop(e, summer ? `rgba(70,62,44,${t})` : `rgba(32,66,104,${t})`);
    }
    i.fillStyle = a;
    i.fillRect(0, 0, 1024, 1024);
    let o = 71;
    let s = () => (o = (o * 16807) % 2147483647) / 2147483647;
    for (let e = 0; e < 10000; e++) {
      let e = s() * 1024;
      let t = Math.abs(Math.abs(e - 512) - 172) < 54;
      i.fillStyle = s() > 0.5 ? `rgba(255,255,255,0.16)` : `rgba(57,75,92,0.10)`;
      i.fillRect(e, s() * 1024, 1 + s() * 3, t ? 4 + s() * 21 : s() * 4);
    }
    let c = new CanvasTexture(r);
    c.colorSpace = SRGBColorSpace;
    c.anisotropy = 4;
    c.wrapT = MirroredRepeatWrapping;
    let l = new MeshStandardMaterial({
      map: c,
      roughness: 0.77,
      vertexColors: true,
    });
    let u = summer ? groundTexture('grass') : n.clone();
    u.wrapS = u.wrapT = MirroredRepeatWrapping;
    u.repeat.set(1, 1);
    let d = new MeshStandardMaterial({
      map: u,
      roughness: 0.96,
      side: 2,
    });
    let f = [];
    for (let t = 0; t < e.points.length - 1; t += 80) {
      let n = [];
      let r = [];
      let i = [];
      let a = [];
      let o = [];
      let s = [];
      let c = [];
      let u = e.points.slice(t, t + 80 + 1);
      u.forEach((e, t) => {
        let l = new Color(SURFACES[e.surface].color);
        for (let t of [-1, 1]) {
          let i = t * e.side.x;
          let c = t * e.side.z;
          let u = e.width / 2;
          n.push(e.x + u * i, e.y, e.z + u * c);
          r.push((t + 1) / 2, e.distance / 8);
          a.push(l.r, l.g, l.b);
          let d = (summer ? 0.3 : 0.45) + Math.sin(e.distance * 0.8 + t) * 0.075 + Math.sin(e.distance * 0.3) * 0.07;
          for (let [t, n] of [
            [-0.03, -0.015],
            [0.32, 0.06],
            [0.57, d],
            [1.1, d + 0.09],
            [2, 0.22],
            [3.1, -0.12],
            [3.5, -4],
          ]) {
            o.push(e.x + (u + t) * i, e.y + n, e.z + (u + t) * c);
            s.push(t / 4, e.distance / 6);
          }
        }
        if (!t) {
          return;
        }
        let u = (t - 1) * 2;
        i.push(u, u + 1, u + 2, u + 1, u + 3, u + 2);
        for (let e = 0; e < 13; e++) {
          if (e === 6) {
            continue;
          }
          let n = (t - 1) * 14 + e;
          c.push(n, n + 1, n + 14, n + 1, n + 15, n + 14);
        }
      });
      let p = makeGeometry(n, r, i);
      p.setAttribute(`color`, new Float32BufferAttribute(a, 3));
      let m = new Mesh(p, l);
      let h = new Mesh(makeGeometry(o, s, c), d);
      m.receiveShadow = h.receiveShadow = true;
      f.push({
        center: u[Math.floor(u.length / 2)].distance,
        road: m,
        edges: h,
      });
    }
    let p;
    return (e, n, r) => {
      if (p !== r) {
        l.vertexColors = r === undefined;
        l.color.set(r ? SURFACES[r].color : 16777215);
        l.needsUpdate = true;
        p = r;
      }
      for (let { center: r, road: i, edges: a } of f) {
        let o = Math.abs(r - e) < n + 180;
        if (o && !i.parent) {
          t.add(i, a);
        } else if (!o && i.parent) {
          t.remove(i, a);
        }
      }
    };
  })(t, e, n);
  let l = new Int16Array(a);
  let { size: u, atlasSize: d } = i;
  if (l.length !== i.tiles.length * 2690) {
    throw Error(`Terrain-Kacheln unvollständig`);
  }
  let f = document.createElement(`canvas`);
  f.width = f.height = d;
  let p = f.getContext(`2d`);
  p.drawImage(o.image, 0, 0);
  let m = p.getImageData(0, 0, d, d);
  let h = m.data;
  let g = new Uint8Array(d ** 2);
  for (let e = 0; e < h.length; e += 4) {
    let t = h[e] * 0.3 + h[e + 1] * 0.55 + h[e + 2] * 0.15;
    g[e / 4] = +(t < 91 && h[e + 1] > h[e] * 0.92 && h[e + 1] > h[e + 2] * 0.98);
    let n = h[e + 2] > h[e] * 1.25 && h[e + 1] > h[e] * 1.15 ? 155 + t * 0.35 : 146 + Math.min(99, t * 0.87);
    if (summer) {
      // Das Luftbild ist eine Sommeraufnahme und wird nur aufgehellt.
      h[e] = 255 * (h[e] / 255) ** 0.78;
      h[e + 1] = 255 * (h[e + 1] / 255) ** 0.76;
      h[e + 2] = 255 * (h[e + 2] / 255) ** 0.86;
      continue;
    }
    h[e] = n - 12;
    h[e + 1] = n;
    h[e + 2] = n + 15;
  }
  p.putImageData(m, 0, 0);
  o.dispose();
  let _ = new CanvasTexture(f);
  _.colorSpace = SRGBColorSpace;
  let v = new MeshBasicMaterial({
    map: _,
    vertexColors: true,
    side: 2,
  });
  let y = new Vector3(-24, 18, -12).normalize();
  let b = new BoxGeometry();
  let x = (function () {
    let e = document.createElement(`canvas`);
    e.width = 256;
    e.height = 128;
    let t = e.getContext(`2d`);
    t.fillStyle = `#8c6349`;
    t.fillRect(0, 0, 256, 128);
    t.fillStyle = `#664332`;
    for (let e = 0; e < 256; e += 7) {
      t.fillRect(e, 0, 1, 128);
    }
    for (let e of [23, 86, 149, 212]) {
      for (let n of [14, 78]) {
        t.fillStyle = `#dbd9ce`;
        t.fillRect(e - 3, n - 3, 28, 34);
        t.fillStyle = `#253746`;
        t.fillRect(e, n, 22, 28);
        t.fillStyle = `#e1ebe8`;
        t.fillRect(e + 10, n, 2, 28);
      }
    }
    let n = new CanvasTexture(e);
    n.colorSpace = SRGBColorSpace;
    return new MeshStandardMaterial({
      map: n,
    });
  })();
  let S = new MeshStandardMaterial({
    color: summer ? 0x6d5146 : 15922943,
  });
  r.colorSpace = SRGBColorSpace;
  let C = new PlaneGeometry();
  let w = new MeshBasicMaterial({
    map: r,
    alphaTest: 0.43,
    side: 2,
  });
  let budget = Infinity;
  let pending = false;
  let T = i.tiles.map(([n, r, a, o], s) => {
    let c = new Group();
    let f = s * 2690;
    let p = (e, t) => {
      let i = [];
      let s = [];
      let p = [];
      let m = u / (e - 1);
      for (let c = 0; c < e; c++) {
        for (let h = 0; h < e; h++) {
          let g = c * e + h;
          i.push(n + h * m, l[f + t + g] / 10, r + c * m);
          s.push(
            (a + 0.5 + (h * (u / 2 - 1)) / (e - 1)) / d,
            1 - (o + 0.5 + (c * (u / 2 - 1)) / (e - 1)) / d,
          );
          if (h && c) {
            p.push(g - e - 1, g - 1, g - e, g - e, g - 1, g);
          }
        }
      }
      for (let [t, n] of [
        [0, 1],
        [e * (e - 1), 1],
        [0, e],
        [e - 1, e],
      ]) {
        for (let r = 0; r < e; r++) {
          let e = t + r * n;
          let a = i.length / 3;
          i.push(i[e * 3], i[e * 3 + 1] - 22, i[e * 3 + 2]);
          s.push(s[e * 2], s[e * 2 + 1]);
          if (r) {
            p.push(e - n, e, a, e - n, a, a - 1);
          }
        }
      }
      let h = makeGeometry(i, s, p);
      let g = h.attributes.normal;
      let _ = new Uint8Array(g.count * 3);
      let b = new Vector3();
      for (let e = 0; e < g.count; e++) {
        b.fromBufferAttribute(g, e);
        let t = Math.max(0, b.dot(y));
        let n = 0.35 + Math.max(0, b.y) * 0.25;
        let [ambient, sun] = summer
          ? [[0.95, 1, 1.02], [0.72, 0.66, 0.5]]
          : [[0.82, 0.95, 1.18], [0.73, 0.63, 0.45]];
        for (let k = 0; k < 3; k++) {
          _[e * 3 + k] = Math.min(255, (n * ambient[k] + t * sun[k]) * 255);
        }
      }
      h.setAttribute(`color`, new Uint8BufferAttribute(_, 3, true));
      h.deleteAttribute(`normal`);
      let x = new Mesh(h, v);
      c.add(x);
      return x;
    };
    let m = p(17, 2401);
    let h;
    let _ = 17 + s * 103;
    let T = () => (_ = (_ * 16807) % 2147483647) / 2147483647;
    let E = [];
    let D = [];
    let O = [];
    for (let [e, t, a, o, s, c] of i.houses) {
      if (e < n || e >= n + u || a < r || a >= r + u) {
        continue;
      }
      let i = 4 + Math.min(6, o * 0.28);
      E.push([e, t + i / 2 - 1.5, a, o, i + 3, s, c]);
      D.push([e, t + i + 0.1, a, o + 0.9, 0.55, s + 0.9, c]);
    }
    let k = t.points.filter((e) => e.x > n - 14 && e.x < n + u + 14 && e.z > r - 14 && e.z < r + u + 14);
    for (let e = 0; e < 270; e++) {
      let e = Math.floor(T() * 48);
      let t = Math.floor(T() * 48);
      let i = n + e * 4;
      let s = r + t * 4;
      let c = l[f + t * 49 + e] / 10;
      if (
        c > 1860 ||
        !g[(o + t * 2) * d + a + e * 2] ||
        k.some((e) => (e.x - i) ** 2 + (e.z - s) ** 2 < 95) ||
        E.some(([e, , t, n, , r]) => (e - i) ** 2 + (t - s) ** 2 < (n * n + r * r) * 0.35)
      ) {
        continue;
      }
      let u = 6 + T() * 12;
      let p = T() * Math.PI;
      for (let e of [p, p + Math.PI / 2]) {
        O.push([i, c + u * 0.42, s, u * 0.49, u, 1, e]);
      }
    }
    let ee = addInstances(c, C, w, O);
    addInstances(c, b, x, E);
    addInstances(c, b, S, D);
    return (t, i) => {
      let a = Math.hypot(n + u / 2 - t.x, r + u / 2 - t.z);
      if (a >= i.distance) {
        if (c.parent) {
          e.remove(c);
        }
      } else {
        if (!c.parent) {
          e.add(c);
        }
        if (ee) {
          ee.count = Math.round((O.length * i.density) / 2) * 2;
        }
        m.visible = a > i.distance * 0.46;
        if (!m.visible && !h) {
          // Höchstens zwei feine Kacheln pro Bild aufbauen, der Rest folgt in den nächsten Bildern.
          if (budget > 0) {
            budget--;
            h = p(49, 0);
          } else {
            m.visible = pending = true;
          }
        }
        if (h) {
          h.visible = !m.visible;
        }
      }
    };
  });
  let E = -Infinity;
  let D = 0;
  let O;
  return (e, t, n, r) => {
    if (pending || !(Math.abs(t - E) < 7) || D !== n.distance || O !== r) {
      E = t;
      D = n.distance;
      O = r;
      pending = false;
      for (let t of T) {
        t(e, n);
      }
      budget = 2;
      s(t, n.distance);
      c(t, n.distance, r);
    }
  };
}
