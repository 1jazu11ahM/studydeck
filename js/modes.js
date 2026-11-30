'use strict';
/* ========== learn ========== */
function viewLearn(s) {
  const cards = quizPool(s);
  if (!cards.length) return shell(s, 'Learn', { written: true }, emptyStudy(s));
  const written = s.opts.written !== false;
  const lvl = new Map(cards.map(c => [c.id, 0]));
  let order = shuffle(cards),
    roundN = 0,
    queue = [],
    results = [];
  shell(
    s,
    'Learn',
    { written: true },
    `<div class="card" style="margin-top:12px" id="lp"></div><div id="stage"></div>`
  );
  const stage = $('#stage');
  function prog() {
    const n = [0, 0, 0];
    cards.forEach(c => n[lvl.get(c.id)]++);
    const p = { new: n[0], learn: n[1], master: n[2] };
    $('#lp').innerHTML =
      `<div class="row between sm"><b>Round ${roundN || 1}</b><span class="muted">${n[2]} / ${cards.length} learned</span></div>${barHtml(p, true)}<div class="row legend lp-legend"><span><i class="dot b-new"></i>New ${n[0]}</span><span><i class="dot b-learn"></i>Learning ${n[1]}</span><span><i class="dot b-master"></i>Learned ${n[2]}</span></div>`;
  }
  function nextRound() {
    const left = order.filter(c => lvl.get(c.id) < 2);
    if (!left.length) return finish();
    left.sort((a, b) => lvl.get(b.id) - lvl.get(a.id));
    queue = left.slice(0, 7);
    roundN++;
    results = [];
    ask();
  }
  function ask() {
    prog();
    if (!queue.length) return roundEnd();
    const c = queue.shift(),
      q = qa(s, c),
      l = lvl.get(c.id);
    presentQ(
      stage,
      s,
      c,
      q,
      l === 0 || !written ? 'mc' : 'written',
      ok => {
        lvl.set(c.id, ok ? Math.min(2, l + 1) : 0);
        results.push({ c, ok, q });
        ask();
      },
      l === 0 ? 'New' : 'Familiar'
    );
  }
  function roundEnd() {
    if (cards.every(c => lvl.get(c.id) === 2)) return finish();
    const ok = results.filter(r => r.ok).length;
    stage.innerHTML = `<div class="card qcard center">${heroIc(ok === results.length ? 'flame' : 'check', ok === results.length)}<h2 style="margin-top:6px">Round ${roundN} done — ${ok}/${results.length} correct</h2>
      <div class="rlist">${results.map(r => `<div class="ritem ${r.ok ? 'ok' : 'bad'}"><span>${r.ok ? '✓' : '✗'}</span><b>${nl(r.q.prompt)}</b><span>${nl(r.q.answer)}</span></div>`).join('')}</div>
      <button class="btn primary big" id="nr">Continue to round ${roundN + 1} <kbd>Enter</kbd></button></div>`;
    $('#nr').onclick = nextRound;
    setKeys(e => {
      if (e.key === 'Enter') {
        e.preventDefault();
        nextRound();
      }
    });
  }
  function finish() {
    prog();
    stage.innerHTML = `<div class="card qcard center">${heroIc('trophy', 1)}<h2>You’ve learned all ${cards.length} term${cards.length > 1 ? 's' : ''}!</h2><p class="muted">They’ll come back for review over the next few days. That’s what moves them into long-term memory.</p>
      <div class="row" style="justify-content:center"><button class="btn primary" id="again">Study again</button><a class="btn" href="#/test/${s.id}">Take a test</a><a class="btn" href="#/match/${s.id}">Play Match</a></div></div>`;

    $('#again').onclick = () => {
      cards.forEach(c => lvl.set(c.id, 0));
      order = shuffle(cards);
      roundN = 0;
      nextRound();
    };
    setKeys(null);
  }
  nextRound();
}

