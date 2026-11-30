'use strict';
/* ========== shared question renderer ========== */
/* ========== AI feedback on typed answers ==========
   The app calls the Supabase Edge Function "grade" (supabase/functions/grade), which holds the Claude key on the server.
   Only used when you're signed in, the answer is an explanation (not a single word), and the normal check says it's wrong. */
const AI = { state: 'unknown' }; // unknown | ready | missing (function not set up yet)
const aiOn = () => featureOn('ai') && DB.settings.ai !== false && !!sb && !!user && AI.state !== 'missing';
const aiWants = (c, q) =>
  !c.kind && !!q.prompt && (q.aSide === 'def' || String(q.answer).trim().split(/\s+/).length >= 4);
async function aiCall(body, ms = 15000) {
  const t = new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms));
  const { data, error } = await Promise.race([sb.functions.invoke('grade', { body }), t]);
  if (error) {
    let code = '',
      status = error.context && error.context.status;
    try {
      code = (await error.context.json()).error || '';
    } catch (e) {}
    if (status === 404 || code === 'not_configured' || code === 'not_allowed') AI.state = 'missing';
    logError(
      'ai',
      `grade function: ${code || error.message || 'error'}${status ? ' (HTTP ' + status + ')' : ''}`,
      body && body.mode
    );
    throw new Error(code || error.message || 'error');
  }
  return data;
}
async function aiGrade(s, c, q, given) {
  const others = s.cards
    .filter(x => x.id !== c.id && !x.kind && x.term.trim())
    .slice(0, 40)
    .map(x => [x.term, x.def]);
  const r = await aiCall({
    set: s.title,
    shownSide: q.pSide === 'def' ? 'definition' : 'term',
    prompt: q.prompt,
    reference: q.answer,
    given,
    others,
    strictness: DB.settings.aiStrict || 'normal',
  });
  if (!r || !['correct', 'partial', 'wrong'].includes(r.verdict)) throw new Error('bad reply');
  AI.state = 'ready';
  return r;
}
// "Explain more": analogy, example, why it matters and a memory hook. Saved on the card so it's free the next time.
async function aiExplain(s, c, given, verdict, mix) {
  const h = hashStr('v2\u0001' + c.term + '\u0001' + c.def); // v2: better memory tricks, so older saved explanations are refreshed
  if (c.ax && c.ax.h === h && !given) return c.ax;
  const r = await aiCall(
    {
      mode: 'explain',
      set: s.title,
      term: c.term,
      definition: c.def,
      given: given || '',
      verdict: verdict || '',
      mix: mix ? [mix.term, mix.def] : null,
    },
    20000
  );
  if (!r || !r.simple) throw new Error('bad reply');
  AI.state = 'ready';
  c.ax = { h, simple: r.simple, analogy: r.analogy, example: r.example, why: r.why, hook: r.hook };
  save();
  return { ...c.ax, mistake: r.mistake || '' };
}
function explainHtml(x) {
  const row = (t, v) => (v ? `<p><b>${t}</b>${esc(v)}</p>` : '');
  return `<div class="aix">${row('Your mix-up', x.mistake)}${row('In simple words', x.simple)}${row('Think of it like', x.analogy)}${row('Example', x.example)}${row('Why it matters', x.why)}${x.hook ? `<p class="hook"><b>Remember it</b>${esc(x.hook)}</p>` : ''}</div>`;
}
// wire an "Explain more" button inside a feedback box
function wireExplain(box, s, c, given, verdict, mix) {
  const b = $('.xpl', box);
  if (!b) return;
  b.onclick = async () => {
    b.disabled = true;
    b.innerHTML = '<span class="spin"></span> Explaining…';
    try {
      const x = await aiExplain(s, c, given, verdict, mix);
      if (mix) x.mistake = '';
      /* the mix-up banner above already says it */ const row = b.closest('.aitools');
      if (row) {
        row.insertAdjacentHTML('afterend', explainHtml(x));
        b.remove();
      } else b.outerHTML = explainHtml(x);
    } catch (e) {
      b.disabled = false;
      b.textContent = 'Explain more';
      toast('Couldn’t get an explanation right now');
    }
  };
}
const canExplain = c => aiOn() && !c.kind && !!c.term.trim() && !!c.def.trim();
function presentQ(stage, s, c, q, type, next, label = '', onAnswer) {
  let st = 'ask',
    finalOk = false,
    undo = null,
    opts = null,
    busy = false;
  const prevMiss = c.miss ? { ...c.miss } : null;
  if (type === 'mc') {
    opts = mcOptions(s, c, q);
    if (opts.length < 2) {
      type = 'written';
      opts = null;
    }
  }
  stage.innerHTML = `<div class="card qcard">
    <div class="row between"><span class="muted sm">${qHead(q) || (c.kind === 'q' ? 'Question' : sideName(q.pSide))}</span>${label ? `<span class="pill">${label}</span>` : ''}</div>
    ${q.occ ? '' : `<div class="qtxt ${sizeCls(q.prompt)}">${c.kind === 'cloze' ? clozeHtml(c.raw, c.n, false) : nl(q.prompt) || '<span class="muted">(image)</span>'}</div>`}${qVisual(q)}
    <div class="muted sm qhint">${type !== 'mc' && typedSet(s) ? 'Type the exact answer' : qHint(q, type === 'mc')}</div>
    ${
      type === 'mc'
        ? `<div class="choices">${opts.map((o, k) => `<button class="choice" data-k="${k}"><kbd>${k + 1}</kbd><span>${nl(o)}</span></button>`).join('')}</div>`
        : `<form class="row wform"><input class="wa" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Type the answer"><button class="btn primary">Answer</button></form>`
    }
    <div class="row end" style="margin-top:10px"><button class="btn ghost sm dk">Don’t know?</button></div>
    <div class="fb"></div></div>`;
  const fb = $('.fb', stage),
    inp = $('.wa', stage);
  if (inp) inp.focus();
  const go = () => {
    if (st === 'gone') return;
    st = 'gone';
    clearTimeout(qTimer);
    next(finalOk);
  };
  function answer(ok, { close = false, given = '', ai = null } = {}) {
    if (st !== 'ask') return;
    st = 'fb';
    finalOk = ok;
    undo = recordUndoable(c, ok, (close || type === 'mc') && ok ? { grade: 2 } : {}); // picking from a list is recognition, not recall: a correct choice counts as Hardtouch(s);if(onAnswer)onAnswer(ok);
    $('.dk', stage)?.remove();
    if (inp) inp.readOnly = true;
    if (opts)
      $$('.choice', stage).forEach(b => {
        if (opts[+b.dataset.k] === q.answer) b.classList.add('ok');
        b.disabled = true;
      });
    $('.qcard', stage).classList.add(ok ? 'pop' : 'miss');
    if (q.occ) {
      const o = $('.occ', stage);
      if (o) o.outerHTML = occHtml(c, true);
    }
    if (ai) return aiFeedback(ok, given, ai);
    if (ok && !close) {
      fb.innerHTML = `<div class="fbx ok">✓ ${pick(PRAISE)}</div>${savedAs(c)}`;
      qTimer = setTimeout(go, 950);
      return;
    }
    fb.innerHTML = `<div class="fbx ${ok ? 'ok' : 'bad'}">${ok ? '✓ Correct — just check your spelling' : given ? '✗ Not quite, you’re still learning!' : 'Let’s look at the answer'}</div>${savedAs(c)}
      ${given ? `<div class="ans"><small>You said</small><div class="${ok ? 'okc' : 'strike'}">${nl(given)}</div></div>` : ''}
      ${ok && given ? '' : `<div class="ans"><small>Correct answer</small><div class="okc">${nl(q.answer)}</div></div>`}
      ${ok && given ? `<div class="ans"><small>Correct answer</small><div class="okc">${nl(q.answer)}</div></div>` : ''}
      ${!ok && prevMiss ? lastMissHtml(prevMiss) : ''}
      ${!ok && canExplain(c) ? '<button class="btn ghost sm xpl">' + icon('spark', 15) + ' Explain more</button>' : ''}
      <div class="row end" style="margin-top:14px">${!ok && given ? '<button class="btn ghost sm ovr">Override: I was correct</button>' : ''}<button class="btn primary cont">Continue <kbd>Enter</kbd></button></div>`;
    $('.cont', fb).onclick = go;
    wireExplain(fb, s, c, '', '');
    const ov = $('.ovr', fb);
    if (ov)
      ov.onclick = () => {
        undo();
        record(c, true);
        finalOk = true;
        go();
      };
  }
  function aiFeedback(ok, given, ai) {
    const V = { correct: ['ok', '✓ Correct'], partial: ['part', '◐ Partly right'], wrong: ['bad', '✗ Not quite'] }[
      ai.verdict
    ];
    const mixCard = ai.confused_with ? s.cards.find(x => x.id !== c.id && x.term === ai.confused_with) : null;
    // mistake memory and mix-up tracking
    if (ai.verdict === 'correct') {
      if (c.miss) delete c.miss;
    } else c.miss = { g: String(given).slice(0, 200), w: String(ai.missing || '').slice(0, 240), t: Date.now() };
    if (mixCard) {
      c.mix = c.mix || {};
      c.mix[mixCard.id] = (c.mix[mixCard.id] || 0) + 1;
    }
    save();
    fb.innerHTML = `<div class="fbx ${V[0]}">${V[1]} <span class="aiscore">${ai.score}/10</span></div>
      ${savedAs(c)}
      ${prevMiss ? (ai.verdict === 'correct' ? `<p class="lastmiss fixed">✓ You fixed last time’s mistake.</p>` : lastMissHtml(prevMiss)) : ''}
      ${mixCard ? `<div class="mixup"><b>Mix-up:</b> you described <b>${esc(mixCard.term)}</b>, another card in this set.<div class="muted sm">${esc(mixCard.term)}: ${nl(mixCard.def)}</div></div>` : ''}
      <div class="aifb">${ai.right ? `<p><b>What you got right</b>${esc(ai.right)}</p>` : ''}${ai.missing ? `<p><b>${ai.verdict === 'wrong' ? 'What went wrong' : 'What’s missing'}</b>${esc(ai.missing)}</p>` : ''}</div>
      <div class="reveal"><div class="ans"><small>The card says</small><div class="okc">${nl(q.answer)}</div></div></div>
      <div class="retryhost"></div>
      <div class="row aitools">${ai.verdict !== 'correct' ? '<button class="btn sm tryb">↻ Try again</button>' : ''}${canExplain(c) ? '<button class="btn ghost sm xpl">' + icon('spark', 15) + ' Explain more</button>' : ''}</div>
      <p class="muted sm aiwho">${icon('spark', 14)} Checked by AI. It can be wrong, so trust the card if they disagree.</p>
      <div class="row end" style="margin-top:10px">${ai.verdict !== 'correct' ? `<button class="btn ghost sm ovr">${ai.verdict === 'partial' ? 'Count it as fully right' : 'I disagree: I was right'}</button>` : ''}<button class="btn primary cont">Continue <kbd>Enter</kbd></button></div>`;
    $('.cont', fb).onclick = go;
    wireExplain(fb, s, c, given, ai.verdict, mixCard);
    const ov = $('.ovr', fb);
    if (ov)
      ov.onclick = () => {
        undo();
        record(c, true);
        finalOk = true;
        if (c.miss) delete c.miss;
        save();
        go();
      };
    const tb = $('.tryb', fb);
    if (tb) tb.onclick = () => tryAgain(tb);
  }
  // one more go from memory: the answers are hidden while you rewrite it, and it doesn't change the schedule
  function tryAgain(tb) {
    tb.remove();
    const rv = $('.reveal', fb);
    rv.hidden = true;
    const host = $('.retryhost', fb);
    host.innerHTML = `<form class="row wform retry"><input class="wa2" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Write it again from memory"><button class="btn primary">Check</button></form><p class="muted sm" style="margin:6px 2px 0">The answer is hidden while you try. This is practice only, so it won’t change the schedule.</p>`;
    const i2 = $('.wa2', host);
    i2.focus();
    $('.retry', host).onsubmit = async e => {
      e.preventDefault();
      const v = i2.value;
      if (!v.trim()) return;
      i2.readOnly = true;
      const b = $('.retry button', host);
      b.disabled = true;
      let r = null;
      const g = grade(v, q.answer);
      if (g !== 'wrong') r = { verdict: 'correct', score: 10, right: 'That matches the card.', missing: '' };
      else {
        host.insertAdjacentHTML('beforeend', '<div class="fbx aiwait"><span class="spin"></span> Checking…</div>');
        try {
          r = await aiGrade(s, c, q, v);
        } catch (err) {
          r = null;
        }
        $('.aiwait', host)?.remove();
      }
      rv.hidden = false;
      if (!r) {
        host.insertAdjacentHTML(
          'beforeend',
          '<p class="muted sm">Couldn’t check that one. Compare it with the answer below.</p>'
        );
        return;
      }
      const V2 = {
        correct: ['ok', '✓ Got it now'],
        partial: ['part', '◐ Closer'],
        wrong: ['bad', '✗ Still not quite'],
      }[r.verdict];
      if (r.verdict === 'correct' && c.miss) {
        delete c.miss;
        save();
      }
      host.insertAdjacentHTML(
        'beforeend',
        `<div class="fbx ${V2[0]} sm2">${V2[1]} <span class="aiscore">${r.score}/10</span></div>${r.verdict !== 'correct' && r.missing ? `<p class="sm" style="margin:6px 2px 0">${esc(r.missing)}</p>` : ''}`
      );
      $('.cont', fb).focus();
    };
  }
  if (opts)
    $$('.choice', stage).forEach(
      b =>
        (b.onclick = () => {
          if (st !== 'ask') return;
          const ok = opts[+b.dataset.k] === q.answer;
          if (!ok) b.classList.add('bad');
          answer(ok);
        })
    );
  else
    $('.wform', stage).onsubmit = async e => {
      e.preventDefault();
      if (st !== 'ask' || busy) return;
      const v = inp.value;
      if (!v.trim()) return;
      const exact = typedSet(s);
      let g = exact ? exactGrade(v, q.answer) : grade(v, q.answer);
      // another card with the very same question has this answer: that's right too
      if (
        g === 'wrong' &&
        q.pSide &&
        c.kind !== 'occ' &&
        s.cards.some(
          x =>
            x.id !== c.id && norm(sideText(x, q.pSide)) === norm(q.prompt) && grade(v, sideText(x, q.aSide)) !== 'wrong'
        )
      )
        g = 'correct';
      if (g === 'wrong' && !exact && aiOn() && aiWants(c, q)) {
        busy = true;
        inp.readOnly = true;
        const btn = $('.wform button', stage);
        btn.disabled = true;
        fb.innerHTML = `<div class="fbx aiwait" role="status"><span class="spin"></span> Checking your answer…</div>`;
        try {
          const r = await aiGrade(s, c, q, v);
          if (st !== 'ask') return;
          fb.innerHTML = '';
          busy = false;
          return answer(r.verdict !== 'wrong', { close: r.verdict === 'partial', given: v, ai: r });
        } catch (err) {
          console.warn('AI grading unavailable:', err.message);
          if (st !== 'ask') return;
          fb.innerHTML = '';
          busy = false;
          inp.readOnly = false;
          btn.disabled = false;
          if (err.message !== 'not_configured' && AI.state !== 'missing')
            toast('AI check didn’t work this time, so the normal check was used');
        }
      }
      answer(g !== 'wrong', { close: g === 'close', given: v });
    };
  $('.dk', stage).onclick = () => {
    if (!busy) answer(false);
  };
  setKeys(e => {
    if (st === 'fb' && e.key === 'Enter') {
      if (isTyping(e)) return;
      e.preventDefault();
      go();
      return;
    }
    if (st === 'ask' && opts && /^[1-9]$/.test(e.key) && !isTyping(e)) {
      $$('.choice', stage)[+e.key - 1]?.click();
    }
  });
  return {
    timeout: () => answer(false),
    get state() {
      return st;
    },
  };
}
