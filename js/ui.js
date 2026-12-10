'use strict';
/* ========== ui helpers ========== */
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => t.classList.remove('show'), 2800);
}
let modalClose = null;
function modal(html, onClose) {
  const m = $('#modal');
  m.innerHTML = `<div class="card modal-card">${html}</div>`;
  m.hidden = false;
  modalClose = onClose || null;
  const f = m.querySelector('input:not([type=file]):not([type=checkbox]):not([type=radio]),textarea');
  if (f) setTimeout(() => f.focus(), 30);
}
function closeModal(silent) {
  const m = $('#modal');
  if (m.hidden) return;
  m.hidden = true;
  m.innerHTML = '';
  const f = modalClose;
  modalClose = null;
  if (!silent && f) f();
}
$('#modal').addEventListener('mousedown', e => {
  if (e.target.id === 'modal') closeModal();
});
$('#modal').addEventListener('click', e => {
  if (e.target.id === 'modal') closeModal();
});
(() => {
  // drag a bottom sheet down to dismiss (mobile)
  let y0 = null,
    dy = 0,
    card = null;
  const m = $('#modal');
  m.addEventListener(
    'touchstart',
    e => {
      card = e.target.closest('.modal-card');
      if (!card || innerWidth > 760) return;
      // only the top edge (grab handle + title) drags the sheet closed; content like images, sliders and text boxes keeps its own gestures
      if (
        e.touches[0].clientY - card.getBoundingClientRect().top > 56 ||
        e.target.closest('input,textarea,select,.oced')
      ) {
        card = null;
        return;
      }
      y0 = e.touches[0].clientY;
      dy = 0;
    },
    { passive: true }
  );
  m.addEventListener(
    'touchmove',
    e => {
      if (y0 === null || !card) return;
      dy = Math.max(0, e.touches[0].clientY - y0);
      if (dy > 4) {
        card.classList.add('dragging');
        card.style.transform = `translateY(${dy}px)`;
      }
    },
    { passive: true }
  );
  m.addEventListener('touchend', () => {
    if (y0 === null || !card) return;
    const c = card;
    y0 = null;
    card = null;
    c.classList.remove('dragging');
    if (dy > 110) {
      c.classList.add('closing');
      setTimeout(() => closeModal(), 230);
    } else {
      c.style.transition = 'transform .25s cubic-bezier(.2,.9,.3,1)';
      c.style.transform = '';
      setTimeout(() => {
        c.style.transition = '';
      }, 260);
    }
  });
})();
function askText(title, value = '', ph = '') {
  return new Promise(res => {
    modal(
      `<h3>${esc(title)}</h3><form id="askF"><input id="askI" value="${esc(value)}" placeholder="${esc(ph)}"><div class="row end" style="margin-top:14px"><button type="button" class="btn" id="mC">Cancel</button><button class="btn primary">OK</button></div></form>`,
      () => res(null)
    );
    $('#mC').onclick = () => closeModal();
    $('#askF').onsubmit = e => {
      e.preventDefault();
      const v = $('#askI').value.trim();
      closeModal(true);
      res(v || null);
    };
  });
}
function confirmBox(msg, ok = 'Delete', danger = true) {
  return new Promise(res => {
    modal(
      `<p style="margin-top:0">${msg}</p><div class="row end"><button class="btn" id="mC">Cancel</button><button class="btn ${danger ? 'danger' : 'primary'}" id="mO">${esc(ok)}</button></div>`,
      () => res(false)
    );
    $('#mC').onclick = () => closeModal();
    $('#mO').onclick = () => {
      closeModal(true);
      res(true);
    };
    setTimeout(() => $('#mO')?.focus(), 40);
  });
}
function download(name, text, type = 'text/plain') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(a.href);
    a.remove();
  }, 800);
}
async function copyText(t, msg = 'Copied to clipboard') {
  try {
    await navigator.clipboard.writeText(t);
    toast(msg);
  } catch (e) {
    modal(
      `<h3>Copy this</h3><textarea rows="5" id="cpT">${esc(t)}</textarea><div class="row end" style="margin-top:12px"><button class="btn primary" id="mC">Done</button></div>`
    );
    $('#cpT').select();
    $('#mC').onclick = () => closeModal();
  }
}
const autoGrow = t => {
  t.style.height = 'auto';
  t.style.height = t.scrollHeight + 'px';
};
const fileSafe = s =>
  (s || 'set')
    .replace(/[^\w\- ]+/g, '')
    .trim()
    .replace(/\s+/g, '_') || 'set';