/* ========== write ========== */
function viewWrite(s) {
  const cards = quizPool(s);
  if (!cards.length) return shell(s, 'Write', {}, emptyStudy(s));
  let queue = shuffle(cards),
    missed = [],
    round = 1,
    right = 0,
    firstScore = null,
    roundSize = queue.length;
  shell(s, 'Write', {}, `<div class="card" style="margin-top:12px" id="wp"></div><div id="stage"></div>`);
  const stage = $('#stage');
  const hud = () => {
    const done = roundSize - queue.length;
    $('#wp').innerHTML =
      `<div class="row between sm"><b>Round ${round}</b><span><span style="color:var(--ok)">✓ ${right}</span> · <span style="color:var(--bad)">✗ ${missed.length}</span> · ${Math.min(done + 1, roundSize)} / ${roundSize}</span></div><div class="prog"><i style="width:${(done / roundSize) * 100}%"></i></div>`;
  };
  function ask() {
    hud();
    if (!queue.length) return roundEnd();
    const c = queue.shift();
    presentQ(stage, s, c, qa(s, c), 'written', ok => {
      if (ok) right++;
      else missed.push(c);
      ask();
    });
  }
  function roundEnd() {
    const pct = Math.round((right / roundSize) * 100);
    if (firstScore === null) firstScore = pct;
    if (!missed.length) {
      stage.innerHTML = `<div class="card qcard center">${heroIc('flag', 1)}<h2>All ${cards.length} terms answered correctly!</h2><p class="muted">First-round score: <b>${firstScore}%</b> · finished in ${round} round${round > 1 ? 's' : ''}</p><div class="row" style="justify-content:center"><button class="btn primary" id="again">Start over</button><a class="btn" href="#/test/${s.id}">Take a test</a></div></div>`;
      $('#again').onclick = () => route();
      setKeys(null);
      return;
    }
    stage.innerHTML = `<div class="card qcard center"><h2>Round ${round}: ${pct}%</h2><p>${right} correct · ${missed.length} to review</p><button class="btn primary big" id="nr">Retry the ${missed.length} missed <kbd>Enter</kbd></button></div>`;
    const go = () => {
      queue = shuffle(missed);
      missed = [];
      right = 0;
      round++;
      roundSize = queue.length;
      ask();
    };
    $('#nr').onclick = go;
    setKeys(e => {
      if (e.key === 'Enter') {
        e.preventDefault();
        go();
      }
    });
  }
  ask();
}

