'use strict';
/* ========== midnight skyline ========== */
function buildCity() {
  const svg = $('#city');
  if (!svg || svg.childNodes.length) return;
  let x = 0,
    out = '',
    win = '';
  const rnd = (a, b) => a + Math.random() * (b - a);
  const layer = (fill, minH, maxH, winP) => {
    x = -20;
    while (x < 1620) {
      const w = rnd(36, 110),
        h = rnd(minH, maxH),
        y = 420 - h;
      out += `<rect x="${x.toFixed(0)}" y="${y.toFixed(0)}" width="${w.toFixed(0)}" height="${h.toFixed(0)}" fill="${fill}"/>`;
      if (Math.random() < 0.3)
        out += `<path d="M${(x + w * 0.2).toFixed(0)} ${y.toFixed(0)}L${(x + w / 2).toFixed(0)} ${(y - rnd(20, 60)).toFixed(0)}L${(x + w * 0.8).toFixed(0)} ${y.toFixed(0)}Z" fill="${fill}"/>`;
      if (winP)
        for (let wy = y + 12; wy < 410; wy += 16)
          for (let wx = x + 8; wx < x + w - 10; wx += 13)
            if (Math.random() < winP)
              win += `<rect class="${Math.random() < 0.08 ? 'w' : ''}" x="${wx.toFixed(0)}" y="${wy.toFixed(0)}" width="5" height="7" fill="#f2c230" opacity="${rnd(0.35, 0.8).toFixed(2)}" style="animation-delay:-${rnd(0, 7).toFixed(1)}s"/>`;
      x += w + rnd(0, 6);
    }
  };
  layer('#111723', 140, 330, 0);
  const far = out;
  out = '';
  layer('#06080c', 60, 250, 0.07);
  svg.innerHTML = out + win;
  $('#cityFar').innerHTML = far;
}

/* ========== theme & boot ========== */
const mq = matchMedia('(prefers-color-scheme: dark)');
function applyTheme() {
  // three looks: night (dark), system (Night, or Night's light version when the device is in light mode),
  // midnight (Night with the animated city behind it). css/app.css: data-theme="light" swaps colours, data-scene shows the city
  const t = DB.settings.theme || 'night',
    h = document.documentElement;
  h.dataset.theme = t === 'system' && !mq.matches ? 'light' : 'night';
  if (t === 'midnight') h.dataset.scene = '';
  else delete h.dataset.scene;
}
mq.addEventListener?.('change', applyTheme);
buildCity();
applyTheme();
applyEnv();
ambBtn();
$('#ambBtn').onclick = () => {
  hideAmbHint();
  ambPanel();
};
ambAutostart();
fixFolders();
route();
if ('serviceWorker' in navigator && location.protocol === 'https:')
  addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
(() => {
  // parallax + lightning (midnight only)
  let pend = false;
  addEventListener(
    'scroll',
    () => {
      if (pend || !('scene' in document.documentElement.dataset)) return;
      pend = true;
      requestAnimationFrame(() => {
        const y = Math.min(scrollY, 1500);
        $('#cityFar').style.transform = `translateY(${y * -0.015}px)`;
        $('#city').style.transform = `translateY(${y * -0.05}px)`;
        pend = false;
      });
    },
    { passive: true }
  );
  const strike = () => {
    const sc = $('#scene');
    if (document.visibilityState === 'visible') {
      if (
        'scene' in document.documentElement.dataset &&
        !matchMedia('(prefers-reduced-motion: reduce)').matches &&
        sc.dataset.env !== 'cave'
      ) {
        sc.classList.remove('strike');
        void sc.offsetWidth;
        sc.classList.add('strike');
      }
      if (window.onLightning) onLightning();
    }
    setTimeout(strike, 18000 + Math.random() * 30000);
  };
  setTimeout(strike, 9000);
})();