function resizeImg(f, max = 640) {
  return new Promise(res => {
    const r = new FileReader();
    r.onload = () => {
      const im = new Image();
      im.onload = () => {
        const k = Math.min(1, max / Math.max(im.width, im.height));
        const c = document.createElement('canvas');
        c.width = Math.round(im.width * k);
        c.height = Math.round(im.height * k);
        const x = c.getContext('2d');
        x.fillStyle = '#fff';
        x.fillRect(0, 0, c.width, c.height);
        x.drawImage(im, 0, 0, c.width, c.height);
        res(c.toDataURL('image/jpeg', 0.82));
      };
      im.onerror = () => res(null);
      im.src = r.result;
    };
    r.readAsDataURL(f);
  });
}
function pickFile(accept) {
  return new Promise(res => {
    const i = document.createElement('input');
    i.type = 'file';
    i.accept = accept;
    i.onchange = () => res(i.files[0] || null);
    i.addEventListener('cancel', () => res(null));
    i.click();
  });
}
/* draw tapes over an image. Resolves {mid,masks} or null */
async function occEditor(init) {
  let mid = init?.mid,
    url;
  if (!mid) {
    const f = await pickFile('image/*');
    if (!f) return null;
    url = await resizeImg(f, 1400);
    mid = await mediaAdd(url);
  } else {
    url = await mediaGet(mid);
    if (!url) {
      toast('That image isn’t available on this device yet');
      return null;
    }
  }
  const masks = (init?.masks || []).map(m => ({ ...m }));
  let sel = null;
  return new Promise(res => {
    let done = false;
    const finish = v => {
      if (done) return;
      done = true;
      res(v);
    };
    modal(
      `<h3>Image tapes</h3><p class="muted sm" style="margin-top:-4px">Drag across a label to cover it with tape. Tap a tape to select, move or name it. Each tape becomes a card.</p>
      <div class="oced" id="oced"><img src="${url}" alt=""></div><div class="olist" id="olist"></div>
      <div class="row between" style="margin-top:14px"><button class="btn sm danger" id="oDel" disabled>Delete tape</button><div class="row"><button class="btn" id="mC">Cancel</button><button class="btn primary" id="mO">Done</button></div></div>`,
      () => finish(null)
    );
    const ed = $('#oced'),
      list = $('#olist');
    const draw = () => {
      $$('.tape', ed).forEach(t => t.remove());
      masks.forEach((m, k) =>
        ed.insertAdjacentHTML(
          'beforeend',
          `<span class="tape ${m.id === sel ? 'sel' : ''}" data-id="${m.id}" style="left:${m.x * 100}%;top:${m.y * 100}%;width:${m.w * 100}%;height:${m.h * 100}%"><span>${k + 1}</span></span>`
        )
      );
      list.innerHTML = masks.length
        ? masks
            .map(
              (m, k) =>
                `<div class="orow ${m.id === sel ? 'sel' : ''}"><b>${k + 1}</b><input data-l="${m.id}" placeholder="Label under tape ${k + 1} (optional)" value="${esc(m.l || '')}"></div>`
            )
            .join('')
        : '<p class="muted sm" style="margin:0">No tapes yet.</p>';
      $('#oDel').disabled = !sel;
    };
    const pt = e => {
      const r = ed.getBoundingClientRect();
      return {
        x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)),
        y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)),
      };
    };
    let act = null;
    ed.addEventListener('pointerdown', e => {
      const t = e.target.closest('.tape'),
        p = pt(e);
      ed.setPointerCapture(e.pointerId);
      if (t) {
        const m = masks.find(x => x.id === t.dataset.id);
        sel = m.id;
        act = { mode: 'move', m, dx: p.x - m.x, dy: p.y - m.y };
        draw();
        return;
      }
      act = { mode: 'new', x0: p.x, y0: p.y, el: null };
    });
    ed.addEventListener('pointermove', e => {
      if (!act) return;
      const p = pt(e);
      if (act.mode === 'move') {
        const m = act.m;
        m.x = Math.min(1 - m.w, Math.max(0, p.x - act.dx));
        m.y = Math.min(1 - m.h, Math.max(0, p.y - act.dy));
        const el = $(`.tape[data-id="${m.id}"]`, ed);
        if (el) {
          el.style.left = m.x * 100 + '%';
          el.style.top = m.y * 100 + '%';
        }
        return;
      }
      const x = Math.min(act.x0, p.x),
        y = Math.min(act.y0, p.y),
        w = Math.abs(p.x - act.x0),
        h = Math.abs(p.y - act.y0);
      if (!act.el) {
        act.el = document.createElement('span');
        act.el.className = 'tape sel';
        ed.appendChild(act.el);
      }
      Object.assign(act.el.style, {
        left: x * 100 + '%',
        top: y * 100 + '%',
        width: w * 100 + '%',
        height: h * 100 + '%',
      });
      act.box = { x, y, w, h };
    });
    const up = e => {
      if (!act) return;
      if (act.mode === 'new' && e && e.type === 'pointerup') {
        const p = pt(e);
        const w = Math.abs(p.x - act.x0),
          h = Math.abs(p.y - act.y0);
        if (w > 0.005 || h > 0.005) act.box = { x: Math.min(act.x0, p.x), y: Math.min(act.y0, p.y), w, h };
      }
      if (act.mode === 'new') {
        if (act.box && act.box.w > 0.015 && act.box.h > 0.012) {
          const m = { id: uid(), ...act.box, l: '' };
          masks.push(m);
          sel = m.id;
          haptic('light');
        } else if (!act.box) sel = null;
        act.el?.remove();
      }
      act = null;
      draw();
    };
    ed.addEventListener('pointerup', up);
    ed.addEventListener('pointercancel', up);
    list.addEventListener('input', e => {
      const m = masks.find(x => x.id === e.target.dataset.l);
      if (m) m.l = e.target.value;
    });
    list.addEventListener('focusin', e => {
      const id = e.target.dataset.l;
      if (id && sel !== id) {
        sel = id;
        $$('.tape', ed).forEach(t => t.classList.toggle('sel', t.dataset.id === id));
        $$('.orow', list).forEach(r => r.classList.toggle('sel', r.querySelector('input') === e.target));
        $('#oDel').disabled = false;
      }
    });
    $('#oDel').onclick = () => {
      const k = masks.findIndex(m => m.id === sel);
      if (k >= 0) masks.splice(k, 1);
      sel = null;
      draw();
    };
    $('#mC').onclick = () => {
      closeModal(true);
      finish(null);
    };
    $('#mO').onclick = () => {
      if (!masks.length) return toast('Drag on the image to add at least one tape');
      closeModal(true);
      finish({ mid, masks });
    };
    draw();
  });
}
function pickImage() {
  return new Promise(res => {
    modal(
      `<h3>Add an image</h3><p><input type="file" accept="image/*" id="imgFile"></p><p class="muted sm">…or paste an image URL</p><input id="imgUrl" placeholder="https://…"><div class="row end" style="margin-top:14px"><button class="btn" id="mC">Cancel</button><button class="btn primary" id="mO">Add</button></div>`,
      () => res(null)
    );
    $('#imgFile').onchange = async e => {
      const f = e.target.files[0];
      if (f) {
        const u = await resizeImg(f);
        closeModal(true);
        res(u);
      }
    };
    $('#mO').onclick = () => {
      const u = $('#imgUrl').value.trim();
      closeModal(true);
      res(u || null);
    };
    $('#mC').onclick = () => closeModal();
  });
}

