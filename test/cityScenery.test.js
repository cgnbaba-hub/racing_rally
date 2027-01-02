import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cityBlocks, cityPavement } from '../src/world/cityWorld.js';
import { facadeV, LOBBY_ROW } from '../src/world/cityFacade.js';

test('both city polygon windings produce upward roofs and outward single-sided walls', () => {
  const ring = [[-5,-5],[5,-5],[5,5],[-5,5]];
  for (const points of [ring, ring.toReversed()]) {
    const {geometry} = cityBlocks({buildings:[[3,12,points]],x:0,z:0}, false, {});
    const supplied = geometry.attributes.normal.clone();
    geometry.computeVertexNormals();
    const {position,normal,uv,color} = geometry.attributes;
    assert.ok(supplied.array.every((value,i) => value === normal.array[i]));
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

test('tall city façades use commercial glass on the ground floor facing the street', () => {
  const ring = [[-10,-7],[10,-7],[10,7],[-10,7]];
  const stage = {nearest: ({x,z}) => ({
    px:x, pz:-17, gap:Math.abs(z+17)-3, segment:{road:{name:'Badenerstrasse',width:6}},
  })};
  const {geometry} = cityBlocks({buildings:[[3,38,ring]],x:0,z:0}, false, {}, stage);
  const {position,normal,uv} = geometry.attributes;
  const commercial = [];
  for (let j = 0; j < position.count; j++) {
    const v = uv.getY(j);
    if (v >= facadeV(LOBBY_ROW,0) && v < facadeV(LOBBY_ROW+1,0)) commercial.push(j);
  }
  assert.equal(commercial.length,4);
  for (const j of commercial) {
    assert.equal(normal.getZ(j),-1);
    assert.equal(position.getZ(j),-7);
    assert.ok(position.getY(j) < 4);
  }
});

test('hipped roofs keep their footprint and supply upward flat normals on each slope', () => {
  const ring = [[-10,-5],[10,-5],[10,5],[-10,5]];
  for (const points of [ring,ring.toReversed()]) {
    const {geometry} = cityBlocks({buildings:[[0,9.8,points]],x:0,z:0}, true, {});
    const {position,normal,uv} = geometry.attributes;
    const measured = geometry.clone();
    measured.computeVertexNormals();
    const actual = measured.attributes.normal;
    let slope = 0;
    for (let j = 0; j < position.count; j++) {
      assert.ok(Math.abs(position.getX(j)) <= 10);
      assert.ok(Math.abs(position.getZ(j)) <= 5);
      assert.ok(Math.abs(normal.getX(j)-actual.getX(j)) < 1e-5);
      assert.ok(Math.abs(normal.getY(j)-actual.getY(j)) < 1e-5);
      assert.ok(Math.abs(normal.getZ(j)-actual.getZ(j)) < 1e-5);
      if (uv.getY(j) > 0.875) {
        slope++;
        assert.ok(normal.getY(j) > 0);
        assert.ok(normal.getY(j) < 1);
      }
    }
    assert.equal(slope,14);
    assert.equal(geometry.index.count,42);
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
