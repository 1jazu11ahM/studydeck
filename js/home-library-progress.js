'use strict';
/* ========== home ========== */
function setCardHtml(s) {
  const f = DB.folders.find(f => f.id === s.folder),
    cl = isClosed(s);
  return `<a class="card setcard" href="#/set/${s.id}">${cl ? `<span class="mini-stamp">${V('Closed', 'Mastered')}</span>` : ''}${false ? `<div class="muted sm">Case #${caseNo(s)}</div>` : ''}<div class="ttl">${esc(s.title || 'Untitled')}</div><div class="muted sm">${s.cards.length} ${V('evidence', 'terms')}${f ? ' · ' + esc(f.name) : ''}</div>${barHtml(progress(s))}</a>`;
}
function continueTarget() {
  const due = DB.sets
    .map(s => [s, dueCards(s).length])
    .filter(x => x[1])
    .sort((a, b) => b[1] - a[1]);
  if (due.length)
    return {
      href: '#/review/' + due[0][0].id,
      label: `Review ${due[0][1]} overdue card${due[0][1] > 1 ? 's' : ''}`,
      sub: due[0][0].title,
    };
  const open = DB.sets
    .filter(s => s.cards.some(c => status(c) !== 'master'))
    .sort((a, b) => (b.studied || 0) - (a.studied || 0));
  if (open.length) {
    const p = progress(open[0]);
    return {
      href: '#/learn/' + open[0].id,
      label: open[0].studied ? 'Continue training' : 'Start training',
      sub: `${open[0].title} · ${p.master}/${open[0].cards.length} mastered`,
    };
  }
  if (DB.sets.length)
    return { href: '#/test/' + DB.sets[0].id, label: 'Every case closed: take a test', sub: DB.sets[0].title };
  return { href: '#/new', label: 'Open your first case', sub: 'Create a study set' };
}
function weakest() {
  return DB.sets
    .map(s => {
      const r = s.cards.reduce((a, c) => a + c.right, 0),
        w = s.cards.reduce((a, c) => a + c.wrong, 0);
      return { s, acc: r + w ? r / (r + w) : 1, n: r + w, open: s.cards.filter(c => status(c) === 'learn').length };
    })
    .filter(x => x.n >= 3 && x.acc < 1)
    .sort((a, b) => a.acc - b.acc)
    .slice(0, 2);
}
const BAT_PATH =
  'M29 20 L14 4 L4 9 L9 14 L12 13 L15 19 L19 18 L22 24 L28 27.5 Q32 31 36 27.5 L42 25 L45 20 L49 21 L52 15 L55 16 L61 12 L51 6 L35 20 Q35.5 17.5 34.4 15.6 L35.2 10.6 L32.9 14.2 Q32 13.9 31.1 14.2 L28.8 10.6 L29.6 15.6 Q28.5 17.5 29 20 Z';
const chev =
  '<svg class="chev" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';
function firstName() {
  const n = (
    DB.settings.name ||
    (typeof user !== 'undefined' && user && (user.user_metadata?.full_name || user.user_metadata?.name)) ||
    ''
  ).trim();
  return n.split(/\s+/)[0] || '';
}
function greeting() {
  const h = new Date().getHours(),
    g = h < 5 ? 'Good evening' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening',
    n = firstName();
  return n ? `${g}, ${n}` : g;
}
const pctOf = s =>
  s.cards.length ? Math.round((s.cards.filter(c => status(c) === 'master').length / s.cards.length) * 100) : 0;
// the set you studied last reopens the mode you were in
function resumeRow(s, ci, L) {
  return setRow(s)
    .replace(
      `class="lrow" href="#/set/${s.id}"`,
      `class="lrow resume-row" href="${ci.href}" title="Resume ${STUDY_MODES[L.v] || 'studying'}"`
    )
    .replace(/(<div class="lm">)/, `$1<span class="resume-tag">Resume ${esc(STUDY_MODES[L.v] || '')}</span> · `);
}
/* Library selection (for deleting one or many sets). Reset whenever the Library is opened fresh. */
let libSel = new Set(),
  libSelecting = false;
function setRow(s, noFolder) {
  const f = noFolder ? null : DB.folders.find(f => f.id === s.folder),
    p = pctOf(s),
    st = s.cards.some(c => c.right + c.wrong > 0);
  return `<a class="lrow${libSel.has(s.id) ? ' sel' : ''}" href="#/set/${s.id}" data-sid="${s.id}"><span class="lsel" aria-hidden="true"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span><div class="lmain"><div class="lt">${esc(s.title || 'Untitled')}</div><div class="lm">${s.cards.length} term${s.cards.length === 1 ? '' : 's'}${f ? ' · ' + esc(f.name) : ''}${!st ? ' · not started' : isClosed(s) ? ' · mastered' : p ? '' : ' · in progress'}</div></div>${st && p ? `<span class="lpct">${p}%</span>${miniRing(p)}` : ''}${chev}</a>`;
}
const recentSets = () =>
  [...DB.sets].sort((a, b) => Math.max(b.studied || 0, b.updated || 0) - Math.max(a.studied || 0, a.updated || 0));
