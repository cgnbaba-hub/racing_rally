import { BufferGeometry, DoubleSide, Mesh, MeshBasicMaterial } from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// The shadow camera sees layer 0 (the world) and this extra layer. A single
// position-only copy of the compact model replaces all detailed shadow draws.
// The tyres are baked into the silhouette at their neutral suspension height.
export const CAR_SHADOW_LAYER = 1;

export function fleetShadow(fleet) {
  if (!fleet.high.calipers || fleet.high === fleet.low) return;
  const parts = [];
  fleet.low.root.updateMatrixWorld(true);
  fleet.low.root.traverse(part => {
    if (!part.isMesh) return;
    const g = new BufferGeometry();
    g.setIndex(part.geometry.index);
    g.setAttribute('position',part.geometry.attributes.position.clone());
    g.applyMatrix4(part.matrixWorld);
    parts.push(g);
  });
  const mesh = new Mesh(mergeGeometries(parts),new MeshBasicMaterial({side:DoubleSide}));
  mesh.layers.set(CAR_SHADOW_LAYER);
  mesh.castShadow = true;
  mesh.visible = false;
  fleet.high.root.traverse(p => { p.castShadow = false; });
  return mesh;
}
