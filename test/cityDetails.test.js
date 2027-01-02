import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { City } from '../src/city.js';
import { CITY_STARTS, decodeCity } from '../src/cityData.js';
import { onTrack } from '../src/world/cityStops.js';
import { cellIndex, streetFurniture } from '../src/world/cityWorld.js';

test('track clearance catches long spans and respects the platform orientation', () => {
  const line=[[-30,3],[30,3]];
  assert.equal(onTrack(line,0,0,0,1),true);
  assert.equal(onTrack(line,0,0,1,0),false);
  assert.equal(onTrack(line,0,0,0,1,1.35,1.35),false);
});

test('each city start has a stop with a clear lane and a single shared street batch', () => {
  const data=decodeCity(JSON.parse(readFileSync('public/stage/zuerich.json')));
  const stage=new City(data,'summer');
  const stops=cellIndex(stage).flatMap(c=>c.stops);
  assert.ok(stops.length>100);
  const cell={stops:[],rails:[],tracks:[],segments:[],x:0,z:0,left:-160,top:-160};
  for (const {place:[x,z]} of Object.values(CITY_STARTS)) {
    const stop=stops.find(p=>Math.hypot(x-p.x,z-p.z)<22);
    assert.ok(stop?.start);
    cell.stops.push(stop);
  }
  assert.deepEqual(
    cell.stops.map(({detail,name})=>`${detail} · ${name}`),
    ['Schlieren · Kesslerplatz','Zürich · Bahnhof Altstetten','Zürich · Escher-Wyss-Platz',
      'Zürich · Bahnhofplatz','Zürich · Bürkliplatz'],
  );
  for(const season of ['summer','winter']) {
    stage.season=season;
    const material={};
    const {geometry,material:actual}=streetFurniture(cell,stage,material);
    assert.equal(actual,material);
    assert.equal(geometry.groups.length,0);
    const {position,color,uv}=geometry.attributes;
    assert.equal(uv.count,position.count);
    assert.ok(uv.array.every(Number.isFinite));
    // Plain objects use only the white edge of the paving map. A collapsed
    // UV quad can yield black speckles with anisotropic sampling.
    assert.ok(uv.getX(0)>.95 && uv.getX(1)>.95);
    assert.notEqual(uv.getX(0),uv.getX(1));
    assert.ok(position.count>0);
    assert.ok(color.normalized);
    assert.ok(geometry.index.count/3<=350*cell.stops.length);
    for(let i=0;i<position.count;i++) {
      const point={x:position.getX(i),z:position.getZ(i)};
      assert.ok(stage.nearest(point).gap>0);
    }
  }
});
