import { asphaltDetailTextures, groundRandom, roadTexture } from './ground.js';
import { addPracticeScenery, PAD_OFFSET, PAD_RADIUS, PAD_Z, PIT_Z } from './practiceScenery.js';
import {
  CanvasTexture,
  Color,
  CylinderGeometry,
  DataTexture,
  DataUtils,
  DirectionalLight,
  FogExp2,
  Float32BufferAttribute,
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
function practiceFloor(scene, seasonalMap, summer) {
  const geometry = new PlaneGeometry(445, 760, 92, 152);
  const positions = geometry.attributes.position;
  const colors = [];
  const groundShade = new Color();
  const edgeShade = new Color(summer ? 0x807e62 : 0x9dafbe);
  const asphaltShoulder = new Color(summer ? 0x9b917a : 0xb2c0ca);
  for (let index = 0; index < positions.count; index++) {
    const x = positions.getX(index);
    const z = -positions.getY(index) - 250;
    const variation = Math.sin(x * 0.15 + z * 0.045) * Math.sin(z * 0.18 - x * 0.032) * 0.08
      + Math.sin(x * 0.035 + z * 0.017) * 0.06;
    const sprint = Math.abs(x) - 9;
    const skidpad = Math.hypot(Math.abs(x) - PAD_OFFSET, z - PAD_Z) - PAD_RADIUS - 5;
    const pit = Math.max(Math.abs(x + 31) - 19, Math.abs(z - PIT_Z - 1) - 18);
    const paved = Math.min(sprint, skidpad, pit);
    const verge = Math.min(1, Math.max(0, (paved + variation * 25) / 19));
    const edge = Math.max(Math.abs(x) - 140, z - 85, -z - 580);
    const perimeter = Math.min(1, Math.max(0, (edge + 9 + variation * 18) / 26));
    const bank = Math.min(1, Math.max(0, (edge - 6) / 28));
    positions.setZ(index, bank ** 2 * (1.5 + Math.sin(z * 0.042) + Math.cos(x * 0.1) * 0.45));
    const polish = Math.exp(-((Math.abs(x) - 0.78) ** 2) / 2.6) * (0.06 + 0.055 * Math.sin(z * 0.027) ** 2);
    groundShade.setScalar(1.01 + variation - polish).lerp(asphaltShoulder, verge * 0.49)
      .lerp(edgeShade, perimeter * 0.7);
    colors.push(groundShade.r, groundShade.g, groundShade.b);
    geometry.attributes.uv.setXY(index, x / 4.4, -z / 5.6);
  }
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();

  const materials = new Map();
  const floor = new Mesh(geometry);
  floor.name = 'Practice ground';
  floor.rotation.x = -Math.PI / 2;
  floor.position.z = -250;
  floor.receiveShadow = true;
  scene.add(floor);
  return (surface) => {
    if (!materials.has(surface)) {
      const map = surface === 'snow' && !summer ? seasonalMap : roadTexture(surface, !summer, false);
      map.wrapS = map.wrapT = MirroredRepeatWrapping;
      const asphalt = surface === 'dry' || surface === 'wet';
      materials.set(surface, new MeshStandardMaterial({
        map,
        ...(asphalt && asphaltDetailTextures(surface)),
        roughness: surface === 'wet' ? 0.61 : surface === 'ice' ? 0.4 : 0.94,
        color: SURFACES[surface].color,
        vertexColors: true,
      }));
    }
    floor.material = materials.get(surface);
  };
}

export async function createWorld(e, t, season = 'winter') {
  const summer = season === 'summer';
  let n = new TextureLoader();
  let [r, i, a] = await Promise.all(
    (summer ? ['alps-summer', null, 'pine-summer'] : ['alps', 'snow', 'pine']).map((name) =>
      name && n.loadAsync(assetUrl(`/test/${name}.webp`)),
    ),
  );
  r.colorSpace = SRGBColorSpace;
  if (i) i.colorSpace = SRGBColorSpace;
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
  e.fog = new FogExp2(summer ? 0xc0ccd6 : 0xcfdae6, summer ? 0.0022 : 0.0029);
  const ground = t ? null : practiceFloor(e, i, summer);
  let c = new DirectionalLight(summer ? 0xffefd9 : 0xfff4e9, summer ? 2.16 : 1.89);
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
  e.add(c, c.target, summer
    ? new HemisphereLight(0xd9ebff, 0x827953, 1.49)
    : new HemisphereLight(0xd9e8ff, 0xa6aec0, 1.52));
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
        // A dark, irregular valley horizon gives the clear coat a reference
        // line and separates the sky from the meadow or snow below.
        let d = Math.max(0, n.dot(t));
        let f = d ** 3800 * 80 + d ** 30 * 1.6;
        o.copy(i).lerp(n.y > 0 ? r : a, Math.sqrt(Math.abs(n.y)));
        const ridge = .14 + .049*Math.cos(u*9) + .043*Math.sin(u*5) + .02*Math.sin(u*17);
        if (l > -.07 && l < ridge) {
          const glint = .65+.35*Math.sin(76*u);
          o.setRGB(.095*glint,.161*glint,.157*glint);
        } else if (summer && l <= -.07) o.multiplyScalar(.5);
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
  e.environmentIntensity = 0.37;
  let u;
  let d = t ? await createStageWorld(e, t, i, a, season) : null;
  if (t) {
    const air = summer ? 0xbacfe0 : 0xc4d5e7;
    e.fog = new FogExp2(air, summer ? 0.0033 : 0.0044);
    e.background = new Color(air);
  } else {
    addPracticeScenery(e, summer, addProps, drawTexture);
    u = (function (e, t) {
      const r = groundRandom(37);
      let i = [];
      for (let e = 0; e < 850; e++) {
        let t = r() > 0.5 ? 1 : -1;
        const alongSide = e % 10 < 7;
        const x = alongSide ? t * (143 + r() * 76) : (r() - 0.5) * 385;
        const z = alongSide ? -610 + r() * 730 : (t > 0 ? 88 : -583) + t * 60 * r();
        const height = 4 + r() ** 0.75 * 16;
        const yaw = (alongSide ? Math.PI / 2 : 0) + (r() - 0.5) * 1.05;
        i.push([x, height * 0.44, z, height * (0.37 + r() * 0.2), height, 1, yaw]);
      }
      let a = new MeshBasicMaterial({
        map: t,
        alphaTest: 0.42,
        color: summer ? 0xe7ecd7 : 0xe2ebf3,
        side: 2,
      });
      t.colorSpace = SRGBColorSpace;
      return addProps(e, new PlaneGeometry(), a, i, false);
    })(e, a);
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
    ground?.(i);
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