/* ========== test ========== */
function viewTest(s) {
  const cards = quizPool(s);
  if (!cards.length) return shell(s, 'Test', {}, emptyStudy(s));
  const cfg = s.opts.test || {
    n: Math.min(20, cards.length),
    types: ['tf', 'mc', 'written'].concat(cards.length >= 4 ? ['match'] : []),
  };
  shell(s, 'Test', {}, `<div id="stage"></div>`);
  const stage = $('#stage');
  let qs = [],
    graded = false,
    total = 0;
  function setup() {
    graded = false;
    setKeys(null);
    stage.innerHTML = `<div class="card qcard" style="max-width:560px;margin:16px auto"><h2 style="margin-top:0">Set up your test</h2>
      <label class="opt"><span>Questions <span class="muted sm">(max ${cards.length})</span></span><input type="number" id="tN" min="1" max="${cards.length}" value="${Math.min(cfg.n, cards.length)}" style="width:100px"></label>
      <label class="opt"><span>Answer with</span><select id="tA"><option value="term">Term</option><option value="def">Definition</option><option value="both">Both</option></select></label>
      ${[
        ['tf', 'True / False'],
        ['mc', 'Multiple choice'],
        ['match', 'Matching'],
        ['written', 'Written'],
      ]
        .map(
          ([k, l]) =>
            `<label class="opt"><span>${l}</span><input type="checkbox" data-type="${k}" ${cfg.types.includes(k) ? 'checked' : ''}></label>`
        )
        .join('')}
      <div class="row end" style="margin-top:16px"><button class="btn primary big" id="tGo">Create test</button></div></div>`;
    $('#tA').value = s.opts.answer;
    $('#tGo').onclick = () => {
      const n = Math.max(1, Math.min(cards.length, parseInt($('#tN').value) || 1));
      const types = $$('[data-type]', stage)
        .filter(x => x.checked)
        .map(x => x.dataset.type);
      if (!types.length) return toast('Pick at least one question type');
      s.opts.answer = $('#tA').value;
      cfg.n = n;
      cfg.types = types;
      s.opts.test = { n, types };
      save();
      build();
    };
  }
  function build() {
    const chosen = sample(cards, cfg.n),
      by = { tf: [], mc: [], match: [], written: [] };
    chosen.forEach((c, i) => by[cfg.types[i % cfg.types.length]].push(c));
    qs = [];
    by.tf.forEach(c => {
      const q = qa(s, c),
        others = wrongOptions(s, c, q),
        fake = others.length && Math.random() < 0.5;
      qs.push({ type: 'tf', c, q, shown: fake ? pick(others) : q.answer, truth: !fake, user: null });
    });
    const mcQ = c => {
      const q = qa(s, c);
      return { type: 'mc', c, q, opts: mcOptions(s, c, q), user: null };
    };
    by.mc.forEach(c => qs.push(mcQ(c)));
    for (let i = 0; i < by.match.length; i += 6) {
      const g = by.match.slice(i, i + 6);
      if (g.length < 2) {
        qs.push(mcQ(g[0]));
        continue;
      }
      const items = g.map(c => ({ c, q: qa(s, c), user: '' }));
      qs.push({ type: 'match', items, order: shuffle(items.map((_, k) => k)) });
    }
    by.written.forEach(c => qs.push({ type: 'written', c, q: qa(s, c), user: '' }));
    render();
  }
  const label = { tf: 'True or false', mc: 'Multiple choice', written: 'Written' };
  function render() {
    graded = false;
    let num = 0;
    total = qs.reduce((n, Q) => n + (Q.type === 'match' ? Q.items.length : 1), 0);
    stage.innerHTML =
      `<div id="scoreBox"></div><p class="muted center" style="margin:14px 0 0">${total} questions</p>` +
      qs
        .map((Q, qi) => {
          if (Q.type === 'match') {
            const a = num + 1;
            num += Q.items.length;
            return `<div class="card tq" data-qi="${qi}"><div class="tqh">${a}–${num} of ${total} · Matching</div><p class="muted sm" style="margin-top:0">Pick the letter of the matching answer for each item.</p><div class="mgrid"><div>${Q.items.map((it, k) => `<div class="mi"><select data-mk="${k}"><option value="">–</option>${Q.order.map((_, j) => `<option>${L[j]}</option>`).join('')}</select><span>${nl(it.q.prompt)}</span><span class="mres"></span></div>`).join('')}</div><div>${Q.order.map((k, j) => `<div class="ma"><b>${L[j]}.</b> ${nl(Q.items[k].q.answer)}</div>`).join('')}</div></div></div>`;
          }
          num++;
          const head = `<div class="tqh">${num} of ${total} · ${label[Q.type]}</div>`;
          if (Q.type === 'tf')
            return `<div class="card tq" data-qi="${qi}">${head}<div class="tf"><div class="qtxt ${sizeCls(Q.q.prompt)}">${nl(Q.q.prompt)}</div><div class="tfeq">↔</div><div class="qtxt ${sizeCls(Q.shown)}">${nl(Q.shown)}</div></div><div class="choices"><button class="choice" data-v="true">True</button><button class="choice" data-v="false">False</button></div></div>`;
          if (Q.type === 'mc')
            return `<div class="card tq" data-qi="${qi}">${head}${Q.q.occ ? '' : `<div class="qtxt ${sizeCls(Q.q.prompt)}">${Q.c.kind === 'cloze' ? clozeHtml(Q.c.raw, Q.c.n, false) : nl(Q.q.prompt)}</div>`}${qVisual(Q.q)}<div class="muted sm qhint">${qHint(Q.q, true)}</div><div class="choices">${Q.opts.map((o, k) => `<button class="choice" data-v="${k}">${nl(o)}</button>`).join('')}</div></div>`;
          return `<div class="card tq" data-qi="${qi}">${head}${Q.q.occ ? '' : `<div class="qtxt ${sizeCls(Q.q.prompt)}">${Q.c.kind === 'cloze' ? clozeHtml(Q.c.raw, Q.c.n, false) : nl(Q.q.prompt)}</div>`}${qVisual(Q.q)}<div class="muted sm qhint">${qHint(Q.q, false)}</div><input data-w autocomplete="off" spellcheck="false" placeholder="Type the answer"></div>`;
        })
        .join('') +
      `<div class="row" style="justify-content:center;margin-top:24px"><button class="btn primary big" id="submitT">Submit test</button></div>`;
    $('#submitT').onclick = submit;
  }
  stage.addEventListener('click', e => {
    if (graded) return;
    const b = e.target.closest('.choice');
    if (!b) return;
    const tq = b.closest('.tq'),
      Q = qs[+tq.dataset.qi];
    $$('.choice', tq).forEach(x => x.classList.toggle('sel', x === b));
    Q.user = b.dataset.v;
  });
  stage.addEventListener('input', e => {
    const tq = e.target.closest('.tq');
    if (!tq || graded) return;
    const Q = qs[+tq.dataset.qi];
    if (e.target.matches('[data-w]')) Q.user = e.target.value;
  });
  stage.addEventListener('change', e => {
    const tq = e.target.closest('.tq');
    if (!tq || graded) return;
    const Q = qs[+tq.dataset.qi];
    if (e.target.matches('[data-mk]')) Q.items[+e.target.dataset.mk].user = e.target.value;
  });
  async function submit() {
    const un = qs.reduce(
      (n, Q) =>
        n +
        (Q.type === 'match'
          ? Q.items.filter(i => !i.user).length
          : Q.user === null || (Q.type === 'written' && !String(Q.user).trim())
            ? 1
            : 0),
      0
    );
    if (
      un &&
      !(await confirmBox(`You have ${un} unanswered question${un > 1 ? 's' : ''}. Submit anyway?`, 'Submit', false))
    )
      return;
    graded = true;
    let right = 0;
    qs.forEach((Q, qi) => {
      const el = $(`.tq[data-qi="${qi}"]`);
      if (Q.type === 'match') {
        Q.items.forEach((it, k) => {
          const cl = L[Q.order.indexOf(k)],
            ok = it.user === cl;
          if (ok) right++;
          record(it.c, ok);
          const r = $$('.mi', el)[k];
          r.classList.add(ok ? 'ok' : 'bad');
          $('.mres', r).textContent = ok ? '✓' : '✗ ' + cl;
        });
        $$('select', el).forEach(x => (x.disabled = true));
        return;
      }
      let ok = false,
        corr = '';
      if (Q.type === 'tf') {
        ok = Q.user !== null && (Q.user === 'true') === Q.truth;
        corr = Q.truth ? 'True' : `False — the answer is “${esc(Q.q.answer)}”`;
        $$('.choice', el).forEach(b => {
          if ((b.dataset.v === 'true') === Q.truth) b.classList.add('ok');
          else if (b.dataset.v === Q.user) b.classList.add('bad');
        });
      }
      if (Q.type === 'mc') {
        ok = Q.user !== null && Q.opts[+Q.user] === Q.q.answer;
        corr = nl(Q.q.answer);
        $$('.choice', el).forEach(b => {
          if (Q.opts[+b.dataset.v] === Q.q.answer) b.classList.add('ok');
          else if (b.dataset.v === Q.user) b.classList.add('bad');
        });
      }
      if (Q.type === 'written') {
        ok =
          grade(Q.user, Q.q.answer) !== 'wrong' ||
          (Q.c.kind !== 'occ' &&
            s.cards.some(
              x =>
                x.id !== Q.c.id &&
                norm(sideText(x, Q.q.pSide)) === norm(Q.q.prompt) &&
                grade(Q.user, sideText(x, Q.q.aSide)) !== 'wrong'
            ));
        corr = nl(Q.q.answer);
        $('input', el).readOnly = true;
      }
      $$('.choice', el).forEach(b => {
        b.disabled = true;
        b.classList.remove('sel');
      });
      if (ok) right++;
      record(Q.c, ok);
      el.classList.add(ok ? 'ok' : 'bad');
      el.insertAdjacentHTML(
        'beforeend',
        `<div class="fbx ${ok ? 'ok' : 'bad'}">${ok ? '✓ Correct' : '✗ Correct answer: ' + corr}</div>`
      );
    });
    touch(s);
    const pct = Math.round((right / total) * 100);
    if (pct >= 80)
      if (pct === 100 && total >= 10) {
        DB.stats.perfect++;
        save();
      }
    $('#scoreBox').innerHTML =
      `<div class="card score"><div class="ring" style="--p:${pct}">${pct}%</div><div><h2 style="margin:0 0 4px">${pct >= 90 ? 'Outstanding' : pct >= 70 ? 'Nice work' : pct >= 50 ? 'Getting there' : 'Keep practising'}</h2><p style="margin:0 0 12px"><b style="color:var(--ok)">${right} correct</b> · <b style="color:var(--bad)">${total - right} incorrect</b></p><div class="row"><button class="btn primary" id="retake">New test, same settings</button><button class="btn" id="reset">Change settings</button><a class="btn" href="#/learn/${s.id}">Study with Learn</a></div></div></div>`;
    $('#submitT').remove();
    $('#retake').onclick = build;
    $('#reset').onclick = setup;
    scrollTo({ top: 0, behavior: 'smooth' });
  }
  setup();
}

