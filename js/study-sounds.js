'use strict';
/* ========== ambience (generated in the browser, no audio files) ========== */
const AMB = { ctx: null, on: false };
/* sound graph, usable with a live or an offline AudioContext */
function ambGraph(ctx, dest) {
  const G = { ctx },
    sr = ctx.sampleRate,
    len = sr * 6;
  const lim = ctx.createDynamicsCompressor();
  lim.threshold.value = -3;
  lim.knee.value = 0;
  lim.ratio.value = 20;
  lim.attack.value = 0.002;
  lim.release.value = 0.25;
  lim.connect(dest);
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -18;
  comp.ratio.value = 4;
  comp.connect(lim);
  G.master = ctx.createGain();
  G.master.gain.value = 0;
  G.master.connect(comp);
  G.out = ctx.createGain();
  G.out.gain.value = 0.75;
  G.out.connect(G.master);
  const mk = fn => {
    const b = ctx.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) fn(b.getChannelData(ch));
    return b;
  };
  G.white = mk(d => {
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  });
  G.pink = mk(d => {
    let b0 = 0,
      b1 = 0,
      b2 = 0,
      b3 = 0,
      b4 = 0,
      b5 = 0,
      b6 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + w * 0.0555179;
      b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.969 * b2 + w * 0.153852;
      b3 = 0.8665 * b3 + w * 0.3104856;
      b4 = 0.55 * b4 + w * 0.5329522;
      b5 = -0.7616 * b5 - w * 0.016898;
      d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
      b6 = w * 0.115926;
    }
  });
  G.brown = mk(d => {
    let l = 0;
    for (let i = 0; i < len; i++) {
      l = (l + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      d[i] = l * 3.5;
    }
  });
  const loop = b => {
    const n = ctx.createBufferSource();
    n.buffer = b;
    n.loop = true;
    n.start(0, Math.random() * 4);
    return n;
  };
  const filt = (type, f, q) => {
    const x = ctx.createBiquadFilter();
    x.type = type;
    x.frequency.value = f;
    if (q != null) x.Q.value = q;
    return x;
  };
  const gain = v => {
    const g = ctx.createGain();
    g.gain.value = v;
    return g;
  };
  // rain: soft wash + body + faint hiss + individual drops
  G.rain = gain(0);
  G.rain.connect(G.out);
  const washLP = filt('lowpass', 1500, 0.4);
  loop(G.pink).connect(filt('highpass', 220)).connect(washLP).connect(gain(0.85)).connect(G.rain);
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.06;
  const lg = gain(380);
  lfo.connect(lg).connect(washLP.frequency);
  lfo.start();
  const swell = gain(0.85),
    lfo2 = ctx.createOscillator();
  lfo2.frequency.value = 0.11;
  const l2g = gain(0.15);
  lfo2.connect(l2g).connect(swell.gain);
  lfo2.start();
  loop(G.brown).connect(filt('lowpass', 260)).connect(swell).connect(G.rain);
  loop(G.white)
    .connect(filt('bandpass', 4800, 0.8))
    .connect(gain(0.025))
    .connect(G.rain);
  G.drops = gain(1);
  G.drops.connect(G.rain);
  // echo space for thunder
  const ir = ctx.createBuffer(2, sr * 4, sr);
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch),
      n = d.length;
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3);
  }
  const verb = ctx.createConvolver();
  verb.buffer = ir;
  verb.connect(gain(0.55)).connect(G.out);
  G.thunder = gain(1);
  G.thunder.connect(G.out);
  G.thunder.connect(verb);
  // computer hum
  G.hum = gain(0);
  [
    [55, 0.5],
    [110, 0.2],
    [165, 0.06],
  ].forEach(([f, g]) => {
    const o = ctx.createOscillator();
    o.frequency.value = f;
    o.connect(gain(g)).connect(G.hum);
    o.start();
  });
  loop(G.pink)
    .connect(filt('bandpass', 900, 1.2))
    .connect(gain(0.06))
    .connect(G.hum);
  G.hum.connect(G.out);
  G.next = 0;
  return G;
}
function rainDrop(G, t) {
  const ctx = G.ctx,
    pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null,
    r = Math.random();
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  if (pan) {
    pan.pan.value = Math.random() * 1.8 - 0.9;
    g.connect(pan).connect(G.drops);
  } else g.connect(G.drops);
  if (r < 0.28) {
    // "plip": a tiny bubble whose pitch rises, the sound of a drop landing in water
    const o = ctx.createOscillator(),
      f0 = 900 + Math.random() * 2200,
      d = 0.018 + Math.random() * 0.03,
      pk = 0.03 + Math.random() * 0.05;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f0 * (1.6 + Math.random()), t + d);
    g.gain.linearRampToValueAtTime(pk, t + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g);
    o.start(t);
    o.stop(t + d + 0.01);
  } else {
    // "tap": a short soft impact on a surface
    const heavy = r > 0.9,
      n = ctx.createBufferSource(),
      f = ctx.createBiquadFilter();
    n.buffer = G.white;
    f.type = 'bandpass';
    f.frequency.value = heavy ? 450 + Math.random() * 700 : 1200 + Math.random() * 3000;
    f.Q.value = heavy ? 1.5 + Math.random() * 2 : 2 + Math.random() * 4;
    const d = heavy ? 0.05 + Math.random() * 0.07 : 0.006 + Math.random() * 0.022,
      pk = (heavy ? 0.22 : 0.09) * (0.25 + Math.random() * 0.75);
    g.gain.linearRampToValueAtTime(pk, t + 0.0012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.0012 + d);
    n.connect(f).connect(g);
    n.start(t, Math.random() * 5, d + 0.02);
  }
}
function scheduleDrops(G, until, level) {
  const rate = 18 + level * 60;
  if (G.next < G.ctx.currentTime) G.next = G.ctx.currentTime;
  while (G.next < until) {
    G.next += -Math.log(1 - Math.random()) / rate;
    rainDrop(G, G.next);
  }
}
function thunderAt(G, t, v, dist) {
  const ctx = G.ctx;
  dist = dist ?? Math.random();
  const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain();
  if (pan.pan) pan.pan.value = Math.random() * 1.4 - 0.7;
  pan.connect(G.thunder);
  const near = 1 - dist,
    dur = 5 + Math.random() * 4 + dist * 3;
  if (dist < 0.45) {
    // close strike: a sharp crack before the rumble
    [0, 0.07 + Math.random() * 0.06].forEach((off, k) => {
      const n = ctx.createBufferSource(),
        f = ctx.createBiquadFilter(),
        g = ctx.createGain();
      n.buffer = G.white;
      f.type = 'highpass';
      f.frequency.value = 500 + Math.random() * 500;
      const pk = v * near * (k ? 0.55 : 0.9);
      g.gain.setValueAtTime(0, t + off);
      g.gain.linearRampToValueAtTime(pk, t + off + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + off + 0.25 + Math.random() * 0.2);
      n.connect(f).connect(g).connect(pan);
      n.start(t + off, Math.random() * 4, 0.6);
    });
  }
  const n = ctx.createBufferSource();
  n.buffer = G.brown;
  n.loop = true;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.Q.value = 0.7;
  lp.frequency.setValueAtTime(260 + near * 500, t);
  lp.frequency.exponentialRampToValueAtTime(60, t + dur);
  const sh = ctx.createWaveShaper(),
    cv = new Float32Array(1024);
  for (let i = 0; i < 1024; i++) {
    const x = i / 511.5 - 1;
    cv[i] = Math.tanh(x * 2.2);
  }
  sh.curve = cv;
  const g = ctx.createGain(),
    start = t + (dist < 0.45 ? 0.05 : 0.2 + dist * 0.5);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.setValueAtTime(0.0001, start);
  let tk = start;
  const rolls = 4 + Math.floor(Math.random() * 4);
  for (let k = 0; k < rolls; k++) {
    tk += k ? 0.35 + Math.random() * 1.1 : 0.08;
    const pk = v * (0.75 + near * 0.95) * (0.55 + Math.random() * 0.45) * Math.pow(0.84, k);
    g.gain.linearRampToValueAtTime(pk, tk);
    g.gain.linearRampToValueAtTime(pk * (0.25 + Math.random() * 0.2), tk + 0.3 + Math.random() * 0.4);
  }
  g.gain.exponentialRampToValueAtTime(0.0001, Math.max(tk + 1.5, start + dur));
  n.connect(lp).connect(sh).connect(g).connect(pan);
  n.start(t, Math.random() * 4);
  n.stop(Math.max(tk + 1.6, start + dur) + 0.1);
}
/* Real recordings (CC0 / public domain, from Freesound — see sounds/CREDITS.md).
   Each file is a seamless loop followed by 0.4 s of its own beginning, so the loop runs from 0.1 s to 0.1 s + len. */
