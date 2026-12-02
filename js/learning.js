'use strict';
/* ========== progress / spaced repetition ========== */
const status = c => (c.box >= 3 ? 'master' : c.right + c.wrong === 0 ? 'new' : 'learn');
/* ---------- FSRS-5 scheduler (Free Spaced Repetition Scheduler, same algorithm family as Anki) ----------
   Each card keeps: s = stability (days until recall drops to 90%), d = difficulty (1–10), lr = last review time.
   Grades: 1 Again · 2 Hard · 3 Good · 4 Easy.  c.box is kept as a simple 0–6 "memory level" derived from stability,
   so older parts of the app (mastered = box ≥ 3, the memory diagram) keep working. */
const FSRS_W = [
  0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046, 1.54575, 0.1192, 1.01925, 1.9395, 0.11, 0.29605,
  2.2698, 0.2315, 2.9898, 0.51655, 0.6621,
];
const F_DECAY = -0.5,
  F_FACTOR = 19 / 81;
const clampD = x => Math.min(10, Math.max(1, x));
const fsrsR = (t, S) => Math.pow(1 + (F_FACTOR * t) / Math.max(S, 0.01), F_DECAY);
const fsrsD0 = g => clampD(FSRS_W[4] - Math.exp(FSRS_W[5] * (g - 1)) + 1);
function fsrsInterval(S) {
  const r = Math.min(0.97, Math.max(0.7, DB.settings.retention || 0.9));
  return Math.min(36500, Math.max(1, Math.round((S / F_FACTOR) * (Math.pow(r, 1 / F_DECAY) - 1))));
}
function boxFromS(c) {
  if (!c.reps) return 0;
  if (c.lastG === 1) return 1;
  const S = c.s || 0;
  return S < 2 ? 1 : S < 7 ? 2 : S < 21 ? 3 : S < 60 ? 4 : S < 180 ? 5 : 6;
}
// pure step: returns the card's next state for grade g at time now (does not mutate)
function fsrsNext(c, g, now = Date.now()) {
  const W = FSRS_W;
  let S, D;
  if (!c.reps || c.s == null) {
    S = W[g - 1];
    D = fsrsD0(g);
  } else {
    const t = Math.max(0, (now - (c.lr || now)) / DAY),
      sameDay = c.lr && ymd(new Date(c.lr)) === ymd(new Date(now));
    const dD = -W[6] * (g - 3);
    D = c.d + (dD * (10 - c.d)) / 9;
    D = clampD(W[7] * fsrsD0(4) + (1 - W[7]) * D);
    if (sameDay) S = c.s * Math.exp(W[17] * (g - 3 + W[18]));
    else {
      const R = fsrsR(t, c.s);
      if (g === 1)
        S = Math.min(c.s, W[11] * Math.pow(c.d, -W[12]) * (Math.pow(c.s + 1, W[13]) - 1) * Math.exp(W[14] * (1 - R)));
      else
        S =
          c.s *
          (Math.exp(W[8]) *
            (11 - c.d) *
            Math.pow(c.s, -W[9]) *
            (Math.exp(W[10] * (1 - R)) - 1) *
            (g === 2 ? W[15] : 1) *
            (g === 4 ? W[16] : 1) +
            1);
    }
  }
  S = Math.max(0.01, S);
  const due = g === 1 ? now : now + fsrsInterval(S) * DAY;
  return { s: S, d: D, due, ivl: g === 1 ? 0 : fsrsInterval(S) };
}
// "Again · now   Hard · 1d   Good · 3d   Easy · 2w" for the rating buttons
function fmtIvl(days) {
  if (days <= 0) return 'now';
  if (days < 14) return days + 'd';
  if (days < 60) return Math.round(days / 7) + 'w';
  if (days < 365) return Math.round(days / 30) + 'mo';
  return Math.round(days / 36.5) / 10 + 'y';
}
function lastMissHtml(m) {
  return `<p class="lastmiss"><b>Last time you said:</b> “${esc(m.g)}”</p>`;
}
function savedAs(c) {
  // "Saved as Hard · back in 2 days" after an answer
  const G = { 1: 'Again', 2: 'Hard', 3: 'Good', 4: 'Easy' }[c.lastG] || '';
  if (!G || !c.due) return '';
  const ms = c.due - Date.now(),
    d = Math.round(ms / DAY),
    h = Math.round(ms / 36e5);
  const when =
    ms <= 6e4
      ? 'due again now'
      : ms < DAY * 0.75
        ? `back in ${Math.max(1, h)} hour${h > 1 ? 's' : ''}`
        : d <= 1
          ? 'back tomorrow'
          : d < 14
            ? `back in ${d} days`
            : d < 60
              ? `back in ${Math.round(d / 7)} weeks`
              : `back in ${Math.round(d / 30)} months`;
  return `<p class="muted sm saved"><span class="g g${c.lastG}">Saved as ${G}</span> · ${when}</p>`;
}
function fsrsPreview(c) {
  return [1, 2, 3, 4].map(g => fmtIvl(fsrsNext(c, g).ivl));
}
// cards studied before FSRS: estimate stability from their old box so nothing is lost
function migrateFSRS(c) {
  if (c.s != null || !(c.right + c.wrong > 0)) return;
  const OLD = [0, 0.4, 1.2, 3, 7, 16, 35],
    b = Math.max(1, Math.min(6, c.box || 1));
  c.s = OLD[b];
  c.d = clampD(5 + 4 * (c.wrong / Math.max(1, c.right + c.wrong)) - 1);
  c.reps = c.right + c.wrong;
  c.lapses = c.wrong;
  c.lr = c.due ? c.due - OLD[b] * DAY : Date.now();
  if (c.lr > Date.now()) c.lr = Date.now();
}
function record(c, ok, opt = {}) {
  const was = status(c),
    now = Date.now();
  haptic(ok ? 'success' : 'error');
  if (c.right + c.wrong === 0) {
    const L = newToday();
    if (!L.ids.includes(c.id)) L.ids.push(c.id);
  }
  {
    const k = ymd(),
      e = DB.log[k] || (DB.log[k] = { r: 0, w: 0 });
    if (ok) e.r++;
    else e.w++;
  }
  DB.stats.answers++;
  if (new Date().getHours() < 4) DB.stats.owl = 1;
  const g = opt.grade || (ok ? (opt.hard ? 2 : 3) : 1);
  migrateFSRS(c);
  const n = fsrsNext(c, g, now);
  c.s = n.s;
  c.d = n.d;
  c.due = n.due;
  c.lr = now;
  c.reps = (c.reps || 0) + 1;
  c.lastG = g;
  if (ok) {
    c.right++;
    countMission();
  } else {
    c.wrong++;
    c.lapses = (c.lapses || 0) + 1;
    c._lw = now;
  }
  c.box = boxFromS(c);
  if (was !== 'master' && status(c) === 'master') c.mAt = now;
  save();
}
function recordUndoable(c, ok, opt) {
  const lk = ymd(),
    snap = JSON.stringify({
      c: {
        box: c.box,
        due: c.due,
        right: c.right,
        wrong: c.wrong,
        mAt: c.mAt,
        _lw: c._lw,
        s: c.s ?? null,
        d: c.d ?? null,
        lr: c.lr ?? null,
        reps: c.reps ?? 0,
        lapses: c.lapses ?? 0,
        lastG: c.lastG ?? null,
      },
      daily: DB.daily,
      weekly: DB.weekly,
      stats: DB.stats,
      log: DB.log[lk] || null,
    });
  record(c, ok, opt);
  return () => {
    const o = JSON.parse(snap);
    Object.assign(c, o.c);
    if (o.c.s === null) {
      delete c.s;
      delete c.d;
      delete c.lr;
      delete c.lastG;
    }
    DB.daily = o.daily;
    DB.weekly = o.weekly;
    DB.stats = o.stats;
    if (o.log) DB.log[lk] = o.log;
    else delete DB.log[lk];
    save();
  };
}
/* ========== goals: correct answers per day and week ========== */
function weekKey(t = new Date()) {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + 3 - ((d.getDay() + 6) % 7));
  const w1 = new Date(d.getFullYear(), 0, 4);
  return d.getFullYear() + '-W' + (1 + Math.round(((d - w1) / DAY - 3 + ((w1.getDay() + 6) % 7)) / 7));
}
const MISSION = { daily: 25, weekly: 150 };
function rollMissions() {
  const t = ymd(),
    w = weekKey();
  if (DB.daily.d !== t) DB.daily = { d: t, n: 0, done: 0 };
  if (DB.weekly.w !== w) DB.weekly = { w, n: 0, done: 0 };
}
function countMission() {
  rollMissions();
  DB.daily.n++;
  DB.weekly.n++;
  if (!DB.daily.done && DB.daily.n >= MISSION.daily) DB.daily.done = 1;
  if (!DB.weekly.done && DB.weekly.n >= MISSION.weekly) DB.weekly.done = 1;
}
const masteredTotal = () => DB.sets.reduce((n, s) => n + s.cards.filter(c => status(c) === 'master').length, 0);
function mergeProg(d) {
  if (!d) return;
  Object.entries(d.log || {}).forEach(([k, v]) => {
    const m = DB.log[k];
    DB.log[k] = m ? { r: Math.max(m.r || 0, v.r || 0), w: Math.max(m.w || 0, v.w || 0), s: m.s || v.s } : v;
  });
  if (d.daily) {
    if (d.daily.d === DB.daily.d) {
      DB.daily.n = Math.max(DB.daily.n, d.daily.n);
      DB.daily.done = Math.max(DB.daily.done, d.daily.done);
    } else if (d.daily.d > DB.daily.d) DB.daily = d.daily;
  }
  if (d.weekly) {
    if (d.weekly.w === DB.weekly.w) {
      DB.weekly.n = Math.max(DB.weekly.n, d.weekly.n);
      DB.weekly.done = Math.max(DB.weekly.done, d.weekly.done);
    } else if (d.weekly.w > DB.weekly.w) DB.weekly = d.weekly;
  }
  Object.entries(d.stats || {}).forEach(([k, v]) => {
    DB.stats[k] = Math.max(DB.stats[k] || 0, v || 0);
  });
  if (
    d.streak &&
    (d.streak.last > DB.streak.last || (d.streak.last === DB.streak.last && d.streak.count > DB.streak.count))
  )
    DB.streak = d.streak;
}
/* Folders from two devices are combined, never replaced: a folder made on one device must not vanish because another
   device saved its own (shorter) list. Deleted folders are remembered in DB.folderDel (id → time) so they stay deleted.
   For a folder on both sides, the newer side's copy wins (renames, Active course), except a "Recovered folder"
   placeholder always gives way to the real one. */
