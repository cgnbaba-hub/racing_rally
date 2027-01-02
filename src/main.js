import { vehicleOptions, statsMarkup } from './cars/stats.js';
import { City } from './city.js';
import { CITY_STARTS, decodeCity } from './cityData.js';
import { Places, distanceText, turnText } from './navigator.js';
import { BigMap, WorldMap, miniMap } from './map.js';
import { Input, SteeringLesson } from './input.js';
import { CoDriverVoice } from './coDriverVoice.js';
import { Driver, GRIPS, HUDS, PREVIEWS, RATINGS, SCHEMES } from './driver.js';
import { ADVICE, PACES } from './racingLine.js';
import { LESSONS, School } from './school.js';
import { noteText } from './roadLine.js';
import { SEASONS } from './seasons.js';
import { StallLog } from './stalls.js';
import { SwitchProReader } from './switchPro.js';
import { releasePlayback } from './audio/session.js';
import { TouchControls } from './touch.js';
import { VEHICLES } from './cars/specs.js';
import { Stage } from './stage.js';
import { loadStageFile } from './world/stageWorld.js';
import { CAMERAS, createView } from './view.js';
import RAPIER from '@dimforge/rapier3d-compat';
import { Vector3 } from 'three/webgpu';
import { Vehicle } from './vehicle.js';
import { SURFACES } from './surfaces.js';
import { CarAudio } from './audio/audio.js';
import { FixedClock, MODES, Run, STEP, formatTicks } from './run.js';
import { QUALITY_LEVELS } from './quality.js';

const photos = import.meta.glob('./cars/previews/*.jpg', { eager: true, query: '?inline', import: 'default' });
const carSheet = id => statsMarkup(id, photos[`./cars/previews/${id}.jpg`]);
export const ACTION_LABELS = {
  throttle: `Gas`,
  brake: `Bremse`,
  left: `Links`,
  right: `Rechts`,
  handbrake: `Handbremse`,
  reverse: `Fahrtrichtung`,
  reset: `Reset`,
  camera: `Kamera`,
  telemetry: `Telemetrie`,
  pause: `Setup`,
  scheme: `Steuerung`,
  map: `Karte`,
  hud: `Anzeige`,
  blinkLeft: `Blinker links`,
  blinkRight: `Blinker rechts`,
};
export const ICONS = {
  camera: `M3 6h4l2-3h6l2 3h4v14H3z M16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0`,
  sound: `M4 9v6h4l5 4V5L8 9z M17 8.5a5 5 0 0 1 0 7 M19.5 6a8.5 8.5 0 0 1 0 12`,
  mute: `M4 9v6h4l5 4V5L8 9z M17 9.5l5 5 M22 9.5l-5 5`,
  graph: `M2 12h5l3-9 4 18 3-9h5`,
  settings: `M3 6h6m4 0h8M3 18h11m4 0h3M3 12h2m4 0h12M9 4v4h4V4zM5 10v4h4v-4zM14 16v4h4v-4z`,
  snow: `M12 2v20 M3 7l18 10 M3 17 21 7 M9 4l3 3 3-3 M9 20l3-3 3 3 M3 11l4-1-1-4 M18 18l-1-4 4-1 M6 18l1-4-4-1 M18 6l-1 4 4 1`,
  road: `M8 3 3 21M16 3l5 18M12 3v4m0 3v4m0 3v4`,
  full: `M4 9V4h5 M20 9V4h-5 M4 15v5h5 M20 15v5h-5`,
  close: `M5 5l14 14M19 5 5 19`,
  menu: `M4 7h16M4 12h16M4 17h16`,
  hud: `M3 5h18v14H3z M6 15h5 M15 9h3`,
  route: `M6 21a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z M18 11c-3-3.5-4-4.700-4-6.200a4 4 0 0 1 8 0c0 1.500-1 2.700-4 6.200z M8.500 18.500H16a3 3 0 0 0 0-6h-5a3 3 0 0 1-3-3v0`,
  school: `M2 9l10-5 10 5-10 5z M6 11.5v5c3.5 3 8.5 3 12 0v-5 M22 9v6`,
  wheel: `M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M12 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4z M3.5 10.5l6.6.9 M20.5 10.5l-6.6.9 M12 14v7`,
};
export function icon(e) {
  return `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICONS[e]}"/></svg>`;
}
export function keyLabel(e) {
  return e
    .replace(/^Key|^Digit/, ``)
    .replace(`Space`, `Leertaste`)
    .replace(`Escape`, `Esc`);
}
const embedded = window.top !== window;
const START_KEY = 'rally.start';
// One input for all rides keeps the controller connection and learned steering.
const input = new Input();
const touch = new TouchControls(input);
const driver = new Driver();
const voice = new CoDriverVoice();
const school = new School();
// Mouse position for the target point, −1 to 1.
const mouse = { x: 0, y: -0.12 };
window.addEventListener('pointermove', (event) => {
  if (event.pointerType === 'touch') return;
  mouse.x = (event.clientX / innerWidth) * 2 - 1;
  mouse.y = 1 - (event.clientY / innerHeight) * 2;
});
let physicsReady;
// Kept when the graphics fail: the place to go on, and how often it happened.
let resume = null;
let failures = [];
let soundOn = false;

function initialParams() {
  if (location.search) return new URLSearchParams(location.search);
  try {
    return new URLSearchParams(sessionStorage.getItem(START_KEY) ?? '');
  } catch {
    return new URLSearchParams();
  }
}

// Start another ride in place. Reloading with a new address fails where the page is embedded.
function restart(params) {
  try {
    sessionStorage.setItem(START_KEY, params.toString());
  } catch {}
  if (!embedded) {
    try {
      history.replaceState(null, '', `?${params}`);
    } catch {}
  }
  document.querySelector('#app').textContent = 'Wird geladen …';
  startGame(params).catch(showError);
}

function showError(error) {
  console.error(error);
  document.querySelector('#app').textContent =
    `Start fehlgeschlagen. Bitte Streckendaten und WebGPU oder WebGL2 prüfen. ${String(error)}`;
}

let cityFile;
const cityData = () => (cityFile ??= loadStageFile('zuerich.json').then((file) => file.json()).then(decodeCity));

