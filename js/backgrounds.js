'use strict';
/* ========== Midnight backgrounds (environments) ========== */
const ENVS = [
  ['city', 'Midnight City', 'The skyline, searchlights and rain', 1],
  ['rooftop', 'The Rooftop', 'A ledge high above the city, with a blinking antenna', 2],
  ['cave', 'The Cave', 'Stalactites, dripping water and glowing screens', 3],
  ['library', 'Manor Library', 'Tall shelves, a lamp and the storm outside the window', 4],
];
const envUnlocked = e => !!ENVS.find(x => x[0] === e);
function setEnv(e) {
  if (!envUnlocked(e)) return;
  DB.settings.env = e;
  if (DB.settings.theme !== 'midnight') {
    DB.settings.theme = 'midnight';
  }
  save();
  applyTheme();
  applyEnv();
  toast('Environment: ' + ENVS.find(x => x[0] === e)[1]);
}
function envPicker() {
  return `<div class="envs">${ENVS.map(([id, n, d, r]) => {
    const u = envUnlocked(id),
      on = DB.settings.env === id;
    return `<button class="envc ${on ? 'on' : ''} ${u ? '' : 'locked'}" data-env="${id}"><span class="envthumb env-${id}"></span><b>${n}</b><small>${d}</small></button>`;
  }).join('')}</div>`;
}
function bindEnvPicker(root = document) {
  $$('[data-env]', root).forEach(
    b =>
      (b.onclick = () => {
        setEnv(b.dataset.env);
        $$('[data-env]', root).forEach(x => x.classList.toggle('on', x.dataset.env === DB.settings.env));
      })
  );
}
function applyEnv() {
  let e = DB.settings.env || 'city';
  if (!envUnlocked(e)) e = 'city';
  const sc = $('#scene');
  sc.dataset.env = e;
  if (e === 'rooftop' && !$('#envRoof').childNodes.length) {
    let v = '';
    for (let x = 0; x < 1600; x += Math.random() * 60 + 30)
      v += `<rect x="${x | 0}" y="${(214 + Math.random() * 4) | 0}" width="${(Math.random() * 24 + 10) | 0}" height="12" fill="#0a0d12"/>`;
    $('#envRoof').innerHTML =
      `<svg class="envsvg" viewBox="0 0 1600 320" preserveAspectRatio="xMidYMax slice"><rect x="0" y="222" width="1600" height="98" fill="#05070a"/><rect x="0" y="218" width="1600" height="6" fill="#1b2230"/>${v}
      <g fill="#05070a"><rect x="1190" y="70" width="140" height="100" rx="6"/><path d="M1180 72 L1260 26 L1340 72Z"/><rect x="1196" y="170" width="8" height="52"/><rect x="1316" y="170" width="8" height="52"/><path d="M1200 220 L1320 172 M1320 220 L1200 172" stroke="#05070a" stroke-width="5"/>
      <rect x="296" y="40" width="5" height="182"/><path d="M270 120h58M280 90h38M286 64h26" stroke="#05070a" stroke-width="4"/><rect x="520" y="180" width="60" height="40"/><rect x="900" y="196" width="34" height="24"/></g>
      <circle class="blink" cx="298.5" cy="36" r="5" fill="#ff3b3b"/></svg>`;
  }
  if (e === 'cave' && !$('#envCave').childNodes.length) {
    let top = 'M0 0 ',
      x = 0;
    const tips = [];
    while (x < 1600) {
      const w = Math.random() * 70 + 30,
        h = Math.random() * 150 + 30;
      top += `L${x | 0} ${(Math.random() * 20) | 0} L${(x + w / 2) | 0} ${h | 0} `;
      tips.push([x + w / 2, h]);
      x += w;
    }
    top += 'L1600 0Z';
    let floor = 'M0 320 ';
    for (let x2 = 0; x2 <= 1600; x2 += 80) floor += `L${x2} ${(250 + Math.random() * 30) | 0} `;
    floor += 'L1600 320Z';
    const drips = sample(
      tips.filter(t => t[1] > 90),
      6
    )
      .map(
        (t, k) =>
          `<i class="drip" style="left:${(t[0] / 16).toFixed(1)}%;top:calc(${((t[1] / 320) * 100).toFixed(1)}% * .5);animation-delay:-${(k * 1.3).toFixed(1)}s"></i>`
      )
      .join('');
    $('#envCave').innerHTML =
      `<svg class="envsvg top" viewBox="0 0 1600 320" preserveAspectRatio="xMidYMin slice"><path d="${top}" fill="#05070a"/></svg><svg class="envsvg" viewBox="0 0 1600 320" preserveAspectRatio="xMidYMax slice"><path d="${floor}" fill="#05070a"/></svg><div class="screens"><i></i><i class="big"></i><i></i></div>${drips}`;
  }
  if (e === 'library' && !$('#envLib').childNodes.length) {
    const shelf = side => {
      let b = '';
      const cols = ['#3a1f1f', '#1f3326', '#2a2440', '#3b2e1a', '#1d2a3d', '#402a1f', '#2c2c2c'];
      for (let row = 0; row < 7; row++) {
        let x = 0;
        const y = row * 130;
        while (x < 380) {
          const w = Math.random() * 14 + 10,
            h = Math.random() * 40 + 70;
          b += `<rect x="${x | 0}" y="${(y + 110 - h) | 0}" width="${w | 0}" height="${h | 0}" fill="${pick(cols)}"/>`;
          x += w + 1;
        }
        b += `<rect x="0" y="${y + 110}" width="400" height="14" fill="#140e0a"/>`;
      }
      return `<svg class="shelf ${side}" viewBox="0 0 400 910" preserveAspectRatio="xMidYMax slice"><rect width="400" height="910" fill="#0d0907"/>${b}</svg>`;
    };
    $('#envLib').innerHTML =
      `<div class="libwin"><div class="libmoon"></div><div class="librain"></div></div>${shelf('l')}${shelf('r')}<div class="lamp"></div>`;
  }
}
