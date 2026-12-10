'use strict';
/* ========== error log (for debugging) ==========
   Keeps the app's last 30 errors on this device (localStorage "qc-errors", never synced).
   Profile → Help → "Copy debug info" puts them, with the version and device, on the clipboard to paste to Claude. */
const ERRLOG_KEY = 'qc-errors';
function logError(kind, msg, extra) {
  try {
    const L = JSON.parse(localStorage.getItem(ERRLOG_KEY) || '[]');
    L.push({
      t: new Date().toISOString(),
      kind,
      msg: String((msg && msg.message) || msg).slice(0, 500),
      where: location.hash || '#/',
      extra: extra ? String(extra).slice(0, 800) : '',
    });
    localStorage.setItem(ERRLOG_KEY, JSON.stringify(L.slice(-30)));
  } catch (e) {}
}
const errorLog = () => {
  try {
    return JSON.parse(localStorage.getItem(ERRLOG_KEY) || '[]');
  } catch (e) {
    return [];
  }
};
addEventListener('error', e =>
  logError(
    'error',
    e.message || 'error',
    (e.filename ? e.filename.split('/').pop() + ':' + e.lineno + ':' + e.colno + '\n' : '') +
      ((e.error && e.error.stack) || '')
  )
);
addEventListener('unhandledrejection', e =>
  logError('promise', (e.reason && e.reason.message) || e.reason, e.reason && e.reason.stack)
);
{
  const ce = console.error.bind(console);
  console.error = (...a) => {
    logError('console', a.map(x => (x && x.message) || String(x)).join(' '), (a.find(x => x && x.stack) || {}).stack);
    ce(...a);
  };
}
// when the live index.html was last updated (GitHub Pages sends this), shown as the app's version
const appVersion = () => {
  const d = new Date(document.lastModified);
  return isNaN(d)
    ? 'unknown'
    : d.toLocaleString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      });
};
function debugInfo() {
  const L = errorLog(),
    cards = DB.sets.reduce((n, x) => n + x.cards.length, 0);
  return [
    'QuizCraft debug info',
    'Version: updated ' + appVersion(),
    'Page: ' + (location.hash || '#/'),
    'App: ' + (window.QC_IOS ? 'iPhone app' : 'browser') + ' · ' + navigator.userAgent,
    'Screen: ' + innerWidth + '×' + innerHeight + ' @' + devicePixelRatio + 'x · theme ' + (DB.settings.theme || '?'),
    'Signed in: ' +
      (user ? 'yes' : 'no') +
      ' · AI: ' +
      (typeof AI === 'object' ? AI.state : '?') +
      (DB.settings.ai === false ? ' (switched off)' : ''),
    'Data: ' +
      DB.sets.length +
      ' sets, ' +
      cards +
      ' cards, ' +
      (new Blob([JSON.stringify(DB)]).size / 1024).toFixed(1) +
      ' KB',
    '',
    L.length ? 'Errors (oldest first):' : 'Errors: none recorded',
    ...L.map(
      e =>
        `- ${e.t} [${e.kind}] ${e.msg} (on ${e.where})` +
        (e.extra ? '\n    ' + e.extra.split('\n').slice(0, 4).join('\n    ') : '')
    ),
  ].join('\n');
}
async function copyDebugInfo() {
  const txt = debugInfo();
  try {
    await navigator.clipboard.writeText(txt);
    toast('Debug info copied. Paste it to Claude.');
  } catch (e) {
    modal(
      `<h3>Debug info</h3><p class="muted sm">Copy this and paste it to Claude.</p><textarea id="dbgTxt" style="width:100%;height:50vh;font:12px ui-monospace,monospace" readonly>${esc(txt)}</textarea><div class="row end"><button class="btn primary" id="mC">Done</button></div>`
    );
    $('#dbgTxt').select();
    $('#mC').onclick = () => closeModal();
  }
}