function trainTarget() {
  const n = dueSet().cards.length,
    waiting = newPool().length,
    nw = Math.min(newLeft(), waiting);
  if (n || nw) {
    const k = n ? new Set(DB.sets.filter(x => dueCards(x).length).map(x => x.id)).size : 0;
    return {
      href: '#/train',
      label: 'Start training',
      sub: [n ? `${n} to review${k > 1 ? ` from ${k} sets` : ''}` : '', nw ? `${nw} new` : '']
        .filter(Boolean)
        .join(' · '),
    };
  }
  if (waiting) return { href: '#/train/more', label: 'Learn more', sub: `New cards done · ${waiting} more waiting` };
  if (DB.sets.length)
    return {
      href: '#/test/' + recentSets()[0].id,
      label: 'Start training',
      sub: 'All caught up. Take a practice test.',
    };
  return { href: '#/new', label: 'Create your first set', sub: 'Add terms, then start training' };
}
function viewTrain(arg = '') {
  const [fid, more] = arg === 'more' ? ['', 'more'] : String(arg).split(':');
  if (fid && !featureOn('folderTraining')) return notFound();
  const home = fid ? '#/train/' + fid : '#/train';
  if (more === 'more') {
    newToday().bonus += newPerDay() || 20;
    save();
    history.replaceState(null, '', home);
  }
  const s = trainSet(fid);
  if (!s) return notFound();
  document.title = s.title + ' · QuizCraft';
  if (!s.cards.length) {
    const left = newPool(fid).length,
      back = fid ? `<a class="btn" href="#/folder/${fid}">Back to folder</a>` : '<a class="btn" href="#/">Home</a>';
    app.innerHTML = `<div class="card empty">${heroIc('check', 1)}<h2>All caught up</h2><p class="muted">${left ? `No reviews are due and today’s new cards are done. ${left} more new card${left > 1 ? 's are' : ' is'} waiting${fid ? ' in this folder' : ''}.` : fid ? 'No reviews are due and there are no new cards left in this folder.' : 'No reviews are due and there are no new cards left in your active courses.'}</p><div class="row" style="justify-content:center">${left ? `<a class="btn primary" href="${home}${fid ? ':more' : '/more'}">Learn ${Math.min(left, newPerDay() || 20)} more</a>` : ''}${back}</div></div>`;
    return;
  }
  viewFlash(s, true);
}
function continueItem() {
  const L = DB.lastStudy;
  if (L && STUDY_MODES[L.v] && routeOn(L.v)) {
    const s = getSet(L.id);
    if (s && s.cards.length) {
      const p = pctOf(s);
      const fp = L.v === 'flash' && DB.flashPos && DB.flashPos[L.id];
      return {
        href: `#/${L.v}/${L.id}`,
        title: s.title,
        meta: `${STUDY_MODES[L.v]} · ${fp ? `card ${fp.i + 1} of ${fp.ids.length}` : s.virtual ? s.cards.length + ' cards' : p + '% mastered'}`,
        p,
      };
    }
  }
  const s = DB.sets.filter(x => x.studied).sort((a, b) => b.studied - a.studied)[0];
  if (s) {
    const p = pctOf(s);
    return { href: '#/learn/' + s.id, title: s.title, meta: `Learn · ${p}% mastered`, p };
  }
  return null;
}
function ringHtml(n, m, done) {
  const C = 2 * Math.PI * 40,
    f = Math.min(1, n / m);
  return `<a class="ringg" href="#/progress" title="Today’s goal: ${n} of ${m} correct answers" aria-label="Today’s goal: ${n} of ${m}"><svg width="92" height="92" viewBox="0 0 92 92"><circle class="bg" cx="46" cy="46" r="40"/><circle class="fg" cx="46" cy="46" r="40" stroke-dasharray="${C}" stroke-dashoffset="${C}" data-off="${C * (1 - f)}"/></svg><span class="rt">${done ? icon('check', 22) : `<b>${n}</b><span>of ${m}</span>`}</span></a>`;
}
/* ---------- charts (plain SVG, themed by CSS variables) ---------- */
const logDay = k => DB.log[k] || { r: 0, w: 0 };
const pastDays = n =>
  [...Array(n)].map((_, k) => {
    const d = new Date(Date.now() - (n - 1 - k) * DAY);
    return { d, k: ymd(d) };
  });