async function startGame(a) {
  var e;
  var t;
  const life = new AbortController();
  const { signal } = life;
  let n = document.querySelector(`#app`);
  let r = input;
  r.clear();
  ACTION_LABELS.reset = 'Reset';
  let i = document.createElement(`canvas`);
  i.id = `scene`;
  document.body.prepend(i);
  let o = a.get(`start`);
  const saved = (key) => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  };
  const season = [a.get(`season`), saved(`rally.season`)].find((id) => id && Object.hasOwn(SEASONS, id)) ?? `winter`;
  const stalls = new StallLog();
  let s = (e = a.get(`car`)) && Object.hasOwn(VEHICLES, e) ? e : `yaris`;
  const city = Object.hasOwn(CITY_STARTS, o ?? '');
  let c = city ? new City(await cityData(), season, CITY_STARTS[o].place)
    : o === `test` ? undefined : new Stage(await (await loadStageFile(`road.json`)).json(), season);
  let l = o === `kerns` ? 0 : o === `frutt` ? 3 : 2;
  let [u] = await Promise.all([createView(i, s, c, season, signal, { lost: () => recover(), forceWebGL: failures.length > 1 }), (physicsReady ??= RAPIER.init())]);
  let d = new Vehicle(c, resume && !city ? resume.distance : o === `kehren` ? 16995 : c?.checkpoints[l]?.distance, s, season);
  let f = a.get(`surface`);
  if (f && Object.hasOwn(SURFACES, f)) {
    d.override = d.surface = f;
    d.reset();
  }
  const back = resume;
  resume = null;
  if (back) {
    if (city || !c) d.place(back.x, back.z, back.ahead);
    else d.reset();
  }
  driver.bind(d);
  d.control = driver.key;
  u.follow(driver, school);
  school.stop();
  const lesson = a.get('lesson');
  a.delete('lesson');
  if (city && lesson !== null) school.start(d, Number(lesson) || 0);
  touch.setScheme(school.active ? 'classic' : driver.scheme);
  let p = new CarAudio(s, VEHICLES[s].limiter);
  let m = new Run(city ? 'free' : (t = a.get(`mode`)) === `drift` || t === `time` ? t : `free`, d);
  driver.sliding = m.mode === `drift`;
  let h = new FixedClock();
  let disposed = false;
  function leave(params) {
    if (disposed) return;
    disposed = true;
    life.abort();
    soundOn = p.enabled;
    voice.stop();
    p.close();
    u.dispose();
    d.dispose();
    i.remove();
    restart(params);
  }
  // The graphics device is gone or drawing fails again and again: build everything anew at the same place.
  function recover() {
    if (disposed) return;
    const now = performance.now();
    failures = [...failures.filter((time) => now - time < 120_000), now];
    if (failures.length > 4) {
      disposed = true;
      life.abort();
      p.close();
      showError(Error('Die Grafik ist mehrmals ausgefallen.'));
      return;
    }
    const ahead = new Vector3(0, 0, -1).applyQuaternion(d.rotation);
    resume = { x: d.position.x, z: d.position.z, ahead: [ahead.x, ahead.z], distance: d.distance, goal: driver.navigator?.goal };
    const params = new URLSearchParams(a);
    if (school.active) params.set('lesson', school.index);
    leave(params);
  }
  let g = (function (e, t, n, r, i, a, o, s, c, l, params, leave) {
    let u = Math.ceil((t.spec.limiter + 350) / 1000);
    let [d, ...f] = t.spec.name.split(` `);
    let p = 0;
    let m = false;
    let h;
    let g = Object.keys(ACTION_LABELS);
    let _ = [`abs`, `esp`, `tc`];
    const summer = season === `summer`;
    const assistNames = { abs: `ABS`, esp: `ESP`, tc: `Traktionskontrolle`, steer: `Lenkhilfe` };
    let v = (e) => document.getElementById(e);
    let y = {
      ...Object.fromEntries(Object.entries(CITY_STARTS).map(([id, { name }]) => [id, name])),
      kerns: `Kerns · ganze Etappe`,
      stockalp: `Stöckalp · Bergstrasse`,
      kehren: `Kehren · ab km 17`,
      frutt: summer ? `Melchsee-Frutt · Seenweg` : `Melchsee-Frutt · Winterweg`,
      test: `Übungsplatz`,
    };
    let b = params.get(`start`);
    let x = b && Object.hasOwn(y, b) ? b : `stockalp`;
    let S = x === `test`;
    let C = s.mode === `time`;
    if (C) {
      ACTION_LABELS.reset = `Neustart`;
    }
    let w = city ? CITY_STARTS[x].town :
      x === `kehren`
        ? `Kehren`
        : x === `stockalp`
          ? `Stöckalp`
          : x === `frutt`
            ? `Melchsee-Frutt`
            : x === `kerns`
              ? `Kerns`
              : `Übungsplatz`;
    let T = city ? 'FREIES FAHREN' :
      x === `kehren`
        ? `BERGSTRASSE`
        : x === `frutt`
          ? summer
            ? `SEENWEG`
            : `WINTERWEG`
          : x === `stockalp`
            ? `BERGSTRASSE`
            : x === `kerns`
              ? `MELCHSEE-FRUTT`
              : C
                ? `400 M SPRINT`
                : MODES[s.mode].toUpperCase();
    e.innerHTML = `
    <div id="cockpit" hidden><div></div><i></i></div>
    <header>
      <div class="brand"><div class="logo"><i></i><i></i><i></i></div>RACING<b>RALLY</b></div>
      <div class="location"><i></i>${w.toUpperCase()} <span>/</span> ${T}</div>
    </header>
    <nav>
      <button id="more" aria-label="Menü" aria-expanded="false">${icon(`menu`)}</button>
      ${city ? `<button id="goal" aria-label="Navigation">${icon(`route`)}<span>Navigation</span><kbd></kbd></button>` : ``}
      <button id="hud-next" aria-label="Anzeige wechseln">${icon(`hud`)}<span></span><kbd></kbd></button>
      <button id="scheme-next" aria-label="Steuerung wechseln">${icon(`wheel`)}<span></span><kbd></kbd></button>
      <button id="school-open" aria-label="Fahrschule">${icon(`school`)}<span>Fahrschule</span></button>
      <button id="cam">${icon(`camera`)}<span>Verfolger</span><kbd></kbd></button>
      <button id="tel">${icon(`graph`)}<span>Telemetrie</span><kbd></kbd></button>
      <button id="mute" aria-label="Ton"></button>
      <button id="full" aria-label="Vollbild" ${document.fullscreenEnabled ? '' : 'hidden'}>${icon('full')}</button>
      <button id="open">${icon(`settings`)}<span>Setup</span><kbd></kbd></button>
    </nav>
    ${S ? '' : `<button id="city-map" class="${city ? `` : `mountain`}" aria-label="Karte öffnen"><canvas id="streets" width="480" height="262"></canvas><span>N ↑</span>${city ? '<strong id="street">Schlieren</strong>' : ''}</button>`}
    <section id="stage" aria-label="Etappenfortschritt" ${city || (S && s.mode === `free`) ? `hidden` : ``}>
      <div ${S ? `hidden` : ``}>
      <div class="stage-head"><span id="stage-status">ETAPPE</span><strong id="stage-km">0,0 km</strong><span id="stage-left">— km übrig</span></div>
      <div class="stage-track"><span id="stage-fill"></span></div>
      <div class="stage-foot"><span id="stage-next">Nächster Ort · —</span><span id="stage-height">— m ü. M.</span></div>
      </div>
      <div id="race" ${s.mode === `free` ? `hidden` : ``}>
        <div class="stage-head"><span id="run-title"></span><strong id="result"></strong><span id="combo"></span></div>
        <div class="stage-foot"><span id="split"></span><span id="best"></span></div>
        <div id="warning"></div>
        <div id="results" hidden></div>
        <button id="again" hidden>Erneut starten</button>
      </div>
    </section>
    <section id="way" hidden><svg id="way-arrow" viewBox="0 0 48 48" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg><div><strong></strong><span></span><small></small></div><button id="way-stop" aria-label="Navigation beenden">${icon(`close`)}</button></section>
    <section id="toast" role="status" hidden><strong></strong><span></span></section>
    <section id="coach" hidden><div id="advice"><strong></strong><span></span></div><div id="review"></div></section>
    <section id="school" hidden>
      <div id="school-head"><small></small><strong></strong><button id="school-close" aria-label="Fahrschule beenden">${icon(`close`)}</button></div>
      <p id="school-text"></p>
      <div id="school-keys">${[[`left`, `←`], [`right`, `→`], [`gas`, `↑`, `Gas`], [`brake`, `↓`, `Bremse`], [`hand`, `Leertaste`, `Handbremse`]].map(([id, key, name]) => `<span data-key="${id}"><b>${key}</b>${name ? `<i>${name}</i>` : ``}</span>`).join(``)}</div>
      <div id="school-buttons"><button id="school-demo">Vormachen</button><button id="school-go">Selber fahren</button><button id="school-next">Weiter</button><label id="school-slow-row"><input type="checkbox" id="school-slow">Zeitlupe</label></div>
      <ol id="school-list">${LESSONS.map(({ name }, i) => `<li><button data-lesson="${i}"><b>${i + 1}</b><span>${name}</span><i></i></button></li>`).join(``)}</ol>
    </section>
    <section id="calls" hidden><div id="call"><b></b><strong></strong><span></span></div><div id="call-next"></div><div id="beat"><i></i></div><div id="rating"></div><small id="series"></small></section>
    <section class="vehicle"><small>${d.toUpperCase()} <em>${t.spec.drive}</em></small>
      <h1>${f.join(` `)}</h1>
      <button id="surface" title="Untergrund im Setup ändern"></button>
      <div id="aids">${_.map((e) => `<button id="${e}" aria-label="${e.toUpperCase()}">${e.toUpperCase()}</button>`).join(``)}</div>
      <button id="controller">Controller prüfen</button>
      <button id="sound" title="Ton ein- oder ausschalten">Ton · Platzhalter</button>
    </section>
    <aside id="meter">${(function (e, t) {
      function n(t, n) {
        let r = ((140 + (t * 260) / e) * Math.PI) / 180;
        return [120 + n * Math.cos(r), 120 + n * Math.sin(r)];
      }
      function r(t, r, i) {
        return `M${n(t, i)} A${i} ${i} 0 ${+(r - t > (e * 180) / 260)} 1 ${n(r, i)}`;
      }
      return `<svg class="dial" viewBox="0 0 240 240">
    <path d="${r(0, e, 111)}" fill="none" stroke="#a9bdd14d" stroke-width="5"/>
    <path d="${r(t, e, 111)}" fill="none" stroke="#ff3547" stroke-width="5"/>
    <path id="rpm" d="${r(0, e, 111)}" fill="none" stroke="white" stroke-width="5" pathLength="${e * 1000}"/>
    ${Array.from(
      {
        length: e * 5 + 1,
      },
      (e, r) => {
        let [i, a] = n(r / 5, 86);
        let o = r >= t * 5 ? `#ff4853` : `white`;
        return `<path d="M${n(r / 5, 105)} L${n(r / 5, r % 5 ? 101 : 96)}" stroke="${o}" stroke-width="${r % 5 ? 1 : 2}"/>
      ${r % 5 ? `` : `<text x="${i}" y="${a + 4}" text-anchor="middle" fill="${o}">${r / 5}</text>`}`;
      },
    ).join(``)}
    <path id="needle" d="M7 118L48 120L7 123Z" fill="#ff263d"/>
    </svg>
    <div class="readout"><strong id="gear">1</strong><b id="speed">0</b><span>KM/H</span><small id="rev"></small></div>`;
    })(u, t.spec.shiftUp / 1000)}</aside>
    <footer id="keys"></footer>
    <div id="attribution" ${S ? `hidden` : ``}>© OpenStreetMap contributors${city ? ' (ODbL)' : ''} · © swisstopo</div>
    <section id="telemetry" hidden>
      <div class="line"><b>Radtelemetrie</b><small id="perf"></small></div>
      <table><thead><tr><th>Rad</th><th>Belag</th><th>Schlupf</th><th>Winkel</th><th>Fₓ N</th><th>Fᵧ N</th><th>Last N</th></tr></thead><tbody id="rows"></tbody></table>
      <div class="line"><span id="state"></span><span id="pedals"></span></div>
    </section>
    <dialog id="map" aria-label="Karte">
      <canvas id="map-view"></canvas>
      <div id="map-head"><button id="map-photo" aria-pressed="true">Satellit</button><button id="map-all">Übersicht</button><button id="map-here">Mein Auto</button><button id="map-close" aria-label="Karte schliessen">${icon(`close`)}</button></div>
      ${city ? `<form id="map-search"><input id="map-text" type="search" enterkeyhint="search" autocomplete="off" placeholder="Strasse oder Ort suchen" aria-label="Ziel suchen"><ul id="map-found"></ul></form>
      <div id="map-goal" hidden><strong></strong><button id="map-go" type="button">Hierhin fahren</button><button id="map-clear" type="button">Route beenden</button></div>` : ``}
      <div id="map-zoom"><button id="map-in" aria-label="Näher">+</button><button id="map-out" aria-label="Weiter weg">−</button></div>
      <div id="map-foot"><span id="map-bar"></span><strong id="map-info"></strong><a id="map-link" target="_blank" rel="noopener">In Google Maps ansehen</a><small>© swisstopo · © OpenStreetMap contributors</small></div>
    </dialog>
    <dialog id="panel">
      <div class="line"><h2>Fahrzeug-Setup</h2><button id="close" aria-label="Schliessen">${icon(`close`)}</button></div>
      <div class="start-picker">
        <label for="mode">Modus</label><select id="mode">${Object.entries(MODES)
          .map(([e, t]) => `<option value="${e}" ${s.mode === e ? `selected` : ``}>${t}</option>`)
          .join(``)}</select>
        <label for="season">Jahreszeit</label><select id="season">${Object.entries(SEASONS)
          .map(([id, { name }]) => `<option value="${id}" ${id === season ? `selected` : ``}>${name}</option>`)
          .join(``)}</select>
        <label for="car">Fahrzeug</label><select id="car">${vehicleOptions(t.id)}</select>
        <details id="car-stats"><summary>Fahrzeugdaten <kbd>I</kbd></summary>
          <div id="stat-values" aria-live="polite">${carSheet(t.id)}</div>
        </details>
        <label for="start">Startort</label><select id="start">${Object.entries(y)
          .map(([e, t]) => `<option value="${e}" ${e === x ? `selected` : ``}>${t}</option>`)
          .join(``)}</select><button id="start-route" type="button">Fahrt starten</button><button id="school-start" type="button">Zur Fahrschule</button></div>
      <div class="steering">
        <label>Steuerung<select id="scheme">${Object.entries(SCHEMES).map(([id, { name }]) => `<option value="${id}">${name}</option>`).join(``)}</select></label>
        <p id="scheme-text"></p>
        <label id="help-row">Stärke der Lenkhilfe<input type="range" id="help" min="0" max="100" step="5"><output id="help-value"></output></label>
        <div class="switches"><label id="brakes-row"><input type="checkbox" id="brakes">Bremst vor Kurven</label><label id="straight-row"><input type="checkbox" id="straight">Hält von selbst geradeaus</label></div>
        <label id="grip-row">Fahrverhalten<select id="grip">${Object.entries(GRIPS).map(([id, name]) => `<option value="${id}">${name}</option>`).join(``)}</select></label>
        <label>Linie auf der Strasse<select id="preview">${Object.entries(PREVIEWS).map(([id, name]) => `<option value="${id}">${name}</option>`).join(``)}</select></label>
        <label>Tempo der Ideallinie<select id="pace">${Object.entries(PACES).map(([id, { name }]) => `<option value="${id}">${name}</option>`).join(``)}</select></label>
        <label>Anzeige<select id="hud">${Object.entries(HUDS).map(([id, { name, text }]) => `<option value="${id}">${name}: ${text}</option>`).join(``)}</select></label>
      </div>
      <div class="line"><small id="model">Aktiv · ${i}</small></div>
      <label id="ghost-row" ${C ? `` : `hidden`}>Ghost der Bestzeit<input type="checkbox" id="ghost" checked></label>
      <label>Untergrund<select id="ground">${S ? `` : `<option value="profile">Streckenprofil</option>`}${Object.entries(
        SURFACES,
      )
        .map(([e, t]) => `<option value="${e}">${t.name}</option>`)
        .join(``)}</select></label>
      <label>Schwierigkeit <input type="range" id="level" value="55"><output id="difficulty">55 %</output></label>
      <div class="switches">${Object.entries(assistNames).map(([id, name]) => `<label><input type="checkbox" id="toggle-${id}">${name}</label>`).join(``)}</div>
      <label>Grafik <span id="active-tier"></span><select id="quality"><option value="auto">Automatisch</option>
        ${QUALITY_LEVELS.map((e) => `<option value="${e}">${e[0].toUpperCase() + e.slice(1)}</option>`).join(``)}</select></label>
      <label>Lautstärke<input type="range" id="volume" min="0" max="100"><output id="vol"></output></label>
      <details id="bindings"><summary>Steuerung & Gamepad</summary>
        <div id="pad-test">
        <label>Gerät<select id="devices"><option value="">Automatisch</option></select></label>
        <p id="controller-info"></p>
        <p id="raw-pad"></p>
        <div class="steer-meter" aria-hidden="true"><i id="steer-dot"></i></div>
        <button type="button" id="learn-steer">Lenkung einlernen</button>
        <button type="button" id="direct" hidden>Switch Pro direkt verbinden</button>
        <p id="steer-status" role="status"></p>
        <button type="button" id="learn">Gas, Bremse und Handbremse belegen</button>
        <p id="learn-status"></p>
        <p>Switch Pro am Mac über Bluetooth verbinden. Dann hier ZR drücken und einen Stick bewegen: Der Punkt oben muss mitwandern. ZR gibt Gas, ZL bremst, das Steuerkreuz lenkt ebenfalls. Bewegt sich der Punkt nicht, zuerst die Lenkung einlernen. Ändern sich auch die Achswerte nicht, den Controller direkt verbinden (nur Chrome oder Edge).</p>
        </div>
        <p>Taste anklicken, dann neu belegen. Pfeiltasten bleiben fest. Die rechte Spalte zeigt die Gamepad-Tastennummern.</p>
        <label>Gasachse<input id="throttle-axis" type="number" min="0" max="31" placeholder="Aus"></label>
        <label>Bremsachse<input id="brake-axis" type="number" min="0" max="31" placeholder="Aus"></label>
        <p>Separate Pedalachsen nur für analoge Geräte mit −1 in Ruhe und +1 bei Vollanschlag. Beim Switch Pro leer lassen.</p>
        <label>Deadzone<input id="zone" type="range" max="65"><output id="dead"></output></label>
        <div id="mapping"></div><button id="defaults">Standardbelegung</button>
      </details>
      <details><summary>Strecke & Quellen</summary><p>Die Karte von Schlieren bis Zürich ist eine ebene Simulation nach OSM mit fiktiven Verkehrsregeln. Brücken und Unterführungen kreuzen auf gleicher Höhe, lange Tunnel fehlen. Die Auffahrt ist eine Fahrsimulation, die Beläge sind fiktiv verteilt. Sperrungen und Verkehrsregeln gelten weiterhin. Der befahrbare Weg auf dem letzten Abschnitt ist dafür fiktiv verbreitert. Keine Live-Daten. Der Übungsplatz bleibt frei verfügbar.</p>
      <p><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors (ODbL)</a> · © swisstopo (swissALTI3D und SWISSIMAGE). Fahrzeugdaten von Toyota Gazoo Racing, Porsche, Pagani, Vehicle Dynamics International und Wikipedia. Eigene Blender-Modelle. Fahrparameter teilweise geschätzt. Für die 14 zusätzlichen Autos ist der Motorenton ein synthetischer Platzhalter. Generiertes Hintergrundpanorama und Baumtextur. Three.js · Rapier · Barlow.</p></details>
      <div class="line buttons"><button id="reset">${C ? `Neustart` : `Zurücksetzen`}</button><button id="resume">Weiterfahren</button></div>
    </dialog>`;
    const world = S ? null : new WorldMap(t.stage, driver.line.points);
    if (world) world.navigator = driver.navigator;
    const updateMap = world && miniMap(world, v('streets'), city ? v('street') : null);
    const mapBox = v(`map`);
    const bigMap = world && new BigMap(world, v(`map-view`), { info: v(`map-info`), link: v(`map-link`), bar: v(`map-bar`) });
    function openMap() {
      if (!bigMap || E.open || mapBox.open) return;
      n.clear();
      touch.release();
      mapBox.showModal();
      bigMap.open(t);
      pick(null);
      if (driver.navigator?.path) bigMap.showRoute();
    }
    // Navigation: choose a destination on the map or by name.
    let places;
    let chosen = null;
    function pick(goal) {
      chosen = world.chosen = goal;
      if (!city) return;
      const active = driver.navigator.goal;
      v(`map-goal`).hidden = !goal && !active;
      v(`map-goal`).firstChild.textContent = (goal ?? active)?.name ?? ``;
      v(`map-go`).hidden = !goal;
      v(`map-clear`).hidden = !active || !!goal;
      bigMap.later();
    }
    function navigate(goal) {
      const { navigator } = driver;
      const ahead = new Vector3(0, 0, -1).applyQuaternion(t.rotation).setY(0).normalize();
      const found = navigator.set(goal, t, ahead);
      if (!found) say(`Kein Weg gefunden`, `Wähle einen Punkt näher an einer Strasse.`);
      return found;
    }
    if (city) {
      if (back?.goal) setTimeout(() => signal.aborted || navigate(back.goal));
      bigMap.picked = (spot) => {
        v(`map-text`).blur();
        const hit = t.stage.nearest(spot, true);
        pick({ name: hit?.segment.road.name || `Punkt auf der Karte`, x: hit?.px ?? spot.x, z: hit?.pz ?? spot.z });
      };
      const list = v(`map-found`);
      const choose = (place) => {
        v(`map-text`).value = place.name;
        list.replaceChildren();
        v(`map-text`).blur();
        bigMap.show(place, 1.4 / bigMap.dot);
        pick(place);
      };
      let results = [];
      v(`map-text`).oninput = () => {
        places ??= new Places(t.stage.data);
        results = places.search(v(`map-text`).value, t.position);
        list.replaceChildren(...results.map((place) => {
          const button = document.createElement(`button`);
          button.type = `button`;
          button.append(place.name, Object.assign(document.createElement(`small`), { textContent: place.kind }));
          button.onclick = () => choose(place);
          const item = document.createElement(`li`);
          item.append(button);
          return item;
        }));
      };
      v(`map-search`).onsubmit = (event) => {
        event.preventDefault();
        if (results[0]) choose(results[0]);
      };
      v(`map-go`).onclick = () => {
        if (school.active) {
          school.stop();
          showSchool(true);
        }
        if (navigate(chosen)) mapBox.close();
      };
      v(`map-clear`).onclick = v(`way-stop`).onclick = () => {
        driver.navigator.clear();
        pick(null);
        document.activeElement?.blur();
      };
      v(`goal`).onclick = openMap;
    }
    let wayText = ``;
    function showWay() {
      const way = school.active ? null : driver.way;
      v(`way`).hidden = !way;
      if (!way) return;
      const { turn, gap, left, arrived, goal } = way;
      const text = arrived ? `Ziel erreicht` : gap > 12 ? distanceText(gap) : `Jetzt`;
      const shape = arrived || turn.arrive ? `M24 42V20M24 20a7 7 0 1 0-.1 0` : turn.back ? `M16 42V18a8 8 0 0 1 16 0v14M25 26l7 7 7-7`
        : Math.abs(turn.angle) > 0.9 ? `M18 42V24a8 8 0 0 1 8-8h12M30 8l9 8-9 8` : `M18 42V30L34 13M22 12l13 0 0 13`;
      const key = `${text}${shape}${turn?.angle > 0}${Math.round(left / 50)}${turn?.name}`;
      if (key === wayText) return;
      wayText = key;
      const [head, line, rest] = v(`way`).children[1].children;
      head.textContent = text;
      line.textContent = arrived ? goal.name : turnText(turn);
      rest.textContent = arrived ? `` : `noch ${distanceText(left)}`;
      v(`way-arrow`).style.transform = !arrived && !turn.arrive && turn.angle < 0 ? `scaleX(-1)` : ``;
      v(`way-arrow`).firstChild.setAttribute(`d`, shape);
    }
    mapBox.onclose = () => {
      h = undefined;
      n.clear();
      document.activeElement?.blur();
    };
    if (bigMap) {
      v(`city-map`).onclick = openMap;
      v(`map-close`).onclick = () => mapBox.close();
      v(`map-here`).onclick = () => bigMap.centre();
      v(`map-all`).onclick = () => bigMap.overview();
      v(`map-in`).onclick = () => bigMap.zoom(0.6);
      v(`map-out`).onclick = () => bigMap.zoom(1 / 0.6);
      v(`map-photo`).onclick = () => {
        world.satellite = !world.satellite;
        v(`map-photo`).setAttribute(`aria-pressed`, String(world.satellite));
        bigMap.later();
      };
      window.addEventListener(`resize`, () => mapBox.open && bigMap.resize(), { signal });
    }
    let E = v(`panel`);
    let D = v(`ground`);
    let O = (e) => v(e);
    let k = v(`quality`);
    function ee() {
      o.change(k.value);
      v(`active-tier`).textContent = `${r} · ${o.level.toUpperCase()}`;
    }
    try {
      let e = localStorage.getItem(`rally.graphics`);
      if (e && QUALITY_LEVELS.some((t) => t === e)) {
        k.value = e;
      }
    } catch {}
    ee();
    k.onchange = () => {
      ee();
      try {
        localStorage.setItem(`rally.graphics`, k.value);
      } catch {}
    };
    try {
      let e = JSON.parse(localStorage.getItem(`rally.assists`) || `{}`);
      for (let n of Object.keys(assistNames)) {
        if (typeof e?.[n] == `boolean`) {
          t.assists[n] = e[n];
        }
      }
      if (typeof e?.difficulty == `number` && e.difficulty >= 0 && e.difficulty <= 1) {
        t.assists.difficulty = e.difficulty;
      }
      s.showGhost = localStorage.getItem(`rally.ghost`) !== `off`;
    } catch {}
    function te() {
      s.configure(t);
      try {
        localStorage.setItem(`rally.assists`, JSON.stringify(t.assists));
        localStorage.setItem(`rally.ghost`, s.showGhost ? `on` : `off`);
      } catch {}
    }
    O(`level`).value = String(Math.round(t.assists.difficulty * 100));
    v(`difficulty`).textContent = `${O(`level`).value} %`;
    O(`ghost`).checked = s.showGhost;
    s.configure(t);
    O(`ghost`).onchange = () => {
      s.showGhost = O(`ghost`).checked;
      te();
    };
    let toastTimer;
    function say(title, text, time = 4000) {
      const [head, line] = v(`toast`).children;
      head.textContent = title;
      line.textContent = text;
      v(`toast`).hidden = false;
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => signal.aborted || (v(`toast`).hidden = true), time);
    }
    function toast() {
      const { name, keys, touch: gestures } = SCHEMES[driver.scheme];
      const chosen = SCHEMES[driver.settings.scheme].name;
      const note = chosen === name ? `` : `${chosen} gibt es nur auf der Strecke. `;
      say(name, note + (touch.visible ? gestures : keys));
    }
    function syncScheme(announce) {
      const { settings, scheme } = driver;
      t.control = driver.key;
      touch.setScheme(school.active ? `classic` : scheme);
      voice.stop();
      v(`scheme`).value = settings.scheme;
      v(`scheme-text`).textContent = SCHEMES[settings.scheme][touch.visible ? `touch` : `keys`];
      v(`scheme-next`).querySelector(`span`).textContent = SCHEMES[scheme].name;
      v(`help-row`).hidden = v(`brakes-row`).hidden = settings.scheme !== `line`;
      v(`help`).value = String(Math.round(settings.help * 100));
      v(`help-value`).textContent = `${v(`help`).value} %`;
      v(`brakes`).checked = settings.brakes;
      v(`straight`).checked = settings.straight;
      v(`straight-row`).hidden = ![`classic`, `aim`].includes(settings.scheme);
      v(`grip`).value = settings.grip;
      v(`grip-row`).hidden = settings.scheme === `line`;
      v(`pace`).value = settings.pace;
      v(`hud`).value = settings.hud;
      v(`hud-next`).querySelector(`span`).textContent = `Anzeige: ${HUDS[settings.hud].name}`;
      document.documentElement.dataset.hud = settings.hud;
      v(`preview`).value = settings.preview;
      v(`calls`).hidden = scheme !== `codriver` || school.active;
      s.configure(t);
      if (announce) toast();
    }
    function setSteering(change, announce) {
      Object.assign(driver.settings, change);
      if (change.scheme) driver.fresh();
      driver.save();
      syncScheme(announce);
    }
    function nextScheme() {
      const list = Object.keys(SCHEMES).filter((id) => (id !== `codriver` || driver.notes.length) && (id !== `line` || driver.line));
      setSteering({ scheme: list[(list.indexOf(driver.scheme) + 1) % list.length] }, true);
    }
    v(`scheme-next`).onclick = (event) => {
      nextScheme();
      event.currentTarget.blur();
    };
    v(`scheme`).onchange = () => setSteering({ scheme: v(`scheme`).value }, true);
    v(`help`).oninput = () => setSteering({ help: Number(v(`help`).value) / 100 });
    v(`brakes`).onchange = () => setSteering({ brakes: v(`brakes`).checked });
    v(`preview`).onchange = () => setSteering({ preview: v(`preview`).value });
    v(`straight`).onchange = () => setSteering({ straight: v(`straight`).checked });
    v(`grip`).onchange = () => setSteering({ grip: v(`grip`).value });
    v(`pace`).onchange = () => setSteering({ pace: v(`pace`).value });
    v(`hud`).onchange = () => setSteering({ hud: v(`hud`).value });
    function nextHud() {
      const list = Object.keys(HUDS);
      const hud = list[(list.indexOf(driver.settings.hud) + 1) % list.length];
      setSteering({ hud });
      say(`Anzeige: ${HUDS[hud].name}`, HUDS[hud].text, 2500);
    }
    v(`hud-next`).onclick = (event) => {
      nextHud();
      event.currentTarget.blur();
    };
    // On phones and in the minimal display all buttons hide behind one.
    const bar = v(`more`).parentElement;
    const showMenu = (open) => {
      bar.classList.toggle(`open`, open);
      v(`more`).setAttribute(`aria-expanded`, String(open));
      v(`more`).innerHTML = icon(open ? `close` : `menu`);
    };
    v(`more`).onclick = (event) => {
      showMenu(!bar.classList.contains(`open`));
      event.currentTarget.blur();
    };
    bar.addEventListener(`click`, (event) => {
      const button = event.target.closest(`button`);
      if (button && ![`more`, `hud-next`, `scheme-next`, `cam`, `mute`].includes(button.id)) showMenu(false);
    });
    window.addEventListener(`pointerdown`, (event) => bar.contains(event.target) || showMenu(false), { signal, capture: true });
    function openSchool(index = 0) {
      if (!city) {
        const next = new URLSearchParams(params);
        for (const [key, value] of Object.entries({ start: `schlieren`, mode: `free`, lesson: index })) next.set(key, String(value));
        next.delete(`surface`);
        leave(next);
        return;
      }
      school.start(t, index);
      showSchool(true);
    }
    const firstOpen = () => Math.max(0, LESSONS.findIndex(({ id }) => !(school.stars[id] >= 2)));
    let schoolState = ``;
    const starText = (count) => `★★★`.slice(0, count) + `☆☆☆`.slice(count);
    function showSchool(changed) {
      const { active, mode, lesson, index, result, hint } = school;
      const state = `${active}${mode}${index}${result?.text}${hint}`;
      if (changed || state !== schoolState) {
        schoolState = state;
        v(`school`).hidden = !active;
        v(`school`).dataset.mode = mode;
        document.documentElement.classList.toggle(`schooling`, active);
        touch.setScheme(active ? `classic` : driver.scheme);
        syncScheme();
        if (!active) return;
        v(`toast`).hidden = true;
        // The panel explains everything, and its buttons focus the game too.
        document.getElementById(`focus-hint`)?.remove();
        v(`school-head`).querySelector(`small`).textContent = `Lektion ${index + 1} von ${LESSONS.length}`;
        v(`school-head`).querySelector(`strong`).textContent = mode === `demo` ? `${lesson.name} · der Fahrlehrer fährt` : lesson.name;
        v(`school`).dataset.hint = hint ? `1` : ``;
        v(`school-text`).textContent = hint ? hint : result ? `${result.stars === null ? `` : `${starText(result.stars)}  `}${result.text}` : school.text;
        const done = result?.stars >= 2;
        v(`school-go`).textContent = result?.stars != null ? `Nochmal` : `Selber fahren`;
        v(`school-next`).hidden = !done || index === LESSONS.length - 1;
        v(`school-slow-row`).hidden = !school.drifting;
        v(`school-slow`).checked = school.slow;
        for (const button of v(`school-list`).querySelectorAll(`button`)) {
          const i = Number(button.dataset.lesson);
          button.setAttribute(`aria-current`, String(i === index));
          button.querySelector(`i`).textContent = starText(school.stars[LESSONS[i].id] ?? 0);
        }
      }
      if (active && (mode === `drive` || mode === `demo`)) {
        const { keys } = school;
        const need = { left: keys.turn < 0, right: keys.turn > 0, gas: keys.gas, brake: keys.brake, hand: keys.hand };
        const down = { left: n.held.turn < -0.15, right: n.held.turn > 0.15, gas: n.held.throttle > 0.2, brake: n.held.brake > 0.2, hand: n.held.handbrake > 0.2 };
        for (const element of v(`school-keys`).children) {
          const { key } = element.dataset;
          element.classList.toggle(`need`, !!need[key]);
          element.classList.toggle(`down`, mode === `drive` && down[key]);
        }
      }
    }
    v(`school-open`).onclick = v(`school-start`).onclick = () => {
      if (E.open) we();
      if (school.active) {
        school.stop();
        showSchool(true);
      } else openSchool(firstOpen());
      document.activeElement?.blur();
    };
    v(`school-close`).onclick = () => {
      school.stop();
      showSchool(true);
    };
    const schoolGo = (mode) => () => {
      school.ready(mode);
      document.activeElement?.blur();
      showSchool(true);
    };
    v(`school-demo`).onclick = schoolGo(`demo`);
    v(`school-go`).onclick = schoolGo(`drive`);
    v(`school-next`).onclick = () => openSchool(school.index + 1);
    v(`school-slow`).onchange = () => {
      school.slow = v(`school-slow`).checked;
      v(`school-slow`).blur();
    };
    v(`school-list`).onclick = (event) => {
      const button = event.target.closest(`button`);
      if (button) openSchool(Number(button.dataset.lesson));
      button?.blur();
    };
    window.addEventListener(`keydown`, (event) => {
      if (event.code !== `Enter` || E.open || !school.active || event.repeat) return;
      event.preventDefault();
      if (school.mode === `intro`) v(`school-demo`).click();
      else if (!v(`school-next`).hidden) v(`school-next`).click();
      else v(`school-go`).click();
    }, { signal });
    function showCoach() {
      const own = school.active;
      const coach = own ? school.coach : driver.coach;
      const on = own ? school.lesson.id === `bend` && school.mode === `drive` : driver.coaching && driver.settings.hud === `full`;
      v(`coach`).hidden = !on;
      if (!on) return;
      const calm = coach.advice === `gas` || t.speed < 3;
      v(`advice`).hidden = calm;
      v(`advice`).dataset.advice = coach.advice;
      const [word, speed] = v(`advice`).children;
      setText(word, coach.advice === `turn` ? (coach.side < 0 ? `← ${ADVICE.turn}` : `${ADVICE.turn} →`) : ADVICE[coach.advice]);
      setText(speed, coach.target ? `Kurve mit ${Math.round(coach.target * 3.6)} km/h` : ``);
      const fresh = coach.review && coach.age < 3.2;
      v(`review`).dataset.stars = fresh ? coach.review.stars : ``;
      setText(v(`review`), fresh ? `${starText(coach.review.stars)}  ${coach.review.text}` : ``);
    }
    const setText = (element, text) => element.textContent !== text && (element.textContent = text);
    showSchool(true);
    // The start hint already explains the steering.
    syncScheme(!back && !school.active && driver.settings.hud === `full` && !document.getElementById(`focus-hint`));
    if (back) say(`Grafik neu gestartet`, `Es geht an derselben Stelle weiter.`);
    function showCalls() {
      if (driver.scheme !== `codriver`) return;
      const [note, next] = driver.note;
      const { score } = driver;
      const seconds = note ? (note.start - driver.here) / Math.max(6, t.speed) : 9;
      const [arrow, grade, extra] = v(`call`).children;
      setText(arrow, note ? (note.side < 0 ? `←` : `→`) : `·`);
      setText(grade, note ? String(note.grade) : `Frei`);
      setText(extra, note ? note.extra || `${Math.max(0, Math.round((note.start - driver.here) / 5) * 5)} m` : ``);
      setText(v(`call-next`), next ? `dann ${noteText(next)}` : ``);
      v(`beat`).firstChild.style.transform = `scaleX(${Math.max(0, Math.min(1, 1 - seconds / 2.5))})`;
      v(`beat`).dataset.now = Math.abs(seconds) < 0.25 ? `1` : ``;
      const fresh = score.last && score.age < 1.1;
      v(`rating`).dataset.result = fresh ? score.last : ``;
      setText(v(`rating`), fresh ? RATINGS[score.last].text : ``);
      setText(v(`series`), `${Math.round(score.points)} Punkte · Serie ${score.streak}`);
      if (note && seconds < 3.4 && seconds > 0.5 && t.speed > 3 && a.enabled) {
        voice.call(note, noteText(note), re / 100);
      }
    }
    let ne = v(`mode`);
    const startSelect = v('start');
    function syncMode() {
      const urban = Object.hasOwn(CITY_STARTS, startSelect.value);
      if (urban) ne.value = 'free';
      ne.disabled = urban;
      v('ghost-row').hidden = ne.value !== 'time';
    }
    startSelect.onchange = syncMode;
    syncMode();
    ne.onchange = () => {
      v(`ghost-row`).hidden = ne.value !== `time`;
    };
    v(`again`).onclick = () => {
      l();
      le();
    };
    // Phone speakers are weak, so they start louder and keep their own setting.
    const volumeKey = TouchControls.preferred ? 'rally.volume.phone' : 'rally.volume';
    const defaultVolume = TouchControls.preferred ? 85 : 35;
    let re = defaultVolume;
    let audible = re;
    try {
      let e = localStorage.getItem(volumeKey);
      if (e && +e >= 0 && +e <= 100) {
        re = Number(e);
      }
    } catch {}
    let ie = v(`sound`);
    function ae() {
      if (signal.aborted) return;
      ie.textContent =
        (re ? (a.enabled ? `Ton an` : `Ton aktivieren`) : `Ton aus`) +
        ` · ${a.source}`;
      const on = a.enabled && !!re;
      ie.setAttribute(`aria-pressed`, String(on));
      v('mute').innerHTML = icon(on ? 'sound' : 'mute');
      v('mute').setAttribute('aria-pressed', String(on));
    }
    function oe() {
      if (re && !a.enabled) {
        a.enable().then(ae);
      }
    }
    function se(e) {
      re = e;
      if (e) audible = e;
      O(`volume`).value = String(e);
      v(`vol`).textContent = `${e} %`;
      a.setVolume(e / 100);
      ae();
      try {
        localStorage.setItem(volumeKey, String(e));
      } catch {}
    }
    a.onstate = ae;
    se(re);
    O(`volume`).oninput = () => {
      se(+O(`volume`).value);
      oe();
    };
    v('mute').onclick = ie.onclick = () => {
      se(re && a.enabled ? 0 : re || audible);
      oe();
    };
    window.addEventListener(`keydown`, (e) => {
      if (!E.open && (e.code === n.bindings.throttle || e.code === `ArrowUp`)) {
        oe();
      }
    }, { signal });
    // On phones only a finished touch counts as the gesture that may start audio. A call or
    // the lock screen may have interrupted it, so every touch checks again.
    const gesture = (event) => {
      if (E.open || event.target.closest?.('#mute, #sound')) return;
      a.setVolume(re / 100);
      if (re) a.enable().then(ae);
    };
    for (const type of ['touchend', 'click']) window.addEventListener(type, gesture, { signal, capture: true });
    // Phone browsers report blur for pickers and toolbars although the game stays visible.
    window.addEventListener(`blur`, () => touch.visible || a.setVolume(0), { signal });
    document.addEventListener('visibilitychange', () => {
      a.setVolume(document.hidden ? 0 : re / 100);
      if (document.hidden) releasePlayback();
    }, { signal });
    if (soundOn) oe();
    v(`start-route`).onclick = () => {
      let e = new URLSearchParams(params);
      e.set(`mode`, v(`mode`).value);
      e.set(`season`, v(`season`).value);
      try {
        localStorage.setItem(`rally.season`, v(`season`).value);
      } catch {}
      e.set(`car`, v(`car`).value);
      let n = v(`start`).value;
      e.set(`start`, n);
      if (t.override && season === v('season').value && city === Object.hasOwn(CITY_STARTS, n) && (!S || n === 'test')) {
        e.set(`surface`, t.override);
      } else {
        e.delete(`surface`);
      }
      be();
      endLesson();
      leave(e);
    };
    let ce = t.surface;
    function le() {
      ce = t.surface;
      v(`surface`).innerHTML =
        `${icon([`dry`, `wet`, `gravel`].includes(t.surface) ? `road` : `snow`)}${SURFACES[t.surface].name}${!S && t.override === undefined ? ` · Streckenprofil` : ``}`;
      D.value = !S && t.override === undefined ? `profile` : (t.override ?? t.surface);
      for (let e of _) {
        v(e).setAttribute(`aria-pressed`, String(t.assists[e]));
        O(`toggle-${e}`).checked = t.assists[e];
      }
      O(`toggle-steer`).checked = t.assists.steer;
    }
    function ue() {
      p = (p + 1) % CAMERAS.length;
      v(`cam`).querySelector(`span`).textContent = CAMERAS[p];
      v(`cockpit`).hidden = p !== 2;
    }
    function de() {
      m = !m;
      v(`telemetry`).hidden = !m;
      v(`tel`).setAttribute(`aria-pressed`, String(m));
    }
    function fe() {
      for (let [e, t] of [
        [`cam`, `camera`],
        [`tel`, `telemetry`],
        [`scheme-next`, `scheme`],
        [`hud-next`, `hud`],
        ...(city ? [[`goal`, `map`]] : []),
        [`open`, `pause`],
      ]) {
        v(e).querySelector(`kbd`).textContent = keyLabel(n.bindings[t]);
      }
      v(`keys`).innerHTML = ``;
      for (let e of [`throttle`, `brake`, `left`, `handbrake`, `reset`]) {
        let t = document.createElement(`div`);
        for (let r of e === `handbrake` || e === `reset`
          ? [n.bindings[e]]
          : {
              throttle: [`↑`],
              brake: [`↓`],
              left: [`←`, `→`],
            }[e]) {
          let e = document.createElement(`kbd`);
          e.textContent = keyLabel(r);
          t.append(e);
        }
        t.append(e === `left` ? `Lenken` : ACTION_LABELS[e]);
        v(`keys`).append(t);
      }
      for (let e of [`throttle`, `brake`]) {
        O(`${e}-axis`).value = n.axisBindings[e]?.toString() ?? ``;
      }
      O(`zone`).value = String(n.deadzone * 100);
      v(`dead`).textContent = `${O(`zone`).value} %`;
      v(`mapping`).innerHTML = ``;
      for (let e of g) {
        let t = document.createElement(`div`);
        let r = document.createElement(`button`);
        r.textContent = h === e ? `Taste …` : keyLabel(n.bindings[e]);
        r.onclick = () => {
          h = e;
          fe();
        };
        t.append(ACTION_LABELS[e], r);
        if (e !== `left` && e !== `right`) {
          let r = document.createElement(`input`);
          r.type = `number`;
          r.min = `0`;
          r.max = `63`;
          r.value = String(n.buttons[e]);
          r.ariaLabel = `Gamepad ${ACTION_LABELS[e]}`;
          r.onchange = () => {
            if (r.value && r.validity.valid) {
              n.buttons[e] = Number(r.value);
            }
            r.value = String(n.buttons[e]);
            n.save();
          };
          t.append(r);
        }
        v(`mapping`).append(t);
      }
    }
    for (let e of [`throttle`, `brake`]) {
      let t = O(`${e}-axis`);
      t.onchange = () => {
        if (t.validity.valid) {
          n.axisBindings[e] = t.value === `` ? null : Number(t.value);
        }
        n.save();
        fe();
      };
    }
    let pe = v(`devices`);
    let me = [`throttle`, `brake`, `handbrake`];
    let he = null;
    let ge = false;
    let _e = ``;
    let ve = 0;
    let ye;
    function be(e = ``) {
      window.clearInterval(ye);
      ye = undefined;
      he = null;
      v(`learn-status`).textContent = e;
      v(`learn`).textContent = `Gas, Bremse und Handbremse belegen`;
    }
    function xe(e, t) {
      let n = v(e);
      if (n.textContent !== t) {
        n.textContent = t;
      }
    }
    function Se(e) {
      let t = n.activeGamepad;
      let r = JSON.stringify([n.devices, n.selectedGamepadIndex]);
      if (r !== _e) {
        _e = r;
        be();
        pe.replaceChildren(new Option(`Automatisch`, ``));
        for (let e of n.devices) {
          pe.add(new Option(e.id, String(e.index)));
        }
        if (n.selectedGamepadIndex !== null && !n.devices.some((e) => e.index === n.selectedGamepadIndex)) {
          pe.add(new Option(`Getrennt`, String(n.selectedGamepadIndex)));
        }
        pe.value = n.selectedGamepadIndex?.toString() ?? ``;
      }
      v(`learn`).hidden = !t;
      let i = t?.buttons.findIndex((e) => e > 0.55) ?? -1;
      if (he && t) {
        if (i === -1) {
          ge = true;
        } else if (ge) {
          ge = false;
          if (!he.includes(i)) {
            he.push(i);
          }
          if (he.length === me.length) {
            let e = he;
            for (let [t, r] of me.entries()) {
              let i = Object.keys(n.buttons).find((r) => n.buttons[r] === e[t]);
              if (i) {
                n.buttons[i] = n.buttons[r];
              }
              n.buttons[r] = e[t];
            }
            n.axisBindings.throttle = n.axisBindings.brake = null;
            n.save();
            fe();
            be(`Gespeichert · ${e.join(` / `)}`);
          } else {
            v(`learn-status`).textContent = `Loslassen, dann ${ACTION_LABELS[me[he.length]]} drücken.`;
          }
        }
      }
      let a = performance.now();
      if (a - ve < 75) {
        return;
      }
      ve = a;
      let o = (e) => `${Math.round(e * 100)} %`;
      xe(
        `controller-info`,
        t
          ? `${t.id} · Lenkung ${o(e.steer)} · Gas ${o(e.throttle)} · Bremse ${o(e.brake)}`
          : n.gamepadAvailable
            ? `Kein aktiver Controller. Taste drücken oder Gerät wählen.`
            : `Gamepad-Zugriff nicht verfügbar. Chrome oder Edge mit dem lokalen Start ausprobieren.`,
      );
      v(`steer-dot`).style.left = `${50 + e.steer * 50}%`;
      xe(
        `raw-pad`,
        t
          ? `Tasten ${t.buttons.flatMap((e, t) => (e > 0.1 ? [t] : [])).join(`, `) || `—`} · Achsen ${t.axes
              .slice(0, 8)
              .map((e, t) => `${t} = ${e.toFixed(2)}`)
              .join(`  `)}`
          : ``,
      );
    }
    function Ce() {
      if (!E.open) {
        n.clear();
        touch.release();
        voice.stop();
        fe();
        v(`active-tier`).textContent = `${r} · ${o.level.toUpperCase()}`;
        E.showModal();
      }
    }
    function we() {
      h = undefined;
      be();
      E.close();
      a.setVolume(re / 100);
      oe();
      n.clear();
    }
    pe.onchange = () => {
      be();
      n.selectGamepad(pe.value === `` ? null : Number(pe.value));
    };
    v(`learn`).onclick = () => {
      if (he) {
        return be();
      }
      he = [];
      ge = !n.activeGamepad?.buttons.some((e) => e > 0.55);
      ye = window.setInterval(() => {
        if (!E.open || !v(`bindings`).open || document.hidden) {
          return be();
        }
        Se(n.sample());
        n.consume(`pause`);
      }, 16);
      v(`learn`).textContent = `Abbrechen`;
      v(`learn-status`).textContent = `Tasten loslassen, dann Gas drücken.`;
    };
    // Lenkung einlernen: Mitte, ganz links, ganz rechts. Funktioniert mit jeder Achsenbelegung.
    let lesson = null;
    let lessonTimer;
    const LESSON_TEXT = {
      rest: `Stick loslassen …`,
      left: `Stick ganz nach links drücken und halten.`,
      right: `Jetzt ganz nach rechts drücken und halten.`,
    };
    function endLesson(message = ``) {
      clearInterval(lessonTimer);
      lesson = null;
      v(`learn-steer`).textContent = `Lenkung einlernen`;
      v(`steer-status`).textContent = message;
    }
    v(`learn-steer`).onclick = () => {
      if (lesson) return endLesson();
      be();
      lesson = new SteeringLesson();
      v(`learn-steer`).textContent = `Abbrechen`;
      let last = performance.now();
      lessonTimer = setInterval(() => {
        const now = performance.now();
        const step = Math.min(0.1, (now - last) / 1000);
        last = now;
        if (!E.open || !v(`bindings`).open || document.hidden) return endLesson();
        n.sample();
        const pad = n.activeGamepad;
        if (!pad) return endLesson(`Kein Controller aktiv. Zuerst eine Taste am Controller drücken.`);
        lesson.update(pad.axes, step);
        if (lesson.done) {
          n.steering = lesson.done;
          n.save();
          endLesson(`Lenkung gespeichert (Achse ${n.steering.axis}).`);
        } else if (lesson.failed)
          endLesson(
            SwitchProReader.available
              ? `Keine Stickbewegung erkannt. Bitte «Switch Pro direkt verbinden» versuchen.`
              : `Keine Stickbewegung erkannt. Das Steuerkreuz lenkt ebenfalls.`,
          );
        else xe(`steer-status`, LESSON_TEXT[lesson.phase]);
      }, 16);
    };
    v(`direct`).hidden = !SwitchProReader.available;
    v(`direct`).onclick = async () => {
      endLesson(`Im Browserfenster «Pro Controller» auswählen.`);
      try {
        const found = await n.direct.connect();
        if (found) {
          n.steering = null;
          n.save();
        }
        endLesson(found ? `Direkt verbunden. Bitte den Stick bewegen.` : `Kein Controller ausgewählt.`);
      } catch (error) {
        endLesson(`Direkte Verbindung nicht möglich: ${error.message}`);
      }
    };
    O(`toggle-steer`).onchange = () => {
      t.assists.steer = O(`toggle-steer`).checked;
      te();
    };
    O(`zone`).oninput = () => {
      n.deadzone = Number(O(`zone`).value) / 100;
      v(`dead`).textContent = `${O(`zone`).value} %`;
      n.save();
    };
    v(`defaults`).onclick = () => {
      h = undefined;
      be();
      n.defaults();
      fe();
    };
    window.addEventListener(
      `keydown`,
      (e) => {
        if (h) {
          e.preventDefault();
          e.stopImmediatePropagation();
          if (!e.code.startsWith(`Arrow`) && e.code !== `Escape` && e.code) {
            let t = g.find((t) => n.bindings[t] === e.code);
            if (t) {
              n.bindings[t] = n.bindings[h];
            }
            n.bindings[h] = e.code;
            n.save();
          }
          h = undefined;
          fe();
        }
      },
      { capture: true, signal },
    );
    window.addEventListener(`blur`, Ce, { signal });
    E.oncancel = (e) => {
      e.preventDefault();
      we();
    };
    const stats = v('car-stats');
    v('car').onchange = () => {
      v('stat-values').innerHTML = carSheet(v('car').value);
      stats.open = true;
    };
    window.addEventListener('keydown', event => {
      if (event.code !== 'KeyI' || event.repeat || event.ctrlKey || event.altKey || event.metaKey ||
          h || E.open || document.querySelector('dialog[open]') || Object.values(n.bindings).includes(event.code)) return;
      Ce();
      stats.open = true;
      stats.querySelector('summary').focus({ preventScroll: true });
      stats.scrollIntoView({ block: 'start' });
    }, { signal });
    v(`open`).onclick = Ce;
    v(`controller`).onclick = () => {
      Ce();
      v(`bindings`).open = true;
      v(`bindings`).scrollIntoView({
        block: `start`,
      });
    };
    v(`surface`).onclick = () => {
      Ce();
      D.focus();
    };
    v(`resume`).onclick = v(`close`).onclick = we;
    v(`reset`).onclick = () => {
      l();
      le();
      we();
    };
    v('full').onclick = () => {
      const change = document.fullscreenElement
        ? document.exitFullscreen()
        : document.documentElement.requestFullscreen({ navigationUI: 'hide' });
      change.catch(() => (v('full').hidden = true));
    };
    v(`cam`).onclick = ue;
    v(`tel`).onclick = de;
    D.onchange = () => {
      t.override = D.value === `profile` ? undefined : D.value;
      t.surface = t.override ?? t.stage?.contact(t.position, t.distance).surface ?? SEASONS[season].defaultSurface;
      for (let e of t.wheels) {
        e.surface = t.surface;
      }
      te();
      le();
    };
    O(`level`).oninput = () => {
      t.assists.difficulty = Number(O(`level`).value) / 100;
      v(`difficulty`).textContent = `${O(`level`).value} %`;
      te();
    };
    for (let e of _) {
      let n = () => {
        t.assists[e] = !t.assists[e];
        te();
        le();
      };
      v(e).onclick = n;
      O(`toggle-${e}`).onchange = n;
    }
    fe();
    le();
    return {
      camera: () => p,
      paused: () => E.open || mapBox.open,
      say,
      actions(e) {
        let r = n.gamepadName
          ? n.switchPro
            ? `● Switch Pro verbunden`
            : `● Controller verbunden`
          : `Controller prüfen`;
        if (v(`controller`).textContent !== r) {
          v(`controller`).textContent = r;
        }
        if (E.open && v(`bindings`).open) {
          Se(e);
        }
        if (mapBox.open) {
          if (n.consume(`map`) || n.consume(`pause`)) mapBox.close();
        } else if (he || lesson) {
          n.consume(`pause`);
        } else if (n.consume(`pause`)) {
          if (E.open) {
            we();
          } else {
            Ce();
          }
        } else if (!E.open) {
          if (n.consume(`telemetry`)) {
            de();
          }
          if (n.consume(`scheme`) && !school.active) {
            nextScheme();
          }
          for (const [action, side] of [[`blinkLeft`, -1], [`blinkRight`, 1]]) {
            if (n.consume(action)) driver.line?.request?.(side);
          }
          if (n.consume(`map`)) {
            openMap();
          }
          if (n.consume(`hud`)) {
            nextHud();
          }
          if (n.consume(`camera`)) {
            ue();
          }
          if (n.consume(`reset`)) {
            l();
            le();
          }
          if (n.consume(`reverse`)) {
            t.reverse();
          }
        }
      },
      display(e, n) {
        if (ce !== t.surface) {
          le();
        }
        showCalls();
        showCoach();
        showSchool();
        showWay();
        updateMap?.(t);
        if (!city && !S && t.stage) {
          let e = Math.max(0, t.distance);
          let n = t.stage.length;
          let r = Math.max(0, n - e);
          let i = t.stage.checkpoints.find((t) => t.distance > e + 1);
          let a = `Tannensee`;
          let o = (e) => (e / 1000).toFixed(1).replace(`.`, `,`);
          v(`stage-status`).textContent = t.finished ? `ZIEL ERREICHT` : `ETAPPE`;
          v(`stage-km`).textContent = `${o(Math.min(e, n))} km`;
          v(`stage-left`).textContent = t.finished ? a : `${o(r)} km übrig`;
          v(`stage-next`).textContent = t.finished
            ? `Etappe abgeschlossen`
            : i
              ? `${i.name} · ${o(i.distance - e)} km`
              : `Ziel · ${a}`;
          v(`stage-height`).textContent = `${Math.round(t.position.y)} m ü. M.`;
          v(`stage-fill`).style.width = `${n > 0 ? Math.min(100, (e / n) * 100) : 0}%`;
        }
        (function () {
          if (s.mode === `free`) {
            return;
          }
          let e = s.drift;
          let n = s.splits.length;
          let r = s.finished;
          let i = s.best;
          v(`run-title`).textContent = r ? `ZIEL` : MODES[s.mode].toUpperCase();
          v(`result`).textContent = C ? formatTicks(s.ticks) : `${Math.floor(e.points)} Pkt.`;
          v(`combo`).textContent = C
            ? `S ${Math.min(n + 1, s.gates.length)} / ${s.gates.length}`
            : `× ${e.combo}`;
          v(`split`).textContent = C
            ? n
              ? `S${n} · ${formatTicks(s.splits[n - 1])}`
              : s.ticks
                ? `Bis ${s.gates[0].name}`
                : `Start mit Gas`
            : `Winkel ${Math.round((Math.abs(t.drift) * 180) / Math.PI)}°`;
          v(`best`).textContent = C
            ? s.newBest
              ? `Neue Bestzeit`
              : i
                ? `Bestzeit ${formatTicks(i.ticks)}`
                : `Bestzeit —`
            : `Drift ${e.duration.toFixed(1)} s`;
          v(`warning`).textContent = s.invalid
            ? `Ohne Wertung · Neustart im Setup`
            : s.offline
              ? `Speicher gesperrt · nur diese Sitzung`
              : s.delayed
                ? `Bildrate niedrig · Simulationszeit`
                : ``;
          v(`again`).hidden = !r;
          if (r && C && v(`results`).hidden) {
            v(`results`).replaceChildren(
              ...s.splits.map((e, t) => {
                let n = document.createElement(`div`);
                n.textContent = `${s.gates[t].name} · ${formatTicks(e)}`;
                return n;
              }),
            );
          }
          v(`results`).hidden = !r || !C;
        })();
        let i = Math.round(t.drive.rpm);
        v(`speed`).textContent = String(Math.round(t.speed * 3.6));
        v(`rev`).textContent = `${i} U/MIN`;
        v(`gear`).textContent = t.drive.gear < 0 ? `R` : String(t.drive.gear);
        v(`rpm`).setAttribute(`stroke-dasharray`, `${i} ${u * 1000}`);
        v(`needle`).setAttribute(`transform`, `rotate(${(i * 0.26) / u - 40} 120 120)`);
        for (let e of _) {
          v(e).classList.toggle(`working`, e === `abs` ? t.wheels.some((e) => e.abs) : t[e]);
        }
        if (!m) {
          return;
        }
        let { width: a, height: l, draws: d } = c();
        v(`perf`).textContent = `${r} · ${o.level.toUpperCase()} · ${e} FPS · ${a}×${l} · ${d} Draws`;
        v(`rows`).innerHTML = t.wheels
          .map(
            (e, t) =>
              `<tr><td>${[`VL`, `VR`, `HL`, `HR`][t]}</td><td>${SURFACES[e.surface].name}</td><td>${(e.slip * 100).toFixed(1)}%</td><td>${((e.angle * 180) / Math.PI).toFixed(1)}°</td><td>${Math.round(e.fx)}</td><td>${Math.round(e.fy)}</td><td>${Math.round(e.load)}</td></tr>`,
          )
          .join(``);
        v(`state`).textContent =
          `${SURFACES[t.surface].name} · Drift ${((t.drift * 180) / Math.PI).toFixed(1)}° · ${stalls.text}`;
        v(`pedals`).textContent =
          `Gas ${Math.round(n.throttle * 100)}% · Bremse ${Math.round(n.brake * 100)}%`;
      },
    };
  })(n, d, r, u.backend, u.label, p, u.quality, m, u.stats, () => {
    m.reset(d);
    driver.fresh();
    u.reset();
  }, a, leave);
  let _ = performance.now();
  let v = 0;
  let y = 0;
  let b = 0;
  let x = 0;
  let S = 0;
  let C = false;
  let w = r.sample();
  let work = 0;
  // The next frame is booked first: an error in one frame must not stop the picture.
  let faults = 0;
  let swim = 0;
  function T(e) {
    if (disposed) return;
    requestAnimationFrame(T);
    try {
      frame(e);
      faults = 0;
    } catch (error) {
      if (!faults++) console.error(error);
      if (faults > 20) recover();
    }
  }
  function frame(e) {
    const began = performance.now();
    let t = C ? 0 : Math.max(0, (e - _) / 1000);
    _ = e;
    if (!C) {
      stalls.frame(t, work, `${season === `summer` ? `Sommer` : `Winter`}, km ${(d.distance / 1000).toFixed(1).replace(`.`, `,`)}`);
    }
    touch.update(d, t);
    let n = r.sample();
    if (touch.visible && r.gamepadHeld.size) touch.show(false);
    if (driver.scheme === 'aim' && !C && !school.active) {
      const { x, y } = touch.visible ? touch.spot : mouse;
      const spot = u.pick(x, y, d);
      driver.pointAt(spot.angle, spot.distance, t);
    }
    touch.root.hidden = m.finished;
    g.actions(n);
    let i = 0;
    if ((C = g.paused())) {
      u.suspend();
      S = 0;
    } else {
      r.held = { ...n, turn: n.stick + n.turn };
      v = h.advance(t * school.pace, () => {
        const keys = r.pedals(n, STEP);
        w = school.active ? school.step(d, keys, STEP) : driver.step(d, keys, STEP);
        m.step(d, w);
        i = Math.max(i, d.impact);
      });
      if (m.ticks && !m.finished && t > 0.1) {
        m.delayed = true;
      }
      b += t;
      y++;
      if (b >= 0.5) {
        x = Math.round((y / b) * 10) / 10;
        y = b = 0;
      }
      // The lake and the rivers are drawn flat. Nobody should drive on them.
      swim = city && !school.active && c.wet(d.position) ? swim + t : 0;
      if (swim > 0.6) {
        swim = 0;
        d.reset();
        g.say('Ins Wasser gefahren', 'Weiter geht es auf der nächsten Strasse.', 2500);
      }
      u.render(d, g.camera(), m.finished ? 1 : v, t, m, w.brake > .05);
      if (e >= S || !S || m.finished) {
        g.display(x, w);
        S = e + 32;
      }
    }
    p.update({
      camera: g.camera(),
      rpm: d.drive.rpm,
      throttle: w.throttle,
      speed: d.speed,
      gear: d.drive.gear,
      cut: d.drive.shift > 0,
      slip: Math.max(...d.wheels.map((e) => Math.abs(e.slip) + Math.abs(e.angle) * 2)),
      surface: d.surface,
      impact: i,
      paused: g.paused() || m.finished,
    });
    work = (performance.now() - began) / 1000;
  }
  // Nach einem Tabwechsel ist die lange Pause kein Hänger.
  document.addEventListener(`visibilitychange`, () => (_ = performance.now()), { signal });
  if (a.has('debug')) {
    window.rally = { vehicle: d, view: u, input: r, audio: p, run: m, stalls, season, driver, touch, school };
  }
  requestAnimationFrame(T);
}

// An embedded page receives keys only after a click into it.
function focusHint() {
  const hint = document.createElement('button');
  hint.id = 'focus-hint';
  hint.innerHTML = TouchControls.preferred
    ? `<strong>Zum Fahren tippen</strong>Quer halten ist am bequemsten.`
    : `<strong>Zum Fahren hier klicken</strong>${SCHEMES[driver.settings.scheme].keys} V wechselt die Steuerung. Neu hier? Oben geht es zur Fahrschule.`;
  const close = () => hint.remove();
  hint.onclick = close;
  window.addEventListener('keydown', close, { once: true });
  document.body.append(hint);
}

if (embedded || TouchControls.preferred) focusHint();
startGame(initialParams()).catch(showError);