/* ========== helpers ========== */
/* Lucide icons (ISC licence, lucide.dev), used for navigation and the dashboard */
const LU = {
  home: '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  library:
    '<rect width="8" height="18" x="3" y="3" rx="1"/><path d="M7 3v18"/><path d="M20.4 18.9c.2.5-.1 1.1-.6 1.3l-1.9.7c-.5.2-1.1-.1-1.3-.6L11.1 5.1c-.2-.5.1-1.1.6-1.3l1.9-.7c.5-.2 1.1.1 1.3.6Z"/>',
  chart: '<path d="M3 3v16a2 2 0 0 0 2 2h16"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/>',
  user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
  moon: '<path d="M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401"/>',
  sparkles:
    '<path d="M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z"/><path d="M20 2v4"/><path d="M22 4h-4"/><circle cx="4" cy="20" r="2"/>',
  bookmark:
    '<path d="M17 3a2 2 0 0 1 2 2v15a1 1 0 0 1-1.496.868l-4.512-2.578a2 2 0 0 0-1.984 0l-4.512 2.578A1 1 0 0 1 5 20V5a2 2 0 0 1 2-2z"/>',
  bookmarked:
    '<path d="M17 3a2 2 0 0 1 2 2v15a1 1 0 0 1-1.496.868l-4.512-2.578a2 2 0 0 0-1.984 0l-4.512 2.578A1 1 0 0 1 5 20V5a2 2 0 0 1 2-2z"/><path d="m9 10 2 2 4-4"/>',
  refresh:
    '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
  arrow: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
  plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
  play: '<path d="M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z"/>',
};
const lu = (n, sz = 20, sw = 1.75) =>
  `<svg class="lu" width="${sz}" height="${sz}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${LU[n]}</svg>`;
const NAV_ITEMS = [
  ['home', '#/', 'Home', 'home'],
  ['library', '#/library', 'Library', 'library'],
  ['progress', '#/progress', 'Progress', 'chart'],
  ['profile', '#/profile', 'Profile', 'user'],
];
function buildNav() {
  const link = (k, h, l, i, cls = '') =>
    `<a href="${h}" data-nav="${k}" class="${cls}">${lu(i, 20)}<span>${l}</span>${k === 'profile' ? '<span class="navdot"></span>' : ''}</a>`;
  document.querySelector('#side .snav').innerHTML = NAV_ITEMS.map(x => link(...x)).join('');
  document.querySelector('#tabbar').innerHTML = NAV_ITEMS.map(x => link(...x)).join('');
  const lg = document.querySelector('.top .logo');
  if (lg) document.querySelector('#side .slogo').innerHTML = lg.innerHTML;
}
buildNav();
// the study sounds button: in the sidebar on wider screens, in the top bar on phones
const SIDE_MQ = matchMedia('(min-width:761px)');
function placeTools() {
  const host = SIDE_MQ.matches ? document.getElementById('sideTools') : document.querySelector('.top .tools');
  ['ambBtn'].forEach(id => {
    const b = document.getElementById(id);
    if (b && b.parentElement !== host) host.appendChild(b);
  });
}
placeTools();
SIDE_MQ.addEventListener ? SIDE_MQ.addEventListener('change', placeTools) : SIDE_MQ.addListener(placeTools);
const $ = (s, r = document) => r.querySelector(s),
  $$ = (s, r = document) => [...r.querySelectorAll(s)];
