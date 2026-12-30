// Jahreszeiten: welcher Belag wo liegt und welche Reifen montiert sind.
// Belagsprofil: [ab Streckenmeter, Belag].
export const SEASONS = {
  winter: {
    name: 'Winter',
    defaultSurface: 'snow',
    profile: [
      [0, 'dry'],
      [2200, 'wet'],
      [6050, 'dry'],
      [8200, 'slush'],
      [9830, 'wet'],
      [10800, 'gravel'],
      [10950, 'slush'],
      [12600, 'snow'],
      [13950, 'slush'],
      [14175, 'snow'],
      [15300, 'ice'],
      [15372, 'snow'],
      [17160, 'slush'],
      [17430, 'snow'],
      [19140, 'ice'],
      [19200, 'snow'],
      [20010, 'gravel'],
      [20100, 'snow'],
      [21210, 'slush'],
      [21360, 'snow'],
      [22560, 'ice'],
      [22635, 'snow'],
    ],
    // Rallye: Winterreifen mit Spikes. Strasse: normale Winterreifen.
    grip: { rally: { snow: 1.15, ice: 1.6, slush: 1.06 }, road: {} },
  },
  summer: {
    name: 'Sommer',
    defaultSurface: 'dry',
    // Bis Melchsee-Frutt Asphalt mit feuchten Waldstücken, danach Schotter Richtung Tannensee.
    // Die Lage der einzelnen Abschnitte ist fiktiv.
    profile: [
      [0, 'dry'],
      [9300, 'wet'],
      [9620, 'dry'],
      [14060, 'gravel'],
      [14420, 'dry'],
      [16350, 'wet'],
      [16560, 'dry'],
      [18480, 'gravel'],
      [18960, 'dry'],
      [20880, 'gravel'],
    ],
    grip: {
      rally: { dry: 1.04, gravel: 1.14 },
      road: { dry: 1.2, wet: 1.04, gravel: 0.94 },
    },
  },
};

export function surfaceAt(season, distance) {
  let surface = SEASONS[season].defaultSurface;
  for (const [from, id] of SEASONS[season].profile) {
    if (distance < from) break;
    surface = id;
  }
  return surface;
}

export function tyreGrip(season, spec, surface) {
  return SEASONS[season].grip[spec.rally ? 'rally' : 'road'][surface] ?? 1;
}
