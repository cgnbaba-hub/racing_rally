import { fleetShadow } from './cars/shadow.js';
import { createGuide } from './guide.js';
import { createCityWorld } from './world/cityWorld.js';
import {
  BoxGeometry,
  Color,
  InstancedMesh,
  MathUtils,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  Quaternion,
  Scene,
  SphereGeometry,
  Vector3,
  WebGPURenderer,
} from 'three/webgpu';
import { reflectionProbe } from './world/reflections.js';
import { finishFleet } from './cars/finish.js';
import { batchWheels } from './cars/wheelBatch.js';
import { loadFleetCar, poseWheel } from './cars/fleet.js';
import { VEHICLES } from './cars/specs.js';
import { createWorld } from './world/world.js';
import { SURFACES } from './surfaces.js';
import { QualityControl } from './quality.js';
import { TouchControls } from './touch.js';
import { POSE_TICKS, ghostPosition, ghostRotation } from './run.js';
export const UP = new Vector3(0, 1, 0);
export const tmpMatrix = new Matrix4();
export const tmpQuaternion = new Quaternion();
export const tmpVector = new Vector3();
export const CAMERAS = [`Verfolger`, `Motorhaube`, `Cockpit`];
// Eigene Fahrzeugmodelle: assets/vehicles/<id>/model.glb wird beim Bauen automatisch eingebunden.
const MODELS = import.meta.glob('../assets/vehicles/*/model.glb', {
  eager: true,
  query: '?url',
  import: 'default',
});
// Aufgewirbelter Schotterstaub, nur bei trockenem Sommerwetter.
const DUST = { color: 0xbba88b, size: 0.17, rate: 26, minSlip: 0.12, rise: 0.55 };