function mergeFolders(d, localNewer) {
  const del = Object.assign({}, (d && d.folderDel) || {}, DB.folderDel || {});
  const local = DB.folders || [],
    remote = (d && d.folders) || [];
  const [first, second] = localNewer ? [local, remote] : [remote, local];
  const out = [];
  [first, second].forEach(list =>
    list.forEach(f => {
      if (!f || !f.id || del[f.id]) return;
      const k = out.findIndex(x => x.id === f.id);
      if (k < 0) out.push(Object.assign({}, f));
      else if (out[k].lost && !f.lost) out[k] = Object.assign({}, f);
    })
  );
  DB.folders = out;
  DB.folderDel = del;
  fixFolders();
}
/* A set that points at a folder this device doesn't have (lost by the old sync bug) gets a "Recovered folder" so it
   shows up grouped again; rename it and it becomes a normal folder. */
function fixFolders() {
  if (!DB.folderDel) DB.folderDel = {};
  const have = new Set(DB.folders.map(f => f.id));
  DB.sets.forEach(s => {
    if (s.folder && !have.has(s.folder) && !DB.folderDel[s.folder]) {
      DB.folders.push({ id: s.folder, name: 'Recovered folder', lost: 1 });
      have.add(s.folder);
    }
  });
}
/* ========== set progress, due cards and streaks ========== */
const dueCards = s => {
  const n = Date.now();
  return s.cards.filter(c => c.right + c.wrong > 0 && c.due <= n);
};
function progress(s) {
  const p = { new: 0, learn: 0, master: 0 };
  s.cards.forEach(c => p[status(c)]++);
  return p;
}
function barHtml(p, big) {
  const t = p.new + p.learn + p.master || 1;
  return `<div class="bar ${big ? 'big' : ''}" title="${p.master} mastered · ${p.learn} learning · ${p.new} not studied"><i class="b-master" style="width:${(p.master / t) * 100}%"></i><i class="b-learn" style="width:${(p.learn / t) * 100}%"></i></div>`;
}
function legendHtml(p) {
  const w = false;
  return `<div class="row legend"><span><i class="dot b-new"></i>${w ? 'Unexamined' : 'Not studied'} ${p.new}</span><span><i class="dot b-learn"></i>${w ? 'In progress' : 'Still learning'} ${p.learn}</span><span><i class="dot b-master"></i>${w ? 'Verified' : 'Mastered'} ${p.master}</span></div>`;
}
function touch(s) {
  s.studied = Date.now();
  const t = ymd(),
    y = ymd(new Date(Date.now() - DAY)),
    st = DB.streak;
  if (st.last !== t) {
    st.count = st.last === y ? st.count + 1 : 1;
    st.last = t;
  }
  {
    const e = DB.log[t] || (DB.log[t] = { r: 0, w: 0 });
    e.s = 1;
  } // studying without answering (flashcards, games) still marks the day
  save();
}
/* Streak = days in a row with study activity in the log (the same days the week chart and Progress count).
   Today doesn't break it until it's over, so it counts back from yesterday when you haven't studied yet today. */