const app = $('#app');
const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
const esc = s =>
  String(s ?? '').replace(
    /[&<>"']/g,
    c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
  );
const nl = s => esc(s).replace(/\n/g, '<br>');
const shuffle = a => {
  a = [...a];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const sample = (a, n) => shuffle(a).slice(0, n);
const pick = a => a[Math.floor(Math.random() * a.length)];
const ICONS = {
  spark:
    '<path d="M12 3.5l1.7 4.8 4.8 1.7-4.8 1.7L12 16.5l-1.7-4.8L5.5 10l4.8-1.7z"/><path d="M18.5 15.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z"/>',
  cloud: '<path d="M7 18h10.5a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.6 9.1 4.5 4.5 0 0 0 7 18z"/>',
  half: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor"/>',
  gear: '<circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M5.5 18.5l2.1-2.1M16.4 7.6l2.1-2.1"/>',
  bolt: '<path d="M13 2L4.5 13.5H11L10 22l8.5-11.5H12z"/>',
  head: '<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="3" y="14" width="4" height="6" rx="1.5"/><rect x="17" y="14" width="4" height="6" rx="1.5"/>',
  cal: '<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  cards: '<rect x="3" y="7.5" width="14" height="11" rx="1.5"/><path d="M7 4.5h12.5A1.5 1.5 0 0 1 21 6v9.5"/>',
  target:
    '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
  pencil: '<path d="M4 20l1-4L16 5l3 3L8 19l-4 1z"/><path d="M14 7l3 3"/>',
  sound: '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 9a4 4 0 0 1 0 6M19 6.5a7.5 7.5 0 0 1 0 11"/>',
  test: '<rect x="5" y="3" width="14" height="18" rx="1.5"/><path d="M8.5 8l1.5 1.5 3-3M8.5 14l1.5 1.5 3-3"/>',
  match:
    '<rect x="3.5" y="3.5" width="7" height="7" rx="1"/><rect x="13.5" y="3.5" width="7" height="7" rx="1"/><rect x="3.5" y="13.5" width="7" height="7" rx="1"/><rect x="13.5" y="13.5" width="7" height="7" rx="1"/>',
  comet: '<circle cx="15" cy="15" r="5"/><path d="M3 3l8 8M7.5 3l5 5M3 7.5l5 5"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  flame:
    '<path d="M12 21c-3.9 0-6.5-2.6-6.5-6.2 0-3.6 3-5.6 3.6-9.3 2.2 1.3 3.4 3.4 3.5 5.3 1-.8 1.6-2 1.7-3.3 2.6 2 4.2 4.6 4.2 7.3 0 3.6-2.6 6.2-6.5 6.2z"/>',
  stack: '<path d="M3 8l9-4 9 4-9 4-9-4z"/><path d="M3 12.5l9 4 9-4M3 16.5l9 4 9-4"/>',
  check: '<circle cx="12" cy="12" r="8.5"/><path d="M8 12.3l2.7 2.7L16 9.6"/>',
  trophy:
    '<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5a2.5 2.5 0 0 0 3 3.5M16 6h3a2.5 2.5 0 0 1-3 3.5M12 13v4M8.5 20h7M10 17h4"/>',
  shuffle:
    '<path d="M4 7h3.5c2.2 0 3.3 1 4.5 3l1 2c1.2 2 2.3 3 4.5 3H20M4 17h3.5c1.2 0 2-.3 2.7-.9M14.3 7.9c.7-.6 1.5-.9 2.7-.9H20M17.5 4.5L20 7l-2.5 2.5M17.5 14.5L20 17l-2.5 2.5"/>',
  play: '<path d="M8 5.5v13l10.5-6.5z"/>',
  pause: '<path d="M8.5 5.5v13M15.5 5.5v13"/>',
  image:
    '<rect x="3.5" y="5" width="17" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M20.5 15.5l-5-4.5-9 8"/>',
  trash: '<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  doc: '<path d="M6.5 3.5h7l4 4v13h-11z"/><path d="M13.5 3.5v4h4M9 12h6M9 15.5h6"/>',
  save: '<path d="M12 4v11M7.5 10.5L12 15l4.5-4.5M4.5 16v3.5h15V16"/>',
  more: '<circle cx="6" cy="12" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/><circle cx="18" cy="12" r="1.3" fill="currentColor"/>',
  flag: '<path d="M5.5 21V4M5.5 4.5h11l-2 4 2 4h-11"/>',
  bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5.5A1.5 1.5 0 0 0 14.5 4h-9A1.5 1.5 0 0 0 4 5.5v9A1.5 1.5 0 0 0 5.5 16H8"/>',
  folder: '<path d="M3.5 7a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2v8.5a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/>',
  print:
    '<path d="M7 9V4h10v5M7 17H5a1.5 1.5 0 0 1-1.5-1.5v-5A1.5 1.5 0 0 1 5 9h14a1.5 1.5 0 0 1 1.5 1.5v5A1.5 1.5 0 0 1 19 17h-2M7 14h10v6H7z"/>',
  reset: '<path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3M4.5 4.5v4h4"/>',
  people:
    '<circle cx="9" cy="9" r="3.2"/><path d="M3.5 19c.8-3 3-4.5 5.5-4.5s4.7 1.5 5.5 4.5M15.5 6.2a3 3 0 0 1 0 5.6M17.5 14.8c1.5.6 2.6 2 3 4.2"/>',
};
const heroIc = (n, ok) => `<div class="hero-ic ${ok ? 'ok' : ''}">${icon(n, 30)}</div>`;
const icon = (n, sz = 22) =>
  `<svg class="ic" width="${sz}" height="${sz}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n]}</svg>`;
const DAY = 864e5;
const L = 'ABCDEFGHIJ';
const PRAISE = ['Nice work!', 'Great job!', 'You got it!', 'Correct!', 'Awesome!', 'Nailed it!', 'Way to go!'];
const sizeCls = t => {
  const n = String(t || '').length;
  return n > 220 ? 'xs' : n > 110 ? 'sm' : n > 40 ? 'md' : '';
};
const sideName = s => (s === 'term' ? 'Term' : 'Definition');
const isTyping = e => /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);

function ymd(d = new Date()) {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
/* ========== storage ========== */
const KEY = 'studydeck.v1';
function blank() {
  return {
    v: 1,
    sets: [],
    folders: [],
    folderDel: {},
    settings: {
      theme: 'night',
      themeV2: 1,
      themeV3: 1,
      themeV4: 1,
      themeV5: 1,
      themeV6: 1,
      vocab: true,
      vision: true,
      env: 'city',
      amb: { rain: 0.6, fire: 0, cafe: 0, thunder: 0.3, hum: 0, v2: 1, mine: [], on: false },
      ambV2: 1,
      retention: 0.9,
    },
    streak: { last: '', count: 0 },
    best: {},
    daily: { d: '', n: 0, done: 0 },
    weekly: { w: '', n: 0, done: 0 },
    stats: { answers: 0, perfect: 0, owl: 0 },
    log: {},
  };
}
function newCard(term = '', def = '', img = '') {
  return { id: uid(), term, def, img, starred: false, box: 0, due: 0, right: 0, wrong: 0 };
}
function newSet(o = {}) {
  const t = Date.now();
  return Object.assign(
    {
      id: uid(),
      title: '',
      desc: '',
      folder: '',
      termLang: 'en-US',
      defLang: 'en-US',
      created: t,
      updated: t,
      studied: 0,
      cards: [],
      opts: { answer: 'term', starred: false, front: 'term', written: true, track: false },
    },
    o
  );
}
function starterSet() {
  const s = newSet({
    id: 'sample-memory',
    sample: true,
    title: 'How memory works',
    desc: 'Starter set: the science behind studying well, and behind how QuizCraft schedules your reviews. Edit or delete it anytime.',
  });
  [
    ['Active recall', 'Testing yourself from memory instead of re-reading your notes'],
    ['Spaced repetition', 'Reviewing at growing intervals, just before you would forget'],
    ['Forgetting curve', 'How quickly memories fade when you don’t review them'],
    ['Testing effect', 'Being quizzed strengthens memory more than studying the same material again'],
    ['Interleaving', 'Mixing different topics or problem types in one study session'],
    ['Elaboration', 'Explaining an idea in your own words and linking it to what you already know'],
    ['Chunking', 'Grouping information into small, meaningful pieces, like a phone number in 3–3–4'],
    ['Mnemonic', 'A memory aid such as an acronym, a rhyme or a vivid image'],
    ['Cramming', 'Studying everything in one long session right before a test: it fades fast'],
    ['Sleep consolidation', 'The brain strengthens and stores the day’s learning while you sleep'],
  ].forEach(([t, d]) => s.cards.push(newCard(t, d)));
  return s;
}
function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const d = JSON.parse(raw);
      const b = blank();
      return Object.assign(b, d, {
        settings: Object.assign(b.settings, d.settings || {}),
        streak: d.streak || b.streak,
        best: d.best || {},
        stats: Object.assign(b.stats, d.stats || {}),
      });
    }
  } catch (e) {}
  const d = blank();
  d.sets.push(starterSet());
  d.settings.newUser = 1;
  return d;
}
let DB = load();
if (!DB.settings.themeV2) {
  DB.settings.theme = 'midnight';
  DB.settings.themeV2 = 1;
}
if (!DB.log) {
  DB.log = {};
  const t = ymd();
  if (DB.streak && DB.streak.count && DB.streak.last) {
    const L = new Date(DB.streak.last + 'T12:00');
    for (let k = 0; k < Math.min(DB.streak.count, 120); k++) DB.log[ymd(new Date(L - k * DAY))] = { r: 0, w: 0, s: 1 };
  }
  if (DB.daily && DB.daily.d === t && DB.daily.n) DB.log[t] = { r: DB.daily.n, w: 0 };
}
if (!DB.settings.themeV4) {
  DB.settings.theme = 'charcoal';
  DB.settings.themeV3 = DB.settings.themeV4 = 1;
}
// Dec 10, 2026: only three looks are left (night, system, midnight). Older choices move over once:
// Charcoal & gold and Dark → Night, Light → Match my device. sync.js runs this on settings from the cloud too.
function fixTheme(s) {
  if (!s.themeV6) {
    s.theme = { charcoal: 'night', dark: 'night', light: 'system' }[s.theme] || s.theme;
    if (!['night', 'system', 'midnight'].includes(s.theme)) s.theme = 'night';
    s.themeV5 = s.themeV6 = 1;
  }
  return s;
}
fixTheme(DB.settings);
if (DB.settings.vocab === undefined) DB.settings.vocab = true;
if (!DB.settings.env) DB.settings.env = 'city';
if (!DB.settings.amb) DB.settings.amb = { rain: 0.5, thunder: 0.6, hum: 0.15 };
{
  const a = DB.settings.amb;
  if (a.fire == null) a.fire = 0;
  if (a.cafe == null) a.cafe = 0;
  if (!a.v2) {
    a.v2 = 1;
    a.hum = 0;
    a.thunder = Math.min(a.thunder ?? 0.3, 0.3);
    if (a.rain == null) a.rain = 0.6;
  }
  if (!Array.isArray(a.mine)) a.mine = [];
}
if (DB.settings.amb.on === undefined) DB.settings.amb.on = false;
if (!DB.settings.ambV2) {
  DB.settings.amb.on = false;
  DB.settings.ambV2 = 1;
}
if (DB.settings.vision === undefined) DB.settings.vision = true;
const V = (det, plain) => plain;
let saveT;
function save() {
  clearTimeout(saveT);
  saveT = setTimeout(saveNow, 200);
}
function saveNow() {
  clearTimeout(saveT);
  try {
    localStorage.setItem(KEY, JSON.stringify(DB));
  } catch (e) {
    toast('Could not save — browser storage may be full. Export a backup in Settings.');
  }
  if (typeof user !== 'undefined' && user && !inSync) scheduleSync();
}
addEventListener('pagehide', saveNow);
const isUnresolved = c => c.wrong > 0 && (status(c) === 'learn' || c.wrong >= c.right);
function unresolvedSet() {
  const cards = [];
  DB.sets.forEach(x =>
    x.cards.forEach(c => {
      if (isUnresolved(c)) cards.push(c);
    })
  );
  if (!DB.unresOpts) DB.unresOpts = { answer: 'term', starred: false, front: 'term', written: true, track: true };
  return {
    id: 'unresolved',
    virtual: true,
    title: V('Unresolved evidence', 'Cards to fix'),
    desc: '',
    folder: '',
    termLang: 'en-US',
    defLang: 'en-US',
    created: 0,
    updated: 0,
    studied: 0,
    cards,
    opts: DB.unresOpts,
  };
}
function dueSet() {
  const n = Date.now(),
    cards = [];
  DB.sets.forEach(x =>
    x.cards.forEach(c => {
      if (c.right + c.wrong > 0 && c.due <= n) cards.push(c);
    })
  );
  if (!DB.dueOpts) DB.dueOpts = { answer: 'term', starred: false, front: 'term', written: true, track: true };
  return {
    id: 'due',
    virtual: true,
    title: 'Due for review',
    desc: '',
    folder: '',
    termLang: 'en-US',
    defLang: 'en-US',
    created: 0,
    updated: 0,
    studied: 0,
    cards,
    opts: DB.dueOpts,
  };
}
/* ---------- Start training: every due card from all courses, then today's new cards from active courses ----------
   Folder training (#/train/<folder id>) is the same session for one folder only: its due cards, then its new cards.
   It shares the daily new-card allowance, and every answer updates the card's one schedule. ----------
   New cards come from folders marked "Active course" (folder order, sets by name, cards in set order), or from the most
   recent sets when no folder is active. A daily default (Settings → New cards per day) keeps future review piles steady;
   "Learn more" raises today's allowance whenever you want to keep going. */