function arc(r, frac, cls, sw) {
  const C = 2 * Math.PI * r,
    f = Math.max(0, Math.min(1, frac));
  return `<circle class="${cls}" r="${r}" cx="0" cy="0" fill="none" stroke-width="${sw}" stroke-dasharray="${C}" stroke-dashoffset="${C}" data-off="${C * (1 - f)}" stroke-linecap="round"/>`;
}
function miniRing(p) {
  const r = 8,
    C = 2 * Math.PI * r;
  return `<svg class="mring" width="22" height="22" viewBox="-11 -11 22 22" aria-hidden="true"><circle r="${r}" fill="none" stroke-width="2.5" class="trk"/><circle r="${r}" fill="none" stroke-width="2.5" class="val" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - p / 100)}" stroke-linecap="round" transform="rotate(-90)"/></svg>`;
}
function weekBars() {
  const days = pastDays(7),
    vals = days.map(x => logDay(x.k).r),
    max = Math.max(MISSION.daily, ...vals),
    H = 96;
  return `<div class="wbars" role="img" aria-label="Correct answers over the last 7 days: ${vals.join(', ')}">${days
    .map((x, i) => {
      const v = vals[i],
        h = v ? Math.max(6, (v / max) * H) : 3,
        today = i === 6,
        st = logDay(x.k).s && !v;
      const tip = `${today ? 'Today' : x.d.toLocaleDateString([], { weekday: 'long' })}: ${v ? `${v} correct` : st ? 'studied' : 'no study'}`;
      return `<div class="wb ${today ? 'today' : ''}" tabindex="0" data-tip="${tip}" aria-label="${tip}"><i style="height:${st ? 6 : h}px" class="${v ? 'on' : st ? 'st' : ''}"></i><span class="wd">${x.d.toLocaleDateString([], { weekday: 'narrow' })}</span></div>`;
    })
    .join('')}
    <div class="wgoal" style="bottom:${(MISSION.daily / max) * H + 24}px" title="Daily goal: ${MISSION.daily}"><span>Goal</span></div></div>`;
}
function heatmap() {
  const avail = Math.min(720, (app.clientWidth || innerWidth) - 40),
    weeks = avail > 600 ? 30 : 17,
    cw = Math.max(10, Math.min(18, Math.floor((avail - (weeks - 1) * 4) / weeks)));
  const today = new Date(),
    end = new Date(today.getFullYear(), today.getMonth(), today.getDate()),
    start = new Date(end - ((weeks - 1) * 7 + end.getDay()) * DAY);
  const cells = [];
  let max = 1;
  for (let t = +start; t <= +end; t += DAY) {
    const k = ymd(new Date(t)),
      e = logDay(k),
      v = e.r + e.w;
    max = Math.max(max, v);
    cells.push({ k, v, s: e.s, t });
  }
  const lvl = c => (!c.v ? (c.s ? 1 : 0) : Math.min(4, 1 + Math.floor((c.v / max) * 3.999)));
  const months = [];
  cells.forEach((c, i) => {
    const d = new Date(c.t);
    if (d.getDate() <= 7 && d.getDay() === 0)
      months.push([Math.floor(i / 7), d.toLocaleDateString([], { month: 'short' })]);
  });
  return `<div class="heat"><div class="hm" style="grid-template-columns:repeat(${Math.ceil(cells.length / 7)},${cw}px)" role="img" aria-label="Study activity, last ${weeks} weeks">${cells.map(c => `<i class="l${lvl(c)}" title="${new Date(c.t).toLocaleDateString([], { month: 'short', day: 'numeric' })}: ${c.v ? c.v + ' answers' : c.s ? 'studied' : 'no study'}"></i>`).join('')}</div>
  <div class="hmm" style="grid-template-columns:repeat(${Math.ceil(cells.length / 7)},${cw}px)">${months.map(([w, m]) => `<span style="grid-column:${w + 1}">${m}</span>`).join('')}</div></div>`;
}
function masteryDonut() {
  let n = 0,
    l = 0,
    m = 0;
  DB.sets.forEach(x =>
    x.cards.forEach(c => {
      const st = status(c);
      st === 'master' ? m++ : st === 'learn' ? l++ : n++;
    })
  );
  const T = n + l + m || 1,
    r = 54,
    C = 2 * Math.PI * r,
    g = T > 1 ? 3 : 0;
  const seg = (v, off, cls) =>
    v
      ? `<circle r="${r}" fill="none" stroke-width="14" class="${cls}" stroke-dasharray="${Math.max(0, (v / T) * C - g)} ${C}" stroke-dashoffset="${(-off / T) * C}" transform="rotate(-90)"/>`
      : '';
  return `<div class="viz"><svg width="150" height="150" viewBox="-75 -75 150 150" class="donut" role="img" aria-label="${m} mastered, ${l} learning, ${n} new"><circle r="${r}" fill="none" stroke-width="14" class="trk"/>${seg(m, 0, 'dm')}${seg(l, m, 'dl')}${seg(n, m + l, 'dn')}<text y="4" class="dv">${Math.round((m / T) * 100)}%</text><text y="24" class="dc">mastered</text></svg>
    <ul class="legend"><li><i class="dm"></i>Mastered <b>${m}</b></li><li><i class="dl"></i>Learning <b>${l}</b></li><li><i class="dn"></i>New <b>${n}</b></li></ul></div>`;
}
function goalRings() {
  const d = Math.min(1, DB.daily.n / MISSION.daily),
    w = Math.min(1, DB.weekly.n / MISSION.weekly);
  return `<div class="viz"><svg width="150" height="150" viewBox="-75 -75 150 150" class="rings" role="img" aria-label="Daily goal ${DB.daily.n} of ${MISSION.daily}, weekly goal ${DB.weekly.n} of ${MISSION.weekly}"><g transform="rotate(-90)"><circle r="60" fill="none" stroke-width="13" class="t1"/>${arc(60, d, 'r1', 13)}<circle r="43" fill="none" stroke-width="13" class="t2"/>${arc(43, w, 'r2', 13)}</g></svg>
    <ul class="legend"><li><i class="r1"></i>Today <b class="lv">${Math.min(DB.daily.n, MISSION.daily)}/${MISSION.daily}</b>${DB.daily.done ? ' ✓' : ''}</li><li><i class="r2"></i>Week <b class="lv">${Math.min(DB.weekly.n, MISSION.weekly)}/${MISSION.weekly}</b>${DB.weekly.done ? ' ✓' : ''}</li></ul></div>`;
}
function animateArcs() {
  requestAnimationFrame(() =>
    requestAnimationFrame(() => $$('[data-off]').forEach(c => (c.style.strokeDashoffset = c.dataset.off)))
  );
}
function weekHeadline(st, wk) {
  const n = pastDays(7).filter(x => {
    const e = logDay(x.k);
    return e.r + e.w || e.s;
  }).length;
  return !n
    ? 'No study yet this week. A few minutes today starts a streak.'
    : `You studied ${n} of the last 7 days${wk ? `, with ${wk} correct answers` : ''}.${st > 1 ? ` ${st}-day streak.` : ''}`;
}
function viewHome() {
  rollMissions();
  const due = dueSet().cards.length,
    st = streakNow(),
    go = trainTarget(),
    dn = DB.daily.n,
    L = DB.lastStudy,
    ci = continueItem();
  const days = pastDays(7),
    wk = days.reduce((n, x) => n + logDay(x.k).r, 0),
    wd = days.filter(x => {
      const e = logDay(x.k);
      return e.r + e.w || e.s;
    }).length;
  const brief = !DB.sets.length
    ? 'Create a set to get started.'
    : due
      ? `${due} card${due > 1 ? 's are' : ' is'} waiting for review.`
      : DB.daily.done
        ? 'Today’s goal is done. Nice work.'
        : st > 1
          ? 'Let’s keep the momentum going.'
          : 'You’re all caught up on reviews.';
  const recent = recentSets().slice(0, 4),
    studied =
      DB.sets.some(x => x.cards.some(c => c.right + c.wrong > 0)) ||
      Object.values(DB.log || {}).some(e => e.r + e.w > 0 || e.s);
  const pct = Math.min(100, Math.round((dn / MISSION.daily) * 100));
  app.innerHTML = `<div class="dash">
  <div class="dmain">
    <div class="hello"><div class="eyebrow">${new Date().toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })}</div><h1 id="hello" data-lt="Home">${esc(greeting())}.</h1><p class="briefing">${brief}</p></div>
    <a class="start" href="${go.href}"><span class="start-t"><span class="start-l">${esc(go.label)}</span><span class="start-s">${esc(go.sub)}</span></span>${due ? `<span class="start-n" aria-label="${due} due">${due}</span>` : ''}<span class="start-go">${lu('arrow', 22, 2)}</span></a>
    ${
      DB.sets.length && studied
        ? `<section class="sec week"><div class="sec-h"><h2>This week</h2><a href="#/progress">Progress</a></div>
      <div class="wstats"><span><b>${wd}</b> of 7 days</span><span><b>${wk}</b> correct</span>${st ? `<span><b>${st}</b>-day streak</span>` : ''}</div>${weekBars()}</section>`
        : ''
    }
    <section class="sec recent"><div class="sec-h"><h2>${studied ? 'Continue learning' : 'Try a starter set'}</h2>${DB.sets.length > 4 ? '<a href="#/library">See all</a>' : ''}</div>
    ${recent.length ? `<div class="list">${recent.map(x => (L && ci && x.id === L.id && ci.href !== go.href ? resumeRow(x, ci, L) : setRow(x))).join('')}</div>` : `<p class="muted">No sets yet. <a href="#/new" style="color:var(--accent)">Create one</a> or <a href="#/import" style="color:var(--accent)">import from Quizlet or Anki</a>.</p>`}</section>
  </div>
  <aside class="dside">
    ${
      DB.sets.length
        ? `<section class="goal card"><div class="goal-h"><h2>Daily goal</h2><span class="muted sm">${DB.daily.done ? 'Done' : pct + '%'}</span></div>
      <div class="goal-b">${ringHtml(Math.min(dn, MISSION.daily), MISSION.daily, DB.daily.done)}<div class="goal-t"><b>${Math.min(dn, MISSION.daily)} of ${MISSION.daily}</b><span>correct answers today</span>${DB.daily.done ? '<span class="goal-ok">Goal reached</span>' : ''}</div></div></section>`
        : ''
    }
  </aside>
  </div>`;
  animateArcs();
}
function viewLibrary(q = '', fid = '', keepSel = false) {
  if (!keepSel) {
    libSel = new Set();
    libSelecting = false;
  }
  const fold = fid ? DB.folders.find(f => f.id === fid) : null;
  if (fid && !fold) return notFound();
  const sets = recentSets(),
    inF = fold ? sets.filter(x => x.folder === fold.id) : sets;
  const lede = `${DB.sets.length} set${DB.sets.length === 1 ? '' : 's'} · ${DB.sets.reduce((n, x) => n + x.cards.length, 0)} terms`;
  app.innerHTML = `<div class="wrap">
  <div class="page-h"><div><h1 data-lt="Library">Library</h1><p class="lede">${lede}</p></div><div class="row">${(fold ? inF : sets).length ? '<button class="btn" id="libSelect">Select</button>' : ''}<a class="btn" href="#/import${fold ? '/' + fold.id : ''}">Import</a><a class="btn primary" href="#/new${fold ? '/' + fold.id : ''}">New set</a></div></div>
  <div class="lsearch"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/></svg><input id="libQ" type="search" placeholder="${fold ? `Search in ${esc(fold.name)}` : 'Search sets and terms'}" aria-label="Search sets and terms" value="${esc(q)}"></div>
  <div class="chips" id="libChips"><a class="chip${fold ? '' : ' on'}" href="#/library">All</a>${folderOrder()
    .map(
      f =>
        `<a class="chip${fold && f.id === fold.id ? ' on' : ''}" href="#/folder/${f.id}">${esc(f.name)} <span class="muted">${DB.sets.filter(x => x.folder === f.id).length}</span></a>`
    )
    .join('')}<button class="chip" id="newFolder">+ Folder</button></div>
  ${
    fold
      ? `<div class="fhead card"><div class="fhead-t"><h2>${esc(fold.name)}</h2><p class="muted sm">${inF.length} set${inF.length === 1 ? '' : 's'} · ${inF.reduce((n, x) => n + x.cards.length, 0)} terms${fold.active ? ' · Active course' : ''}</p></div><div class="fhead-a">${
          featureOn('folderTraining')
            ? (t =>
                t.cards.length
                  ? `<a class="btn sm primary" id="fTrain" href="#/train/${fold.id}" title="${[t.nDue ? t.nDue + ' due' : '', t.nNew ? t.nNew + ' new' : ''].filter(Boolean).join(' · ')}">Start training (${t.cards.length})</a>`
                  : '')(trainSet(fold.id))
            : (k =>
                k ? `<a class="btn sm primary" id="fDue" href="#/review/fdue-${fold.id}">Review due (${k})</a>` : '')(
                folderDueSet(fold.id).cards.length
              )
        }<button class="ico" id="fMore" title="Folder options" aria-label="Folder options">${icon('more', 22)}</button></div></div>`
      : ''
  }
  <div id="libOut"></div></div>`;
  const out = $('#libOut'),
    inp = $('#libQ');
  const byName = (a, b) =>
    (a.title || '').localeCompare(b.title || '', undefined, { numeric: true, sensitivity: 'base' });
  const render = () => {
    const n = norm(inp.value);
    if (!n) {
      if (fold)
        out.innerHTML = inF.length
          ? `<div class="list">${[...inF]
              .sort(byName)
              .map(x => setRow(x, true))
              .join('')}</div>`
          : `<div class="card empty"><p class="muted" style="margin-top:0">This folder is empty.</p><div class="row" style="justify-content:center"><a class="btn primary" href="#/new/${fold.id}">+ New set here</a><a class="btn" href="#/import/${fold.id}">Import here</a></div></div>`;
      else
        out.innerHTML = sets.length
          ? libGroups(sets)
          : `<div class="card empty"><h3 style="margin-top:0">Your library is empty</h3><p class="muted">Create a set, or <a href="#/import" style="color:var(--accent)">import one</a> from Quizlet, Word or Excel.</p><a class="btn primary" href="#/new">New set</a></div>`;
      return;
    }
    const pool = fold ? DB.sets.filter(x => x.folder === fold.id) : DB.sets;
    const ss = inF.filter(x => norm(x.title + ' ' + x.desc).includes(n)),
      hits = [];
    pool.forEach(x =>
      x.cards.forEach(c => {
        if (norm(c.term + ' ' + c.def).includes(n)) hits.push([x, c]);
      })
    );
    out.innerHTML = `<div class="sec-h" style="margin-top:8px"><h2>Sets</h2><span class="muted sm">${ss.length}</span></div>${ss.length ? `<div class="list">${ss.map(x => setRow(x, !!fold)).join('')}</div>` : '<p class="muted">No matching sets.</p>'}
      <div class="sec-h" style="margin-top:28px"><h2>Terms</h2><span class="muted sm">${hits.length}</span></div>${
        hits.length
          ? `<div class="list">${hits
              .slice(0, 200)
              .map(
                ([x, c]) =>
                  `<a class="lrow" href="#/set/${x.id}"><div class="lmain"><div class="lt">${esc(c.term)}</div><div class="lm">${esc(c.def)}</div></div><span class="lm" style="max-width:35%">${esc(x.title)}</span></a>`
              )
              .join('')}</div>`
          : '<p class="muted">No matching terms.</p>'
      }`;
  };
  const visibleIds = () => $$('#libOut .lrow[data-sid]').map(r => r.dataset.sid);
  const paintSel = () => {
    app.classList.toggle('selecting', libSelecting);
    $('#libSelect') && ($('#libSelect').textContent = libSelecting ? 'Done' : 'Select');
    $$('#libOut .lrow[data-sid]').forEach(r => {
      const on = libSel.has(r.dataset.sid);
      r.classList.toggle('sel', on);
      r.setAttribute('aria-checked', on);
      r.setAttribute('role', libSelecting ? 'checkbox' : 'link');
    });
    let bar = $('#selBar');
    if (!libSelecting) {
      bar?.remove();
      return;
    }
    if (!bar) {
      document.body.insertAdjacentHTML(
        'beforeend',
        `<div id="selBar" role="toolbar" aria-label="Selected sets"><span class="n"></span><button class="btn sm" data-a="all"></button><button class="btn sm danger" data-a="del">${icon('trash', 16)} Delete</button></div>`
      );
      bar = $('#selBar');
      bar.onclick = e => {
        const a = e.target.closest('[data-a]')?.dataset.a;
        if (!a) return;
        if (a === 'all') {
          const ids = visibleIds(),
            all = ids.length && ids.every(i => libSel.has(i));
          ids.forEach(i => (all ? libSel.delete(i) : libSel.add(i)));
          haptic('light');
          paintSel();
        }
        if (a === 'del') deleteSelected();
      };
    }
    const n = libSel.size,
      ids = visibleIds();
    $('.n', bar).textContent = n ? `${n} selected` : 'Select sets';
    $('[data-a=all]', bar).textContent = ids.length && ids.every(i => libSel.has(i)) ? 'Deselect all' : 'Select all';
    $('[data-a=del]', bar).disabled = !n;
  };
  const setSelecting = on => {
    libSelecting = on;
    if (!on) libSel.clear();
    paintSel();
  };
  const deleteSelected = async () => {
    const pick = DB.sets.filter(x => libSel.has(x.id)),
      n = pick.length;
    if (!n) return;
    const msg =
      n === 1
        ? `Delete “${esc(pick[0].title || 'Untitled')}” and all its progress? This can’t be undone.`
        : `Delete <b>${n} sets</b> and all their progress? This can’t be undone.<div class="muted sm" style="margin-top:8px;max-height:140px;overflow:auto">${pick.map(x => esc(x.title || 'Untitled')).join('<br>')}</div>`;
    if (!(await confirmBox(msg, n === 1 ? 'Delete' : `Delete ${n} sets`))) return;
    const gone = new Set(pick.map(x => x.id));
    DB.sets = DB.sets.filter(x => !gone.has(x.id));
    saveNow();
    haptic('success');
    libSel = new Set();
    libSelecting = false;
    $('#selBar')?.remove();
    viewLibrary(inp.value, fid, true);
    toast(n === 1 ? 'Set deleted' : `${n} sets deleted`);
  };
  cleanups.push(() => {
    $('#selBar')?.remove();
    app.classList.remove('selecting');
  });
  keyFn = e => {
    if (e.key === 'Escape' && libSelecting) setSelecting(false);
  };
  out.addEventListener(
    'click',
    e => {
      if (!libSelecting) return;
      const row = e.target.closest('.lrow[data-sid]');
      if (!row) return;
      e.preventDefault();
      e.stopPropagation();
      const id = row.dataset.sid;
      libSel.has(id) ? libSel.delete(id) : libSel.add(id);
      haptic('light');
      paintSel();
    },
    true
  );
  out.addEventListener('keydown', e => {
    if (libSelecting && e.key === ' ' && e.target.closest('.lrow[data-sid]')) {
      e.preventDefault();
      e.target.click();
    }
  });
  out.onclick = e => {
    const b = e.target.closest('[data-fold]');
    if (!b) return;
    e.preventDefault();
    const k = b.dataset.fold,
      c = libCollapsed();
    c[k] = !c[k];
    try {
      localStorage.setItem('qc_libCollapsed', JSON.stringify(c));
    } catch (_) {}
    render();
    paintSel();
  };
  let t;
  inp.oninput = () => {
    clearTimeout(t);
    t = setTimeout(() => {
      render();
      paintSel();
      if (!fold)
        history.replaceState(
          null,
          '',
          inp.value.trim() ? '#/search/' + encodeURIComponent(inp.value.trim()) : '#/library'
        );
    }, 150);
  };
  render();
  paintSel();
  if (q) {
    inp.focus();
    inp.setSelectionRange(q.length, q.length);
  }
  {
    // on phones the folder chips are one swipeable row: bring the open folder's chip into view
    const row = $('#libChips'),
      on = row.querySelector('.chip.on');
    if (on && row.scrollWidth > row.clientWidth) row.scrollLeft = on.offsetLeft - row.offsetLeft - 16;
  }
  if ($('#libSelect')) $('#libSelect').onclick = () => setSelecting(!libSelecting);
  $('#newFolder').onclick = async () => {
    const n = await askText('New folder', '', 'e.g. INFR 2411U');
    if (n) {
      const f = { id: uid(), name: n };
      DB.folders.push(f);
      save();
      location.hash = '#/folder/' + f.id;
      toast('New sets and imports made here go into this folder');
    }
  };
  if (fold) bindFolderTools(fold);
}
/* Folder header: name, counts and Start training; everything else (Active course, Add existing set, Rename, Delete)
   is in its ⋯ menu so the page stays calm. */