/* ========== bulk import ========== */
const SEPS = { pipe: '|', tab: '\t', comma: ',', dash: ' - ', colon: ':', nl: '\n', semi: ';', blank: '\n\n' };
function parseBulk(text, ts, cs) {
  ts = ts || '\t';
  cs = cs || '\n';
  const parts = cs === '\n' ? text.split(/\r?\n/) : cs === '\n\n' ? text.split(/\r?\n\s*\r?\n/) : text.split(cs);
  return parts
    .map(l => l.trim())
    .filter(Boolean)
    .map(l => {
      const i = l.indexOf(ts);
      return asQ(i < 0 ? newCard(l, '') : newCard(l.slice(0, i).trim(), l.slice(i + ts.length).trim()));
    });
}
function bulkUI() {
  return `<textarea id="bText" rows="8" placeholder="Word 1 | Definition 1&#10;Word 2 | Definition 2&#10;Word 3 | Definition 3"></textarea>
  <div class="row" style="align-items:flex-start;gap:30px;margin-top:10px">
   <div><b class="sm">Between term and definition</b><div class="radios">${[
     ['pipe', 'Bar ( | )'],
     ['tab', 'Tab'],
     ['comma', 'Comma'],
     ['dash', 'Dash ( - )'],
     ['colon', 'Colon ( : )'],
     ['custom', 'Custom'],
   ]
     .map(([v, l], i) => `<label><input type="radio" name="tsep" value="${v}" ${i ? '' : 'checked'}>${l}</label>`)
     .join('')}</div><input id="tsepC" placeholder="Custom separator" style="max-width:180px;padding:5px 8px"></div>
   <div><b class="sm">Between cards</b><div class="radios">${[
     ['nl', 'New line'],
     ['semi', 'Semicolon'],
     ['blank', 'Blank line'],
     ['custom', 'Custom'],
   ]
     .map(([v, l], i) => `<label><input type="radio" name="csep" value="${v}" ${i ? '' : 'checked'}>${l}</label>`)
     .join('')}</div><input id="csepC" placeholder="Custom separator" style="max-width:180px;padding:5px 8px"></div>
  </div>
  <p class="sm" style="margin-bottom:6px"><b id="bCount">0</b> cards detected <span class="muted">(preview)</span></p><div id="bPrev" class="bprev"></div>`;
}
function bindBulk(root) {
  let touched = false;
  const get = () => {
    const tv = $('input[name=tsep]:checked', root).value,
      cv = $('input[name=csep]:checked', root).value;
    return parseBulk(
      $('#bText', root).value,
      tv === 'custom' ? $('#tsepC', root).value : SEPS[tv],
      cv === 'custom' ? $('#csepC', root).value : SEPS[cv]
    );
  };
  const upd = () => {
    const txt = $('#bText', root).value;
    if (!touched && txt) {
      const g = v => {
        $(`input[name=tsep][value=${v}]`, root).checked = true;
      };
      if (txt.includes('|')) g('pipe');
      else if (txt.includes('\t')) g('tab');
      else if (txt.includes(' - ')) g('dash');
      else if (/^[^,\n]+,/m.test(txt)) g('comma');
    }
    const r = get();
    $('#bCount', root).textContent = r.length;
    $('#bPrev', root).innerHTML =
      r
        .slice(0, 6)
        .map(c => `<div><b>${esc(c.term)}</b> — ${esc(c.def) || '<i class="muted">no definition</i>'}</div>`)
        .join('') + (r.length > 6 ? `<div class="muted">…and ${r.length - 6} more</div>` : '');
  };
  root.addEventListener('input', e => {
    if (e.target.name === 'tsep' || e.target.name === 'csep') touched = true;
    upd();
  });
  root.addEventListener('change', upd);
  return { get, upd };
}
function bulkModal() {
  return new Promise(res => {
    modal(
      `<h3>Import your data</h3><p class="muted sm" style="margin-top:-6px">Copy and paste from Word, Excel, Google Docs, or a Quizlet export.</p>${bulkUI()}<div class="row end" style="margin-top:14px"><button class="btn" id="mC">Cancel</button><button class="btn primary" id="mO">Import</button></div>`,
      () => res(null)
    );
    const b = bindBulk($('.modal-card'));
    $('#mC').onclick = () => closeModal();
    $('#mO').onclick = () => {
      const r = b.get();
      if (!r.length) return toast('Nothing to import yet');
      closeModal(true);
      res(r);
    };
  });
}

