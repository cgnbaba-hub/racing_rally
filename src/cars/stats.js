import { VEHICLES } from './specs.js';
import times from './sprints.json' with { type: 'json' };

const categories = { rally: 'Rallye', gt: 'GT & Sport', hyper: 'Hypercars' };
function category(id, spec) {
  return spec.category ?? (spec.rally ? 'rally' : id === 'huayra' ? 'hyper' : 'gt');
}

export function vehicleOptions(selected) {
  return Object.entries(categories).map(([key, title]) => {
    const cars = Object.entries(VEHICLES).filter(([id, spec]) => category(id, spec) === key);
    return `<optgroup label="${title} · ${cars.length}">${cars.map(([id, spec]) =>
      `<option value="${id}" ${id === selected ? 'selected' : ''}>${spec.name} · ${spec.drive}</option>`
    ).join('')}</optgroup>`;
  }).join('');
}

function curve(points) {
  const max = Math.max(...points.map(([, torque]) => torque));
  const path = points.map(([rpm, torque]) =>
    Math.round(160 * rpm / points.at(-1)[0]) + ',' + Math.round(40 - torque / max * 36)
  ).join(' ');
  return `<svg viewBox="0 0 160 42" role="img" aria-label="Simulierte Drehmomentkurve nach Drehzahl">
    <path d="M0 16H160M0 28H160M0 40H160" stroke="#ffffff21"/>
    <polygon points="0,40 ${path} 160,40" fill="#ff425520"/>
    <polyline points="${path}" stroke="#ff5061" stroke-width="2" fill="none"/></svg>`;
}

export function statsMarkup(id, photo) {
  const s = VEHICLES[id];
  const est = key => key in (s.estimated ?? {}) ? '≈' : '';
  const ps = Math.round(s.powerKW / .73549875);
  const torque = s.peakTorqueNm ?? Math.max(...s.torqueNmByRpm.map(([, nm]) => nm));
  const label = (title, value, unit) => `<div><dt>${title}</dt><dd>${value} <span>${unit}</span></dd></div>`;
  return `<div class="car-card">
    <div class="car-hero">
      <img src="${photo}" alt="3D-Modell des ${s.name}" width="440" height="204">
      <div><span>${categories[category(id, s)]} · ${s.drive} · ${est('gears')}${s.ratios.length} Gänge</span>
      <strong>${s.name}</strong></div>
    </div>
    <dl>
      ${label('Leistung', est('powerKW') + ps, 'PS')}
      ${label('Drehmoment', (s.peakTorqueNm ? est('peakTorqueNm') : '≈') + torque, 'Nm')}
      ${label('0–100 km/h', times[id].toFixed(2).replace('.', ','), 's')}
      ${label('Gewicht', est('mass') + s.mass, 'kg')}
      ${label('PS pro Tonne', (est('mass') || est('powerKW')) + Math.round(ps * 1000 / s.mass), 'PS/t')}
      ${label('Radstand', est('wheelbase') + Math.round(s.wheelbase*1000), 'mm')}
    </dl>
    <div class="car-plot">${curve(s.torqueNmByRpm)}<div>Nm über U/min · ${est('powerKW')}${s.powerKW} kW<br>Begrenzer ${est('limiter')}${s.limiter} U/min</div></div>
    <small>≈ geschätzt · Sprint und Kurve simuliert · trockener Asphalt</small>
  </div>`;
}