function bindFolderTools(f) {
  const id = f.id;
  $('#fMore').onclick = () => {
    modal(
      `<h3>${esc(f.name)}</h3><label class="opt"><span>Active course <span class="muted sm" style="display:block">Start training on Home takes new cards from this folder</span></span><input type="checkbox" id="fActive" ${f.active ? 'checked' : ''}></label><div class="menu-list" style="margin-top:12px"><button class="btn" data-m="add" id="addTo">${icon('folder', 18)} Add existing sets</button><button class="btn" data-m="ren">${icon('pencil', 18)} Rename folder</button><button class="btn danger" data-m="del">${icon('trash', 18)} Delete folder</button></div>`
    );
    $('#fActive').onchange = e => {
      f.active = e.target.checked;
      save();
      toast(
        f.active
          ? 'Active: Start training takes new cards from this folder'
          : 'Not active: no new cards from this folder (due reviews still come up)'
      );
      viewLibrary('', id);
    };
    $('.menu-list').onclick = async e => {
      const m = e.target.closest('[data-m]')?.dataset.m;
      if (!m) return;
      closeModal(true);
      if (m === 'add') addSetsTo(f);
      if (m === 'ren') {
        const n = await askText('Rename folder', f.name);
        if (n) {
          f.name = n;
          delete f.lost;
          save();
          viewLibrary('', id);
        }
      }
      if (m === 'del' && (await confirmBox(`Delete the folder “${esc(f.name)}”? The sets inside will be kept.`))) {
        DB.sets.forEach(x => {
          if (x.folder === id) x.folder = '';
        });
        DB.folders = DB.folders.filter(x => x.id !== id);
        DB.folderDel[id] = Date.now();
        save();
        location.hash = '#/library';
      }
    };
  };
}
function addSetsTo(f) {
  const id = f.id,
    others = DB.sets.filter(x => x.folder !== id);
  if (!others.length) return toast('All your sets are already in this folder');
  modal(
    `<h3>Add sets to “${esc(f.name)}”</h3><div class="col">${others.map(x => `<label class="opt"><span>${esc(x.title)} <span class="muted sm">(${x.cards.length})</span></span><input type="checkbox" value="${x.id}"></label>`).join('')}</div><div class="row end" style="margin-top:14px"><button class="btn" id="mC">Cancel</button><button class="btn primary" id="mO">Add</button></div>`
  );
  $('#mC').onclick = () => closeModal();
  $('#mO').onclick = () => {
    $$('.modal-card input:checked').forEach(i => {
      getSet(i.value).folder = id;
    });
    save();
    closeModal(true);
    viewLibrary('', id);
  };
}
/* Library "All": sets grouped by folder. The folder studied most recently comes first; sets inside are sorted by
   name (numbers in order, so N2 comes before N10); sets with no folder go last. Folders can be collapsed (per device). */
