'use strict';
/* ========== study shell ========== */
function shell(s, title, fields, body) {
  app.innerHTML = `<div class="shbar noprint"><a class="ico" href="#/set/${s.id}" title="Back to ${esc(s.title)}" aria-label="Back to ${esc(s.title)}"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg></a><div class="shtitle"><strong>${title}</strong><span>${esc(s.title)}</span></div><button class="ico" id="optBtn" title="Options" aria-label="Options">${icon('more', 22)}</button></div>${body}`;
  $('#optBtn').onclick = () => {
    const nStar = s.cards.filter(c => c.starred).length;
    modal(`<h3>${title} options</h3>
      ${fields.front ? `<label class="opt"><span>Front of card</span><select id="oF"><option value="term">Term</option><option value="def">Definition</option></select></label>` : ''}
      ${fields.front ? '' : `<label class="opt"><span>Answer with</span><select id="oA"><option value="term">Term</option><option value="def">Definition</option><option value="both">Both</option></select></label>`}
      ${fields.written ? `<label class="opt"><span>Include written questions</span><input type="checkbox" id="oW"></label>` : ''}
      <label class="opt"><span>Study starred terms only <span class="muted sm">(${nStar} starred)</span></span><input type="checkbox" id="oS" ${nStar ? '' : 'disabled'}></label>
      ${featureOn('studySounds') ? '<button class="btn" id="oSnd" style="margin-top:12px">Study sounds…</button>' : ''}
      <div class="row end" style="margin-top:16px"><button class="btn" id="mC">Cancel</button><button class="btn primary" id="mO">Apply & restart</button></div>`);
    const o = s.opts;
    if ($('#oF')) $('#oF').value = o.front;
    if ($('#oA')) $('#oA').value = o.answer;
    if ($('#oW')) $('#oW').checked = o.written;
    $('#oS').checked = o.starred && nStar > 0;
    $('#mC').onclick = () => closeModal();
    if ($('#oSnd'))
      $('#oSnd').onclick = () => {
        closeModal(true);
        ambPanel(); // the headphones button is hidden while studying on a phone
      };
    $('#mO').onclick = () => {
      if ($('#oF')) o.front = $('#oF').value;
      if ($('#oA')) o.answer = $('#oA').value;
      if ($('#oW')) o.written = $('#oW').checked;
      o.starred = $('#oS').checked;
      save();
      closeModal(true);
      route();
    };
  };
}
const emptyStudy = s =>
  `<div class="card empty">${heroIc('cards')}<h3>Not enough cards to study</h3><p class="muted">Add some terms to this set first.</p><a class="btn primary" href="#/edit/${s.id}">Edit set</a></div>`;

