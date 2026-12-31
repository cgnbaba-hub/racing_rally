import { buildGT } from './gt3rs.js';
import { buildRallyCar } from './rallyModels.js';
import { buildRoadCar } from './detail.js';
import { LoadingManager, Mesh, Texture, Vector3 } from 'three/webgpu';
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
    i.name = [...new Set(r.map((mesh) => mesh.name).filter(Boolean))].join(` / `);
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
export async function loadCar(e, t, urban = false) {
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
  if (e === 'gt3rs') {
    const variants = new Map();
    const variant = (high) => {
      if (!variants.has(high)) {
        const car = buildGT(n, high, urban, mergeByMaterial);
        car.label = t ? 'GLB ungültig · Prozedurales Modell' : 'Prozedurales 3D-Modell';
        car.variant = variant;
        car.calipers = car.wheels.map(wheel => wheel.getObjectByName('Brake caliper'));
        variants.set(high, car);
      }
      return variants.get(high);
    };
    return variant(false);
  }
  return {
    ...(n.rally ? buildRallyCar(e, n, mergeByMaterial) : buildRoadCar(e, n, mergeByMaterial)),
    label: t ? `GLB ungültig · Prozedurales Modell` : `Prozedurales 3D-Modell`,
  };
}
