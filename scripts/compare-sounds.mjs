import { readFileSync, writeFileSync } from 'node:fs';
import { VEHICLES } from '../src/cars/specs.js';

// References are optional outbound links. Nothing is requested on page load.
const examples = {
  yaris: ['NrwevvWhjc4', 'Dreizylinder · Turbo'],
  gt3rs: ['AUop7dp3qUM', 'Sechszylinder-Boxer · Sauger'],
  huayra: ['NzRw8roVMCg', 'V12 · Biturbo'],
  s1e2: ['Na1VJGJGzb8', 'Fünfzylinder · Turbo'],
  yaris1: ['QSMakXe0q6w', 'Vierzylinder · Turbo'],
  deltas4: ['3MM0ikc31DU', 'Vierzylinder · Kompressor und Turbo'],
  impreza: ['IG8r_8pK_ac', 'Vierzylinder-Boxer · Turbo'],
  stratos: ['MMD-KsPyS6A', 'V6 · Sauger'],
};
const cards = Object.entries(examples).map(([id, [video, description]], i) => {
  const data = readFileSync(new URL('../dist/sounds/' + id + '.wav', import.meta.url)).toString('base64');
  return `<article>
    <small>0${i+1} &nbsp; / &nbsp; ${description}</small>
    <h2>${VEHICLES[id].name}</h2>
    <audio aria-label="${VEHICLES[id].name}" controls preload="none" src="data:audio/wav;base64,${data}"></audio>
    <a target="_blank" rel="noopener noreferrer" href="https://www.youtube.com/watch?v=${video}">Zum Vergleich auf YouTube ↗</a>
  </article>`;
});
writeFileSync('dist/Motoren.html', `<!doctype html>
<html lang="de"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Racing Rally · Motoren</title>
<style>
*{box-sizing:border-box}body{margin:0 auto;max-width:1050px;background:#09111c;color:#fcfcff;padding:5vh 4vw;font:16px/1.5 system-ui}
b{letter-spacing:3px;border-left:7px solid #fc3452;padding-left:12px;font-style:italic}
h1{font-size:clamp(35px,6vw,60px);letter-spacing:-2px;margin:15px 0 0}p{color:#bdcddb;margin:6px 0 28px;max-width:740px}
main{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(340px,100%),1fr));gap:16px}
article{background:#142233;border:1px solid #273c52;padding:20px;border-radius:14px}
article:has(audio.playing){border-color:#ff4666}small{font-weight:600;color:#ff8297}
audio{width:100%;display:block;margin:14px 0}h2{font-size:21px;margin:4px 0 0}a{color:#b5d9ff;font-size:14px}
</style>
<b>RACING RALLY</b><h1>Acht Motoren im Vergleich</h1>
<p>Je 9,5 Sekunden vom Leerlauf über drei Beschleunigungen bis zum Gaswegnehmen. Alle Hörproben stammen aus dem Spiel und sind mit KI-erzeugten Klängen angenähert. Die externen Videos sind Vorschläge zum Gegenhören. Sie wurden bei der Abstimmung nicht abgehört.</p>
<main>${cards.join('')}</main>
<script>
const players = document.querySelectorAll('audio');
for(const player of players) {
  player.volume = 0.65;
  player.onplay = () => {
    for(const other of players) if(other !== player) other.pause();
    player.classList.add('playing');
  };
  player.onpause = () => player.classList.remove('playing');
}
</script></html>`);