// `lost` is called when the browser takes the graphics device away.
export async function createView(e, t, n, season = 'winter', signal, { lost, forceWebGL = false } = {}) {
  const summer = season === 'summer';
  let r = new WebGPURenderer({
    canvas: e,
    antialias: false,
    powerPreference: `high-performance`,
    forceWebGL,
  });
  let released = false;
  r.onDeviceLost = (info) => {
    console.warn(`Graphics device lost: ${info.api} ${info.reason ?? ''} ${info.message}`);
    if (!released) lost?.(info);
  };
  await r.init();
  r.shadowMap.enabled = true;
  r.shadowMap.type = 1;
  let i = new Scene();
  let a = new PerspectiveCamera(52, 1, 0.06, 1200);
  const fleet = await loadFleetCar(t, MODELS[`../assets/vehicles/${t}/model.glb`]);
  let o = fleet.low;
  let s = VEHICLES[t];

  const probe = reflectionProbe(!!n?.city, !summer);
  const lightBrakes = finishFleet(fleet, s, probe);
  batchWheels(fleet);
  const shadow = fleetShadow(fleet);
  if (shadow) i.add(shadow);
  i.add(o.root);
  let l;
  let u = new MeshBasicMaterial({
    color: 5754111,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
  });
  let d = await (n?.city ? createCityWorld : createWorld)(i, n, season, probe, s);
  let f = (function (e) {
    let t = new InstancedMesh(
      new BoxGeometry(1, 1, 1),
      new MeshStandardMaterial({
        color: summer ? 0x24272a : 7831170,
        roughness: 1,
        metalness: 0,
      }),
      360,
    );
    t.name = `snow tire imprints`;
    t.count = 0;
    t.frustumCulled = false;
    e.add(t);
    let n = new InstancedMesh(
      new SphereGeometry(1, 5, 4),
      new MeshBasicMaterial({
        color: 16777215,
        transparent: true,
        opacity: 0.68,
        depthWrite: false,
      }),
      220,
    );
    n.name = `surface particles`;
    n.count = 0;
    n.frustumCulled = false;
    e.add(n);
    let r = [undefined, undefined, undefined, undefined];
    let i = [0, 0, 0, 0];
    let a = [];
    let o = new Vector3();
    let s = new Vector3();
    let c = new Vector3();
    let l = new Vector3();
    let u = new Vector3();
    let d = new Vector3();
    let f = new Vector3();
    let p = 0;
    let m = 0;
    let h = 3320977;
    function g() {
      return (h = (Math.imul(h, 1664525) + 1013904223) >>> 0) / 4294967296;
    }
    function _() {
      r.fill(undefined);
      i.fill(0);
      a.length = 0;
      t.count = 0;
      p = 0;
      m = 0;
      n.count = 0;
      t.instanceMatrix.needsUpdate = true;
      n.instanceMatrix.needsUpdate = true;
    }
    return {
      update: function (e, h, v) {
        if (!Number.isFinite(h) || h <= 0) {
          return;
        }
        if (h > 0.5) {
          _();
          return;
        }
        let y = Math.min(h, 0.1);
        let b = Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0;
        let { track: x, wheelbase: S } = e.spec;
        let C = e.wheels;
        if (e.position.distanceTo(e.previous) > Math.max(5, Math.abs(e.speed) * y * 4 + 2)) {
          _();
          return;
        }
        f.set(0, 1, 0).applyQuaternion(e.rotation).normalize();
        d.set(0, 0, 1).applyQuaternion(e.rotation);
        for (let n = 0; n < 4; n++) {
          let u = C[n];
          if (!u) {
            continue;
          }
          let h = n < 2;
          let _ = tmpVector
            .set(n % 2 == 0 ? -x / 2 : x / 2, 0, h ? -S / 2 : S / 2)
            .clone()
            .applyQuaternion(e.rotation)
            .add(e.position);
          _.addScaledVector(f, Number.isFinite(u.compression) ? u.compression : 0);
          let v = UP;
          let w = u.surface;
          if (e.stage) {
            let t = e.stage.contact(_, e.distance);
            _.y = t.height + 0.012;
            v = t.normal;
            w = u.surface ?? t.surface;
          } else {
            _.y = 0.012;
          }
          const sliding = Math.max(Math.abs(u.slip ?? 0), Math.abs(u.angle ?? 0));
          // Auf Schnee bleibt immer eine Spur, auf Asphalt und Schotter nur beim Rutschen.
          const leavesMark = w === `snow` || ((w === `dry` || w === `gravel`) && sliding > 0.2);
          if (leavesMark && b > 0 && e.speed > 1.2 && (u.load ?? 0) > 300) {
            let e = r[n];
            if (!e) {
              r[n] = _.clone();
            } else {
              let i = _.distanceTo(e);
              if (i > 0.22 && i < 1.5) {
                o.copy(e).lerp(_, 0.5);
                s.copy(v).normalize();
                c.copy(_).sub(e).projectOnPlane(s);
                if (c.lengthSq() > 0.00001) {
                  c.normalize();
                  l.crossVectors(s, c).normalize();
                  tmpQuaternion.setFromRotationMatrix(new Matrix4().makeBasis(l, s, c));
                  tmpMatrix.compose(
                    o.addScaledVector(s, 0.009),
                    tmpQuaternion,
                    new Vector3(Math.max(0.08, Math.min(0.2, x * 0.11)), 0.012, i + 0.03),
                  );
                  t.setMatrixAt(p, tmpMatrix);
                  p = (p + 1) % 360;
                  m = Math.min(360, m + 1);
                  t.count = m;
                  r[n] = _.clone();
                }
              } else if (i >= 1.5) {
                r[n] = _.clone();
              }
            }
          } else {
            r[n] = undefined;
          }
          let T = summer && w === `gravel` ? DUST : SURFACES[w].effect;
          let E = Math.max(
            T === DUST ? e.speed / 70 : 0,
            Math.abs(u.slip ?? 0), Math.abs(u.angle ?? 0) * 0.65);
          if (b > 0 && e.speed > 2.5 && E >= T.minSlip && (u.load ?? 0) > 250) {
            for (i[n] += y * b * T.rate * Math.min(2.2, E * 2.1); i[n] >= 1;) {
              --i[n];
              if (a.length < 220) {
                let e = (g() - 0.5) * 0.5;
                let t = d.clone().multiplyScalar(1 + g() * 1.3);
                let n = new Vector3(-d.z, 0, d.x).multiplyScalar(e);
                let r = t.add(n).addScaledVector(f, T.rise * (0.5 + g()));
                a.push({
                  position: _.clone().addScaledVector(f, 0.08),
                  velocity: r,
                  life: 0.35 + g() * 0.45,
                  total: 0.8,
                  size: T.size * (0.75 + g() * 0.65),
                  color: new Color(T.color),
                });
              }
            }
          } else {
            i[n] = Math.min(i[n], 0.99);
          }
        }
        let w = 0;
        for (let e of a) {
          e.life -= y;
          if (e.life <= 0) {
            continue;
          }
          e.velocity.y -= y * 1.15;
          e.position.addScaledVector(e.velocity, y);
          let t = Math.max(0.08, e.life / e.total);
          u.setScalar(e.size * t);
          tmpMatrix.compose(e.position, tmpQuaternion.identity(), u);
          n.setMatrixAt(w, tmpMatrix);
          n.setColorAt(w, e.color);
          w++;
        }
        if (w !== a.length) {
          let e = 0;
          for (let t of a) {
            if (t.life > 0) {
              a[e++] = t;
            }
          }
          a.length = e;
        }
        n.count = w;
        t.instanceMatrix.needsUpdate = true;
        n.instanceMatrix.needsUpdate = true;
        if (n.instanceColor) {
          n.instanceColor.needsUpdate = true;
        }
      },
      reset: _,
    };
  })(i);
  const guide = createGuide(i);
  const ray = new Vector3();
  let driver = null;
  let school = null;
  let p = 0;
  let m = true;
  let h = `isWebGPUBackend` in r.backend ? `WebGPU` : `WebGL2`;
  let g = new QualityControl(navigator.hardwareConcurrency, devicePixelRatio, TouchControls.preferred);
  g.viewport(innerWidth, innerHeight);
  let _ = g.profile.pixelRatio;
  let v = () => {
    m = true;
    g.viewport(innerWidth, innerHeight);
    _ = g.profile.pixelRatio;
    r.setPixelRatio(_);
    r.setSize(innerWidth, innerHeight, false);
    a.aspect = innerWidth / innerHeight;
    a.updateProjectionMatrix();
  };
  window.addEventListener(`resize`, v, { signal });
  v();
  let y = new Vector3(0, 1, 0);
  let b = new Vector3();
  let x = new Vector3();
  let S = n ? 0.78 : 1;
  let C = 0;
  let w = false;
  let T = ``;
  let E = false;
  return {
    backend: h,
    quality: g,
    label: o.label,
    follow(next, lessons) {
      driver = next;
      school = lessons;
    },
    // Direction and distance of the road point under a screen position (−1 to 1), seen from the car.
    pick(screenX, screenY, vehicle) {
      ray.set(screenX, screenY, 0.5).unproject(a).sub(a.position).normalize();
      const up = new Vector3(0, 1, 0).applyQuaternion(vehicle.rotation);
      const fall = -ray.dot(up);
      const height = a.position.clone().sub(vehicle.position).dot(up);
      const reach = fall > 0.01 ? Math.min(90, height / fall) : 90;
      ray.multiplyScalar(reach).add(a.position).sub(vehicle.position);
      ray.applyQuaternion(vehicle.rotation.clone().invert());
      return { angle: Math.atan2(ray.x, Math.max(0.5, -ray.z)), distance: Math.hypot(ray.x, ray.z) };
    },
    suspend() {
      E = false;
    },
    // Release the graphics context, otherwise a few restarts exhaust the browser's limit.
    dispose() {
      released = true;
      const gl = r.backend.gl;
      probe.dispose();
      r.dispose();
      gl?.getExtension('WEBGL_lose_context')?.loseContext();
    },
    stats() {
      return {
        width: e.width,
        height: e.height,
        draws: r.info.render.drawCalls,
      };
    },
    reset() {
      S = +!n;
      C = 0;
      w = false;
      m = true;
    },
    render(e, t, h, D, O, braking = false) {
      if (E && w && !O.finished && !document.hidden) {
        g.frame(D);
      }
      E = false;
      let k = g.profile;
      let ee = [t, O.finished, e.surface, e.override, e.distance, e.steering, g.level, k.pixelRatio, driver?.stamp, school?.stamp, braking].join(
        `:`,
      );
      if (!m && (O.finished || (!w && e.speed < 0.001)) && T === ee) {
        return;
      }
      if (k.pixelRatio !== _) {
        v();
      }
      T = ee;
      m = false;
      lightBrakes(braking);
      const model = k.post ? fleet.high : fleet.low;
      if (model !== o) {
        i.remove(o.root);
        if (l) i.remove(l);
        l = undefined;
        o = model;
        i.add(o.root);
      }
      let { position: te, quaternion: ne } = o.root;
      te.lerpVectors(e.previous, e.position, h);
      ne.slerpQuaternions(e.previousRotation, e.rotation, h);
      if (shadow) {
        shadow.visible = k.post;
        shadow.position.copy(te);
        shadow.quaternion.copy(ne);
      }
      for (let wheel = 0; wheel < 4; wheel++) {
        const { spin, compression } = e.wheels[wheel];
        poseWheel(o, wheel, spin, e.steering, compression);
      }
      b.set(0, 0, 1).applyQuaternion(ne);
      let re = Math.atan2(b.x, b.z);
      if (n && !w) {
        C = re;
      }
      let ie = re - C;
      C += Math.atan2(Math.sin(ie), Math.cos(ie)) * (1 - Math.exp(D * -8));
      if ((w ||= e.speed > 0.15)) {
        S *= Math.exp(D * -2.4);
      }
      o.shell.visible = t !== 2;
      let ae = Math.max(0, 1.3 - a.aspect);
      if (t === 0) {
        a.position
          .set(0, 2.42 - S * 0.21, 6.1 + (s.length - 4) * 0.7 - S * 0.18 + ae * 3.2)
          .applyAxisAngle(y, C + S * 0.46)
          .add(te);
        if (n) {
          let t = n.contact(te, e.distance).normal;
          let r = -((a.position.x - te.x) * t.x + (a.position.z - te.z) * t.z) / t.y;
          a.position.y += MathUtils.clamp(r, -0.9, 0.9);
        }
        x.set(0, 1.18 + S * 0.04, -0.5)
          .applyAxisAngle(y, C)
          .add(te);
      } else {
        let e = t === 1 ? 0 : -0.33;
        a.position
          .set(e, t === 1 ? s.height * 0.8 : s.height * 0.85, t === 1 ? -s.length * 0.23 : -0.05)
          .applyQuaternion(ne)
          .add(te);
        x.set(e, 0.28, -10).applyQuaternion(ne).add(te);
      }
      a.lookAt(x);
      d(te, re, e.surface, a, k, e.distance, e.override);
      if (p !== e.resets) {
        p = e.resets;
        f.reset();
      }
      f.update(e, D, k.density);
      (function (e, t) {
        if (l) {
          l.visible = false;
        }
        if (!e.showGhost || !e.best || !e.ticks || e.finished) {
          return;
        }
        if (!l) {
          l = o.root.clone();
          l.traverse((e) => {
            e.castShadow = e.receiveShadow = false;
            e.visible = true;
            if (e instanceof Mesh) {
              e.material = u;
            }
          });
          i.add(l);
        }
        l.visible = (function (e, t, n, r) {
          if (t < 0 || t >= e.ticks) {
            return false;
          }
          let i = Math.floor(t / POSE_TICKS);
          let a = i * 7;
          if (a + 14 > e.poses.length) {
            return false;
          }
          let o = (t - i * POSE_TICKS) / Math.min(POSE_TICKS, e.ticks - i * POSE_TICKS);
          n.fromArray(e.poses, a).lerp(ghostPosition.fromArray(e.poses, a + 7), o);
          r.fromArray(e.poses, a + 3).slerp(ghostRotation.fromArray(e.poses, a + 7 + 3), o);
          return true;
        })(e.best, e.ticks - 1 + t, l.position, l.quaternion);
        let n = l.position.distanceTo(o.root.position);
        l.visible &&= n > 0.4 && n < 160;
        u.opacity = Math.min(0.26, Math.max(0, n - 0.4) * 0.11);
      })(O, h);
      guide.update(driver, e, school);
      r.render(i, a);
      E = true;
    },
  };
}
