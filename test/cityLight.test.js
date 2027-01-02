import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Color, MeshBasicMaterial, Scene, Vector3 } from 'three/webgpu';
import { reflectionProbe } from '../src/world/reflections.js';
import { cityLight } from '../src/world/cityLight.js';
import { cityPavement } from '../src/world/cityWorld.js';
test('city quality changes switch street shadows and reuse the same high material', () => {
  const scene = new Scene();
  const asphalt = new MeshBasicMaterial({color:new Color(0x555555)});
  const env = reflectionProbe(true,false);
  const road = cityPavement({x:0,z:0,segments:[{x:0,z:0,dx:6,dz:8,length:10,road:{width:8}}]},asphalt);
  const light = cityLight(scene,env,false,asphalt);
  const sun = scene.children.find(p => p.isDirectionalLight);
  const point = new Vector3(501,0,-218);
  let high;
  for (const shadowSize of [0,1024,2048,0,1024]) {
    light(point,{shadowSize});
    light.configure(road,{shadowSize});
    assert.equal(scene.environment,shadowSize ? env : null);
    assert.equal(sun.castShadow,!!shadowSize);
    assert.equal(road.receiveShadow,!!shadowSize);
    assert.ok(point.equals(sun.target.position));
    if (!shadowSize) {
      assert.equal(road.material,asphalt);
      continue;
    }
    assert.equal(sun.shadow.mapSize.x,shadowSize);
    assert.ok(road.material.normalMap && road.material.roughnessMap);
    high ??= road.material;
    assert.equal(road.material,high);
  }
});