const SOUNDS = {
  rain: { url: 'sounds/rain.mp3', len: 46, gain: 3 },
  fire: { url: 'sounds/fire.mp3', len: 70, gain: 1.4 },
  cafe: { url: 'sounds/cafe.mp3', len: 55.5, gain: 2 },
};
const AMB_MIX = ['rain', 'fire', 'cafe', 'thunder', 'hum'];
const AMB_PRESETS = [
  ['Rainy night', { rain: 0.7, fire: 0, cafe: 0, thunder: 0.55, hum: 0 }],
  ['Fireside', { rain: 0.3, fire: 0.8, cafe: 0, thunder: 0, hum: 0 }],
  ['Coffee shop', { rain: 0, fire: 0, cafe: 0.75, thunder: 0, hum: 0 }],
  ['Cozy café', { rain: 0.4, fire: 0.35, cafe: 0.55, thunder: 0, hum: 0 }],
  ['Deep focus', { rain: 0.55, fire: 0, cafe: 0, thunder: 0, hum: 0.35 }],
];
function ambLoad(k) {
  const S = SOUNDS[k];
  if (!S || !AMB.ctx) return;
  if (S.state === 'ready' || S.state === 'loading' || S.state === 'error') return;
  S.state = 'loading';
  ambPanelRefresh();
  fetch(S.url)
    .then(r => {
      if (!r.ok) throw new Error(r.status);
      return r.arrayBuffer();
    })
    .then(
      b =>
        new Promise((res, rej) => {
          const p = AMB.ctx.decodeAudioData(b, res, rej);
          if (p && p.catch) p.catch(rej);
        })
    )
    .then(buf => {
      const ctx = AMB.ctx,
        src = ctx.createBufferSource(),
        g = ctx.createGain();
      g.gain.value = 0;
      src.buffer = buf;
      src.loop = true;
      src.loopStart = 0.1;
      src.loopEnd = Math.min(buf.duration, 0.1 + S.len);
      src.connect(g).connect(AMB.G.out);
      src.start(0, 0.1 + Math.random() * S.len * 0.9);
      S.src = src;
      S.g = g;
      S.state = 'ready';
      ambVol(true);
      ambPanelRefresh();
    })
    .catch(e => {
      console.warn('sound', k, e);
      S.state = 'error';
      ambVol(true);
      ambPanelRefresh();
    });
}
function ambStart() {
  DB.settings.amb.on = true;
  save();
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return toast('Your browser can’t play sound');
  if (!AMB.ctx) {
    const ctx = new Ctx();
    AMB.ctx = ctx;
    AMB.G = ambGraph(ctx, ctx.destination);
    // generated drops only when the rain recording couldn't load (offline on first use)
    AMB.timer = setInterval(() => {
      const a = DB.settings.amb;
      if (AMB.on && ctx.state === 'running' && a.rain > 0 && SOUNDS.rain.state === 'error')
        scheduleDrops(AMB.G, ctx.currentTime + 0.2, a.rain);
    }, 80);
    // distant thunder now and then, on every theme (Midnight also adds thunder after each lightning flash)
    AMB.rumble = setInterval(() => {
      if (AMB.on && DB.settings.amb.thunder > 0 && Date.now() - (AMB.lastThunder || 0) > 45000 && Math.random() < 0.18)
        thunder(0.45 + Math.random() * 0.5);
    }, 10000);
  }
  for (const k in SOUNDS) if (SOUNDS[k].state === 'error') SOUNDS[k].state = '';
  clearTimeout(AMB.stopT);
  AMB.on = true;
  AMB.ctx.resume();
  const t = AMB.ctx.currentTime,
    m = AMB.G.master.gain;
  m.cancelScheduledValues(t);
  m.setValueAtTime(m.value, t);
  m.linearRampToValueAtTime(1, t + 1.2);
  ambVol();
}
function ambStop() {
  if (AMB.ctx) {
    const c = AMB.ctx,
      t = c.currentTime,
      m = AMB.G.master.gain;
    m.cancelScheduledValues(t);
    m.setValueAtTime(m.value, t);
    m.linearRampToValueAtTime(0, t + 0.6);
    clearTimeout(AMB.stopT);
    AMB.stopT = setTimeout(() => {
      if (!AMB.on) {
        c.suspend();
        if (AMB.el) AMB.el.pause();
      }
    }, 700);
  } else if (AMB.el) AMB.el.pause();
  AMB.on = false;
  DB.settings.amb.on = false;
  save();
  ambBtn();
  hideAmbHint();
}
/* default-on sound: browsers only allow audio after the visitor's first click, tap or key press */
/* iPhone: play as media (like music/video) so the silent switch doesn't mute it */
function mediaSession() {
  try {
    if (navigator.audioSession && navigator.audioSession.type !== 'playback') navigator.audioSession.type = 'playback';
  } catch (e) {}
}
function silentWav() {
  const sr = 8000,
    n = sr,
    b = new ArrayBuffer(44 + n * 2),
    d = new DataView(b);
  let o = 0;
  const w = t => {
    for (const ch of t) d.setUint8(o++, ch.charCodeAt(0));
  };
  w('RIFF');
  d.setUint32(o, 36 + n * 2, true);
  o += 4;
  w('WAVEfmt ');
  d.setUint32(o, 16, true);
  o += 4;
  d.setUint16(o, 1, true);
  o += 2;
  d.setUint16(o, 1, true);
  o += 2;
  d.setUint32(o, sr, true);
  o += 4;
  d.setUint32(o, sr * 2, true);
  o += 4;
  d.setUint16(o, 2, true);
  o += 2;
  d.setUint16(o, 16, true);
  o += 2;
  w('data');
  d.setUint32(o, n * 2, true);
  return URL.createObjectURL(new Blob([b], { type: 'audio/wav' }));
}
function mediaUnlock() {
  mediaSession();
  if (!AMB.el) {
    const a = document.createElement('audio');
    a.src = silentWav();
    a.loop = true;
    a.setAttribute('playsinline', '');
    a.preload = 'auto';
    AMB.el = a;
  }
  const pr = AMB.el.play();
  if (pr && pr.catch) pr.catch(() => {});
}
const GESTURES = ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'];
function ambAutostart() {
  if (!featureOn('studySounds') || !DB.settings.amb.on) return;
  mediaSession();
  ambStart();
  const go = e => {
    if (e && e.target && e.target.closest && e.target.closest('#ambHint')) return;
    if (!DB.settings.amb.on) {
      done();
      return;
    }
    mediaUnlock();
    if (AMB.ctx && AMB.ctx.state !== 'running')
      AMB.ctx
        .resume()
        .then(() => {
          if (AMB.ctx.state === 'running') {
            done();
            ambHintText();
          }
        })
        .catch(() => {});
    else {
      done();
      ambHintText();
    }
  };
  const done = () => GESTURES.forEach(ev => document.removeEventListener(ev, go, true));
  AMB.unarm = done;
  GESTURES.forEach(ev => document.addEventListener(ev, go, true));
  if (AMB.ctx)
    AMB.ctx.onstatechange = () => {
      ambBtn();
      ambHintText();
    };
}
function ambHintText(force) {
  const h = $('#ambHint');
  if (!h || h.hidden || (!force && !h.classList.contains('show'))) return;
  const t0 = $('#hintT', h),
    d0 = $('#hintD', h);
  if (!DB.settings.amb.on) {
    if (t0) {
      t0.textContent = 'Sound is off';
      d0.textContent =
        'Turn on rain, a fireplace or café sounds while you study. You can change this anytime with the headphones button.';
    }
    return;
  }
  const on = AMB.ctx && AMB.ctx.state === 'running';
  const t = $('#hintT', h),
    d = $('#hintD', h);
  if (!t) return;
  t.textContent = on ? 'Study sounds are on' : 'Tap anywhere to start your study sounds';
  d.textContent = on
    ? 'If you don’t like the sound, you can turn it off here anytime.'
    : 'Browsers wait for your first tap before playing sound. If you don’t like it, turn it off here.';
}
function showAmbHint() {
  const h = $('#ambHint'),
    b = $('#ambBtn');
  if (!h || !b) return;
  const on = DB.settings.amb.on;
  h.innerHTML = `<div class="row" style="gap:10px;align-items:flex-start">${icon('head', 22)}<div><b id="hintT"></b><div class="sm muted" id="hintD"></div></div></div><div class="row end" style="margin-top:10px">${on ? '<button class="btn sm" id="hintOff">Turn sound off</button><button class="btn sm primary" id="hintOk">Keep it</button>' : '<button class="btn sm" id="hintKeepOff">Keep it off</button><button class="btn sm primary" id="hintOn">Turn sound on</button>'}</div>`;
  const place = () => {
    const r = b.getBoundingClientRect(),
      w = h.offsetWidth || 330;
    if (b.closest('#side')) {
      h.classList.add('side');
      h.style.left = r.right + 14 + 'px';
      h.style.right = 'auto';
      h.style.top = Math.max(8, r.bottom - (h.offsetHeight || 120)) + 'px';
      return;
    }
    h.classList.remove('side');
    const left = Math.max(8, Math.min(r.right + 14 - w, innerWidth - w - 8));
    h.style.top = r.bottom + 12 + 'px';
    h.style.left = left + 'px';
    h.style.right = 'auto';
    h.style.setProperty('--ax', r.left + r.width / 2 - left - 7 + 'px');
  };
  h.hidden = false;
  place();
  ambHintText(true);
  requestAnimationFrame(() => h.classList.add('show'));
  addEventListener('resize', place);
  if (on) {
    $('#hintOff').onclick = () => {
      if (AMB.unarm) AMB.unarm();
      ambStop();
      hideAmbHint();
      toast('Sound off. Turn it back on with the headphones button.');
    };
    $('#hintOk').onclick = () => {
      mediaUnlock();
      if (AMB.ctx) AMB.ctx.resume();
      if (AMB.unarm) AMB.unarm();
      hideAmbHint();
    };
  } else {
    $('#hintOn').onclick = () => {
      mediaUnlock();
      ambStart();
      if (AMB.ctx) {
        AMB.ctx.resume();
        AMB.ctx.onstatechange = () => ambBtn();
      }
      hideAmbHint();
      toast('Sound on');
    };
    $('#hintKeepOff').onclick = () => hideAmbHint();
  }
  clearTimeout(AMB.hintT);
  AMB.hintT = setTimeout(hideAmbHint, 12000);
}
function hideAmbHint() {
  const h = $('#ambHint');
  if (!h || h.hidden) return;
  h.classList.remove('show');
  setTimeout(() => {
    h.hidden = true;
  }, 300);
}
function ambVol(slow) {
  if (!AMB.ctx) return;
  const a = DB.settings.amb,
    t = AMB.ctx.currentTime,
    tc = slow ? 0.8 : 0.25;
  for (const k in SOUNDS) {
    const S = SOUNDS[k];
    if (a[k] > 0 && AMB.on) ambLoad(k);
    if (S.g) S.g.gain.setTargetAtTime(S.gain * a[k] * a[k], t, tc);
  }
  AMB.G.rain.gain.setTargetAtTime(SOUNDS.rain.state === 'error' ? a.rain * 0.55 : 0, t, tc);
  AMB.G.hum.gain.setTargetAtTime(a.hum * 0.12, t, tc);
  AMB.G.thunder.gain.setTargetAtTime(a.thunder, t, 0.1);
  ambBtn();
}
function thunder(dist) {
  if (!AMB.on || !AMB.ctx || !DB.settings.amb.thunder) return;
  AMB.lastThunder = Date.now();
  thunderAt(AMB.G, AMB.ctx.currentTime + 0.02, 1, dist);
}
window.onLightning = () => {
  const d = Math.random();
  setTimeout(() => thunder(d), 300 + d * 3500);
};
function ambBtn() {
  const b = $('#ambBtn');
  if (b) {
    b.innerHTML = icon('head', 20);
    b.classList.toggle('amb-on', AMB.on && !!AMB.ctx && AMB.ctx.state === 'running');
    b.classList.toggle('amb-wait', AMB.on && (!AMB.ctx || AMB.ctx.state !== 'running'));
  }
}
const AMB_LABEL = { rain: 'Rain', fire: 'Fireplace', cafe: 'Café', thunder: 'Thunder', hum: 'Computer hum' };
const ambMatch = m => AMB_MIX.every(k => Math.abs((m[k] || 0) - (DB.settings.amb[k] || 0)) < 0.03);
function ambApply(mix) {
  const a = DB.settings.amb;
  AMB_MIX.forEach(k => (a[k] = mix[k] || 0));
  save();
  if (!AMB.on) {
    mediaUnlock();
    ambStart();
  } else {
    for (const k in SOUNDS) if (SOUNDS[k].state === 'error') SOUNDS[k].state = '';
    ambVol(true);
  }
  ambPanel(true);
}
function ambPanelRefresh() {
  const p = $('#ambPanel');
  if (!p || p.hidden) return;
  AMB_MIX.forEach(k => {
    const el = $(`[data-st="${k}"]`, p),
      S = SOUNDS[k];
    if (el)
      el.textContent =
        S && S.state === 'loading'
          ? 'Loading…'
          : S && S.state === 'error'
            ? k === 'rain'
              ? 'Offline: using generated rain'
              : 'Couldn’t load. Check your connection.'
            : '';
  });
  $$('[data-pre]', p).forEach(b => {
    const m =
      b.dataset.pre === 'mine' ? (DB.settings.amb.mine[+b.dataset.i] || {}).mix : AMB_PRESETS[+b.dataset.pre][1];
    b.classList.toggle('on', !!m && ambMatch(m));
  });
}
function ambPanel(keep) {
  const p = $('#ambPanel');
  if (!keep && !p.hidden) {
    p.hidden = true;
    return;
  }
  const a = DB.settings.amb,
    mine = a.mine;
  p.innerHTML = `<div class="row between"><b>Study sounds</b><button class="btn sm ${AMB.on ? '' : 'primary'}" id="ambToggle">${AMB.on ? 'Pause' : 'Play'}</button></div>
    <div class="chips amb-pre" style="margin:12px 0 4px">${AMB_PRESETS.map(([n], i) => `<button class="chip" data-pre="${i}">${n}</button>`).join('')}${mine.map((m, i) => `<span class="chip mine" role="button" tabindex="0" data-pre="mine" data-i="${i}">${esc(m.name)}<button class="x" data-del="${i}" aria-label="Delete ${esc(m.name)}">×</button></span>`).join('')}</div>
    ${AMB_MIX.map(k => `<label class="opt amb-row"><span>${AMB_LABEL[k]}<small class="muted" data-st="${k}"></small></span><input type="range" min="0" max="1" step="0.05" value="${a[k] || 0}" data-amb="${k}" aria-label="${AMB_LABEL[k]} volume"></label>`).join('')}
    <div class="row" style="margin-top:10px"><button class="btn sm" id="ambSave">Save this mix</button></div>
    <p class="muted sm" style="margin:8px 0 0">Real recordings, free to use (public domain, from Freesound). Thunder rolls in now and then, and follows the lightning in Midnight.</p>`;
  p.hidden = false;
  ambPanelRefresh();
  $('#ambToggle').onclick = () => {
    if (AMB.on) ambStop();
    else {
      mediaUnlock();
      ambStart();
    }
    ambPanel(true);
  };
  $$('[data-amb]', p).forEach(r => {
    r.oninput = () => {
      a[r.dataset.amb] = +r.value;
      save();
      if (AMB.on) ambVol();
      ambPanelRefresh();
    };
    r.onchange = () => {
      if (r.dataset.amb === 'thunder' && AMB.on && +r.value > 0) thunder(0.3);
    };
  });
  $$('[data-pre]', p).forEach(b => {
    const go = e => {
      if (e.target.closest('[data-del]')) return;
      const m = b.dataset.pre === 'mine' ? mine[+b.dataset.i].mix : AMB_PRESETS[+b.dataset.pre][1];
      ambApply(m);
    };
    b.onclick = go;
    b.onkeydown = e => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        go(e);
      }
    };
  });
  $$('[data-del]', p).forEach(
    b =>
      (b.onclick = e => {
        e.stopPropagation();
        mine.splice(+b.dataset.del, 1);
        save();
        ambPanel(true);
      })
  );
  $('#ambSave').onclick = () => {
    if (AMB_MIX.every(k => !a[k])) return toast('Turn up at least one sound first');
    if (mine.length >= 6) return toast('You can keep up to 6 mixes. Delete one first.');
    ambNameMix(name => {
      mine.push({ name, mix: Object.fromEntries(AMB_MIX.map(k => [k, a[k] || 0])) });
      save();
      ambPanel(true);
      toast('Mix saved');
    });
  };
}
function ambNameMix(done) {
  const p = $('#ambPanel'),
    row = $('#ambSave', p).parentElement;
  row.innerHTML = `<input id="ambName" maxlength="24" placeholder="Name this mix" value="My mix ${DB.settings.amb.mine.length + 1}" style="flex:1"><button class="btn sm primary" id="ambNameOk">Save</button>`;
  const i = $('#ambName', p);
  i.focus();
  i.select();
  const ok = () => {
    const n = i.value.trim();
    if (!n) return toast('Give the mix a name');
    done(n);
  };
  $('#ambNameOk', p).onclick = ok;
  i.onkeydown = e => {
    if (e.key === 'Enter') ok();
    if (e.key === 'Escape') ambPanel(true);
  };
}
document.addEventListener('mousedown', e => {
  const p = $('#ambPanel');
  if (!p.hidden && !e.target.closest('#ambPanel,#ambBtn')) p.hidden = true;
});
