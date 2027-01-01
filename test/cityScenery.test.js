import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cityBlocks, cityPavement } from '../src/world/cityWorld.js';

test('both city polygon windings produce upward roofs and outward single-sided walls', () => {
  const ring = [[-5,-5],[5,-5],[5,5],[-5,5]];
  for (const points of [ring, ring.toReversed()]) {
    const {geometry} = cityBlocks({buildings:[[3,12,points]],x:0,z:0}, false, {});
    geometry.computeVertexNormals();
    const {position,normal,uv,color} = geometry.attributes;
    assert.equal(geometry.index.count,30);
    assert.equal(position.count,20);
    assert.equal(color.normalized,true);
    for (let j = 0; j < position.count; j++) {
      assert.ok(uv.getY(j)>=0 && uv.getY(j)<=1);
      if (j<4) assert.equal(normal.getY(j),1);
      else assert.ok(normal.getX(j)*position.getX(j) + normal.getZ(j)*position.getZ(j) > 0);
    }
  }
});

test('city tarmac faces up and mirrored UVs preserve phase between tiles', () => {
  const segments = [{x:315,z:55,dx:6,dz:8,length:10,road:{width:6}}];
  const [a,b] = [160,480].map(x => cityPavement({segments,x,z:160},{}).geometry);
  a.computeVertexNormals();
  assert.equal(a.index.count,24);
  assert.equal(a.attributes.position.count,12);
  for (let j = 0; j < a.attributes.position.count; j++) {
    assert.ok(a.attributes.normal.getY(j) > 0.99);
    const phase = (a.attributes.uv.getX(j)-b.attributes.uv.getX(j))/2;
    assert.ok(Math.abs(phase - Math.round(phase)) < 1e-5);
  }
});
