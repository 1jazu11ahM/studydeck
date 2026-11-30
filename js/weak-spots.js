'use strict';
/* ========== weak spots report (route #/detective) ========== */
function viewDetective() {
  const all = [];
  DB.sets.forEach(x => x.cards.forEach(c => all.push({ c, s: x })));
  const answered = all.filter(o => o.c.right + o.c.wrong > 0);
  const R = answered.reduce((a, o) => a + o.c.right, 0),
    W = answered.reduce((a, o) => a + o.c.wrong, 0);
  const unres = all.filter(o => isUnresolved(o.c));
  const report = answered
    .filter(o => o.c.wrong > 0)
    .sort((a, b) => b.c.wrong - b.c.right * 0.5 - (a.c.wrong - a.c.right * 0.5))
    .slice(0, 20);
  const weak = weakest();
  const mixes = [];
  DB.sets.forEach(x =>
    x.cards.forEach(c => {
      if (c.mix)
        for (const id in c.mix) {
          const o = x.cards.find(y => y.id === id);
          if (o) mixes.push({ a: c, b: o, n: c.mix[id], s: x });
        }
    })
  );
  mixes.sort((p, q) => q.n - p.n);
  app.innerHTML = `<a class="btn ghost sm" href="#/progress">← Progress</a>
  <h1 style="margin-top:8px">${V('Detective Mode', 'Weak spots')}</h1>
  <p class="muted">${V('Every mistake is evidence. This report finds the cards you keep missing so you can close them out.', 'The cards you miss most, across every set.')}</p>
  <div class="casestats card" style="margin:14px 0">
    <div><b>${unres.length}</b><small>${V('unresolved evidence', 'cards to fix')}</small></div>
    <div><b>${R + W ? Math.round((R / (R + W)) * 100) : 0}%</b><small>overall accuracy</small></div>
    <div><b>${answered.length}</b><small>cards examined</small></div>
    <div><b>${W}</b><small>total misses</small></div>
  </div>
  <div class="row">${unres.length ? `<a class="btn primary big" href="#/learn/unresolved">${V('Study unresolved evidence', 'Study weak cards')}</a><a class="btn big" href="#/flash/unresolved">Flashcards (rate 1–4)</a><a class="btn big" href="#/test/unresolved">Test me on them</a>` : `<span class="muted">Nothing unresolved right now. Miss a card in any mode and it shows up here.</span>`}</div>
  ${weak.length ? `<h2>${V('Weakest cases', 'Weakest sets')}</h2><div class="card terms" style="padding:0">${weak.map(w => `<div class="t"><div class="tt">${esc(w.s.title)}</div><div>${Math.round(w.acc * 100)}% accuracy · ${w.open} ${V('in progress', 'still learning')}</div><a class="pill" href="#/learn/${w.s.id}">Train</a></div>`).join('')}</div>` : ''}
  ${
    mixes.length
      ? `<h2>Mixed-up terms</h2><p class="muted sm" style="margin-top:-6px">You described one of these when you were asked about the other.</p><div class="card terms" style="padding:0">${mixes
          .slice(0, 12)
          .map(
            m =>
              `<div class="t"><div class="tt">${nl(m.a.term)} <span class="muted">↔</span> ${nl(m.b.term)}</div><div><span class="muted sm">${esc(m.a.term)}:</span> ${nl(m.a.def)}<br><span class="muted sm">${esc(m.b.term)}:</span> ${nl(m.b.def)}<div class="muted sm"><a href="#/set/${m.s.id}">${esc(m.s.title)}</a></div></div><div class="sm nowrap"><b>${m.n}×</b></div></div>`
          )
          .join('')}</div>`
      : ''
  }
  <h2>${V('Weakness report', 'Most-missed cards')}</h2>
  ${report.length ? `<div class="card terms" style="padding:0">${report.map(o => `<div class="t"><div class="tt">${nl(o.c.term)}</div><div>${nl(o.c.def)}<div class="muted sm"><a href="#/set/${o.s.id}">${esc(o.s.title)}</a></div></div><div class="sm nowrap"><b style="color:var(--bad)">✗ ${o.c.wrong}</b> · <span style="color:var(--ok)">✓ ${o.c.right}</span></div></div>`).join('')}</div>` : '<div class="card empty muted">No misses recorded yet.</div>'}`;
}