/* ========== AI check: harder multiple choice + cards to review ==========
   Once per set (and again only for cards that change), Claude writes 3 believable wrong options for every card,
   based on real student mistakes, and flags cards that look wrong or unclear. Saved on the card as c.wr. */
const AIC = { busy: new Set(), failed: new Set() };
const wrEligible = c =>
  c.kind === 'cloze'
    ? !!String(c.def || '').trim()
    : (!c.kind || c.kind === 'q') && !!String(c.term || '').trim() && !!String(c.def || '').trim();
const wrStale = s => s.cards.filter(c => wrEligible(c) && (!c.wr || c.wr.h !== wrKey(c)));
const wrIssues = s => s.cards.filter(c => wrEligible(c) && c.wr && c.wr.h === wrKey(c) && c.wr.issue);
function wrPayload(c) {
  if (c.kind === 'cloze')
    return {
      kind: 'cloze',
      sentence: String(c.raw).replace(CZ_RE, (m, k, a) => (+k === c.n ? '____' : a)),
      answer: c.def,
    };
  if (c.kind === 'q') return { kind: 'question', term: c.term, def: c.def }; // a full question on the front is correct for these, not a problem
  return { kind: 'basic', term: c.term, def: c.def };
}
async function aiCheckSet(s, force) {
  if (!aiOn() || AIC.busy.has(s.id)) return false;
  const todo = force ? s.cards.filter(wrEligible) : wrStale(s);
  if (!todo.length) return true;
  AIC.busy.add(s.id);
  AIC.failed.delete(s.id);
  aiChkRender(s);
  let ok = true;
  const terms = [...new Set(s.cards.filter(c => !c.kind && c.term.trim()).map(c => c.term.trim()))].slice(0, 80);
  try {
    for (let i = 0; i < todo.length; i += 15) {
      const batch = todo.slice(i, i + 15);
      const r = await aiCall({ mode: 'distract', set: s.title, terms, cards: batch.map(wrPayload) }, 120000);
      if (!r || !Array.isArray(r.items)) throw new Error('bad reply');
      AI.state = 'ready';
      r.items.forEach(it => {
        const c = batch[it.i];
        if (!c) return;
        c.wr = {
          h: wrKey(c),
          d: (it.wrong || []).slice(0, 3),
          t: (it.wrong_terms || []).slice(0, 3),
          issue: it.issue || '',
          at: Date.now(),
        };
      });
      save();
    }
  } catch (e) {
    ok = false;
    AIC.failed.add(s.id);
  }
  AIC.busy.delete(s.id);
  aiChkRender(s);
  return ok;
}
function aiChkRender(s) {
  const host = document.getElementById('aiChk');
  if (!host || host.dataset.set !== s.id) return;
  if (!aiOn() || !s.cards.some(wrEligible)) {
    host.innerHTML = '';
    return;
  }
  const busy = AIC.busy.has(s.id),
    stale = wrStale(s).length,
    iss = wrIssues(s);
  let line;
  if (busy) line = `<span class="spin"></span> Checking cards and writing harder multiple-choice options…`;
  else if (AIC.failed.has(s.id))
    line = `Couldn’t check the cards with AI right now. <button class="lnk" data-ai="go">Try again</button>`;
  else if (stale)
    line = `${stale} card${stale > 1 ? 's' : ''} not checked yet. <button class="lnk" data-ai="go">Check with AI</button>`;
  else
    line = `<span class="okchip" title="Multiple-choice options were written by AI from common mistakes">✓ AI-checked</span><button class="lnk" data-ai="all">Re-check</button>`;
  host.innerHTML = `<div class="aichk">${line}</div>${!busy && iss.length ? `<div class="aiiss"><div class="sec-h" style="margin:0 0 8px"><h2 style="font-size:17px">${iss.length} card${iss.length > 1 ? 's' : ''} to review</h2><a class="btn sm" href="#/edit/${s.id}">Edit set</a></div><div class="card terms" style="padding:0">${iss.map(c => `<div class="t"><div class="iq">${c.kind === 'cloze' ? clozeHtml(c.raw, c.n, true) : nl(c.term)}</div><div class="ii">${esc(c.wr.issue)}</div><div class="ib"><button class="btn sm ghost" data-ign="${c.id}" title="The card is fine">Ignore</button></div></div>`).join('')}</div></div>` : ''}`;
  host.onclick = async e => {
    const b = e.target.closest('[data-ai],[data-ign]');
    if (!b) return;
    if (b.dataset.ign) {
      const c = s.cards.find(x => x.id === b.dataset.ign);
      if (c && c.wr) {
        c.wr.issue = '';
        save();
        aiChkRender(s);
      }
      return;
    }
    const ok = await aiCheckSet(s, b.dataset.ai === 'all');
    toast(
      ok
        ? wrIssues(s).length
          ? 'Checked. Some cards need a look'
          : 'Checked. Multiple choice is ready'
        : 'AI check failed. Try again later'
    );
  };
}

