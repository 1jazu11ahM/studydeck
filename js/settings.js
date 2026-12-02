'use strict';
/* ========== settings ========== */
function syncLineText() {
  return (
    (user ? user.email + ' · ' : '') +
    (user
      ? {
          ok: 'Synced across your devices',
          busy: 'Syncing…',
          error: 'Last sync failed. It will retry automatically.',
          offline: 'Offline. Changes upload when you reconnect.',
        }[syncState] || 'Signed in'
      : sb
        ? 'Not signed in. Your sets are saved on this device only.'
        : 'Cloud sync is unavailable right now.')
  );
}
function viewSettings() {
  const size = new Blob([JSON.stringify(DB)]).size,
    nm = firstName() || 'You';
  app.innerHTML = `<div class="wrap">
  <div class="page-h"><div class="prof"><span class="avatar">${firstName() ? esc(nm[0].toUpperCase()) : `<svg width="28" height="18" viewBox="0 0 64 40" aria-hidden="true"><path d="${BAT_PATH}" fill="currentColor"/></svg>`}</span><div><h1 data-lt="Profile" style="font-size:var(--t-2)">${esc(DB.settings.name || (user && (user.user_metadata?.full_name || user.user_metadata?.name)) || 'Profile')}</h1><div class="muted sm" id="syncStat">${esc(syncLineText())}</div></div></div>${sb ? `<button class="btn ${user ? '' : 'primary'}" id="acctBtn">${user ? 'Account & sync' : 'Sign in to sync'}</button>` : ''}</div>
  <div class="gsec" style="margin-top:6px"><span class="glabel">General</span><div class="card group">
    <label class="opt"><span>Name</span><input id="sName" style="max-width:200px;text-align:right" placeholder="${esc(firstName() || 'Your name')}" value="${esc(DB.settings.name || '')}"></label>
    <label class="opt"><span>Theme</span><select id="sTheme" style="max-width:220px"><option value="charcoal">Charcoal</option><option value="midnight">Midnight city (animated)</option><option value="dark">Dark</option><option value="light">Light</option><option value="system">Match my device</option></select></label>
    <div class="opt" data-feature="studySounds"><span>Study sounds</span><button class="btn sm" id="sAmb">${DB.settings.amb.on ? 'On' : 'Off'} ›</button></div>
  </div><div class="gnote">Your name is used in the Home greeting. Study sounds (real rain, fireplace and café recordings) are off unless you turn them on.</div></div>
  <div class="gsec"><span class="glabel">Studying</span><div class="card group">
    <label class="opt"><span>Highlight key terms</span><input type="checkbox" id="sVision"></label>
    <label class="opt"><span>Haptic feedback</span><input type="checkbox" id="sHap"></label>
    <label class="opt" data-feature="ai"><span>AI feedback on typed answers <span class="muted sm" id="sAiV" style="display:block"></span></span><input type="checkbox" id="sAi"></label>
    <label class="opt" data-feature="ai"><span>AI strictness <span class="muted sm" style="display:block">Lenient: main idea is enough · Strict: exam standard</span></span><select id="sAiS"><option value="lenient">Lenient</option><option value="normal">Normal</option><option value="strict">Strict</option></select></label>
    <label class="opt"><span>New cards per day <span class="muted sm" style="display:block">Start training adds this many new cards; “Learn more” adds more any time</span></span><input type="number" id="sNew" min="0" max="500" step="1" style="width:84px"></label>
    <label class="opt"><span>Memory target <span class="muted" id="sRetV"></span></span><input type="range" id="sRet" min="0.8" max="0.95" step="0.01" style="width:150px"></label>
  </div><div class="gnote">AI feedback checks answers you write in your own words, tells you what was right or missing, spots mix-ups with other cards, and can explain a card with an analogy and a memory trick. It needs you to be signed in. Lenient suits early learning; Strict suits exam week. Memory target is how much you want to remember when a card comes back. Higher means more frequent reviews; 90% is a good balance. Highlighting underlines other terms from the same set inside definitions. Haptics work in the iPhone app and on Android phones.</div></div>
  <div class="gsec"><span class="glabel">Progress</span><div class="card group">
    <a class="opt" href="#/detective"><span>Weak spots report</span>${chev}</a>
  </div>
  <details class="more" data-feature="backgrounds" style="margin:10px 0 0 18px"><summary>Animated backgrounds (Midnight theme)</summary><div style="margin-top:10px">${envPicker()}</div></details></div>
  <div class="gsec"><span class="glabel">Your data</span><div class="card group">
    <div class="opt"><span>Back up everything</span><button class="btn sm" id="sExport">Export</button></div>
    <div class="opt"><span>Restore a backup</span><label class="btn sm">Choose file<input type="file" id="sImport" accept=".json,application/json" hidden></label></div>
    <a class="opt" href="#/import"><span>Import from Quizlet, Word or Excel</span>${chev}</a>
    <div class="opt"><span style="color:var(--bad)">Delete all data</span><button class="btn sm danger" id="sWipe">Delete</button></div>
  </div><div class="gnote">${user ? 'Saved in this browser and synced to your account' : 'Saved in this browser only'} (${(size / 1024).toFixed(1)} KB). A backup file is an extra safety net.</div></div>
  <div class="gsec"><span class="glabel">Help</span><div class="card group">
    <div class="opt"><span>Add the “How memory works” starter set</span><button class="btn sm" id="sStarter">Add</button></div>
    ${window.QC_IOS ? '' : '<div class="opt"><span>Install on your phone</span><button class="btn sm" id="sInstall">How</button></div>'}
    <div class="opt"><span>Version <span class="muted sm" style="display:block">Updated ${esc(appVersion())}</span></span></div>
    <div class="opt"><span>Debug info <span class="muted sm" id="sErrN" style="display:block">${(n => (n ? n + ' error' + (n > 1 ? 's' : '') + ' recorded on this device' : 'No errors recorded'))(errorLog().length)}</span></span><span class="row" style="gap:6px;flex-wrap:nowrap;flex-shrink:0">${errorLog().length ? '<button class="btn sm" id="sErrClr">Clear</button>' : ''}<button class="btn sm" id="sDebug">Copy</button></span></div>
  </div><div class="gnote">If something breaks, tap Copy and paste it to Claude with what you were doing.</div>
  <details class="more" style="margin:10px 0 0 18px"><summary>Keyboard shortcuts</summary><div class="kbd-list" style="margin-top:10px">
    <kbd>Space</kbd><span>Flip flashcard</span><kbd>← →</kbd><span>Previous / next card (or Still learning / Know)</span><kbd>S</kbd><span>Star the current flashcard</span><kbd>1–4</kbd><span>Pick an answer or rate a card</span><kbd>Enter</kbd><span>Submit / continue</span><kbd>Ctrl+S</kbd><span>Save while editing a set</span><kbd>Esc</kbd><span>Close a dialog</span>
  </div></details>
  <p style="margin:30px 0 0 18px"><a class="classic" href="archive/v6/">Previous version</a> · <a class="classic" href="archive/v5/">v5</a> · <a class="classic" href="archive/v1/">Classic design</a></p></div>
  </div>`;
  if ($('#sInstall'))
    $('#sInstall').onclick = () =>
      modal(
        `<h3>Install QuizCraft</h3><p><b>iPhone:</b> open this site in Safari, tap the Share button, then <b>Add to Home Screen</b>.</p><p><b>Android:</b> in Chrome, tap ⋮ then <b>Install app</b>.</p><p class="muted sm">It opens full screen with its own icon and keeps working offline.</p><div class="row end"><button class="btn primary" id="mC">Done</button></div>`
      ) || ($('#mC').onclick = () => closeModal());
  if ($('#acctBtn')) $('#acctBtn').onclick = authModal;
  $('#sStarter').onclick = () => {
    if (getSet('sample-memory')) return toast('You already have the starter set');
    const x = starterSet();
    delete x.sample;
    DB.sets.push(x);
    saveNow();
    toast('Starter set added');
  };
  bindEnvPicker(app);
  $('#sAmb').onclick = e => {
    e.stopPropagation();
    hideAmbHint();
    ambPanel();
  };
  $('#sName').onchange = e => {
    DB.settings.name = e.target.value.trim();
    save();
    toast(DB.settings.name ? 'Name saved' : 'Name cleared');
  };
  $('#sTheme').value = DB.settings.theme;
  $('#sTheme').onchange = e => {
    DB.settings.theme = e.target.value;
    save();
    applyTheme();
  };
  $('#sVision').checked = DB.settings.vision;
  {
    const c = $('#sAi'),
      v = $('#sAiV');
    c.checked = DB.settings.ai !== false;
    const show = async () => {
      if (!c.checked) {
        v.textContent = 'Off';
        return;
      }
      if (!sb || !user) {
        v.textContent = 'Sign in to use it';
        return;
      }
      v.textContent = 'Checking…';
      try {
        const r = await aiCall({ ping: true }, 8000);
        AI.state = r && r.configured ? 'ready' : 'missing';
        v.textContent = AI.state === 'ready' ? 'Ready' : 'Not set up yet';
      } catch (e) {
        v.textContent = AI.state === 'missing' ? 'Not set up yet' : 'Can’t reach the AI right now';
      }
    };
    c.onchange = () => {
      DB.settings.ai = c.checked;
      save();
      show();
    };
    show();
    const st = $('#sAiS');
    st.value = DB.settings.aiStrict || 'normal';
    st.onchange = () => {
      DB.settings.aiStrict = st.value;
      save();
    };
  }
  {
    const nn = $('#sNew');
    nn.value = newPerDay();
    nn.onchange = () => {
      const x = Math.round(+nn.value);
      DB.settings.newPerDay = isFinite(x) && x >= 0 ? Math.min(500, x) : 20;
      nn.value = DB.settings.newPerDay;
      save();
    };
  }
  {
    const r = $('#sRet'),
      v = $('#sRetV'),
      show = () => (v.textContent = Math.round((DB.settings.retention || 0.9) * 100) + '%');
    r.value = DB.settings.retention || 0.9;
    show();
    r.oninput = () => {
      DB.settings.retention = +r.value;
      show();
      save();
    };
  }
  $('#sHap').checked = DB.settings.haptics !== false;
  $('#sHap').onchange = e => {
    DB.settings.haptics = e.target.checked;
    save();
    if (e.target.checked) haptic('success');
  };
  $('#sVision').onchange = e => {
    DB.settings.vision = e.target.checked;
    save();
  };
  $('#sDebug').onclick = copyDebugInfo;
  if ($('#sErrClr'))
    $('#sErrClr').onclick = () => {
      localStorage.removeItem(ERRLOG_KEY);
      toast('Error log cleared');
      viewSettings();
    };
  $('#sExport').onclick = () => download(`quizcraft-backup-${ymd()}.json`, JSON.stringify(DB), 'application/json');
  $('#sImport').onchange = async e => {
    const f = e.target.files[0];
    if (f) importBackup(await f.text());
  };
  $('#sWipe').onclick = async () => {
    if (
      await confirmBox(
        `Delete <b>all</b> sets, folders and progress from this browser${user ? ' <b>and your cloud account</b>' : ''}? Export a backup first if you might want them.`,
        'Delete everything'
      )
    ) {
      const gone = DB.folders.map(f => f.id);
      DB = blank();
      gone.forEach(id => (DB.folderDel[id] = Date.now()));
      saveNow();
      location.hash = '#/';
      route();
      toast('All data deleted');
    }
  };
}
