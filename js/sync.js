'use strict';
/* ========== cloud sync (Supabase) ========== */
const SB_URL = 'https://qwhdrdbryslzpjoewvli.supabase.co',
  SB_KEY = 'sb_publishable_ke35DS0n31oBosXc7rV9Kg_3jHg2C72';
const APP_URL = location.origin + location.pathname;
const AUTH_IN_URL = /access_token=|refresh_token=/.test(location.hash);
let sb = null,
  user = null,
  inSync = false,
  syncAgain = false,
  syncT = null,
  syncState = 'off',
  lastSync = 0;
const SKEY = 'studydeck.sync';
let SY = (() => {
  try {
    return JSON.parse(localStorage.getItem(SKEY)) || {};
  } catch (e) {
    return {};
  }
})();
const saveSY = () => {
  try {
    localStorage.setItem(SKEY, JSON.stringify(SY));
  } catch (e) {}
};
const hashStr = t => {
  let h = 2166136261;
  for (let i = 0; i < t.length; i++) {
    h ^= t.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36) + '.' + t.length.toString(36);
};
const setHash = x => hashStr(JSON.stringify(x, (k, v) => (k === '_m' ? undefined : v)));
const metaObj = () => ({
  log: DB.log,
  folders: DB.folders,
  folderDel: DB.folderDel,
  best: DB.best,
  streak: DB.streak,
  settings: DB.settings,
  daily: DB.daily,
  weekly: DB.weekly,
  stats: DB.stats,
});
const metaHash = () => hashStr(JSON.stringify(metaObj()));
const seen = {};
let seenMeta = null;
function noteChanges() {
  // stamp local edit times so the newest edit wins a conflict
  const now = Date.now();
  DB.sets.forEach(x => {
    const h = setHash(x);
    if (x.sample && !SY.sets?.[x.id] && seen[x.id] === undefined) {
      x._m = x._m || 1;
      seen[x.id] = h;
      return;
    }
    if (seen[x.id] !== h) {
      if (seen[x.id] !== undefined || SY.sets?.[x.id]?.h !== h) x._m = now;
      seen[x.id] = h;
    }
  });
  const mh = metaHash();
  if (seenMeta !== mh) {
    if (seenMeta !== null || SY.meta?.h !== mh) DB._metaM = now;
    seenMeta = mh;
  }
}
function scheduleSync(ms = 2500) {
  clearTimeout(syncT);
  syncT = setTimeout(sync, ms);
}
function setSync(st, msg) {
  syncState = st;
  const warn = !!user && (st === 'error' || st === 'offline');
  $$('[data-nav=profile]').forEach(a => {
    a.classList.toggle('sync-warn', warn);
    a.title = warn ? (st === 'offline' ? 'Offline' : 'Sync error') : '';
  });
  const el = $('#syncStat');
  if (el) el.textContent = syncLineText();
}
async function sync() {
  if (!sb || !user) return;
  if (inSync) {
    syncAgain = true;
    return;
  }
  if (!navigator.onLine) return setSync('offline');
  inSync = true;
  setSync('busy');
  let pulled = 0;
  try {
    if (SY.uid !== user.id) SY = { uid: user.id, sets: {}, meta: { h: '', m: 0 } };
    noteChanges();
    // 1) pull: list what the cloud has, download only what's newer
    const { data: rows, error } = await sb.from('docs').select('id,kind,deleted,updated_at');
    if (error) throw error;
    const need = [];
    if (!SY.media) SY.media = {};
    for (const r of rows) {
      if (r.kind === 'media') {
        SY.media[r.id.slice(2)] = 1;
        continue;
      }
      const known = r.kind === 'meta' ? SY.meta : SY.sets[r.id];
      if (known && known.m >= r.updated_at) continue;
      if (r.kind === 'meta') {
        need.push(r.id);
        continue;
      }
      const local = getSet(r.id),
        localNewer = local && (local._m || 0) > r.updated_at && (!known || setHash(local) !== known.h);
      if (localNewer) continue;
      if (r.deleted) {
        if (local) {
          DB.sets = DB.sets.filter(x => x.id !== r.id);
          pulled++;
        }
        SY.sets[r.id] = { h: '', m: r.updated_at, del: 1 };
        continue;
      }
      need.push(r.id);
    }
    for (let i = 0; i < need.length; i += 40) {
      const { data, error: e2 } = await sb
        .from('docs')
        .select('id,kind,data,updated_at')
        .in('id', need.slice(i, i + 40));
      if (e2) throw e2;
      for (const r of data) {
        if (r.kind === 'meta') {
          const d = r.data || {};
          if (metaHash() !== SY.meta.h && (DB._metaM || 0) > r.updated_at) {
            mergeFolders(d, true);
            mergeProg(d);
            pulled++;
            continue;
          }
          mergeFolders(d, false);
          DB.best = d.best || {};
          {
            const ds = Object.assign({}, d.settings || {});
            if (!ds.themeV4) {
              delete ds.theme;
              delete ds.themeV3;
            }
            // settings saved before Night became the default (Dec 10, 2026) still say Charcoal: move them to Night once,
            // the same way core.js does for this device, so a cloud copy can't switch the look back
            if (!ds.themeV5) {
              if (ds.theme === 'charcoal') ds.theme = 'night';
              ds.themeV5 = 1;
            }
            DB.settings = Object.assign(DB.settings, ds);
          }
          mergeProg(d);
          DB._metaM = r.updated_at;
          SY.meta = { h: hashStr(JSON.stringify(d)), m: r.updated_at };
          seenMeta = metaHash();
          applyTheme();
          pulled++;
          continue;
        }
        const x = fixSet(r.data);
        x._m = r.updated_at;
        const k = DB.sets.findIndex(y => y.id === r.id);
        if (k >= 0) DB.sets[k] = x;
        else DB.sets.push(x);
        const h = setHash(x);
        SY.sets[r.id] = { h, m: r.updated_at };
        seen[r.id] = h;
        pulled++;
      }
    }
    // 2) push: upload sets that changed here, and deletions
    const up = [],
      ids = new Set(DB.sets.map(x => x.id));
    DB.sets.forEach(x => {
      const h = setHash(x);
      if (SY.sets[x.id]?.h !== h) {
        if (!x._m) x._m = Date.now();
        up.push({ row: { user_id: user.id, id: x.id, kind: 'set', data: x, deleted: false, updated_at: x._m }, h });
      }
    });
    Object.entries(SY.sets).forEach(([id, k]) => {
      if (!k.del && !ids.has(id))
        up.push({
          row: { user_id: user.id, id, kind: 'set', data: null, deleted: true, updated_at: Date.now() },
          h: '',
          del: 1,
        });
    });
    for (const mid of usedMedia()) {
      if (SY.media[mid]) continue;
      const u = await mediaGet(mid);
      if (u)
        up.push({
          row: { user_id: user.id, id: 'm:' + mid, kind: 'media', data: { u }, deleted: false, updated_at: Date.now() },
          media: mid,
        });
    }
    const mh = metaHash();
    if (mh !== SY.meta.h)
      up.push({
        row: {
          user_id: user.id,
          id: 'meta',
          kind: 'meta',
          data: metaObj(),
          deleted: false,
          updated_at: DB._metaM || Date.now(),
        },
        h: mh,
        meta: 1,
      });
    let batch = [],
      size = 0;
    const flush = async () => {
      if (!batch.length) return;
      const { error: e3 } = await sb.from('docs').upsert(
        batch.map(b => b.row),
        { onConflict: 'user_id,id' }
      );
      if (e3) throw e3;
      batch.forEach(b => {
        if (b.media) {
          SY.media[b.media] = 1;
          return;
        }
        if (b.meta) SY.meta = { h: b.h, m: b.row.updated_at };
        else SY.sets[b.row.id] = b.del ? { h: '', m: b.row.updated_at, del: 1 } : { h: b.h, m: b.row.updated_at };
      });
      saveSY();
      batch = [];
      size = 0;
    };
    for (const b of up) {
      const n = JSON.stringify(b.row).length;
      if (size && size + n > 800000) await flush();
      batch.push(b);
      size += n;
    }
    await flush();
    saveSY();
    saveNow();
    lastSync = Date.now();
    setSync('ok');
    if (pulled) refreshView();
  } catch (e) {
    console.warn('Sync failed', e);
    saveSY();
    setSync(navigator.onLine ? 'error' : 'offline', e.message || String(e));
  } finally {
    inSync = false;
    if (syncAgain) {
      syncAgain = false;
      scheduleSync(400);
    }
  }
}
function refreshView() {
  if (!$('#modal').hidden) return;
  const v = location.hash.replace(/^#\/?/, '').split('/')[0];
  if (['', 'set', 'folder', 'search', 'settings', 'library', 'progress', 'profile'].includes(v)) {
    const y = scrollY;
    route();
    scrollTo(0, y);
  } else toast('Synced new changes from your other devices');
}
function authModal() {
  if (!sb) return toast('Cloud sync isn’t available right now — check your internet connection.');
  if (user) return accountModal();
  modal(`<h3>Sign in to sync</h3><p class="muted sm" style="margin-top:-6px">Save your sets to your account and keep them in sync on every device. The sets on this device will be uploaded.</p>
    <button class="btn" id="aGoogle" style="width:100%;padding:11px"><svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg> Continue with Google</button>
    <div class="row muted sm" style="justify-content:center;margin:10px 0">or use email</div>
    <form id="authF" class="col"><input type="email" id="aE" placeholder="Email" autocomplete="email" required><input type="password" id="aP" placeholder="Password (at least 6 characters)" autocomplete="current-password" minlength="6" required>
    <div class="row between"><button type="button" class="btn ghost sm" id="aForgot">Forgot password?</button><div class="row"><button type="button" class="btn" id="aUp">Create account</button><button class="btn primary">Sign in</button></div></div>
    <p id="aMsg" class="sm" style="margin:0"></p></form>`);
  const msg = (t, bad) => {
    const m = $('#aMsg');
    m.textContent = t;
    m.style.color = bad ? 'var(--bad)' : 'var(--ok)';
  };
  const vals = () => ({ email: $('#aE').value.trim(), password: $('#aP').value });
  const busy = b => $$('#authF button').forEach(x => (x.disabled = b));
  $('#aGoogle').onclick = async () => {
    saveNow();
    $('#aGoogle').disabled = true;
    if (window.QC_IOS && window.webkit?.messageHandlers?.qc) {
      const { data, error } = await sb.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: APP_URL + 'auth-ios.html', skipBrowserRedirect: true },
      });
      if (error || !data?.url) {
        $('#aGoogle').disabled = false;
        return msg(error?.message || 'Could not start Google sign-in.', 1);
      }
      window.webkit.messageHandlers.qc.postMessage({ type: 'oauth', url: data.url });
      return;
    }
    const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: APP_URL } });
    if (error) {
      $('#aGoogle').disabled = false;
      msg(error.message, 1);
    }
  };
  $('#authF').onsubmit = async e => {
    e.preventDefault();
    busy(true);
    const { error } = await sb.auth.signInWithPassword(vals());
    busy(false);
    if (error) return msg(error.message, 1);
    closeModal(true);
    toast('Signed in — syncing your sets…');
  };
  $('#aUp').onclick = async () => {
    if (!$('#authF').reportValidity()) return;
    busy(true);
    const { data, error } = await sb.auth.signUp({ ...vals(), options: { emailRedirectTo: APP_URL } });
    busy(false);
    if (error) return msg(error.message, 1);
    if (data.session) {
      closeModal(true);
      toast('Account created — syncing your sets…');
    } else msg('Check your email and click the confirmation link, then sign in here.');
  };
  $('#aForgot').onclick = async () => {
    const email = $('#aE').value.trim();
    if (!email) return msg('Type your email first.', 1);
    busy(true);
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: APP_URL });
    busy(false);
    msg(error ? error.message : 'If that email has an account, a reset link is on its way.', !!error);
  };
}
function accountModal() {
  const st =
    {
      ok: '✓ Everything is saved to the cloud',
      busy: '⟳ Syncing…',
      offline: 'You’re offline — changes are saved on this device and will upload when you reconnect.',
      error: '⚠ The last sync failed — it will retry automatically.',
    }[syncState] || '';
  modal(`<h3>Cloud sync</h3><p style="margin-top:0">Signed in as <b>${esc(user.email)}</b></p><p class="muted sm">${st}${lastSync ? ` · last synced at ${new Date(lastSync).toLocaleTimeString([], { timeStyle: 'short' })}` : ''}</p>
    <div class="row end"><button class="btn danger" id="aOut">Sign out</button><button class="btn" id="aClose">Close</button><button class="btn primary" id="aSync">Sync now</button></div>`);
  $('#aClose').onclick = () => closeModal();
  $('#aSync').onclick = async () => {
    closeModal(true);
    await sync();
    toast(syncState === 'ok' ? 'Synced!' : 'Sync failed — it will retry automatically');
  };
  $('#aOut').onclick = async () => {
    closeModal(true);
    await sync();
    await sb.auth.signOut();
    SY = {};
    saveSY();
    toast('Signed out. Your sets stay on this device.');
    refreshView();
  };
}
function newPasswordModal() {
  modal(
    `<h3>Set a new password</h3><form id="npF" class="col"><input type="password" id="npP" placeholder="New password (at least 6 characters)" minlength="6" required autocomplete="new-password"><div class="row end"><button class="btn primary">Save password</button></div><p id="npM" class="sm" style="margin:0;color:var(--bad)"></p></form>`
  );
  $('#npF').onsubmit = async e => {
    e.preventDefault();
    const { error } = await sb.auth.updateUser({ password: $('#npP').value });
    if (error) $('#npM').textContent = error.message;
    else {
      closeModal(true);
      toast('Password updated');
    }
  };
}
function initSync() {
  if (sb || !window.supabase || !/^https:/.test(SB_URL)) return;
  // iPhone app: Google sign-in runs in Apple's secure sheet, then hands the result back here
  window.qcAuthCallback = async href => {
    const b = $('#aGoogle');
    if (b) b.disabled = false;
    if (!href) {
      return;
    }
    try {
      const u = new URL(href),
        h = new URLSearchParams(u.hash.slice(1)),
        q = u.searchParams,
        err = q.get('error_description') || h.get('error_description');
      if (err) throw new Error(err);
      let r;
      if (q.get('code')) r = await sb.auth.exchangeCodeForSession(q.get('code'));
      else if (h.get('access_token'))
        r = await sb.auth.setSession({ access_token: h.get('access_token'), refresh_token: h.get('refresh_token') });
      else throw new Error('Sign-in was not completed.');
      if (r.error) throw r.error;
      closeModal(true);
      toast('Signed in');
    } catch (e) {
      toast(e.message || 'Sign-in failed');
    }
  };
  sb = supabase.createClient(SB_URL, SB_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  });
  sb.auth.onAuthStateChange((ev, session) => {
    const was = user?.id;
    user = session?.user || null;
    setSync(user ? (syncState === 'off' ? 'busy' : syncState) : 'off');
    if (ev === 'PASSWORD_RECOVERY') setTimeout(newPasswordModal, 80);
    if (user && user.id !== was) {
      setTimeout(sync, 0);
      const h = $('#hello');
      if (h) h.textContent = greeting() + '.';
    }
    if ((user?.id || null) !== (was || null) && /^#\/(profile|settings)/.test(location.hash) && $('#modal').hidden)
      viewSettings();
    if (!user) clearTimeout(syncT);
  });
  sb.auth.getSession().then(() => {
    if (AUTH_IN_URL || /access_token=/.test(location.hash)) {
      history.replaceState(null, '', location.pathname + '#/');
      route();
    }
  });
}
setInterval(() => {
  if (user && document.visibilityState === 'visible') sync();
}, 60000);
document.addEventListener('visibilitychange', () => {
  if (!user) return;
  if (document.visibilityState === 'visible') scheduleSync(300);
  else sync();
});
addEventListener('online', () => {
  if (user) sync();
});
addEventListener('offline', () => {
  if (user) setSync('offline');
});