/* Folder chips: the folder you studied or edited most recently comes first (same order as the "All" groups);
   empty folders go after, in the order you made them. */
function folderOrder() {
  const last = f =>
    Math.max(0, ...DB.sets.filter(x => x.folder === f.id).map(x => Math.max(x.studied || 0, x.updated || 0)));
  return DB.folders
    .map((f, i) => ({ f, i, t: last(f) }))
    .sort((a, b) => b.t - a.t || a.i - b.i)
    .map(x => x.f);
}
function libCollapsed() {
  try {
    return JSON.parse(localStorage.getItem('qc_libCollapsed') || '{}') || {};
  } catch (e) {
    return {};
  }
}
function libGroups(sets) {
  const recent = x => Math.max(x.studied || 0, x.updated || 0),
    byName = (a, b) => (a.title || '').localeCompare(b.title || '', undefined, { numeric: true, sensitivity: 'base' });
  const groups = DB.folders
    .map(f => ({ f, sets: sets.filter(x => x.folder === f.id) }))
    .filter(g => g.sets.length)
    .sort((a, b) => Math.max(...b.sets.map(recent)) - Math.max(...a.sets.map(recent)));
  const loose = sets.filter(x => !DB.folders.some(f => f.id === x.folder));
  if (!groups.length)
    return `<div class="list">${[...loose]
      .sort(byName)
      .map(x => setRow(x))
      .join('')}</div>`;
  const col = libCollapsed();
  const block = (key, title, href, list) => {
    const shut = !!col[key];
    return `<section class="lgroup${shut ? ' shut' : ''}">
    <div class="lgh"><button class="lgt" data-fold="${key}" aria-expanded="${!shut}"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>${esc(title)}<span class="muted"> · ${list.length} set${list.length === 1 ? '' : 's'}</span></button>${href ? `<a class="lgo" href="${href}" aria-label="Show only ${esc(title)}">Show only ›</a>` : ''}</div>
    ${
      shut
        ? ''
        : `<div class="list">${[...list]
            .sort(byName)
            .map(x => setRow(x, !!href))
            .join('')}</div>`
    }</section>`;
  };
  return (
    groups.map(g => block(g.f.id, g.f.name, '#/folder/' + g.f.id, g.sets)).join('') +
    (loose.length ? block('_none', 'No folder', '', loose) : '')
  );
}
function viewProgress() {
  rollMissions();
  const total = DB.sets.reduce((n, s) => n + s.cards.length, 0),
    mastered = masteredTotal(),
    due = dueSet().cards.length;
  const days = pastDays(innerWidth > 760 ? 210 : 119),
    act = days.filter(x => {
      const e = logDay(x.k);
      return e.r + e.w || e.s;
    }).length,
    ans = days.reduce((n, x) => {
      const e = logDay(x.k);
      return n + e.r + e.w;
    }, 0),
    cor = days.reduce((n, x) => n + logDay(x.k).r, 0);
  const rows = [],
    wk = unresolvedSet().cards.length;
  if (due) rows.push([`${due} card${due > 1 ? 's' : ''} due for review`, 'Review', '#/review/due']);
  if (wk) rows.push([`${wk} weak card${wk > 1 ? 's' : ''} across your sets`, 'Practise', '#/learn/unresolved']);
  DB.sets
    .map(x => [x, examPlan(x)])
    .filter(x => x[1] && x[1].days <= 30)
    .sort((a, b) => a[1].days - b[1].days)
    .slice(0, 1)
    .forEach(([x, pl]) =>
      rows.push([
        `${esc(x.title)} exam ${pl.days === 0 ? 'today' : `in ${pl.days} day${pl.days > 1 ? 's' : ''}`}`,
        'Study',
        `#/learn/${x.id}`,
      ])
    );
  app.innerHTML = `<div class="wrap">
  <div class="page-h"><div><h1 data-lt="Progress">Progress</h1><p class="lede">${mastered} of ${total} cards mastered${streakNow() ? ` · ${streakNow()}-day streak` : ''}</p></div></div>
  <div class="vizrow">${masteryDonut()}${goalRings()}</div>
  <section class="sec"><div class="sec-h"><h2>Activity</h2></div><p class="chart-h">${act ? `${act} study day${act === 1 ? '' : 's'} in the last ${innerWidth > 760 ? '7' : '4'} months${ans ? `, ${Math.round((cor / ans) * 100)}% answered correctly` : ''}.` : 'Your study days will show up here after your first session.'}</p>${act ? heatmap() : ''}</section>
  ${
    rows.length
      ? `<section class="sec needs"><div class="sec-h"><h2>Needs attention</h2><a href="#/detective">Weak spots</a></div><div class="list">${rows
          .slice(0, 3)
          .map(
            ([t, b, h]) =>
              `<div class="lrow"><div class="lmain"><div class="lt">${t}</div></div><a class="btn sm" href="${h}">${b}</a></div>`
          )
          .join('')}</div></section>`
      : ''
  }
  </div>`;
  animateArcs();
}