const activeDay = k => {
  const e = DB.log[k];
  return !!e && !!(e.r || e.w || e.s);
};
const streakNow = () => {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  if (!activeDay(ymd(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (n < 3650 && activeDay(ymd(d))) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
};

/* ========== answers ========== */
const sideText = (c, side) => (side === 'term' ? c.term : c.def);
/* ---------- cloze cards: Anki syntax {{c1::answer}} or {{c1::answer::hint}}; one card per number ---------- */
const CZ_RE = /\{\{c(\d+)::([\s\S]*?)(?:::([\s\S]*?))?\}\}/g;
const isCloze = t => /\{\{c\d+::[\s\S]*?\}\}/.test(String(t || ''));
/* ---------- question cards: import as "Q: question | answer". Always shown question first: you explain the answer,
   you're never asked to type the question back, and multiple-choice options are other answers. ---------- */
const Q_RE = /^Q:\s+/i;
const asQ = c => {
  if (!c.kind && Q_RE.test(c.term) && !isCloze(c.term)) {
    c.kind = 'q';
    c.term = c.term.replace(Q_RE, '').trim();
  }
  return c;
};
const qTerm = c => (c.kind === 'q' ? 'Q: ' + c.term : c.term);
function clozeNums(raw) {
  const n = new Set();
  for (const m of String(raw).matchAll(CZ_RE)) n.add(+m[1]);
  return [...n].sort((a, b) => a - b);
}
function clozeFront(raw, n) {
  return String(raw).replace(CZ_RE, (m, k, a, h) => (+k === n ? `[${h || '...'}]` : a));
}
function clozeAnswer(raw, n) {
  return [...String(raw).matchAll(CZ_RE)]
    .filter(m => +m[1] === n)
    .map(m => m[2])
    .join(', ');
}
function clozeHtml(raw, n, reveal) {
  let out = '',
    last = 0;
  const t = String(raw);
  for (const m of t.matchAll(CZ_RE)) {
    out += esc(t.slice(last, m.index));
    const me = +m[1] === n;
    out += me
      ? reveal
        ? `<mark class="czA">${esc(m[2])}</mark>`
        : `<span class="czB">${esc(m[3] || '…')}</span>`
      : esc(m[2]);
    last = m.index + m[0].length;
  }
  out += esc(t.slice(last));
  return out.replace(/\n/g, '<br>');
}
function buildCloze(raw, extra, old = [], note) {
  note = note || uid();
  return clozeNums(raw).map(n => {
    const c = old.find(x => x.n === n) || newCard();
    return Object.assign(c, {
      kind: 'cloze',
      note,
      n,
      raw,
      extra: extra || '',
      term: clozeFront(raw, n),
      def: clozeAnswer(raw, n),
    });
  });
}
/* ---------- image occlusion: tapes over an image; one card per tape (masks in 0–1 coordinates) ---------- */
function buildOcc(mid, masks, old = [], note) {
  note = note || uid();
  const ms = masks.map(m => ({ id: m.id, x: m.x, y: m.y, w: m.w, h: m.h, l: (m.l || '').trim() }));
  return ms.map(m => {
    const c = old.find(x => x.mk === m.id) || newCard();
    return Object.assign(c, { kind: 'occ', note, mid, mk: m.id, masks: ms, term: '', def: m.l, img: '' });
  });
}
function occHtml(c, reveal, cls = '') {
  return `<div class="occ ${cls}">${mediaImg(c.mid, 'occimg')}${(c.masks || [])
    .map(m => {
      const t = m.id === c.mk,
        pos = `left:${m.x * 100}%;top:${m.y * 100}%;width:${m.w * 100}%;height:${m.h * 100}%`;
      return `<span class="tape ${t ? 'tgt' : ''} ${t && reveal ? 'peel' : ''}" style="${pos}">${t && !reveal ? '?' : ''}</span>${t && reveal && m.l ? `<span class="tlabel" style="left:${(m.x + m.w / 2) * 100}%;top:${(m.y + m.h) * 100}%">${esc(m.l)}</span>` : ''}`;
    })
    .join('')}</div>`;
}
// tap a tape that isn't the question to peel it off and peek (doesn't flip the card)
document.addEventListener(
  'click',
  e => {
    const t = e.target.closest('.occ .tape:not(.tgt)');
    if (!t) return;
    e.stopPropagation();
    e.preventDefault();
    t.classList.toggle('peel');
    haptic('light');
  },
  true
);
const qHead = q => (q.occ ? 'What’s under the gold tape?' : q.c && q.c.kind === 'cloze' ? 'Fill in the blank' : null);
const qHint = (q, mc) =>
  q.occ
    ? mc
      ? 'Choose the label'
      : 'Type the label'
    : q.c && q.c.kind === 'cloze'
      ? mc
        ? 'Choose the missing words'
        : 'Type the missing words'
      : q.c && q.c.kind === 'q'
        ? mc
          ? 'Choose the best answer'
          : 'Explain your answer'
        : (mc ? 'Choose the matching ' : 'Type the ') + sideName(q.aSide).toLowerCase();
const qVisual = q =>
  q.occ
    ? occHtml(q.c, false)
    : q.mid
      ? mediaImg(q.mid, 'qimg')
      : q.img
        ? `<img class="qimg" src="${esc(q.img)}" alt="">`
        : '';
function qa(s, c) {
  if (c.kind === 'cloze') return { prompt: c.term, answer: c.def, pSide: 'term', aSide: 'def', img: c.img, c };
  if (c.kind === 'q') return { prompt: c.term, answer: c.def, pSide: 'term', aSide: 'def', img: c.img, mid: c.mid, c };
  if (c.kind === 'occ')
    return { prompt: 'What’s under the gold tape?', answer: c.def, pSide: 'term', aSide: 'def', img: '', occ: 1, c };
  let a = s.opts.answer;
  if (a === 'both') a = Math.random() < 0.5 ? 'term' : 'def';
  const p = a === 'term' ? 'def' : 'term';
  return {
    prompt: sideText(c, p),
    answer: sideText(c, a),
    pSide: p,
    aSide: a,
    img: p === 'def' ? c.img : '',
    mid: p === 'def' ? c.mid : '',
  };
}
const quizPool = s => pool(s).filter(c => c.kind !== 'occ' || (c.def || '').trim());
function pool(s) {
  const cs = s.cards.filter(c => (c.term || '').trim() || (c.def || '').trim() || c.img || c.kind === 'occ');
  if (s.opts.starred) {
    const st = cs.filter(c => c.starred);
    if (st.length) return st;
  }
  return cs;
}
const norm = s =>
  String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
function lev(a, b) {
  if (a === b) return 0;
  let p = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const q = [i];
    for (let j = 1; j <= b.length; j++)
      q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    p = q;
  }
  return p[b.length];
}
/* Typed (exact) sets, e.g. commands: case and spacing don't matter, every other character does.
   A <value> placeholder in the answer accepts any value there. */
function exactGrade(input, answer) {
  const f = t =>
    String(t || '')
      .trim()
      .toLowerCase()
      .replace(/\s+/g, ' ');
  const v = f(input);
  if (!v) return 'wrong';
  const alts = [answer, ...String(answer).split(/\s\/\s|;/)].map(f).filter(Boolean);
  const rx = a =>
    new RegExp(
      '^' +
        a
          .split(/<[^>]+>/)
          .map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
          .join('\\S+(?: \\S+)*?') +
        '$'
    );
  return alts.some(a => rx(a).test(v)) ? 'correct' : 'wrong';
}
function grade(input, answer) {
  const n = norm(input);
  if (!n) return 'wrong';
  const alts = [answer, ...String(answer).split(/\s\/\s|;/)].map(norm).filter(Boolean);
  if (alts.includes(n)) return 'correct';
  // short answers (abbreviations, codes) must be exact; longer ones forgive about 1 typo per 8 letters
  for (const a of alts) if (a.length >= 6 && lev(n, a) <= Math.max(1, Math.floor(a.length * 0.12))) return 'close';
  return 'wrong';
}
function distinctOthers(s, c, q) {
  let xs = s.cards.filter(
    x => x.id !== c.id && !(c.kind !== 'occ' && q.prompt && q.pSide && norm(sideText(x, q.pSide)) === norm(q.prompt))
  );
  {
    const same = xs.filter(x => (x.kind || '') === (c.kind || ''));
    if (same.length >= 3) xs = same;
  }
  return [
    ...new Map(
      xs
        .map(x => sideText(x, q.aSide))
        .filter(t => t && t.trim() && norm(t) !== norm(q.answer))
        .map(t => [norm(t), t])
    ).values(),
  ];
}
/* ---------- multiple choice: wrong options that look like the answer ----------
   1. AI-made options saved on the card (c.wr), based on real student mistakes.
   2. Otherwise, other answers in the set of the same kind (a number for a number, an IP for an IP, a phrase of similar
      length and topic), plus believable made-up numbers or addresses when the set doesn't have enough. */
const IP_RE = /^\d{1,3}(\.\d{1,3}){3}(\/\d{1,2})?$/;
function ansShape(t) {
  t = String(t || '').trim();
  if (IP_RE.test(t)) return 'ip';
  if (/^\/\d{1,2}$/.test(t)) return 'pfx';
  if (/^[01]{4,}$/.test(t)) return 'bin';
  if (/^[-+]?\d[\d,]*(\.\d+)?\s*(%|[a-z]{1,5})?$/i.test(t)) return 'num';
  const w = t.split(/\s+/).length;
  return w <= 3 ? 's' : w <= 10 ? 'm' : 'l';
}
const MC_STOP = new Set(
  'the a an of to and or in on for is are it its by with as at from that this be can which when used uses'.split(' ')
);
const mcWords = t =>
  new Set(
    norm(t)
      .split(' ')
      .filter(w => w.length > 2 && !MC_STOP.has(w))
  );
function fakeAnswers(a, sh) {
  a = String(a).trim();
  const out = [];
  if (sh === 'num') {
    const m = a.match(/^([-+]?[\d,]*\.?\d+)(.*)$/);
    if (!m) return [];
    const x = parseFloat(m[1].replace(/,/g, '')),
      int = Number.isInteger(x),
      suf = m[2];
    [x * 2, x / 2, x + 2, x - 2, x + 1, x - 1, x * 4, x + 10].forEach(v => {
      if ((int && !Number.isInteger(v)) || (x >= 0 && v < 0) || v === x) return;
      out.push((int ? String(v) : String(+v.toFixed(2))) + suf);
    });
  }
  if (sh === 'pfx') {
    const n = +a.slice(1);
    [n - 1, n + 1, n - 2, n + 2, n - 8, n + 8].forEach(v => {
      if (v >= 0 && v <= 32) out.push('/' + v);
    });
  }
  if (sh === 'bin') {
    for (let i = 0; i < a.length; i++) out.push(a.slice(0, i) + (a[i] === '0' ? '1' : '0') + a.slice(i + 1));
    return shuffle(out);
  }
  if (sh === 'ip') {
    const [ip, pf] = a.split('/'),
      o = ip.split('.').map(Number),
      j = xs => xs.join('.') + (pf ? '/' + pf : '');
    const v = (k, val) => {
      const c = [...o];
      c[k] = val;
      return j(c);
    };
    [
      v(3, o[3] === 255 ? 0 : 255),
      v(3, o[3] === 0 ? 1 : 0),
      v(2, (o[2] + 1) % 256),
      v(1, (o[1] + 1) % 256),
      v(3, (o[3] + 1) % 256),
    ].forEach(x => out.push(x));
    if (pf) {
      [+pf - 1, +pf + 1, +pf + 8].forEach(p => {
        if (p > 0 && p <= 32) out.push(ip + '/' + p);
      });
    }
  }
  return [...new Set(out)].filter(x => x !== a);
}
function smartOthers(s, c, q) {
  const ans = q.answer,
    sh = ansShape(ans),
    aw = mcWords(ans),
    al = String(ans).length,
    pn = norm(q.prompt);
  let cand = distinctOthers(s, c, q);
  // a short blank can also borrow the set's terms (but never words already in the sentence)
  if (c.kind === 'cloze' && (sh === 's' || sh === 'num' || sh === 'pfx')) {
    const seen = new Set(cand.map(norm));
    s.cards.forEach(x => {
      const t = (x.kind ? '' : x.term || '').trim();
      if (t && !seen.has(norm(t)) && norm(t) !== norm(ans)) {
        seen.add(norm(t));
        cand.push(t);
      }
    });
  }
  if (c.kind === 'cloze')
    cand = cand.filter(t => {
      const n = norm(t);
      return n.length < 3 || !(' ' + pn + ' ').includes(' ' + n + ' ');
    });
  const text = sh === 's' || sh === 'm' || sh === 'l';
  const score = t => {
    const s2 = ansShape(t);
    let v = s2 === sh ? 10 : text && (s2 === 's' || s2 === 'm' || s2 === 'l') ? 4 : 0;
    v -= Math.abs(Math.log((String(t).length + 4) / (al + 4))) * 3;
    let sw = 0;
    mcWords(t).forEach(w => {
      if (aw.has(w)) sw++;
    });
    v += Math.min(sw, 3) * 1.5;
    return v + Math.random() * 2;
  };
  const ranked = cand
    .map(t => [t, score(t)])
    .sort((a, b) => b[1] - a[1])
    .map(r => r[0]);
  if (!text) {
    const same = ranked.filter(t => ansShape(t) === sh);
    if (same.length < 3) {
      const have = new Set(same.map(norm));
      same.push(
        ...fakeAnswers(ans, sh)
          .filter(x => !have.has(norm(x)))
          .slice(0, 3 - same.length)
      );
    }
    return [...same, ...ranked.filter(t => ansShape(t) !== sh)];
  }
  return ranked;
}
const wrKey = c => hashStr('w2\u0001' + c.term + '\u0001' + c.def + (c.kind === 'q' ? '\u0001q' : '')); // a card switched to/from a question card gets checked again
const aiWrong = (c, q) => (c.wr && c.wr.h === wrKey(c) ? (q.aSide === 'term' ? c.wr.t : c.wr.d) || [] : []);
/* An option whose words already appear in what the student can see (e.g. "120" when the sentence shows "RIP 120")
   is never used: it can be ruled out without knowing anything. Applies to AI-made and smart options alike. */
function wrongOptions(s, c, q, n = 3) {
  const out = [],
    an = norm(q.answer),
    vis = ' ' + norm(q.prompt) + ' ';
  const shown = k => vis.includes(' ' + k + ' ');
  const add = t => {
    const k = norm(t);
    if (t && k && k !== an && !shown(k) && !out.some(o => norm(o) === k)) out.push(t);
    return out.length >= n;
  };
  for (const t of [...aiWrong(c, q), ...smartOthers(s, c, q)]) if (add(t)) return out;
  // still short (everything else was visible): believable made-up values of the same kind
  for (const t of fakeAnswers(q.answer, ansShape(q.answer))) if (add(t)) break;
  return out;
}
function mcOptions(s, c, q) {
  return shuffle([q.answer, ...wrongOptions(s, c, q)]);
}

const starBtn = (s, c) =>
  `<button class="ico star ${c.starred ? 'on' : ''}" data-star="${c.id}" data-set="${s.id}" title="Star">${c.starred ? '★' : '☆'}</button>`;
// upgrade cards saved before FSRS scheduling (runs once at startup, after migrateFSRS is defined above)
DB.sets.forEach(x => x.cards.forEach(migrateFSRS));
