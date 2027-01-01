// The city files store decimetres as steps from point to point.
export const CITY_STARTS = {
  schlieren: { name: 'Schlieren · Kesslerplatz', town: 'Schlieren', place: [-700.8, -55.5] },
  altstetten: { name: 'Zürich · Bahnhof Altstetten', town: 'Zürich Altstetten', place: [3105, 560] },
  hardbruecke: { name: 'Zürich · Escher-Wyss-Platz', town: 'Zürich West', place: [5617, 565] },
  hauptbahnhof: { name: 'Zürich · Hauptbahnhof', town: 'Zürich', place: [6987, 2097] },
  buerkliplatz: { name: 'Zürich · Bürkliplatz', town: 'Zürich', place: [7037, 3276] },
};

function points(flat) {
  const list = [];
  let x = 0;
  let z = 0;
  for (let i = 0; i < flat.length; i += 2) {
    x += flat[i];
    z += flat[i + 1];
    list.push([x / 10, z / 10]);
  }
  return list;
}

export function decodeCity(raw) {
  // Older files hold plain metres.
  if (!raw.names) return raw;
  return {
    origin: raw.origin,
    area: raw.area,
    roads: raw.roads.map(([id, name, width, flags, crossings, flat]) => ({
      id, name: raw.names[name] ?? '', width: width / 10, stripe: !!(flags & 1), oneway: !!(flags & 2), walk: !!(flags & 4), crossings, points: points(flat),
    })),
    buildings: raw.buildings.map(([id, height, flat]) => [id, height / 10, points(flat)]),
    trees: points(raw.trees),
    rails: raw.rails.map(points),
    water: raw.water.map(points),
    green: raw.green.map(points),
    places: raw.places.map(([name, kind, x, z]) => ({ name, kind, x: x / 10, z: z / 10 })),
  };
}
