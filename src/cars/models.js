import { buildRallyCar } from './rallyModels.js';
import {
  Box3,
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  CircleGeometry,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  LoadingManager,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  SRGBColorSpace,
  SphereGeometry,
  Texture,
  TorusGeometry,
  TubeGeometry,
  Vector3,
} from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { VEHICLES } from '../cars/specs.js';
export function mergeByMaterial(e) {
  let t = new Map();
  for (let n of e.children) {
    if (!(n instanceof Mesh) || Array.isArray(n.material) || n.material.map) {
      continue;
    }
    let e = t.get(n.material) ?? [];
    e.push(n);
    t.set(n.material, e);
  }
  for (let [n, r] of t) {
    if (r.length < 2) {
      continue;
    }
    let t = mergeGeometries(
      r.map((e) => {
        e.updateMatrix();
        let t = e.geometry.index ? e.geometry.toNonIndexed() : e.geometry.clone();
        t.deleteAttribute(`uv`);
        return t.applyMatrix4(e.matrix);
      }),
    );
    let i = new Mesh(t, n);
    i.castShadow = i.receiveShadow = true;
    e.remove(...r);
    e.add(i);
  }
}
export function validateModel(e, t) {
  let n = [`Body`, `Wheel_FL`, `Wheel_FR`, `Wheel_RL`, `Wheel_RR`].map((t) => {
    let n = e.children.filter((e) => e.name === t);
    if (n.length !== 1) {
      throw Error(`Expected one top-level ${t}`);
    }
    return n[0];
  });
  if (e.children.length !== n.length) {
    throw Error(`Unexpected top-level objects`);
  }
  let [r, ...i] = n;
  let a = 0;
  for (let e of n) {
    let t = a;
    e.traverse((e) => {
      if (!(e instanceof Mesh)) {
        return;
      }
      let t = e.geometry;
      a += (t.index?.count ?? t.attributes.position.count) / 3;
      for (let t of [e.material].flat()) {
        for (let e of Object.values(t)) {
          if (e instanceof Texture && Math.max(e.image?.width, e.image?.height) > 2048) {
            throw Error(`Texture exceeds 2048 px`);
          }
        }
      }
      e.castShadow = e.receiveShadow = true;
    });
    if (a === t || a > 150000) {
      throw Error(`Invalid mesh or triangle count`);
    }
  }
  i.forEach((e, n) => {
    if (
      new Vector3(((n % 2) - 0.5) * t.track, t.wheelRadius, (n < 2 ? -0.5 : 0.5) * t.wheelbase).distanceTo(
        e.position,
      ) > 0.09 ||
      Math.abs(e.quaternion.w) < 0.99999 ||
      e.scale.distanceTo(new Vector3(1, 1, 1)) > 0.001
    ) {
      throw Error(`Invalid pivot for ${e.name}`);
    }
    e.rotation.order = `YXZ`;
  });
  return {
    root: e,
    shell: r,
    wheels: i,
  };
}
export async function loadCar(e, t) {
  let n = VEHICLES[e];
  if (t) {
    try {
      let { GLTFLoader: e } = await import('three/addons/loaders/GLTFLoader.js');
      let r = new LoadingManager();
      r.setURLModifier((e) => {
        if (/^(blob:|data:)/.test(e)) {
          return e;
        }
        throw Error(`All GLB resources must be embedded`);
      });
      let i = await fetch(t);
      if (!i.ok) {
        throw Error(`Cannot open model`);
      }
      return {
        ...validateModel((await new e(r).parseAsync(await i.arrayBuffer(), ``)).scene, n),
        label: `Eigenes GLB`,
      };
    } catch (e) {
      console.warn(`Unable to use vehicle GLB`, e);
    }
  }
  return {
    ...(n.rally && e !== `yaris`
      ? buildRallyCar(e, n)
      : e === `yaris`
      ? (function () {
          let e = new Group();
          e.name = `Rally car`;
          let t = new Group();
          t.name = `Hideable body`;
          t.scale.set(0.913, 1, 0.9363);
          e.add(t);
          let n = new MeshStandardMaterial({
            color: 15987437,
            metalness: 0.38,
            roughness: 0.36,
          });
          let r = new MeshStandardMaterial({
            color: 16777215,
            metalness: 0.22,
            roughness: 0.32,
          });
          let i = new MeshStandardMaterial({
            color: 14096686,
            metalness: 0.22,
            roughness: 0.39,
          });
          let a = new MeshStandardMaterial({
            color: 1053722,
            metalness: 0.08,
            roughness: 0.52,
          });
          let o = new MeshStandardMaterial({
            color: 592912,
            roughness: 0.74,
          });
          let s = new MeshStandardMaterial({
            color: 1513755,
            roughness: 0.94,
          });
          let c = new MeshStandardMaterial({
            color: 2435632,
            metalness: 0.3,
            roughness: 0.48,
          });
          let l = new MeshStandardMaterial({
            color: 11450301,
            metalness: 0.75,
            roughness: 0.27,
          });
          let u = new MeshStandardMaterial({
            color: 1717321,
            metalness: 0.25,
            roughness: 0.13,
            side: 2,
          });
          let d = new MeshStandardMaterial({
            color: 16447721,
            emissive: 14212584,
            emissiveIntensity: 0.25,
            roughness: 0.2,
          });
          let f = new MeshStandardMaterial({
            color: 14221343,
            emissive: 16711696,
            emissiveIntensity: 0.95,
            roughness: 0.21,
          });
          let p = new MeshStandardMaterial({
            color: 16756020,
            emissive: 16739328,
            emissiveIntensity: 0.2,
          });
          function m(e, t, n, r) {
            let i = new Mesh(t, n);
            i.castShadow = true;
            i.receiveShadow = true;
            if (r) {
              i.name = r;
            }
            e.add(i);
            return i;
          }
          function h(e, t, n, r, i) {
            let a = m(e, new BoxGeometry(...n), t, i);
            a.position.set(...r);
            return a;
          }
          function g(e, t, n, r) {
            let i = [];
            for (let e = 1; e < n.length - 1; e++) {
              i.push(...n[0], ...n[e], ...n[e + 1]);
            }
            let a = new BufferGeometry();
            a.setAttribute(`position`, new Float32BufferAttribute(i, 3));
            a.computeVertexNormals();
            let o = m(e, a, t, r);
            t.side = 2;
            return o;
          }
          function _(e, t, n, r, i) {
            let a = new CatmullRomCurve3(n);
            return m(e, new TubeGeometry(a, Math.max(8, n.length * 5), r, 5, false), t, i);
          }
          let v = [
            {
              z: -1.99,
              w: 0.69,
              bottom: 0.41,
              shoulder: 0.67,
              deck: 0.72,
            },
            {
              z: -1.77,
              w: 0.84,
              bottom: 0.34,
              shoulder: 0.76,
              deck: 0.86,
            },
            {
              z: -1.3,
              w: 0.91,
              bottom: 0.29,
              shoulder: 0.81,
              deck: 0.96,
            },
            {
              z: -0.72,
              w: 0.89,
              bottom: 0.3,
              shoulder: 0.83,
              deck: 0.99,
            },
            {
              z: 0.65,
              w: 0.88,
              bottom: 0.3,
              shoulder: 0.82,
              deck: 0.98,
            },
            {
              z: 1.3,
              w: 0.9,
              bottom: 0.31,
              shoulder: 0.8,
              deck: 0.95,
            },
            {
              z: 1.77,
              w: 0.84,
              bottom: 0.35,
              shoulder: 0.75,
              deck: 0.85,
            },
            {
              z: 2.005,
              w: 0.73,
              bottom: 0.4,
              shoulder: 0.65,
              deck: 0.7,
            },
          ];
          let y = (e) => [
            [-e.w * 0.78, e.bottom, e.z],
            [-e.w, e.bottom + 0.075, e.z],
            [-e.w, e.shoulder, e.z],
            [-e.w * 0.78, e.deck, e.z],
            [e.w * 0.78, e.deck, e.z],
            [e.w, e.shoulder, e.z],
            [e.w, e.bottom + 0.075, e.z],
            [e.w * 0.78, e.bottom, e.z],
          ];
          let b = [];
          for (let e = 0; e < v.length - 1; e++) {
            let t = y(v[e]);
            let n = y(v[e + 1]);
            for (let e = 0; e < 8; e++) {
              let r = (e + 1) % 8;
              b.push(...t[e], ...n[r], ...t[r], ...t[e], ...n[e], ...n[r]);
            }
          }
          let x = y(v[0]);
          let S = y(v[v.length - 1]);
          for (let e = 1; e < 7; e++) {
            b.push(...x[0], ...x[e], ...x[e + 1]);
            b.push(...S[0], ...S[e + 1], ...S[e]);
          }
          let C = new BufferGeometry();
          C.setAttribute(`position`, new Float32BufferAttribute(b, 3));
          C.computeVertexNormals();
          m(t, C, n, `Sculpted white body`);
          let w = [
            {
              z: -0.94,
              lowX: 0.69,
              topX: 0.65,
              lowY: 0.96,
              topY: 1.015,
            },
            {
              z: -0.28,
              lowX: 0.73,
              topX: 0.54,
              lowY: 0.99,
              topY: 1.445,
            },
            {
              z: 0.8,
              lowX: 0.72,
              topX: 0.55,
              lowY: 0.97,
              topY: 1.445,
            },
            {
              z: 1.48,
              lowX: 0.67,
              topX: 0.62,
              lowY: 0.91,
              topY: 0.99,
            },
          ];
          let T = (e) => [
            [-e.lowX, e.lowY, e.z],
            [-e.topX, e.topY, e.z],
            [e.topX, e.topY, e.z],
            [e.lowX, e.lowY, e.z],
          ];
          let E = [];
          for (let e = 0; e < w.length - 1; e++) {
            let t = T(w[e]);
            let n = T(w[e + 1]);
            for (let e = 0; e < 4; e++) {
              let r = (e + 1) % 4;
              E.push(...t[e], ...n[e], ...n[r], ...t[e], ...n[r], ...t[r]);
            }
          }
          let D = new BufferGeometry();
          D.setAttribute(`position`, new Float32BufferAttribute(E, 3));
          D.computeVertexNormals();
          m(t, D, n, `Rally hatch roof and pillars`);
          g(
            t,
            u,
            [
              [-0.635, 1.024, -0.945],
              [0.635, 1.024, -0.945],
              [0.523, 1.424, -0.288],
              [-0.523, 1.424, -0.288],
            ],
            `Windscreen`,
          );
          g(
            t,
            u,
            [
              [-0.535, 1.44, 0.825],
              [0.535, 1.44, 0.825],
              [0.622, 1.021, 1.455],
              [-0.622, 1.021, 1.455],
            ],
            `Rear window`,
          );
          for (let e of [-1, 1]) {
            let n = e;
            g(
              t,
              u,
              [
                [n * 0.699, 1.025, -0.847],
                [n * 0.728, 1.002, -0.18],
                [n * 0.559, 1.42, -0.18],
                [n * 0.543, 1.42, -0.28],
              ],
              `${n < 0 ? `Left` : `Right`} front side glass`,
            );
            g(
              t,
              u,
              [
                [n * 0.728, 0.999, -0.18],
                [n * 0.721, 0.984, 0.741],
                [n * 0.559, 1.42, 0.777],
                [n * 0.558, 1.42, -0.18],
              ],
              `Rear side glass`,
            );
            g(
              t,
              u,
              [
                [n * 0.715, 0.979, 0.819],
                [n * 0.675, 0.932, 1.364],
                [n * 0.599, 1.037, 1.396],
                [n * 0.56, 1.416, 0.825],
              ],
              `Quarter glass`,
            );
            _(
              t,
              a,
              [new Vector3(n * 0.735, 1.002, -0.16), new Vector3(n * 0.562, 1.43, -0.16)],
              0.023,
              `B pillar`,
            );
            _(
              t,
              a,
              [new Vector3(n * 0.73, 0.996, 0.79), new Vector3(n * 0.555, 1.43, 0.79)],
              0.025,
              `C pillar`,
            );
            _(
              t,
              c,
              [
                new Vector3(n * 0.73, 0.995, -0.89),
                new Vector3(n * 0.75, 0.995, 0.78),
                new Vector3(n * 0.69, 0.94, 1.44),
              ],
              0.014,
              `Window sill`,
            );
          }
          h(t, a, [0.95, 0.018, 0.84], [0, 1.455, 0.26], `Black roof field`);
          g(
            t,
            a,
            [
              [-0.55, 0.971, -1.285],
              [-0.43, 0.999, -0.77],
              [-0.24, 1.005, -0.77],
              [-0.34, 0.976, -1.275],
            ],
            `Left hood graphic`,
          );
          g(
            t,
            a,
            [
              [0.55, 0.971, -1.285],
              [0.43, 0.999, -0.77],
              [0.24, 1.005, -0.77],
              [0.34, 0.976, -1.275],
            ],
            `Right hood graphic`,
          );
          g(
            t,
            i,
            [
              [-0.36, 0.975, -1.29],
              [-0.19, 1.006, -0.765],
              [0.17, 1.006, -0.765],
              [0.4, 0.975, -1.29],
            ],
            `Red hood blaze`,
          );
          for (let e of [-1, 1]) {
            let n = e;
            h(t, a, [0.075, 0.135, 1.02], [n * 0.88, 0.38, 0], `Side skirt`);
            g(
              t,
              i,
              [
                [n * 0.914, 0.57, -0.83],
                [n * 0.917, 0.74, -0.7],
                [n * 0.913, 0.66, 0.46],
                [n * 0.913, 0.45, 0.77],
              ],
              `Red door slash`,
            );
            g(
              t,
              a,
              [
                [n * 0.914, 0.42, -0.68],
                [n * 0.914, 0.53, -0.38],
                [n * 0.914, 0.5, 0.76],
                [n * 0.914, 0.39, 0.76],
              ],
              `Black rocker graphic`,
            );
            g(
              t,
              i,
              [
                [n * 0.913, 0.42, 0.85],
                [n * 0.915, 0.54, 0.91],
                [n * 0.895, 0.76, 1.6],
                [n * 0.878, 0.69, 1.75],
              ],
              `Red rear quarter sweep`,
            );
            let s = h(t, a, [0.22, 0.115, 0.19], [n * 0.835, 1.018, -0.69], `Door mirror`);
            s.rotation.y = n * -0.1;
            h(t, i, [0.19, 0.035, 0.17], [n * 0.84, 1.086, -0.69], `Mirror cap`);
            h(t, l, [0.012, 0.014, 0.1], [n * 0.956, 1.014, -0.69], `Mirror indicator`);
            for (let e of [-1.28 / t.scale.z, 1.28 / t.scale.z]) {
              let i = [[n * 0.927, 0.322, e]];
              for (let t = 0; t <= 16; t++) {
                let r = (Math.PI * t) / 16;
                i.push([n * 0.927, 0.322 + Math.sin(r) * 0.372, e + Math.cos(r) * 0.372]);
              }
              g(t, o, i, `Recessed dark wheel well`);
              let s = [];
              for (let t = 0; t <= 12; t++) {
                let r = (Math.PI * t) / 12;
                s.push(new Vector3(n * 0.924, 0.328 + Math.sin(r) * 0.393, e + Math.cos(r) * 0.397));
              }
              _(t, a, s, 0.054, `Black wheel arch liner`);
              _(
                t,
                r,
                s.map((e) => new Vector3(n * 0.945, e.y + 0.037, e.z)),
                0.052,
                `Flared fender lip`,
              );
            }
          }
          h(t, a, [1.41, 0.235, 0.085], [0, 0.485, -2.003], `Front bumper grille`);
          h(t, o, [0.79, 0.19, 0.092], [0, 0.45, -2.058], `Central air intake`);
          for (let e = -3; e <= 3; e++) {
            h(t, c, [0.012, 0.15, 0.008], [e * 0.105, 0.45, -2.108], `Grille vane`);
          }
          h(t, a, [1.53, 0.055, 0.19], [0, 0.318, -2.015], `Front splitter`);
          for (let e of [-1, 1]) {
            g(
              t,
              d,
              [
                [e * 0.34, 0.813, -1.983],
                [e * 0.685, 0.778, -1.906],
                [e * 0.807, 0.735, -1.83],
                [e * 0.455, 0.751, -1.986],
              ],
              `Angular front lamp`,
            );
            g(
              t,
              a,
              [
                [e * 0.46, 0.7, -1.99],
                [e * 0.77, 0.66, -1.87],
                [e * 0.78, 0.51, -1.88],
                [e * 0.46, 0.52, -2.05],
              ],
              `Outer air intake`,
            );
            h(t, p, [0.095, 0.018, 0.015], [e * 0.683, 0.611, -1.95], `Front marker`);
            h(t, a, [0.2, 0.027, 0.2], [e * 0.73, 0.36, -1.96], `Front canard`);
          }
          for (let e of [-1, 1]) {
            g(t, i, [
              [e * 0.24, 0.936, 1.41],
              [e * 0.62, 0.936, 1.41],
              [e * 0.64, 0.867, 1.76],
              [e * 0.49, 0.867, 1.76],
            ]);
            g(t, a, [
              [e * 0.07, 0.937, 1.41],
              [e * 0.19, 0.937, 1.41],
              [e * 0.44, 0.868, 1.76],
              [e * 0.34, 0.868, 1.76],
            ]);
          }
          h(t, a, [1.4, 0.19, 0.083], [0, 0.445, 2.026], `Rear bumper panel`);
          h(t, a, [1.48, 0.07, 0.16], [0, 0.317, 2.035], `Rear diffuser`);
          for (let e of [-1, 1]) {
            h(t, c, [0.035, 0.085, 0.16], [e * 0.54, 0.295, 2.075], `Diffuser fin`);
            g(
              t,
              a,
              [
                [e * 0.33, 0.795, 1.978],
                [e * 0.74, 0.777, 1.943],
                [e * 0.78, 0.62, 1.982],
                [e * 0.39, 0.642, 2.029],
              ],
              `Tail lamp surround`,
            );
            g(
              t,
              f,
              [
                [e * 0.36, 0.774, 1.99],
                [e * 0.69, 0.757, 1.957],
                [e * 0.705, 0.697, 1.978],
                [e * 0.39, 0.711, 2.036],
              ],
              `Red tail lamp wing`,
            );
            h(t, f, [0.045, 0.092, 0.018], [e * 0.699, 0.656, 1.99], `Tail lamp vertical tip`);
            h(t, p, [0.13, 0.025, 0.017], [e * 0.577, 0.671, 2.006], `Rear indicator`);
          }
          h(t, f, [0.69, 0.018, 0.022], [0, 0.756, 2.008], `Full width tail light link`);
          h(t, c, [0.92, 0.22, 0.045], [0, 0.628, 2.024], `Rear wordmark panel`);
          _(
            t,
            a,
            [new Vector3(0.3, 1.057, 1.417), new Vector3(0.08, 1.075, 1.382), new Vector3(-0.24, 1.13, 1.29)],
            0.012,
            `Rear window wiper`,
          );
          h(t, a, [0.29, 0.115, 0.014], [0, 0.445, 2.077], `Rear plate recess`);
          h(t, l, [0.18, 0.072, 0.015], [0, 0.449, 2.086], `Plain rally plate`);
          h(t, i, [0.075, 0.11, 0.025], [0.5, 0.34, 2.119], `Rear recovery tab`);
          for (let e of [-1, 1]) {
            m(t, new TorusGeometry(0.051, 0.012, 7, 14), l, `Exhaust outlet`).position.set(
              e * 0.53,
              0.365,
              2.123,
            );
          }
          h(t, a, [1.45, 0.09, 0.38], [0, 1.395, 1.15], `Rear roof spoiler`);
          h(t, i, [1.35, 0.022, 0.07], [0, 1.397, 1.36], `Spoiler red edge`);
          h(t, a, [0.73, 0.038, 0.08], [0, 1.344, 1.34], `High brake light base`);
          h(t, f, [0.43, 0.014, 0.019], [0, 1.326, 1.383], `High brake light`);
          for (let e of [-1, 1]) {
            h(t, a, [0.065, 0.17, 0.26], [e * 0.6, 1.31, 1.2], `Spoiler mount`);
          }
          function O(e, t, n, r = 512, i = 192) {
            let a = document.createElement(`canvas`);
            a.width = r;
            a.height = i;
            let o = a.getContext(`2d`);
            if (o) {
              o.fillStyle = n;
              o.fillRect(0, 0, r, i);
              o.fillStyle = t;
              o.textAlign = `center`;
              o.textBaseline = `middle`;
              o.font = `900 ${Math.round(i * 0.68)}px Arial, sans-serif`;
              o.fillText(e, r / 2, i * 0.52);
            }
            let s = new CanvasTexture(a);
            s.colorSpace = SRGBColorSpace;
            s.anisotropy = 4;
            return s;
          }
          let k = O(`RALLY`, `#f6f6f1`, `#252a30`);
          m(
            t,
            new PlaneGeometry(0.75, 0.18),
            new MeshBasicMaterial({
              map: k,
              side: 2,
            }),
            `RALLY rear marking`,
          ).position.set(0, 0.635, 2.051);
          let ee = O(`07`, `#f7f8f4`, `#151a20`, 256, 256);
          for (let e of [-1, 1]) {
            let n = m(
              t,
              new PlaneGeometry(0.4, 0.36),
              new MeshBasicMaterial({
                map: ee,
                side: 2,
              }),
              `07 door number`,
            );
            n.position.set(e * 0.936, 0.638, -0.14);
            n.rotation.y = (e * Math.PI) / 2;
          }
          let te = m(
            t,
            new PlaneGeometry(0.37, 0.37),
            new MeshBasicMaterial({
              map: ee,
              side: 2,
            }),
            `07 roof number`,
          );
          te.position.set(0, 1.468, 0.23);
          te.rotation.x = -Math.PI / 2;
          let ne = new CylinderGeometry(0.324, 0.324, 0.218, 24);
          let re = new CylinderGeometry(0.226, 0.226, 0.223, 24);
          let ie = new CylinderGeometry(0.052, 0.052, 0.245, 12);
          let ae = [];
          for (let t of [-1.28, 1.28]) {
            for (let n of [-1, 1]) {
              let r = new Group();
              r.name = `${t < 0 ? `Front` : `Rear`} ${n < 0 ? `left` : `right`} wheel`;
              r.position.set(n * 0.78, 0.324, t);
              r.rotation.order = `YXZ`;
              e.add(r);
              ae.push(r);
              let i = m(r, ne, s, `Winter tyre`);
              i.rotation.z = Math.PI / 2;
              let o = m(r, re, c, `Dark rally rim`);
              o.rotation.z = Math.PI / 2;
              let u = m(r, ie, l, `Rim hub`);
              u.rotation.z = Math.PI / 2;
              for (let e of [-1, 1]) {
                let t = e * 0.115;
                let n = m(r, new TorusGeometry(0.24, 0.013, 5, 24), a, `Tyre bead`);
                n.rotation.y = Math.PI / 2;
                n.position.x = t;
                let i = m(r, new TorusGeometry(0.207, 0.012, 5, 24), l, `Rim lip`);
                i.rotation.y = Math.PI / 2;
                i.position.x = e * 0.119;
                for (let t = 0; t < 8; t++) {
                  let n = (t * Math.PI) / 4;
                  let i = h(
                    r,
                    l,
                    [0.012, 0.031, 0.142],
                    [e * 0.124, Math.sin(n) * 0.119, Math.cos(n) * 0.119],
                    `Eight-spoke rally wheel`,
                  );
                  i.rotation.x = -n;
                }
              }
            }
          }
          for (let e of [t, ...ae]) {
            mergeByMaterial(e);
          }
          return {
            root: e,
            wheels: ae,
            shell: t,
          };
        })()
      : (function (e, t) {
          let { length: n, width: r, height: i, wheelbase: a, track: o, wheelRadius: s } = t;
          let c = e === `gt3rs` ? `GT3 RS inspired` : `Huayra inspired`;
          let l = new Group();
          l.name = c;
          let u = new Group();
          u.name = `Hideable body`;
          l.add(u);
          let d = new MeshStandardMaterial({
            color: e === `gt3rs` ? 1475791 : 13806144,
            metalness: 0.54,
            roughness: e === `gt3rs` ? 0.32 : 0.43,
            side: 2,
          });
          let f = new MeshStandardMaterial({
            color: 1053721,
            metalness: 0.28,
            roughness: 0.52,
            side: 2,
          });
          let p = new MeshStandardMaterial({
            color: 395533,
            roughness: 0.8,
            side: 2,
          });
          let m = new MeshStandardMaterial({
            color: e === `gt3rs` ? 1454920 : 2372658,
            metalness: 0.38,
            roughness: 0.17,
            side: 2,
          });
          let h = new MeshStandardMaterial({
            color: 11120560,
            metalness: 0.82,
            roughness: 0.25,
          });
          let g = new MeshStandardMaterial({
            color: 1184791,
            roughness: 0.94,
          });
          let _ = new MeshStandardMaterial({
            color: 12912148,
            emissive: 10092551,
            emissiveIntensity: 0.75,
            roughness: 0.19,
          });
          let v = new MeshStandardMaterial({
            color: 15134441,
            emissive: 8298406,
            emissiveIntensity: 0.33,
            roughness: 0.2,
          });
          let y = new MeshStandardMaterial({
            color: 11898168,
            metalness: 0.8,
            roughness: 0.28,
          });
          let b = (e, t, n, r) => {
            let i = new Mesh(t, n);
            i.name = r;
            i.castShadow = i.receiveShadow = true;
            e.add(i);
            return i;
          };
          let x = (e, t, n, r, i) => {
            let a = b(e, new BoxGeometry(...n), t, i);
            a.position.set(...r);
            return a;
          };
          let S = (e, t, n) => {
            let r = [];
            for (let e = 1; e < t.length - 1; e++) {
              r.push(...t[0], ...t[e], ...t[e + 1]);
            }
            let i = new BufferGeometry();
            i.setAttribute(`position`, new Float32BufferAttribute(r, 3));
            i.computeVertexNormals();
            return b(u, i, e, n);
          };
          let C = (e, t, n, r) => {
            let i = new CatmullRomCurve3(t.map((e) => new Vector3(...e)));
            return b(u, new TubeGeometry(i, Math.max(8, t.length * 5), n, 5, false), e, r);
          };
          let w = (e, t, n, r, i, a, o, s) => {
            let c = b(e, new CylinderGeometry(n, n, r, 20), t, s);
            c.rotation.z = Math.PI / 2;
            c.position.set(i, a, o);
            return c;
          };
          let T = (
            e === `gt3rs`
              ? [
                  [-0.5, 0.68, 0.49],
                  [-0.46, 0.81, 0.58],
                  [-0.32, 0.98, 0.66],
                  [-0.13, 0.95, 0.69],
                  [0.17, 0.96, 0.69],
                  [0.35, 1, 0.69],
                  [0.47, 0.88, 0.61],
                  [0.5, 0.74, 0.53],
                ]
              : [
                  [-0.5, 0.67, 0.43],
                  [-0.46, 0.8, 0.51],
                  [-0.32, 0.98, 0.57],
                  [-0.09, 0.88, 0.59],
                  [0.2, 0.91, 0.6],
                  [0.36, 1, 0.59],
                  [0.47, 0.85, 0.5],
                  [0.5, 0.73, 0.43],
                ]
          ).map(([e, t, a]) => {
            let o = r * 0.5 * t;
            let c = i * a;
            return [
              [-o * 0.76, s * 0.45, e * n],
              [-o, s * 0.63, e * n],
              [-o, c * 0.86, e * n],
              [-o * 0.78, c, e * n],
              [o * 0.78, c, e * n],
              [o, c * 0.86, e * n],
              [o, s * 0.63, e * n],
              [o * 0.76, s * 0.45, e * n],
            ];
          });
          let E = [];
          for (let e = 0; e < T.length - 1; e++) {
            for (let t = 0; t < 8; t++) {
              let n = (t + 1) % 8;
              E.push(...T[e][t], ...T[e + 1][t], ...T[e + 1][n], ...T[e][t], ...T[e + 1][n], ...T[e][n]);
            }
          }
          for (let [e, t] of [
            [T[0], false],
            [T.at(-1), true],
          ]) {
            for (let n = 1; n < 7; n++) {
              E.push(...e[0], ...(t ? e[n + 1] : e[n]), ...(t ? e[n] : e[n + 1]));
            }
          }
          let D = new BufferGeometry();
          D.setAttribute(`position`, new Float32BufferAttribute(E, 3));
          D.computeVertexNormals();
          b(u, D, d, `Sculpted low body`);
          let O = e === `gt3rs` ? i * 0.88 : i;
          let k = (
            e === `gt3rs`
              ? [
                  [-0.27, 0.62, 0.59, i * 0.68],
                  [-0.13, 0.52, 0.49, O],
                  [0.14, 0.53, 0.5, O],
                  [0.35, 0.66, 0.62, i * 0.68],
                ]
              : [
                  [-0.29, 0.57, 0.54, i * 0.62],
                  [-0.1, 0.4, 0.37, O],
                  [0.11, 0.42, 0.39, O],
                  [0.33, 0.6, 0.57, i * 0.62],
                ]
          ).map(([e, t, i, a]) => ({
            z: e * n,
            low: t * r * 0.5,
            top: i * r * 0.5,
            y: a,
          }));
          S(
            m,
            [
              [-k[0].low, k[0].y, k[0].z],
              [k[0].low, k[0].y, k[0].z],
              [k[1].top, k[1].y, k[1].z],
              [-k[1].top, k[1].y, k[1].z],
            ],
            `Raked windscreen`,
          );
          S(
            m,
            [
              [-k[2].top, k[2].y, k[2].z],
              [k[2].top, k[2].y, k[2].z],
              [k[3].low, k[3].y, k[3].z],
              [-k[3].low, k[3].y, k[3].z],
            ],
            `Rear glazing`,
          );
          S(
            d,
            [
              [-k[1].top, k[1].y, k[1].z],
              [k[1].top, k[1].y, k[1].z],
              [k[2].top, k[2].y, k[2].z],
              [-k[2].top, k[2].y, k[2].z],
            ],
            `Canopy roof`,
          );
          for (let e of [-1, 1]) {
            S(
              m,
              [
                [e * k[0].low, k[0].y, k[0].z],
                [e * k[1].top, k[1].y, k[1].z],
                [e * k[2].top, k[2].y, k[2].z],
                [e * k[3].low, k[3].y, k[3].z],
              ],
              `Side glazing`,
            );
            C(
              f,
              [
                [e * k[0].low, k[0].y, k[0].z],
                [e * k[1].top, k[1].y, k[1].z],
              ],
              0.012,
              `A pillar`,
            );
            C(
              f,
              [
                [e * k[2].top, k[2].y, k[2].z],
                [e * k[3].low, k[3].y, k[3].z],
              ],
              0.013,
              `C pillar`,
            );
            x(
              u,
              f,
              [r * 0.085, i * 0.035, n * 0.055],
              [e * r * 0.43, i * 0.72, -n * 0.2],
              `Aerodynamic mirror`,
            );
            for (let t of [-a / 2, a / 2]) {
              let n = [];
              for (let i = 0; i <= 12; i++) {
                let a = (Math.PI * i) / 12;
                n.push([e * r * 0.47, s + s * 0.2 * Math.sin(a), t + s * 1.17 * Math.cos(a)]);
              }
              C(f, n, Math.min(0.019, s * 0.055), `Arch shadow`);
              C(
                d,
                n.map((e) => [e[0], e[1] + 0.031, e[2]]),
                Math.min(0.022, s * 0.06),
                `Sculpted wheel arch`,
              );
            }
          }
          x(u, f, [r * 0.78, i * 0.035, n * 0.105], [0, i * 0.27, -n * 0.455], `Front splitter`);
          x(u, f, [r * 0.78, i * 0.055, n * 0.07], [0, i * 0.25, n * 0.462], `Rear diffuser`);
          for (let e of [-1, 1]) {
            S(
              v,
              [
                [e * r * 0.25, i * 0.6, -n * 0.493],
                [e * r * 0.39, i * 0.56, -n * 0.46],
                [e * r * 0.37, i * 0.65, -n * 0.43],
                [e * r * 0.25, i * 0.68, -n * 0.46],
              ],
              `Inset headlamp`,
            );
            x(u, f, [r * 0.19, i * 0.075, n * 0.04], [e * r * 0.3, i * 0.39, -n * 0.47], `Front intake`);
            x(u, f, [r * 0.035, i * 0.05, n * 0.5], [e * r * 0.44, i * 0.28, 0], `Deep side sill`);
          }
          if (e === `gt3rs`) {
            let e = n * 0.516;
            for (let e of [-1, 1]) {
              for (let t = 0; t < 3; t++) {
                let a = n * (0.29 + t * 0.046);
                S(
                  f,
                  [
                    [e * r * 0.19, i * 0.69, a],
                    [e * r * 0.34, i * 0.69, a],
                    [e * r * 0.31, i * 0.73, a + n * 0.025],
                    [e * r * 0.16, i * 0.73, a + n * 0.025],
                  ],
                  `Rear deck vent`,
                );
              }
              for (let t = 0; t < 4; t++) {
                let a = -n * (0.28 + t * 0.032);
                S(
                  f,
                  [
                    [e * r * 0.23, i * 0.62, a],
                    [e * r * 0.35, i * 0.59, a],
                    [e * r * 0.35, i * 0.61, a - n * 0.012],
                    [e * r * 0.23, i * 0.64, a - n * 0.012],
                  ],
                  `Front fender louvre`,
                );
              }
              x(
                u,
                f,
                [r * 0.035, i * 0.2, n * 0.17],
                [e * r * 0.32, i * 0.78, n * 0.36],
                `Swan-neck wing support`,
              );
              x(u, f, [r * 0.025, i * 0.14, n * 0.2], [e * r * 0.48, i * 0.91, n * 0.365], `Wing end plate`);
            }
            x(u, f, [r * 0.9, i * 0.048, n * 0.17], [0, i * 0.93, n * 0.385], `High downforce rear wing`);
            x(u, d, [r * 0.86, i * 0.018, n * 0.025], [0, i * 0.966, n * 0.455], `Wing upper accent`);
            x(u, f, [r * 0.84, i * 0.105, n * 0.006], [0, i * 0.635, e], `Recessed tail lamp housing`);
            x(
              u,
              _,
              [r * 0.78, i * 0.026, n * 0.003],
              [0, i * 0.65, e + n * 0.005],
              `Continuous red rear light bar`,
            );
            x(u, f, [r * 0.62, i * 0.18, n * 0.006], [0, i * 0.47, e], `Rear grille recess`);
            for (let t = 0; t < 4; t++) {
              x(
                u,
                p,
                [r * 0.55, i * 0.015, n * 0.003],
                [0, i * (0.405 + t * 0.042), e + n * 0.005],
                `Rear cooling slot`,
              );
            }
            x(u, f, [r * 0.86, i * 0.095, n * 0.007], [0, i * 0.27, e], `Deep rear diffuser face`);
            x(u, h, [r * 0.2, i * 0.073, n * 0.004], [0, i * 0.285, e + n * 0.006], `Plain rear plate`);
            for (let t of [-1, 1]) {
              x(
                u,
                _,
                [r * 0.12, i * 0.042, n * 0.004],
                [t * r * 0.35, i * 0.63, e + n * 0.006],
                `Tail light blade`,
              );
              x(u, f, [r * 0.055, i * 0.085, n * 0.012], [t * r * 0.35, i * 0.28, e], `Diffuser strake`);
              b(u, new CircleGeometry(s * 0.12, 20), p, `Exhaust bore`).position.set(
                t * r * 0.27,
                i * 0.32,
                e + n * 0.007,
              );
              b(u, new TorusGeometry(s * 0.12, s * 0.026, 8, 20), h, `Round exhaust outlet`).position.set(
                t * r * 0.27,
                i * 0.32,
                e + n * 0.009,
              );
            }
          } else {
            let e = n * 0.518;
            for (let t of [-1, 1]) {
              let a = b(u, new SphereGeometry(1, 18, 12), d, `Sculpted rear pod`);
              a.scale.set(r * 0.23, i * 0.13, n * 0.14);
              a.position.set(t * r * 0.29, i * 0.67, n * 0.34);
              b(u, new TorusGeometry(s * 0.14, s * 0.035, 7, 20), _, `Circular rear lamp`).position.set(
                t * r * 0.34,
                i * 0.63,
                e + n * 0.006,
              );
              b(u, new CircleGeometry(s * 0.17, 20), f, `Round lamp housing`).position.set(
                t * r * 0.34,
                i * 0.63,
                e + n * 0.003,
              );
              x(u, f, [r * 0.19, i * 0.03, n * 0.22], [t * r * 0.3, i * 0.78, n * 0.27], `Carbon deck inset`);
              S(
                y,
                [
                  [t * r * 0.05, i * 0.61, n * 0.31],
                  [t * r * 0.22, i * 0.67, n * 0.43],
                  [t * r * 0.25, i * 0.62, n * 0.48],
                  [t * r * 0.04, i * 0.58, n * 0.43],
                ],
                `Swept rear shoulder`,
              );
              x(u, f, [r * 0.04, i * 0.12, n * 0.12], [t * r * 0.39, i * 0.28, n * 0.46], `Diffuser fin`);
            }
            x(u, f, [r * 0.43, i * 0.22, n * 0.008], [0, i * 0.49, e], `Central exhaust panel`);
            for (let t of [-1, 1]) {
              for (let r of [-1, 1]) {
                b(u, new TorusGeometry(s * 0.105, s * 0.026, 8, 20), h, `Quad circular exhaust`).position.set(
                  t * s * 0.14,
                  i * 0.5 + r * s * 0.14,
                  e + n * 0.008,
                );
                b(u, new CircleGeometry(s * 0.079, 20), p, `Exhaust bore`).position.set(
                  t * s * 0.14,
                  i * 0.5 + r * s * 0.14,
                  e + n * 0.007,
                );
              }
            }
            x(u, f, [r * 0.71, i * 0.085, n * 0.007], [0, i * 0.27, e], `Rear diffuser face`);
            x(u, h, [r * 0.18, i * 0.064, n * 0.004], [0, i * 0.29, e + n * 0.006], `Plain rear plate`);
            for (let t of [-1, 1]) {
              x(u, f, [r * 0.16, i * 0.085, n * 0.006], [t * r * 0.33, i * 0.46, e], `Rear pod vent`);
              for (let a = 0; a < 2; a++) {
                x(
                  u,
                  p,
                  [r * 0.12, i * 0.012, n * 0.003],
                  [t * r * 0.33, i * (0.445 + a * 0.031), e + n * 0.005],
                  `Vent slot`,
                );
              }
            }
            x(u, f, [r * 0.54, i * 0.028, n * 0.075], [0, i * 0.72, n * 0.45], `Integrated deck lip`);
          }
          let ee = [];
          let te = Math.min(s * 0.55, Math.max(0.08, r - o - 0.015));
          for (let t of [-a / 2, a / 2]) {
            for (let n of [-1, 1]) {
              let r = new Group();
              r.name = `${t < 0 ? `Front` : `Rear`} ${n < 0 ? `left` : `right`} wheel`;
              r.position.set((n * o) / 2, s, t);
              r.rotation.order = `YXZ`;
              l.add(r);
              ee.push(r);
              w(r, g, s, te, 0, 0, 0, `Road tyre`);
              for (let t of [-1, 1]) {
                let n = t * te * 0.505;
                w(r, f, s * 0.72, 0.008, n, 0, 0, `Dark wheel centre`);
                let i = b(r, new TorusGeometry(s * 0.73, s * 0.025, 6, 24), h, `Machined rim lip`);
                i.rotation.y = Math.PI / 2;
                i.position.x = n + t * 0.008;
                for (let i = 0; i < 10; i++) {
                  let a = (i * Math.PI) / 5;
                  let o = x(
                    r,
                    e === `gt3rs` ? f : y,
                    [0.014, s * 0.47, s * 0.075],
                    [n + t * 0.015, Math.sin(a) * s * 0.38, Math.cos(a) * s * 0.38],
                    `Forged wheel spoke`,
                  );
                  o.rotation.x = -a;
                }
                w(r, h, s * 0.11, 0.01, n + t * 0.02, 0, 0, `Centre lock`);
              }
            }
          }
          let ne = new Box3().setFromObject(u, true);
          let re = ne.getSize(new Vector3());
          u.scale.set(r / re.x, i / ne.max.y, n / re.z);
          u.position.set(
            (-(ne.min.x + ne.max.x) * u.scale.x) / 2,
            0,
            (-(ne.min.z + ne.max.z) * u.scale.z) / 2,
          );
          for (let e of [u, ...ee]) {
            mergeByMaterial(e);
          }
          return {
            root: l,
            wheels: ee,
            shell: u,
          };
        })(e, n)),
    label: t ? `GLB ungültig · Platzhalter` : `3D-Platzhalter`,
  };
}