/* ========== flashcards / review ========== */
function viewFlash(s, review) {
  // Training (rated) flashcards start with the cards you haven't studied yet, in set order
  const base = isTraining(s)
    ? s.cards
    : review
      ? dueCards(s)
      : s.opts.track
        ? (p => [...p.filter(c => status(c) === 'new'), ...p.filter(c => status(c) !== 'new')])(pool(s))
        : pool(s);
  if (!base.length) {
    if (review) {
      const seen = s.cards.filter(c => c.right + c.wrong > 0);
      const next = seen.length ? Math.min(...seen.map(c => c.due)) : 0;
      shell(
        s,
        'Review',
        { front: true },
        `<div class="card empty">${heroIc('check', 1)}<h3>Nothing due right now</h3><p class="muted">${seen.length ? `Next review: <b>${new Date(next).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</b>. Cards come back after 1, 3, 7, 16 and 35 days as you keep getting them right.` : 'Review shows cards you’ve already studied when they’re due again. Start with Learn or Flashcards.'}</p><div class="row" style="justify-content:center"><a class="btn primary" href="#/learn/${s.id}">Learn</a><a class="btn" href="#/flash/${s.id}">Flashcards</a></div></div>`
      );
    } else shell(s, 'Flashcards', { front: true }, emptyStudy(s));
    return;
  }
  const track = review || s.opts.track;
  let rated = { 1: 0, 2: 0, 3: 0, 4: 0 };
  const vre = visionRe(s);
  let deck = [...base],
    i = 0,
    flipped = false,
    shuf = false,
    known = 0,
    still = [],
    auto = null,
    dir = '';
  /* Resume Flashcards at the card you left (per set, same order, shuffled or not). Review always starts fresh. */
  const posKey = review || s.opts.track ? '' : s.id,
    FP = DB.flashPos || (DB.flashPos = {});
  if (posKey && FP[posKey]) {
    const p = FP[posKey],
      byId = new Map(base.map(c => [c.id, c]));
    if (p.ids && p.ids.length === base.length && p.ids.every(id => byId.has(id))) {
      deck = p.ids.map(id => byId.get(id));
      shuf = !!p.shuf;
      i = Math.min(p.i | 0, deck.length - 1);
    } else {
      const k = base.findIndex(c => c.id === p.cur);
      if (k > 0) i = k;
    }
    if (i > 0) setTimeout(() => toast(`Picked up at card ${i + 1} of ${deck.length}`), 300);
  }
  const keepPos = () => {
    if (!posKey) return;
    if (i <= 0 || i >= deck.length) {
      if (FP[posKey]) {
        delete FP[posKey];
        save();
      }
      return;
    }
    FP[posKey] = { i, cur: deck[i].id, ids: deck.map(c => c.id), shuf, at: Date.now() };
    save();
  };
  const front = s.opts.front === 'def' ? 'def' : 'term',
    back = front === 'term' ? 'def' : 'term';
  shell(
    s,
    s.id === 'train'
      ? 'Start training'
      : isTraining(s)
        ? s.title
        : review
          ? 'Review · spaced repetition'
          : track
            ? 'Training'
            : 'Flashcards',
    { front: true },
    `
    <div class="flash-wrap" id="fwrap"></div>
    <div class="row between noprint" id="fctl"></div>
    <div class="prog"><i id="fprog"></i></div>
    <div class="qtools noprint">
      ${review ? '' : `<button class="ico ${track ? 'on' : ''}" id="tTrack" title="Training mode: rate each card to schedule reviews" aria-label="Training mode" aria-pressed="${track}">${icon('target', 20)}</button>`}
      <button class="ico" id="tShuf" title="Shuffle" aria-label="Shuffle">${icon('shuffle', 20)}</button>
      <button class="ico" id="tAuto" title="Autoplay" aria-label="Autoplay">${icon('play', 20)}</button>
    </div>
    <p class="muted sm center noprint fhint" ${(DB.settings.hintN || 0) >= 3 ? 'hidden' : ''}>${matchMedia('(pointer:coarse)').matches ? (track ? 'Tap to reveal. Swipe right if you knew it, left if you didn’t.' : 'Tap to flip. Swipe to move between cards.') : (track ? 'Space = reveal · 1 Didn’t know · 2 Hard · 3 Knew it · 4 Easy · or drag the card' : 'Space = flip · ← → = previous / next') + ' · S = star'}</p>`
  );
  const fwrap = $('#fwrap'),
    ctl = $('#fctl');
  DB.settings.hintN = (DB.settings.hintN || 0) + 1;
  const face = (c, side, isFront) => {
    if (c.kind === 'cloze')
      return `<div class="label">${isFront ? 'Fill the blank' : 'Answer'}</div><div class="tools">${starBtn(s, c)}</div><div class="ftxt cz ${sizeCls(c.raw)}">${clozeHtml(c.raw, c.n, !isFront)}</div>${!isFront && c.extra ? `<div class="czx">${nl(c.extra)}</div>` : ''}${c.img ? `<img src="${esc(c.img)}" alt="">` : ''}${!isFront && c.mid ? mediaImg(c.mid) : ''}`;
    if (c.kind === 'occ')
      return `<div class="label">${isFront ? 'What’s under the gold tape?' : c.def || 'Answer'}</div><div class="tools">${starBtn(s, c)}</div>${occHtml(c, !isFront, 'big')}`;
    const txt = sideText(c, side);
    const mimg = side === 'def' && c.mid ? mediaImg(c.mid) : '';
    return `<div class="label">${track && isFront ? V('Interrogation', 'Question') : c.kind === 'q' ? (isFront ? 'Question' : 'Answer') : sideName(side)}</div><div class="tools">${starBtn(s, c)}</div><div class="ftxt ${sizeCls(txt)}">${side === 'def' ? dvHtml(txt, vre, c.term) : nl(txt)}</div>${side === 'def' && c.img ? `<img src="${esc(c.img)}" alt="">` : ''}${mimg}`;
  };
  function render() {
    keepPos();
    if (i >= deck.length) return done();
    const c = deck[i];
    flipped = false;
    // a card from a Typed (exact) set is answered by typing it, then scheduled like any other card
    const cs = s.virtual ? setOfCard(c) : s;
    if (track && typedSet(cs) && c.kind !== 'occ') {
      ctl.innerHTML = `<span></span><span class="muted">${i + 1} / ${deck.length}</span>`;
      $('#fprog').style.width = (i / deck.length) * 100 + '%';
      presentQ(
        fwrap,
        cs,
        c,
        qa(cs, c),
        'written',
        ok => {
          rated[ok ? 3 : 1]++;
          if (ok) known++;
          else still.push(c);
          i++;
          dir = 'next';
          bindKeys();
          render();
        },
        'Type it exactly'
      );
      return;
    }
    bindKeys();
    fwrap.innerHTML = `<div class="swipe" id="sw"><div class="flash ${dir ? 'in-' + dir : ''}" id="fc"><div class="face front ${track ? 'interro' : ''}">${face(c, c.kind === 'q' ? 'term' : front, 1)}</div><div class="face back">${face(c, c.kind === 'q' ? 'def' : back)}</div></div></div>`;
    $('#fc').onclick = e => {
      if (!e.target.closest('button')) flip();
    };
    bindSwipe(
      $('#sw'),
      track
        ? { right: () => mark(3), left: () => mark(1), lr: 'Knew it', ll: 'Didn’t know' }
        : {
            left: next,
            right: () => {
              if (i > 0) prev();
              else snapBack();
            },
            lr: '',
            ll: '',
          }
    );
    if (track) rateBar();
    else {
      ctl.innerHTML = `<button class="btn" id="bPrev" ${i ? '' : 'disabled'}>← Prev</button><span class="muted">${i + 1} / ${deck.length}</span><button class="btn" id="bNext">Next →</button>`;
      $('#bPrev').onclick = prev;
      $('#bNext').onclick = next;
    }
    $('#fprog').style.width = (i / deck.length) * 100 + '%';
  }
  function rateBar() {
    if (!flipped) {
      ctl.innerHTML = `<span></span><button class="btn primary big" id="bReveal">Show answer <kbd>Space</kbd></button><span class="muted">${i + 1} / ${deck.length}</span>`;
      $('#bReveal').onclick = flip;
      return;
    }
    const pv = fsrsPreview(deck[i]);
    ctl.innerHTML = `<div class="rates">${[
      [1, 'Didn’t know', 'badb'],
      [2, 'Hard', ''],
      [3, 'Knew it', 'okb'],
      [4, 'Easy', 'okb'],
    ]
      .map(
        ([k, l, cl]) =>
          `<button class="btn ${cl}" data-r="${k}"><span><kbd>${k}</kbd> ${l}</span><small class="rivl">${pv[k - 1] === 'now' ? 'again now' : 'next in ' + pv[k - 1]}</small></button>`
      )
      .join('')}</div>`;
    $$('[data-r]', ctl).forEach(b => (b.onclick = () => mark(+b.dataset.r)));
  }
  function flip() {
    const fc = $('#fc');
    if (!fc) return;
    flipped = !flipped;
    haptic('light');
    fc.classList.toggle('flipped', flipped);
    if (track) rateBar();
  }
  const next = () => {
    if (i < deck.length) {
      i++;
      dir = 'next';
      render();
    }
  };
  const prev = () => {
    if (i > 0) {
      i--;
      dir = 'prev';
      render();
    }
  };
  function mark(r) {
    if (i >= deck.length) return;
    if (r === true) r = 3;
    if (r === false) r = 1;
    const c = deck[i];
    if (r === 1) record(c, false, { grade: 1 });
    else if (r === 2) record(c, true, { grade: 2 });
    else if (r === 3) record(c, true, { grade: 3 });
    else record(c, true, { grade: 4 });
    rated[r]++;
    touch(s);
    if (r >= 3) known++;
    else still.push(c);
    i++;
    dir = 'next';
    setTimeout(render, 0);
  }
  function done() {
    stopAuto();
    $('#fprog').style.width = '100%';
    ctl.innerHTML = '';
    if (track) {
      fwrap.innerHTML = `<div class="card done-box">${heroIc(still.length ? 'flame' : 'check', !still.length)}<h2>${still.length ? V('Session logged', 'Keep it up!') : V('All evidence verified', 'You know them all!')}</h2>
        <p><b style="color:var(--bad)">${rated[1]} didn’t know</b> · <b>${rated[2]} hard</b> · <b style="color:var(--ok)">${rated[3]} knew it</b> · <b style="color:var(--ok)">${rated[4]} easy</b></p>
        <div class="row" style="justify-content:center">${still.length ? `<button class="btn primary" id="dAgain">Keep reviewing ${still.length} terms</button>` : ''}${isTraining(s) && newPool(s.fid).length ? `<a class="btn ${still.length ? '' : 'primary'}" href="${s.fid ? `#/train/${s.fid}:more` : '#/train/more'}" id="dMore">Learn ${Math.min(newPool(s.fid).length, newPerDay() || 20)} more new cards</a>` : ''}${s.virtual ? '' : `<button class="btn" id="dRestart">Restart</button><a class="btn" href="#/learn/${s.id}">Try Learn</a>`}</div></div>`;
      if (!still.length)
        if (still.length)
          $('#dAgain').onclick = () => {
            deck = shuf ? shuffle(still) : still;
            still = [];
            known = 0;
            rated = { 1: 0, 2: 0, 3: 0, 4: 0 };
            i = 0;
            render();
          };
    } else {
      fwrap.innerHTML = `<div class="card done-box">${heroIc('check', 1)}<h2>You reviewed all ${deck.length} cards</h2><div class="row" style="justify-content:center"><button class="btn primary" id="dRestart">Restart</button><a class="btn" href="#/learn/${s.id}">Try Learn</a><a class="btn" href="#/test/${s.id}">Take a test</a></div></div>`;
    }
    const rs = $('#dRestart');
    if (rs)
      rs.onclick = () => {
        deck = shuf ? shuffle(base) : [...base];
        still = [];
        known = 0;
        i = 0;
        render();
      };
  }
  const stopAuto = () => {
    clearInterval(auto);
    auto = null;
    const b = $('#tAuto');
    if (b) {
      b.classList.remove('on');
      b.innerHTML = icon('play', 20);
    }
  };
  $('#tShuf').onclick = e => {
    shuf = !shuf;
    e.currentTarget.classList.toggle('on', shuf);
    deck = shuf ? shuffle(base) : [...base];
    i = 0;
    still = [];
    known = 0;
    render();
    toast(shuf ? 'Shuffled' : 'Original order');
  };
  if (shuf) $('#tShuf').classList.add('on');
  $('#tAuto').onclick = e => {
    if (auto) return stopAuto();
    e.currentTarget.classList.add('on');
    e.currentTarget.innerHTML = icon('pause', 20);
    auto = setInterval(() => {
      if (i >= deck.length) return stopAuto();
      if (!flipped) flip();
      else if (track) mark(3);
      else next();
    }, 3200);
  };
  if (!review)
    $('#tTrack').onclick = () => {
      s.opts.track = !s.opts.track;
      save();
      route();
    };
  onCleanup(() => clearInterval(auto));
  function bindKeys() {
    setKeys(e => {
      if (isTyping(e) || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault();
        if (!(track && flipped)) flip();
      } else if (track && flipped && /^[1-4]$/.test(e.key)) {
        e.preventDefault();
        mark(+e.key);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        track ? (flipped ? mark(3) : flip()) : next();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        track ? flipped && mark(1) : prev();
      } else if (e.key.toLowerCase() === 's' && deck[i]) {
        $('#fc .face.front [data-star]')?.click();
      }
    });
  }
  render();
}

let snapBack = () => {};
/* haptics: native taptic engine in the iPhone app, vibration on Android, nothing elsewhere */
let hapT = 0;
function haptic(kind = 'light') {
  if (DB.settings.haptics === false) return;
  const now = Date.now();
  if (now - hapT < 70 && kind !== 'success' && kind !== 'error') return;
  hapT = now;
  try {
    if (window.QC_IOS && window.webkit?.messageHandlers?.qc)
      return window.webkit.messageHandlers.qc.postMessage({ type: 'haptic', style: kind });
    if (navigator.vibrate && matchMedia('(pointer:coarse)').matches)
      navigator.vibrate(
        { tick: 6, light: 10, medium: 18, success: [14], error: [22, 50, 22], celebrate: [16, 60, 16, 60, 28] }[kind] ||
          10
      );
  } catch (_) {}
}
function bindSwipe(el, { left, right, lr, ll }) {
  if (!el) return;
  el.insertAdjacentHTML(
    'beforeend',
    (lr ? `<span class="swl r">${lr}</span>` : '') + (ll ? `<span class="swl l">${ll}</span>` : '')
  );
  const L = $('.swl.l', el),
    Rr = $('.swl.r', el),
    TH = Math.min(110, innerWidth * 0.26);
  let x0 = null,
    y0 = 0,
    dx = 0,
    mode = null,
    armed = 0,
    quietUntil = 0;
  const set = x => {
    el.style.transform = x ? `translateX(${x}px) rotate(${x / 24}deg)` : '';
    if (Rr) Rr.style.opacity = Math.max(0, Math.min(1, x / TH));
    if (L) L.style.opacity = Math.max(0, Math.min(1, -x / TH));
  };
  snapBack = () => {
    el.classList.remove('drag');
    el.classList.add('back');
    el.style.opacity = '';
    set(0);
    setTimeout(() => el.classList.remove('back'), 320);
  };
  const start = (x, y) => {
    x0 = x;
    y0 = y;
    dx = 0;
    mode = null;
    armed = 0;
  };
  // returns true once the gesture is a horizontal swipe (so the page shouldn't scroll)
  const move = (x, y) => {
    if (x0 === null) return false;
    dx = x - x0;
    const dy = y - y0;
    if (!mode) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return false;
      mode = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
      if (mode === 'x') el.classList.add('drag');
    }
    if (mode !== 'x') return false;
    set(dx);
    const a = dx > TH ? 1 : dx < -TH ? -1 : 0;
    if (a !== armed) {
      armed = a;
      if (a) haptic('tick');
    }
    return true;
  };
  const end = () => {
    if (x0 === null) return;
    x0 = null;
    if (mode !== 'x') return;
    quietUntil = Date.now() + 400;
    el.classList.remove('drag');
    const go = dx > TH ? right : dx < -TH ? left : null;
    if (go) {
      el.classList.add('fly');
      set(dx > 0 ? innerWidth * 1.2 : -innerWidth * 1.2);
      el.style.opacity = '0';
      setTimeout(go, 170);
    } else snapBack();
  };
  // touch (phones): claim horizontal drags so the browser doesn't turn them into scrolling
  el.addEventListener(
    'touchstart',
    e => {
      if (e.touches.length !== 1 || e.target.closest('button')) {
        x0 = null;
        return;
      }
      start(e.touches[0].clientX, e.touches[0].clientY);
    },
    { passive: true }
  );
  el.addEventListener(
    'touchmove',
    e => {
      if (e.touches.length !== 1) return;
      if (move(e.touches[0].clientX, e.touches[0].clientY) && e.cancelable) e.preventDefault();
    },
    { passive: false }
  );
  el.addEventListener('touchend', end);
  el.addEventListener('touchcancel', () => {
    if (mode === 'x') {
      x0 = null;
      snapBack();
    } else x0 = null;
  });
  // mouse / trackpad (computers)
  el.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'mouse' || e.button > 0 || e.target.closest('button')) return;
    start(e.clientX, e.clientY);
  });
  el.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    const was = mode;
    if (move(e.clientX, e.clientY) && was !== 'x')
      try {
        el.setPointerCapture(e.pointerId);
      } catch (_) {}
  });
  el.addEventListener('pointerup', e => {
    if (e.pointerType === 'mouse') end();
  });
  // a drag is not a tap: don't flip the card afterwards
  el.addEventListener(
    'click',
    e => {
      if (Date.now() < quietUntil) {
        e.stopPropagation();
        e.preventDefault();
      }
    },
    true
  );
}