const byTitle = (a, b) =>
  (a.title || '').localeCompare(b.title || '', undefined, { numeric: true, sensitivity: 'base' });
const typedSet = s => !!(s && s.opts && s.opts.style === 'typed');
const setOfCard = c => DB.sets.find(s => s.cards.includes(c));
const newPerDay = () => Math.max(0, DB.settings.newPerDay ?? 20);
function newToday() {
  const k = ymd();
  if (!DB.newLog || DB.newLog.d !== k) DB.newLog = { d: k, ids: [], bonus: 0 };
  return DB.newLog;
}
const newLeft = () => {
  const L = newToday();
  return Math.max(0, newPerDay() + L.bonus - L.ids.length);
};
const folderSets = fid => DB.sets.filter(x => x.folder === fid).sort(byTitle);
function newPool(fid) {
  const act = DB.folders.filter(f => f.active);
  const sets = fid ? folderSets(fid) : act.length ? act.flatMap(f => folderSets(f.id)) : recentSets();
  return sets.flatMap(x =>
    x.cards.filter(c => c.right + c.wrong === 0 && (c.kind === 'occ' || (c.term || '').trim() || (c.def || '').trim()))
  );
}
function trainSet(fid) {
  const f = fid ? DB.folders.find(x => x.id === fid) : null;
  if (fid && !f) return null;
  const due = shuffle(f ? folderDueSet(fid).cards : dueSet().cards),
    fresh = newPool(fid).slice(0, newLeft());
  if (!DB.trainOpts) DB.trainOpts = { answer: 'term', starred: false, front: 'term', written: true, track: true };
  return {
    id: f ? 'ftrain-' + fid : 'train',
    fid: f ? fid : '',
    virtual: true,
    title: f ? f.name + ' · training' : 'Training',
    desc: '',
    folder: '',
    termLang: 'en-US',
    defLang: 'en-US',
    created: 0,
    updated: 0,
    studied: 0,
    cards: [...due, ...fresh],
    opts: DB.trainOpts,
    nDue: due.length,
    nNew: fresh.length,
  };
}
function folderDueSet(fid) {
  const f = DB.folders.find(x => x.id === fid);
  if (!f) return null;
  const n = Date.now(),
    cards = [];
  DB.sets
    .filter(x => x.folder === fid)
    .forEach(x =>
      x.cards.forEach(c => {
        if (c.right + c.wrong > 0 && c.due <= n) cards.push(c);
      })
    );
  if (!DB.dueOpts) DB.dueOpts = { answer: 'term', starred: false, front: 'term', written: true, track: true };
  return {
    id: 'fdue-' + fid,
    virtual: true,
    title: f.name + ' · due',
    desc: '',
    folder: '',
    termLang: 'en-US',
    defLang: 'en-US',
    created: 0,
    updated: 0,
    studied: 0,
    cards: shuffle(cards),
    opts: DB.dueOpts,
  };
}
const isTraining = s => !!s && (s.id === 'train' || String(s.id).startsWith('ftrain-'));
const getSet = id =>
  id === 'unresolved'
    ? unresolvedSet()
    : id === 'due'
      ? dueSet()
      : id === 'train'
        ? trainSet()
        : String(id).startsWith('ftrain-')
          ? trainSet(id.slice(7))
          : String(id).startsWith('fdue-')
            ? folderDueSet(id.slice(5))
            : DB.sets.find(s => s.id === id);