/* ========== share links ========== */
const b64 = u8 => {
  let s = '';
  for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode.apply(null, u8.subarray(i, i + 8192));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const unb64 = s => {
  s = s.replace(/-/g, '+').replace(/_/g, '/');
  const b = atob(s);
  return Uint8Array.from(b, c => c.charCodeAt(0));
};
async function packStr(str) {
  if (window.CompressionStream) {
    const st = new Blob([str]).stream().pipeThrough(new CompressionStream('deflate-raw'));
    return 'z' + b64(new Uint8Array(await new Response(st).arrayBuffer()));
  }
  return 'u' + b64(new TextEncoder().encode(str));
}
async function unpackStr(s) {
  const bytes = unb64(s.slice(1));
  if (s[0] === 'u') return new TextDecoder().decode(bytes);
  const st = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return await new Response(st).text();
}
async function shareLink(s) {
  const seenN = new Set(),
    data = {
      t: s.title,
      d: s.desc,
      tl: s.termLang,
      dl: s.defLang,
      c: s.cards
        .filter(c => c.kind !== 'occ' && !(c.kind === 'cloze' && (seenN.has(c.note) || !seenN.add(c.note))))
        .map(c =>
          c.kind === 'cloze'
            ? [c.raw, c.extra || '']
            : c.img && !c.img.startsWith('data:')
              ? [qTerm(c), c.def, c.img]
              : [qTerm(c), c.def]
        ),
    };
  return location.href.split('#')[0] + '#share=' + (await packStr(JSON.stringify(data)));
}

/* Menu (the round bat button, top-left on phones): slides in from the left like a sidebar.
   Your four pages, your recent sets, and New set. Closes on a tap outside, Escape, or when you pick something. */
function openMenu() {
  const d = $('#drawer'),
    here = (location.hash.split('/')[1] || '').split('?')[0],
    page =
      {
        '': 'home',
        library: 'library',
        folder: 'library',
        set: 'library',
        progress: 'progress',
        profile: 'profile',
        settings: 'profile',
      }[here] || '',
    sets = recentSets().slice(0, 6);
  d.innerHTML = `<div class="dback" data-close></div><nav class="dpanel" aria-label="Menu">
    <div class="dhead"><span class="dbat">${$('.top .logo-bat').outerHTML}</span><span class="dword">QuizCraft</span></div>
    <div class="dnav">${NAV_ITEMS.map(([k, h, l, i]) => `<a href="${h}"${k === page ? ' aria-current="page"' : ''}>${lu(i, 22)}<span>${l}</span></a>`).join('')}</div>
    ${sets.length ? `<div class="dsec">Recent</div><div class="dsets">${sets.map(s => `<a href="#/set/${s.id}">${esc(s.title || 'Untitled')}</a>`).join('')}</div>` : ''}
    <a class="btn primary dnew" href="#/new">${lu('plus', 18, 2)} New set</a></nav>`;
  d.hidden = false;
  $('#menuBtn').setAttribute('aria-expanded', 'true');
  requestAnimationFrame(() => d.classList.add('open'));
  d.onclick = e => {
    if (e.target.closest('[data-close], a')) closeMenu();
  };
}
function closeMenu() {
  const d = $('#drawer');
  if (!d || d.hidden) return;
  d.classList.remove('open');
  $('#menuBtn').setAttribute('aria-expanded', 'false');
  setTimeout(() => {
    if (!d.classList.contains('open')) d.hidden = true;
  }, 280);
}
$('#menuBtn').addEventListener('click', openMenu);
addEventListener('hashchange', closeMenu);
addEventListener('keydown', e => {
  if (e.key === 'Escape') closeMenu();
});
