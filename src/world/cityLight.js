import { CAR_SHADOW_LAYER } from '../cars/shadow.js';
import { DirectionalLight, HemisphereLight, MeshStandardMaterial, Vector3 } from 'three/webgpu';
import { asphaltDetailTextures } from './ground.js';

// Limit the moving shadow volume to the street around the viewer. Only the
// manually selected High and Ultra profiles ever enable it.
export function cityLight(scene, probe, winter, asphalt) {
  const offset = new Vector3(-32,48,-16);
  const sun = new DirectionalLight(0xffeed5, 2.48);
  const fill = new HemisphereLight(0xe2efff, winter ? 0xb5b7c1 : 0x988b78, 1.42);
  scene.add(sun, sun.target, fill);
  Object.assign(sun.shadow.camera, {left:-25,right:25,bottom:-25,top:25,near:.5,far:130});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.camera.layers.enable(CAR_SHADOW_LAYER);
  sun.shadow.normalBias = .025;
  sun.shadow.bias = -.00024;
  scene.environmentIntensity = .56;
  let lit;
  function follow(position, profile) {
    const active = profile.shadowSize > 0;
    sun.castShadow = active;
    scene.environment = active ? probe : null;
    sun.target.position.copy(position);
    sun.position.copy(position).add(offset);
    if (active) {
      sun.shadow.mapSize.setScalar(profile.shadowSize);
      if (!lit) {
        lit = new MeshStandardMaterial({
          ...asphaltDetailTextures(winter ? 'wet' : 'dry'),
          map:asphalt.map, color:asphalt.color, roughness:winter ? .77 : .91,
          polygonOffset:true, polygonOffsetFactor:-1, polygonOffsetUnits:-1,
        });
        lit.normalScale.setScalar(winter ? .32 : .54);
      }
    }
  }
  // Bind only on insertion or on a manual quality change, never scan the city
  // for material updates during a frame.
  follow.configure = (road, profile) => {
    const active = profile.shadowSize > 0;
    if (active && !road.geometry.attributes.normal) {
      road.geometry.computeVertexNormals();
    }
    road.material = active ? lit : asphalt;
    road.receiveShadow = active;
  };
  return follow;
}