function caseNo(s) {
  let h = 0;
  for (const ch of String(s.id)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return String((h % 9000) + 1000);
}
const isClosed = s => s.cards.length > 0 && s.cards.every(c => status(c) === 'master');
const STAT_WORD = () =>
  V(
    { new: 'unexamined', learn: 'in progress', master: 'verified' },
    { new: 'new', learn: 'learning', master: 'mastered' }
  );
/* detective vision: highlight other terms of the set inside a definition */
const reEsc = t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function visionRe(s) {
  if (!DB.settings.vision) return null;
  const ts = [...new Set(s.cards.map(c => String(c.term || '').trim()).filter(t => t.length >= 3 && t.length <= 40))]
    .sort((a, b) => b.length - a.length)
    .slice(0, 80);
  if (!ts.length) return null;
  try {
    return new RegExp('(?<![\\p{L}\\p{N}])(' + ts.map(reEsc).join('|') + ')(?![\\p{L}\\p{N}])', 'giu');
  } catch (e) {
    return null;
  }
}
function dvHtml(text, re, own) {
  if (!re || !text) return nl(text);
  const ownN = norm(own);
  let out = '',
    last = 0;
  text = String(text);
  re.lastIndex = 0;
  let m;
  while ((m = re.exec(text))) {
    if (norm(m[0]) === ownN) continue;
    out += nl(text.slice(last, m.index)) + `<mark class="dv">${esc(m[0])}</mark>`;
    last = m.index + m[0].length;
  }
  return out + nl(text.slice(last));
}
function connections(s) {
  const out = [],
    seenK = new Set();
  const others = DB.sets.filter(x => x.id !== s.id);
  if (!others.length) return out;
  s.cards.forEach(c => {
    const tn = norm(c.term);
    if (tn.length < 3) return;
    others.forEach(o =>
      o.cards.forEach(d => {
        const dn = norm(d.term);
        if (dn.length < 3) return;
        const hit =
          dn === tn ||
          (' ' + norm(c.def) + ' ').includes(' ' + dn + ' ') ||
          (' ' + norm(d.def) + ' ').includes(' ' + tn + ' ');
        const k = c.id + d.id;
        if (hit && !seenK.has(k) && out.length < 12) {
          seenK.add(k);
          out.push({ c, d, o });
        }
      })
    );
  });
  return out;
}
function overdueHtml(sets) {
  if (sessionStorage.getItem('txOff')) return '';
  const lim = Date.now() - DAY;
  let n = 0,
    best = null,
    bn = 0;
  sets.forEach(x => {
    const k = x.cards.filter(c => c.right + c.wrong > 0 && c.due < lim).length;
    n += k;
    if (k > bn) {
      bn = k;
      best = x;
    }
  });
  if (!n) return '';
  return `<div class="transmission noprint"><span class="tx-dot"></span><div style="flex:1"><b>Reviews overdue</b><div class="sm">${n} ${V('piece' + (n > 1 ? 's' : '') + ' of evidence', 'card' + (n > 1 ? 's' : ''))} overdue for review by more than a day.</div></div><a class="btn sm primary" href="#/review/${best.id}">Review now</a><button class="ico" id="txX" title="Dismiss">✕</button></div>`;
}
function bindOverdue() {
  const x = $('#txX');
  if (x)
    x.onclick = () => {
      try {
        sessionStorage.setItem('txOff', '1');
      } catch (e) {}
      x.closest('.transmission').remove();
    };
}
function fixSet(s) {
  s.opts = Object.assign({ answer: 'term', starred: false, front: 'term', written: true, track: false }, s.opts || {});
  s.cards = (s.cards || []).map(c => Object.assign(newCard(), c));
  return s;
}
DB.sets.forEach(fixSet); // (older cards get FSRS fields at the end of learning.js, where migrateFSRS lives)

/* ========== media store (images for cards and image-occlusion) ==========
   Images live in IndexedDB (much larger than localStorage) under a content id, and sync as their own
   one-time cloud rows ('m:<id>'). Other devices download an image only when it's first shown. */
const MEDIA = new Map();
let mediaDBp = null;
function mediaDB() {
  return (
    mediaDBp ||
    (mediaDBp = new Promise((res, rej) => {
      try {
        const r = indexedDB.open('quizcraft-media', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('m');
        r.onsuccess = () => res(r.result);
        r.onerror = () => rej(r.error);
      } catch (e) {
        rej(e);
      }
    }))
  );
}
async function mediaPut(id, url) {
  MEDIA.set(id, url);
  try {
    const db = await mediaDB();
    await new Promise((res, rej) => {
      const t = db.transaction('m', 'readwrite');
      t.objectStore('m').put(url, id);
      t.oncomplete = res;
      t.onerror = () => rej(t.error);
    });
  } catch (e) {
    console.warn('media store', e);
  }
  try {
    scheduleSync(1500);
  } catch (e) {}
}
async function mediaGet(id) {
  if (MEDIA.has(id)) return MEDIA.get(id);
  try {
    const db = await mediaDB();
    const v = await new Promise(res => {
      const q = db.transaction('m').objectStore('m').get(id);
      q.onsuccess = () => res(q.result);
      q.onerror = () => res(null);
    });
    if (v) {
      MEDIA.set(id, v);
      return v;
    }
  } catch (e) {}
  try {
    if (sb && user) {
      const { data } = await sb
        .from('docs')
        .select('data')
        .eq('id', 'm:' + id)
        .maybeSingle();
      const u = data?.data?.u;
      if (u) {
        await mediaPut(id, u);
        return u;
      }
    }
  } catch (e) {}
  return null;
}
async function mediaAdd(url) {
  const id = 'i' + hashStr(url) + url.length.toString(36);
  await mediaPut(id, url);
  return id;
}
// fill <img data-mid> as they appear
function hydrateMedia(root = document) {
  $$('img[data-mid]:not([src])', root).forEach(async im => {
    const u = await mediaGet(im.dataset.mid);
    if (u) im.src = u;
    else im.alt = 'Image not available offline yet';
  });
}
new MutationObserver(() => hydrateMedia(document)).observe(document.documentElement, {
  childList: true,
  subtree: true,
});
const mediaImg = (mid, cls = '') =>
  MEDIA.has(mid)
    ? `<img class="${cls}" src="${MEDIA.get(mid)}" alt="">`
    : `<img class="${cls}" data-mid="${mid}" alt="">`;
const usedMedia = () => {
  const u = new Set();
  DB.sets.forEach(x =>
    x.cards.forEach(c => {
      if (c.mid) u.add(c.mid);
    })
  );
  return u;
};
