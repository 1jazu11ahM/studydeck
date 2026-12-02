'use strict';
/* ========== router ========== */
let cleanups = [],
  keyFn = null,
  qTimer = null;
const onCleanup = f => cleanups.push(f);
const setKeys = f => {
  keyFn = f;
};
document.addEventListener('keydown', e => {
  if (!$('#modal').hidden) {
    if (e.key === 'Escape') closeModal();
    return;
  }
  if (keyFn) keyFn(e);
});
document.addEventListener('click', e => {
  const st = e.target.closest('[data-star]');
  if (st) {
    e.preventDefault();
    const s = getSet(st.dataset.set),
      c = s && s.cards.find(c => c.id === st.dataset.star);
    if (c) {
      c.starred = !c.starred;
      save();
      $$(`[data-star="${c.id}"]`).forEach(b => {
        b.classList.toggle('on', c.starred);
        b.textContent = c.starred ? '★' : '☆';
      });
    }
  }
});
/* Where "back" on a set page goes: the page you opened the set from (Home, Library, a folder, search, Progress).
   Coming from the editor, import or a study mode keeps the earlier origin; with none, it's the set's folder or the Library. */
const SET_FROM = {};
let prevRoute = '';
function setBack(s) {
  const o = SET_FROM[s.id],
    f = DB.folders.find(x => x.id === s.folder);
  if (o) {
    const v = o.replace(/^#?\/?/, '').split(/[\/?]/)[0];
    if (v === 'folder') {
      const ff = DB.folders.find(x => '#/folder/' + x.id === o);
      if (ff) return { h: o, l: ff.name };
    } else if (v === '') return { h: '#/', l: 'Home' };
    else if (v === 'search') return { h: o, l: 'Search' };
    else if (v === 'progress') return { h: o, l: 'Progress' };
    else if (v === 'library') return { h: '#/library', l: 'Library' };
  }
  return f ? { h: '#/folder/' + f.id, l: f.name } : { h: '#/library', l: 'Library' };
}
let lastView = '';
function route() {
  {
    const raw = location.hash.slice(1),
      [pv] = prevRoute.replace(/^#\/?/, '').split(/[\/?]/),
      [cv, cid] = raw.replace(/^\//, '').split('/');
    if (prevRoute && cv === 'set' && cid && ['', 'library', 'folder', 'search', 'progress'].includes(pv))
      SET_FROM[cid] = prevRoute;
    prevRoute = '#' + raw;
  }
  cleanups.forEach(f => {
    try {
      f();
    } catch (e) {}
  });
  cleanups = [];
  keyFn = null;
  clearTimeout(qTimer);
  closeModal();
  const raw = location.hash.slice(1);
  if (/error_description=/.test(raw)) {
    const m = new URLSearchParams(raw).get('error_description');
    history.replaceState(null, '', location.pathname + '#/');
    toast(m || 'Sign-in link failed');
    return route();
  }
  if (/access_token=|refresh_token=/.test(raw)) {
    app.innerHTML = '<div class="card empty muted">Signing you in…</div>';
    return;
  }
  if (raw.startsWith('share=')) return featureOn('shareLinks') ? viewShare(raw.slice(6)) : notFound();
  const [v, id] = raw.replace(/^\//, '').split('/');
  if (!(['library', 'folder', 'search'].includes(v) && ['library', 'folder', 'search'].includes(lastView)))
    scrollTo(0, 0);
  {
    const LIB = ['library', 'folder', 'search'],
      same = LIB.includes(v) && LIB.includes(lastView);
    lastView = v;
    const d = depthOf(v || ''),
      cls = d > lastDepth ? 'push' : d < lastDepth ? 'pop' : 'enter';
    lastDepth = d;
    app.classList.remove('enter', 'push', 'pop');
    if (!same) {
      void app.offsetWidth;
      app.classList.add(cls);
    }
  }
  const needSet = {
    sim: viewSim,
    set: viewSet,
    edit: viewEdit,
    flash: viewFlash,
    review: s => viewFlash(s, true),
    learn: viewLearn,
    write: viewWrite,
    test: viewTest,
    match: viewMatch,
    gravity: viewGravity,
  };
  if (id === 'unresolved' && (v === 'set' || v === 'edit')) {
    location.replace('#/detective');
    return;
  }
  if ((id === 'due' || id === 'train' || /^(fdue|ftrain)-/.test(String(id))) && (v === 'set' || v === 'edit')) {
    // training sessions have no set page: back goes to the folder they came from, or Home
    const fm = String(id).match(/^(?:fdue|ftrain)-(.+)$/);
    location.replace(fm && DB.folders.some(f => f.id === fm[1]) ? '#/folder/' + fm[1] : '#/');
    return;
  }
  markNav(v || '');
  if (!routeOn(v)) return notFound(); // switched off in js/features.js
  if (needSet[v]) {
    const s = getSet(id);
    if (!s) return notFound();
    document.title = s.title + ' · QuizCraft';
    if (STUDY_MODES[v] && (!s.virtual || id === 'unresolved')) {
      DB.lastStudy = { v, id, t: Date.now() };
      save();
    }
    return needSet[v](s);
  }
  document.title = 'QuizCraft';
  switch (v || '') {
    case '':
      return viewHome();
    case 'new':
      return viewEdit(null, id);
    case 'folder':
      return viewFolder(id);
    case 'import':
      return viewImport(id);
    case 'library':
      return viewLibrary();
    case 'train':
      return viewTrain(id);
    case 'progress':
      return viewProgress();
    case 'profile':
    case 'settings':
      return viewSettings();
    case 'detective':
      return viewDetective();
    case 'search':
      return viewLibrary(decodeURIComponent(id || ''));
    default:
      return notFound();
  }
}
addEventListener('hashchange', route);
let lastDepth = 0;
function depthOf(v) {
  if (['', 'library', 'folder', 'progress', 'profile', 'settings'].includes(v)) return 0;
  if (['set', 'detective', 'import', 'search', 'share'].includes(v)) return 1;
  return 2;
}
/* collapsing large title: when the page's h1 scrolls under the bar, show it small in the bar */
let ltObs = null;
function bindLargeTitle() {
  if (ltObs) ltObs.disconnect();
  document.body.classList.remove('lt-c');
  const h = $('main h1');
  const bt = $('#barTitle');
  if (!h || !bt || !window.IntersectionObserver) return;
  bt.textContent = h.dataset.lt || h.textContent.trim();
  const top = $('.top').offsetHeight;
  ltObs = new IntersectionObserver(
    ([e]) => {
      document.body.classList.toggle('lt-c', !e.isIntersecting && e.boundingClientRect.top < top);
    },
    { rootMargin: `-${top}px 0px 0px 0px`, threshold: 0 }
  );
  ltObs.observe(h);
}
new MutationObserver(() => {
  clearTimeout(bindLargeTitle.t);
  bindLargeTitle.t = setTimeout(bindLargeTitle, 30);
}).observe(app, { childList: true });
const STUDY_MODES = {
  flash: 'Flashcards',
  review: 'Review',
  learn: 'Learn',
  write: 'Write',
  test: 'Test',
  match: 'Match',
  gravity: 'Gravity',
  sim: 'Timed exam',
};
const NAV_OF = {
  '': 'home',
  library: 'library',
  folder: 'library',
  set: 'library',
  edit: 'library',
  new: 'library',
  import: 'library',
  search: 'library',
  progress: 'progress',
  detective: 'progress',
  profile: 'profile',
  settings: 'profile',
};
function markNav(v) {
  const k = NAV_OF[v] || '';
  $$('[data-nav]').forEach(a => {
    if (a.dataset.nav === k) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  document.body.classList.toggle('studying', !!STUDY_MODES[v] || v === 'train'); // focus mode: see css (phones hide the top bar and tab bar)
}
function notFound() {
  app.innerHTML = `<div class="card empty">${heroIc('test')}<h2>We couldn't find that</h2><p class="muted">It may have been deleted.</p><a class="btn primary" href="#/">Go home</a></div>`;
}
