'use strict';
/* ========== folder ========== */
function viewFolder(id) {
  return viewLibrary('', id);
}

/* ========== set page ========== */
let setSeg = 'learn';
/* spaced repetition, drawn: cards move right each time you remember them */
function memoryDiagram(s) {
  const B = [
    ['New', c => c.right + c.wrong === 0],
    ['Learning', c => c.right + c.wrong > 0 && c.box <= 2],
    ['Reviewing', c => c.box >= 3 && c.box <= 4],
    ['Long-term', c => c.box >= 5],
  ];
  const n = B.map(([, f]) => s.cards.filter(f).length),
    max = Math.max(1, ...n),
    T = s.cards.length;
  return `<div class="memd noprint" role="img" aria-label="${B.map(([l], i) => l + ' ' + n[i]).join(', ')}">${B.map(([l], i) => `${i ? '<span class="mar" aria-hidden="true"></span>' : ''}<div class="mcol m${i}"><div class="mbar"><i style="height:${n[i] ? Math.max(8, (n[i] / max) * 100) : 0}%"></i></div><b>${n[i]}</b><span>${l}</span></div>`).join('')}</div>
  <p class="memcap noprint">${n[3] === T ? 'Every card is in long-term memory.' : 'Cards move right each time you remember them, and come back for review just before you’d forget.'}</p>`;
}
function viewSet(s) {
  const p = progress(s),
    due = dueCards(s).length,
    f = DB.folders.find(f => f.id === s.folder);
  const MODES = {
    learn: [
      ['flash', 'cards', 'Flashcards', 'Flip through, or rate each card'],
      ['learn', 'target', 'Learn', 'Adaptive rounds until you know it'],
      ['review', 'clock', 'Review', due ? `${due} due now` : 'Spaced repetition'],
    ],
    practice: [
      ['write', 'pencil', 'Write', 'Type the answers'],
      ['test', 'test', 'Test', 'Practice exam with a score'],
      ['sim', 'bolt', 'Timed exam', 'Beat the clock, no hints'],
    ],
    games: [
      ['match', 'match', 'Match', 'Pair terms and definitions, timed'],
      ['gravity', 'comet', 'Gravity', 'Speed drill: type before it lands'],
    ],
  };
  for (const k in MODES) MODES[k] = MODES[k].filter(m => routeOn(m[0])); // study modes switched off in js/features.js
  if (!MODES[setSeg]?.length) setSeg = 'learn';
  const cl = isClosed(s),
    pct = s.cards.length ? Math.round((p.master / s.cards.length) * 100) : 0,
    unres = s.cards.filter(isUnresolved).length,
    SW = STAT_WORD(),
    started = p.new < s.cards.length;
  const contHref = due ? `#/review/${s.id}` : cl ? `#/test/${s.id}` : `#/learn/${s.id}`;
  const pl = examPlan(s);
  app.innerHTML = `<div class="wrap">
  <div class="settop noprint"><a class="btn ghost sm" href="${setBack(s).h}">‹ ${esc(setBack(s).l)}</a><button class="ico" id="moreBtn" title="More" aria-label="More actions">${icon('more', 24)}</button></div>
  <div class="sethead"><div class="setmeta">${f ? `<a href="#/folder/${f.id}">${esc(f.name)}</a> · ` : ''}${s.cards.length} term${s.cards.length === 1 ? '' : 's'}</div>
    <h1>${esc(s.title)}</h1>${s.desc ? `<p class="muted" style="margin:2px 0 0">${nl(s.desc)}</p>` : ''}
    </div>
  ${s.cards.length ? memoryDiagram(s) : ''}
  <a class="studybig noprint" href="${s.cards.length ? contHref : '#/edit/' + s.id}">${icon(s.cards.length ? 'play' : 'pencil', 20)} ${!s.cards.length ? 'Add terms' : due ? 'Review due cards' : cl ? 'Take a practice test' : started ? 'Continue studying' : 'Start studying'}</a>
  <div class="studysub noprint">${due ? `${due} card${due > 1 ? 's are' : ' is'} due now` : ''}</div>
  <div id="aiChk" class="noprint" data-set="${s.id}"></div>
  <div class="seg noprint" role="tablist">${[
    ['learn', 'Learn'],
    ['practice', 'Practice'],
    ['games', 'Drills'],
  ]
    .map(
      ([k, l]) =>
        `<button role="tab" data-seg="${k}" class="${setSeg === k ? 'on' : ''}${MODES[k].length ? '' : ' feature-off'}" aria-selected="${setSeg === k}">${l}</button>`
    )
    .join('')}</div>
  <div class="card mlist noprint" id="mlist"></div>
  ${pl ? `<div class="gsec noprint"><span class="glabel">Exam plan</span><div class="card group"><label class="opt"><span>${pl.days === 0 ? 'Exam today' : `${pl.days} day${pl.days > 1 ? 's' : ''} to go`}<span class="muted sm" style="display:block">${pl.left ? `Master ${pl.per} a day · ${pl.done} done today` : 'Everything is mastered'}</span></span><input type="date" id="examD" value="${s.exam || ''}" min="${ymd()}" style="width:auto"></label></div></div>` : ''}
  <div class="sec-h" style="margin-top:34px"><h2>Terms</h2><select id="filt" style="width:auto" class="noprint"><option value="all">All</option><option value="starred">Starred</option><option value="new">${SW.new[0].toUpperCase() + SW.new.slice(1)}</option><option value="learn">${SW.learn[0].toUpperCase() + SW.learn.slice(1)}</option><option value="master">${SW.master[0].toUpperCase() + SW.master.slice(1)}</option></select></div>
  <div class="card terms" id="terms" style="padding:0"></div>
  ${(() => {
    const cx = connections(s);
    return cx.length
      ? `<div class="sec-h" style="margin-top:34px"><h2>Related cards in other sets</h2></div><div class="card terms" style="padding:0">${cx.map(x => `<div class="t"><div class="tt">${nl(x.c.term)}</div><div>↔ <b>${nl(x.d.term)}</b> <span class="muted sm">${esc(String(x.d.def).slice(0, 90))}</span></div><a class="pill" href="#/set/${x.o.id}">${esc(x.o.title)}</a></div>`).join('')}</div>`
      : '';
  })()}
  </div>`;
  const renderModes = () => {
    $('#mlist').innerHTML = MODES[setSeg]
      .map(
        ([h, ic, n, d]) =>
          `<a class="mrow" href="#/${h}/${s.id}"><span class="mic">${icon(ic, 18)}</span><div class="lmain"><div class="lt">${n}</div><div class="lm">${d}</div></div>${chev}</a>`
      )
      .join('');
    $$('[data-seg]').forEach(b => {
      b.classList.toggle('on', b.dataset.seg === setSeg);
      b.setAttribute('aria-selected', b.dataset.seg === setSeg);
    });
  };
  $$('[data-seg]').forEach(
    b =>
      (b.onclick = () => {
        setSeg = b.dataset.seg;
        renderModes();
      })
  );
  renderModes();
  const tag = {
    new: '',
    learn: `<span class="st-tag st-learn">${SW.learn}</span>`,
    master: `<span class="st-tag st-master">${SW.master}</span>`,
  };
  const vre = visionRe(s);
  const renderTerms = () => {
    const fv = $('#filt').value;
    const cs = s.cards.filter(c => fv === 'all' || (fv === 'starred' ? c.starred : status(c) === fv));
    $('#terms').innerHTML = cs.length
      ? cs
          .map(
            c =>
              `<div class="t"><div class="tt">${c.kind === 'cloze' ? clozeHtml(c.raw, c.n, true) : c.kind === 'occ' ? occHtml(c, true, 'sm') : c.kind === 'q' ? `<b class="muted" title="Question card">Q · </b>${nl(c.term)}` : nl(c.term)}</div><div class="td">${c.kind === 'cloze' ? nl(c.extra || '') : c.kind === 'occ' ? esc(c.def || 'No label') : dvHtml(c.def, vre, c.term)}${c.mid && c.kind !== 'occ' ? mediaImg(c.mid, 'thumb') : ''}${c.img ? `<img class="thumb" src="${esc(c.img)}" alt="">` : ''}</div><div class="ttools noprint">${starBtn(s, c)}</div></div>`
          )
          .join('')
      : '<div class="empty muted">No terms match this filter.</div>';
  };
  $('#filt').onchange = renderTerms;
  renderTerms();
  aiChkRender(s);
  if (wrStale(s).length) aiCheckSet(s);
  if ($('#examD'))
    $('#examD').onchange = e => {
      s.exam = e.target.value || '';
      save();
      viewSet(s);
      toast(s.exam ? 'Exam date saved' : 'Exam date cleared');
    };
  const shareSet = async () => {
    const link = await shareLink(s);
    const hasUploads = s.cards.some(c => (c.img && c.img.startsWith('data:')) || c.kind === 'occ');
    modal(
      `<h3>Share “${esc(s.title)}”</h3><p class="muted sm">Anyone with this link can preview the set and save their own copy. The whole set lives inside the link, so no account or server is needed.${hasUploads ? ' Uploaded images and image-tape cards aren’t included (they’re too big for a link); image URLs are.' : ''}</p><input id="shL" readonly value="${esc(link)}"><p class="muted sm">${link.length.toLocaleString()} characters${link.length > 8000 ? ' — very long links may not work in some chat apps; use “Export” instead.' : ''}</p><div class="row end"><button class="btn" id="mC">Close</button><button class="btn primary" id="mO">Copy link</button></div>`
    );
    $('#shL').select();
    $('#mC').onclick = () => closeModal();
    $('#mO').onclick = () => {
      copyText(link, 'Link copied!');
      closeModal(true);
    };
  };
  $('#moreBtn').onclick = () => {
    const it = (m, ic, l, c = '', f = '') =>
      `<button class="btn ${c}" data-m="${m}"${f ? ` data-feature="${f}"` : ''}>${icon(ic, 18)} ${l}</button>`;
    modal(`<h3>${esc(s.title)}</h3><div class="menu-list">
      ${it('edit', 'pencil', 'Edit set')}${it('share', 'link', 'Share link', '', 'shareLinks')}
      ${it('copy', 'copy', 'Copy as text')}${it('csv', 'save', 'Download .csv (Excel / Sheets)')}${it('txt', 'save', 'Download .txt')}${it('json', 'save', 'Download backup (.json, keeps images)')}
      ${it('dup', 'cards', 'Duplicate set')}${it('folder', 'folder', 'Move to folder')}${it('print', 'print', 'Print')}
      ${it('exam', 'clock', s.exam ? 'Change exam date' : 'Set an exam date', '', 'examPlan')}${it('reset', 'reset', 'Reset progress')}${it('del', 'trash', 'Delete set', 'danger')}</div>`);
    $('.menu-list').onclick = async e => {
      const m = e.target.closest('[data-m]')?.dataset.m;
      if (!m) return;
      const text = s.cards
        .map(c => `${qTerm(c).replace(/[\t\n]+/g, ' ')}\t${c.def.replace(/[\t\n]+/g, ' ')}`)
        .join('\n');
      const q = v => '"' + String(v).replace(/"/g, '""') + '"';
      if (m === 'edit') {
        closeModal(true);
        location.hash = '#/edit/' + s.id;
      }
      if (m === 'share') {
        closeModal(true);
        shareSet();
      }
      if (m === 'exam') {
        closeModal(true);
        setTimeout(() => {
          modal(
            `<h3>Exam date</h3><p class="muted">QuizCraft splits the set into daily targets so you’re ready in time.</p><input type="date" id="exD" value="${s.exam || ''}" min="${ymd()}"><div class="row end" style="margin-top:16px">${s.exam ? '<button class="btn" id="exX">Remove</button>' : ''}<button class="btn primary" id="exS">Save</button></div>`
          );
          $('#exS').onclick = () => {
            s.exam = $('#exD').value || '';
            s.updated = Date.now();
            save();
            closeModal(true);
            viewSet(s);
          };
          if ($('#exX'))
            $('#exX').onclick = () => {
              s.exam = '';
              s.updated = Date.now();
              save();
              closeModal(true);
              viewSet(s);
            };
        }, 250);
      }
      if (m === 'reset') {
        closeModal(true);
        if (await confirmBox('Reset all progress for this set? Stars are kept.', 'Reset')) {
          s.cards.forEach(c => Object.assign(c, { box: 0, due: 0, right: 0, wrong: 0 }));
          save();
          viewSet(s);
        }
      }
      if (m === 'copy') {
        closeModal(true);
        copyText(text);
      }
      if (m === 'txt') {
        download(fileSafe(s.title) + '.txt', text);
        closeModal(true);
      }
      if (m === 'csv') {
        download(
          fileSafe(s.title) + '.csv',
          '﻿Term,Definition\n' + s.cards.map(c => q(c.term) + ',' + q(c.def)).join('\n'),
          'text/csv'
        );
        closeModal(true);
      }
      if (m === 'json') {
        download(
          fileSafe(s.title) + '.quizcraft.json',
          JSON.stringify({ studydeck: 1, sets: [s] }, null, 1),
          'application/json'
        );
        closeModal(true);
      }
      if (m === 'dup') {
        const d = fixSet(structuredClone(s));
        d.id = uid();
        d.title = s.title + ' (copy)';
        d.created = d.updated = Date.now();
        d.cards.forEach(c => (c.id = uid()));
        DB.sets.push(d);
        save();
        closeModal(true);
        location.hash = '#/set/' + d.id;
        toast('Set duplicated');
      }
      if (m === 'print') {
        closeModal(true);
        $('#filt').value = 'all';
        renderTerms();
        setTimeout(() => print(), 100);
      }
      if (m === 'folder') {
        modal(
          `<h3>Move to folder</h3><select id="mvF"><option value="">No folder</option>${DB.folders.map(f => `<option value="${f.id}" ${s.folder === f.id ? 'selected' : ''}>${esc(f.name)}</option>`).join('')}</select><div class="row end" style="margin-top:14px"><button class="btn" id="mC">Cancel</button><button class="btn primary" id="mO">Move</button></div>`
        );
        $('#mC').onclick = () => closeModal();
        $('#mO').onclick = () => {
          s.folder = $('#mvF').value;
          save();
          closeModal(true);
          viewSet(s);
        };
      }
      if (m === 'del') {
        if (await confirmBox(`Delete “${esc(s.title)}” and all its progress? This can’t be undone.`)) {
          DB.sets = DB.sets.filter(x => x.id !== s.id);
          saveNow();
          location.hash = '#/library';
          toast('Set deleted');
        }
      }
    };
  };
}

/* ========== editor ========== */
function viewEdit(s, preFolder) {
  const isNew = !s;
  const d = isNew
    ? newSet({ folder: DB.folders.some(f => f.id === preFolder) ? preFolder : '' })
    : fixSet(structuredClone(s));
  if (isNew) d.cards = [newCard(), newCard(), newCard()];
  // editor rows: plain cards, cloze sentences (one card per blank) and images with tapes (one card per tape)
  const items = [];
  {
    const seen = new Map();
    d.cards.forEach(c => {
      if (c.kind && c.note) {
        let it = seen.get(c.note);
        if (!it) {
          it =
            c.kind === 'cloze'
              ? { t: 'cloze', note: c.note, raw: c.raw || '', extra: c.extra || '', cards: [] }
              : { t: 'occ', note: c.note, mid: c.mid, masks: (c.masks || []).map(m => ({ ...m })), cards: [] };
          seen.set(c.note, it);
          items.push(it);
        }
        it.cards.push(c);
      } else items.push({ t: 'card', c });
    });
  }
  let dirty = false;
  app.innerHTML = `
  <div class="row between sticky-save"><h1 style="margin:0">${isNew ? 'Create a new study set' : 'Edit set'}</h1><div class="row"><a class="btn" href="${isNew ? '#/' : '#/set/' + s.id}">Cancel</a><button class="btn primary" id="saveBtn">${isNew ? 'Create' : 'Save'}</button></div></div>
  <div class="card col">
    <input id="eTitle" placeholder='Title, e.g. "Biology – Chapter 22"' value="${esc(d.title)}" style="font-size:18px;font-weight:600">
    <textarea id="eDesc" rows="2" placeholder="Add a description…">${esc(d.desc)}</textarea>
    <div class="row">
      <label class="col" style="gap:2px;flex:1;min-width:160px"><small class="muted">Folder</small><select id="eFolder"><option value="">No folder</option>${DB.folders.map(f => `<option value="${f.id}" ${d.folder === f.id ? 'selected' : ''}>${esc(f.name)}</option>`).join('')}</select></label>
      <label class="col" style="gap:2px;flex:1;min-width:160px"><small class="muted">Answer style (training and reviews)</small><select id="eStyle"><option value="flip">Flip: reveal and rate yourself</option><option value="typed" ${typedSet(d) ? 'selected' : ''}>Typed (exact): e.g. commands</option></select></label>
    </div>
  </div>
  <div class="row" style="margin:16px 0"><button class="btn" id="bulkBtn">⬇ Import (paste)</button><button class="btn" id="swapBtn">⇄ Swap terms & definitions</button><span class="muted sm hide-sm">Tab in the last box adds a card · Ctrl+S saves</span></div>
  <div id="rows" class="col"></div>
  <div class="addrow"><button class="btn add-row" id="addBtn">+ Add card</button><button class="btn add-row" id="addCz">+ Fill in the blank</button><button class="btn add-row" id="addOcc">+ Image with tapes</button></div>
  <div class="row end" style="margin-top:16px"><button class="btn primary big" id="saveBtn2">${isNew ? 'Create' : 'Save'}</button></div>`;
  const rows = $('#rows');
  const ctl = `<div class="row" style="gap:0"><button class="ico" data-act="up" title="Move up">↑</button><button class="ico" data-act="down" title="Move down">↓</button><button class="ico" data-act="del" title="Delete">${icon('trash', 18)}</button></div>`;
  const rowHtml = (it, i) => {
    if (it.t === 'cloze') {
      const n = clozeNums(it.raw).length;
      return `<div class="card erow czrow" data-i="${i}"><div class="row between"><div class="row" style="gap:8px"><b class="muted">${i + 1}</b><span class="kind">Fill in the blank</span></div>${ctl}</div>
      <textarea rows="2" data-f="raw" placeholder="Type a sentence, select the words to hide, then tap Hide words">${esc(it.raw)}</textarea>
      <div class="row between" style="margin:8px 0"><span class="czprev">${n ? `${n} blank${n > 1 ? 's' : ''} → ${n} card${n > 1 ? 's' : ''}` : 'Select words, then tap Hide words'}</span><button class="btn sm" data-act="blank">Hide words</button></div>
      <textarea rows="1" data-f="extra" placeholder="Extra note shown with the answer (optional)">${esc(it.extra)}</textarea></div>`;
    }
    if (it.t === 'occ') {
      const lab = it.masks.filter(m => (m.l || '').trim()).length;
      return `<div class="card erow" data-i="${i}"><div class="row between"><div class="row" style="gap:8px"><b class="muted">${i + 1}</b><span class="kind">Image with tapes</span></div>${ctl}</div>
      <div class="occrow"><div style="width:180px;flex:none">${occHtml({ mid: it.mid, masks: it.masks, mk: null }, false, 'sm')}</div><div><div>${it.masks.length} tape${it.masks.length === 1 ? '' : 's'} → ${it.masks.length} card${it.masks.length === 1 ? '' : 's'}</div><div class="muted sm">${lab ? `${lab} labelled` : 'No labels: these cards show in Flashcards and Review'}</div><button class="btn sm" data-act="occ" style="margin-top:8px">Edit tapes</button></div></div></div>`;
    }
    return rowCard(it.c, i);
  };
  const rowCard = (
    c,
    i
  ) => `<div class="card erow" data-i="${i}"><div class="row between ehead"><span class="row" style="gap:8px"><b class="muted">${i + 1}</b>${c.kind === 'q' ? '<span class="kind">Question</span>' : ''}</span><button class="ico emenu" data-act="menu" title="Card options" aria-label="Card ${i + 1} options">${icon('more', 22)}</button></div>
    <div class="egrid"><label><textarea rows="1" data-f="term" placeholder="${c.kind === 'q' ? 'Enter question' : 'Enter term'}">${esc(c.term)}</textarea><small>${c.kind === 'q' ? 'QUESTION' : 'TERM'}</small></label><label><textarea rows="1" data-f="def" placeholder="${c.kind === 'q' ? 'Enter answer' : 'Enter definition'}">${esc(c.def)}</textarea><small>${c.kind === 'q' ? 'ANSWER' : 'DEFINITION'}</small></label>${c.img ? `<div class="eimg"><img src="${esc(c.img)}" alt=""><button class="ico" data-act="rmimg" title="Remove image">✕</button></div>` : '<div></div>'}</div></div>`;
  function renderRows(focusI) {
    rows.innerHTML = items.map(rowHtml).join('');
    requestAnimationFrame(() => $$('textarea', rows).forEach(autoGrow));
    if (focusI != null) {
      const t = $(`.erow[data-i="${focusI}"] textarea`, rows);
      if (t) {
        t.focus();
        t.scrollIntoView({ block: 'center' });
      }
    }
  }
  renderRows();
  app.addEventListener(
    'input',
    () => {
      dirty = true;
    },
    { once: false }
  );
  rows.addEventListener('input', e => {
    const t = e.target;
    if (!t.dataset.f) return;
    const it = items[+t.closest('.erow').dataset.i];
    if (it.t === 'card') it.c[t.dataset.f] = t.value;
    else it[t.dataset.f] = t.value;
    autoGrow(t);
    if (t.dataset.f === 'raw') {
      const n = clozeNums(t.value).length,
        p = $('.czprev', t.closest('.erow'));
      if (p)
        p.textContent = n
          ? `${n} blank${n > 1 ? 's' : ''} → ${n} card${n > 1 ? 's' : ''}`
          : 'Select words, then tap Hide words';
    }
  });
  rows.addEventListener('pointerdown', e => {
    if (e.target.closest('[data-act=blank]')) e.preventDefault();
  });
  rows.addEventListener('keydown', e => {
    if (e.key === 'Tab' && !e.shiftKey && e.target.dataset.f === 'def') {
      const i = +e.target.closest('.erow').dataset.i;
      if (i === items.length - 1) {
        e.preventDefault();
        items.push({ t: 'card', c: newCard() });
        renderRows(i + 1);
      }
    }
  });
  rows.addEventListener('click', async e => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const i = +b.closest('.erow').dataset.i;
    let a = b.dataset.act;
    if (a === 'menu') {
      // one ⋯ per card (big enough to tap) instead of five small icons
      const c = items[i].c;
      a = await new Promise(done => {
        modal(
          `<h3>Card ${i + 1}</h3><div class="menu-list">${i > 0 ? '<button class="btn" data-m="up">↑ Move up</button>' : ''}${i < items.length - 1 ? '<button class="btn" data-m="down">↓ Move down</button>' : ''}<button class="btn" data-m="q">${c.kind === 'q' ? 'Make it a term card' : 'Make it a question card'}</button><button class="btn" data-m="img">${icon('image', 18)} ${c.img ? 'Change image' : 'Add image'}</button><button class="btn danger" data-m="del">${icon('trash', 18)} Delete card</button></div>`,
          () => done(null) // closed without choosing
        );
        $('.menu-list').onclick = ev => {
          const m = ev.target.closest('[data-m]')?.dataset.m;
          if (!m) return;
          closeModal(true);
          done(m);
        };
      });
      if (!a) return;
    }
    dirty = true;
    const it = items[i];
    if (a === 'del') {
      items.splice(i, 1);
      if (!items.length) items.push({ t: 'card', c: newCard() });
      renderRows();
    }
    if (a === 'up' && i > 0) {
      [items[i - 1], items[i]] = [items[i], items[i - 1]];
      renderRows();
    }
    if (a === 'down' && i < items.length - 1) {
      [items[i + 1], items[i]] = [items[i], items[i + 1]];
      renderRows();
    }
    if (a === 'q') {
      if (it.c.kind === 'q') delete it.c.kind;
      else it.c.kind = 'q';
      renderRows();
    }
    if (a === 'rmimg') {
      it.c.img = '';
      renderRows();
    }
    if (a === 'img') {
      const u = await pickImage();
      if (u) {
        it.c.img = u;
        renderRows();
      }
    }
    if (a === 'blank') {
      const ta = $('textarea[data-f=raw]', b.closest('.erow')),
        v = ta.value,
        x = ta.selectionStart,
        y = ta.selectionEnd;
      if (x === y || !v.slice(x, y).trim()) return toast('Select the words to hide first');
      const n = Math.max(0, ...clozeNums(v)) + 1,
        sel = v.slice(x, y),
        lead = sel.match(/^\s*/)[0],
        trail = sel.match(/\s*$/)[0];
      ta.value = v.slice(0, x) + lead + `{{c${n}::${sel.trim()}}}` + trail + v.slice(y);
      it.raw = ta.value;
      ta.dispatchEvent(new Event('input', { bubbles: true }));
      haptic('light');
    }
    if (a === 'occ') {
      const r = await occEditor({ mid: it.mid, masks: it.masks });
      if (r) {
        it.masks = r.masks;
        renderRows();
      }
    }
  });
  $('#addBtn').onclick = () => {
    items.push({ t: 'card', c: newCard() });
    renderRows(items.length - 1);
  };
  $('#addCz').onclick = () => {
    items.push({ t: 'cloze', note: uid(), raw: '', extra: '', cards: [] });
    dirty = true;
    renderRows(items.length - 1);
  };
  $('#addOcc').onclick = async () => {
    const r = await occEditor(null);
    if (r) {
      items.push({ t: 'occ', note: uid(), mid: r.mid, masks: r.masks, cards: [] });
      dirty = true;
      renderRows(items.length - 1);
    }
  };
  $('#swapBtn').onclick = () => {
    items
      .filter(x => x.t === 'card' && x.c.kind !== 'q')
      .forEach(({ c }) => {
        [c.term, c.def] = [c.def, c.term];
      });
    [d.termLang, d.defLang] = [d.defLang, d.termLang];
    dirty = true;
    renderRows();
    toast('Swapped terms and definitions');
  };
  $('#bulkBtn').onclick = async () => {
    const r = await bulkModal();
    if (r) {
      for (let k = items.length - 1; k >= 0; k--) {
        const x = items[k];
        if (x.t === 'card' && !(x.c.term.trim() || x.c.def.trim() || x.c.img)) items.splice(k, 1);
      }
      r.forEach(c =>
        items.push(
          isCloze(c.term) ? { t: 'cloze', note: uid(), raw: c.term, extra: c.def, cards: [] } : { t: 'card', c }
        )
      );
      dirty = true;
      renderRows();
      toast(`Imported ${r.length} cards`);
    }
  };
  const doSave = () => {
    d.title = $('#eTitle').value.trim();
    d.desc = $('#eDesc').value.trim();
    d.folder = $('#eFolder').value;
    d.opts.style = $('#eStyle').value;
    const bad = items.findIndex(x => x.t === 'cloze' && x.raw.trim() && !clozeNums(x.raw).length);
    if (bad >= 0) {
      toast('Row ' + (bad + 1) + ': select the words to hide, then tap Hide words');
      $(`.erow[data-i="${bad}"] textarea`)?.focus();
      return;
    }
    const cards = [];
    for (const x of items) {
      if (x.t === 'card') {
        const c = x.c;
        if (isCloze(c.term)) cards.push(...buildCloze(c.term, c.def));
        else if (c.term.trim() || c.def.trim() || c.img) cards.push(c);
      } else if (x.t === 'cloze') {
        if (clozeNums(x.raw).length) cards.push(...buildCloze(x.raw, x.extra, x.cards, x.note));
      } else if (x.masks.length) cards.push(...buildOcc(x.mid, x.masks, x.cards, x.note));
    }
    if (!d.title) {
      toast('Give your set a title first');
      $('#eTitle').focus();
      return;
    }
    if (!cards.length) {
      toast('Add at least one card');
      return;
    }
    d.cards = cards;
    d.updated = Date.now();
    delete d.sample;
    if (isNew) DB.sets.push(d);
    else DB.sets[DB.sets.findIndex(x => x.id === s.id)] = d;
    dirty = false;
    saveNow();
    location.hash = '#/set/' + d.id;
    toast(isNew ? 'Set created!' : 'Saved');
  };
  $('#saveBtn').onclick = doSave;
  $('#saveBtn2').onclick = doSave;
  setKeys(e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      doSave();
    }
  });
  const warn = e => {
    if (dirty) {
      e.preventDefault();
      e.returnValue = '';
    }
  };
  addEventListener('beforeunload', warn);
  onCleanup(() => removeEventListener('beforeunload', warn));
  if (isNew) $('#eTitle').focus();
}