/* ========== match ========== */
function viewMatch(s) {
  const cards = pool(s)
    .filter(c => c.kind !== 'occ')
    .filter(c => c.term.trim() && (c.def.trim() || c.img));
  if (cards.length < 2)
    return shell(
      s,
      'Match',
      {},
      `<div class="card empty"><h3>Match needs at least 2 cards with both a term and a definition</h3><a class="btn primary" href="#/edit/${s.id}">Edit set</a></div>`
    );
  const key = s.id + ':match';
  let timer = null;
  shell(s, 'Match', {}, `<div id="stage"></div>`);
  const stage = $('#stage');
  onCleanup(() => clearInterval(timer));
  const fmt = t => t.toFixed(1) + 's';
  function intro() {
    const best = DB.best[key];
    stage.innerHTML = `<div class="card qcard center">${heroIc('match')}<h2>Ready to play?</h2><p class="muted">Match every term with its definition as fast as you can.<br>Wrong matches add a 1-second penalty.</p>${best ? `<p>Your best: <b>${fmt(best)}</b></p>` : ''}<button class="btn primary big" id="start">Start game</button></div>`;
    $('#start').onclick = play;
    setKeys(e => {
      if (e.key === 'Enter') {
        e.preventDefault();
        play();
      }
    });
  }
  function play() {
    setKeys(null);
    const pickC = sample(cards, 6);
    const tiles = shuffle(
      pickC.flatMap(c => [
        { id: c.id, txt: c.term, side: 't' },
        { id: c.id, txt: c.def, side: 'd', img: c.img },
      ])
    );
    let sel = null,
      left = pickC.length,
      pen = 0;
    const t0 = performance.now();
    stage.innerHTML = `<div class="match-hud"><span class="timer" id="tm">0.0s</span><span class="muted" id="pen"></span><button class="btn sm" id="quit">Restart</button></div><div class="match-grid">${tiles.map((t, k) => `<button class="tile" data-k="${k}"><span>${nl(t.txt)}</span>${t.img ? `<img src="${esc(t.img)}" alt="">` : ''}</button>`).join('')}</div>`;
    const now = () => (performance.now() - t0) / 1000 + pen;
    timer = setInterval(() => {
      $('#tm').textContent = fmt(now());
    }, 100);
    $('#quit').onclick = () => {
      clearInterval(timer);
      play();
    };
    $('.match-grid', stage).onclick = e => {
      const b = e.target.closest('.tile');
      if (!b || b.classList.contains('gone')) return;
      const t = tiles[+b.dataset.k];
      if (!sel) {
        sel = { b, t };
        b.classList.add('sel');
        return;
      }
      if (sel.b === b) {
        b.classList.remove('sel');
        sel = null;
        return;
      }
      if (sel.t.id === t.id && sel.t.side !== t.side) {
        sel.b.classList.add('gone');
        b.classList.add('gone');
        sel.b.classList.remove('sel');
        sel = null;
        if (--left === 0) end(now());
      } else {
        const a = sel.b;
        a.classList.remove('sel');
        a.classList.add('wrong');
        b.classList.add('wrong');
        pen += 1;
        $('#pen').textContent = `+${pen}s penalty`;
        setTimeout(() => {
          a.classList.remove('wrong');
          b.classList.remove('wrong');
        }, 450);
        sel = null;
      }
    };
  }
  function end(t) {
    clearInterval(timer);
    touch(s);
    const best = DB.best[key],
      rec = !best || t < best;
    if (rec) {
      DB.best[key] = t;
      save();
    }
    stage.innerHTML = `<div class="card qcard center">${heroIc(rec ? 'trophy' : 'clock', rec)}<h2>${rec ? 'New personal record!' : 'Nice job!'}</h2><p style="font-size:34px;font-weight:800;margin:6px 0">${fmt(t)}</p><p class="muted">${rec && best ? `Previous best: ${fmt(best)}` : best ? `Your best: ${fmt(best)}` : ''}</p><button class="btn primary big" id="again">Play again <kbd>Enter</kbd></button></div>`;
    $('#again').onclick = play;
    setKeys(e => {
      if (e.key === 'Enter') {
        e.preventDefault();
        play();
      }
    });
  }
  intro();
}

