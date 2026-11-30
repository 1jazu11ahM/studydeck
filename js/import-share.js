'use strict';
/* ========== import page ========== */
function viewImport(fid) {
  const fold = DB.folders.find(f => f.id === fid);
  app.innerHTML = `${fold ? `<a class="muted" href="#/folder/${fold.id}">← ${esc(fold.name)}</a>` : ''}<h1>Import${fold ? ` into ${esc(fold.name)}` : ''}</h1>
  <div class="card col"><h3 style="margin:0">Paste text to create a set</h3><p class="muted sm" style="margin:0">Works with Quizlet exports (in Quizlet: ⋯ → Export → copy), Word, Excel and Google Sheets.</p>
    <input id="iTitle" placeholder="Set title">
    <label class="col" style="gap:2px"><small class="muted">Answer style (training and reviews)</small><select id="iStyle"><option value="flip">Flip: reveal and rate yourself (concepts)</option><option value="typed">Typed (exact): type it exactly (commands)</option></select></label>
    <div id="bulkHost">${bulkUI()}</div>
    <div class="row between"><label class="btn sm">${icon('doc', 16)} Load a .txt / .csv / .tsv file<input type="file" id="iFile" accept=".txt,.csv,.tsv,text/plain" hidden></label><button class="btn primary" id="iGo">Create set</button></div>
  </div>
  <div class="card col" style="margin-top:16px"><h3 style="margin:0">Open a shared link</h3><div class="row"><input id="iLink" placeholder="Paste a QuizCraft share link" style="flex:1"><button class="btn" id="iLinkGo">Open</button></div></div>
  <div class="card col" style="margin-top:16px"><h3 style="margin:0">Restore a backup</h3><p class="muted sm" style="margin:0">Import a .json backup made with “Export everything” in Settings or a single-set backup.</p><label class="btn" style="align-self:flex-start">Choose backup file<input type="file" id="iJson" accept=".json,application/json" hidden></label></div>`;
  const b = bindBulk($('#bulkHost'));
  $('#iFile').onchange = async e => {
    const f = e.target.files[0];
    if (!f) return;
    const t = await f.text();
    $('#bText').value = t;
    if (/\.csv$/i.test(f.name)) $('input[name=tsep][value=comma]').checked = true;
    if (!$('#iTitle').value) $('#iTitle').value = f.name.replace(/\.\w+$/, '');
    b.upd();
  };
  $('#iGo').onclick = () => {
    const r = b.get();
    if (!r.length) return toast('Paste some cards first');
    const s = newSet({ title: $('#iTitle').value.trim() || 'Imported set' });
    s.opts.style = $('#iStyle').value;
    if (fold) s.folder = fold.id;
    s.cards = r.flatMap(c => (isCloze(c.term) ? buildCloze(c.term, c.def) : [c]));
    DB.sets.push(s);
    saveNow();
    location.hash = '#/set/' + s.id;
    toast(`Created a set with ${r.length} cards`);
  };
  $('#iLinkGo').onclick = () => {
    const v = $('#iLink').value.trim(),
      i = v.indexOf('#share=');
    if (i < 0) return toast('That doesn’t look like a share link');
    location.hash = v.slice(i + 1);
  };
  $('#iJson').onchange = async e => {
    const f = e.target.files[0];
    if (f) importBackup(await f.text());
  };
}
async function importBackup(text) {
  let d;
  try {
    d = JSON.parse(text);
  } catch (e) {
    return toast('That file isn’t valid JSON');
  }
  if (!d || !Array.isArray(d.sets)) return toast('No study sets found in that file');
  const replace =
    d.folders &&
    (await confirmBox(
      `This backup has <b>${d.sets.length}</b> sets. Replace everything you have now, or merge?`,
      'Replace everything'
    ));
  if (replace) {
    DB = Object.assign(blank(), d);
    DB.sets.forEach(fixSet);
  } else {
    (d.folders || []).forEach(f => {
      if (!DB.folders.some(x => x.id === f.id)) DB.folders.push(f);
    });
    d.sets.forEach(s => {
      fixSet(s);
      const k = DB.sets.findIndex(x => x.id === s.id);
      if (k >= 0) DB.sets[k] = s;
      else DB.sets.push(s);
    });
    if (d.best) Object.assign(DB.best, d.best);
  }
  saveNow();
  toast(`Imported ${d.sets.length} set${d.sets.length > 1 ? 's' : ''}`);
  location.hash = '#/';
  route();
}

/* ========== shared set preview ========== */
async function viewShare(code) {
  let d;
  try {
    d = JSON.parse(await unpackStr(code));
  } catch (e) {
    app.innerHTML = `<div class="card empty"><h2>This share link is broken</h2><p class="muted">It may have been cut off when it was copied.</p><a class="btn primary" href="#/">Go home</a></div>`;
    return;
  }
  const cards = (d.c || []).flatMap(([t, df, img]) =>
    isCloze(t) ? buildCloze(t, df || '') : [asQ(newCard(t || '', df || '', img || ''))]
  );
  app.innerHTML = `<div class="card"><span class="pill">Shared set</span><h1 style="margin-top:8px">${esc(d.t)}</h1>${d.d ? `<p class="muted">${nl(d.d)}</p>` : ''}<p>${cards.length} terms</p><div class="row"><button class="btn primary big" id="saveShare">Save to my sets & study</button><a class="btn" href="#/">Cancel</a></div></div>
  <div class="card terms" style="padding:0;margin-top:16px">${cards
    .slice(0, 100)
    .map(
      c =>
        `<div class="t"><div class="tt">${nl(c.term)}</div><div>${nl(c.def)}${c.img ? `<img class="thumb" src="${esc(c.img)}" alt="">` : ''}</div><div></div></div>`
    )
    .join('')}${cards.length > 100 ? `<div class="empty muted">…and ${cards.length - 100} more</div>` : ''}</div>`;
  $('#saveShare').onclick = () => {
    const s = newSet({
      title: d.t || 'Shared set',
      desc: d.d || '',
      termLang: d.tl || 'en-US',
      defLang: d.dl || 'en-US',
    });
    s.cards = cards;
    DB.sets.push(s);
    saveNow();
    location.hash = '#/set/' + s.id;
    toast('Saved to your sets!');
  };
}