/* ========== gravity ========== */
function viewGravity(s) {
  const cards = pool(s)
    .filter(c => !c.kind)
    .filter(c => c.term.trim() && c.def.trim());
  if (!cards.length) return shell(s, 'Gravity', {}, emptyStudy(s));
  const key = s.id + ':gravity';
  let raf = 0;
  shell(s, 'Gravity', {}, `<div id="stage"></div>`);
  const stage = $('#stage');
  onCleanup(() => cancelAnimationFrame(raf));
  function intro() {
    const best = DB.best[key];
    stage.innerHTML = `<div class="card qcard center">${heroIc('comet')}<h2>Gravity</h2><p class="muted">Asteroids show a ${sideName(s.opts.answer === 'def' ? 'term' : 'def').toLowerCase()}. Type the answer before they hit the ground.<br>Miss one and you lose a life — then retype the right answer to keep going.</p>${best ? `<p>High score: <b>${best}</b></p>` : ''}
      <div class="row" style="justify-content:center">${['easy', 'medium', 'hard'].map(d => `<button class="btn ${d === 'medium' ? 'primary' : ''} big" data-d="${d}">${d[0].toUpperCase() + d.slice(1)}</button>`).join('')}</div></div>`;
    $$('[data-d]', stage).forEach(b => (b.onclick = () => play(b.dataset.d)));
  }
  function play(diff) {
    let lives = 3,
      score = 0,
      level = 1,
      hits = 0,
      speed = { easy: 20, medium: 32, hard: 48 }[diff] * (window.QC_TEST_SPEED || 1),
      queue = shuffle(cards),
      cur = null,
      q = null,
      y = 0,
      last = 0,
      st = 'fall';
    stage.innerHTML = `<div class="grav" id="gf"><div class="ghud"><span id="gl"></span><span id="glv"></span><span id="gs"></span></div><div class="ast" id="ast"></div><div class="ground"></div></div><form class="row wform" id="gform" style="margin-top:12px"><input class="wa" id="gin" autocomplete="off" spellcheck="false" placeholder="Type the answer and press Enter"><button class="btn primary">Enter</button></form>`;
    const gf = $('#gf'),
      ast = $('#ast'),
      gin = $('#gin');
    const hud = () => {
      $('#gl').textContent = '♥'.repeat(lives) + '♡'.repeat(3 - lives);
      $('#glv').textContent = 'Level ' + level;
      $('#gs').textContent = 'Score ' + score;
    };
    function spawn() {
      $('.gmsg', gf)?.remove();
      if (!queue.length) queue = shuffle(cards);
      cur = queue.shift();
      q = qa(s, cur);
      ast.className = 'ast';
      ast.style.display = '';
      ast.innerHTML = nl(q.prompt);
      ast.style.left = 4 + Math.random() * 48 + '%';
      y = -ast.offsetHeight;
      ast.style.top = y + 'px';
      st = 'fall';
      last = performance.now();
      gin.value = '';
      gin.focus();
      hud();
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(loop);
    }
    function loop(t) {
      if (st !== 'fall') return;
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      y += speed * dt;
      ast.style.top = y + 'px';
      if (y + ast.offsetHeight >= gf.clientHeight - 26) return miss();
      raf = requestAnimationFrame(loop);
    }
    function miss() {
      st = 'miss';
      lives--;
      record(cur, false);
      touch(s);
      ast.style.display = 'none';
      queue.splice(Math.min(2, queue.length), 0, cur);
      hud();
      if (lives <= 0) return over();
      gf.insertAdjacentHTML(
        'beforeend',
        `<div class="gmsg"><div>It hit the ground! The answer was:</div><div class="okc">${nl(q.answer)}</div><div class="sm">Type it below to continue</div></div>`
      );
      gin.value = '';
      gin.focus();
    }
    $('#gform').onsubmit = e => {
      e.preventDefault();
      const v = gin.value;
      if (!v.trim()) return;
      if (st === 'fall') {
        if (grade(v, q.answer) !== 'wrong') {
          st = 'hit';
          cancelAnimationFrame(raf);
          record(cur, true);
          touch(s);
          hits++;
          score += 10 * level + Math.max(0, Math.round((gf.clientHeight - y) / 20));
          if (hits % 5 === 0) {
            level++;
            speed *= 1.18;
          }
          ast.classList.add('boom');
          hud();
          setTimeout(() => {
            if (st === 'hit') spawn();
          }, 380);
        } else {
          gin.classList.remove('shake');
          void gin.offsetWidth;
          gin.classList.add('shake');
          gin.select();
        }
      } else if (st === 'miss') {
        if (norm(v) === norm(q.answer)) spawn();
        else {
          gin.classList.remove('shake');
          void gin.offsetWidth;
          gin.classList.add('shake');
          gin.select();
        }
      }
    };
    function over() {
      cancelAnimationFrame(raf);
      const best = DB.best[key] || 0,
        rec = score > best;
      if (rec) {
        DB.best[key] = score;
        save();
      }
      gf.insertAdjacentHTML(
        'beforeend',
        `<div class="gmsg">${heroIc(rec ? 'trophy' : 'comet', rec)}<h2 style="margin:4px 0">Game over</h2><div>The last answer was:</div><div class="okc">${nl(q.answer)}</div><div>Score <b>${score}</b> · Level ${level}${rec ? ' · <b>New high score!</b>' : ` · Best ${best}`}</div><div class="row" style="margin-top:16px;justify-content:center"><button class="btn primary" id="gAgain">Play again</button><button class="btn" id="gMenu">Change difficulty</button></div></div>`
      );
      $('#gform').remove();
      $('#gAgain').onclick = () => play(diff);
      $('#gMenu').onclick = intro;
    }
    hud();
    spawn();
  }
  intro();
}
