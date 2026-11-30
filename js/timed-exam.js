'use strict';
/* ========== timed exam (route #/sim) ========== */
function viewSim(s) {
  const cards = pool(s).filter(c => c.term.trim() && c.def.trim());
  if (cards.length < 2) return shell(s, 'Simulator', {}, emptyStudy(s));
  shell(s, V('Training Simulator', 'Timed exam'), {}, `<div id="stage"></div>`);
  const stage = $('#stage'),
    key = s.id + ':sim';
  let tmr = null;
  onCleanup(() => clearInterval(tmr));
  const STAGES = [
    { name: 'Warm-up', type: 'mc', sec: 20 },
    { name: 'Pressure', type: 'mc', sec: 12 },
    { name: 'Typed answers', type: 'written', sec: 25 },
  ];
  function intro() {
    const best = DB.best[key];
    stage.innerHTML = `<div class="card qcard" style="max-width:560px;margin:16px auto"><h2 style="margin-top:0">${V('Training Simulator', 'Timed exam')}</h2>
      <p class="muted">Three stages that get harder: multiple choice with 20 seconds, then 12 seconds, then typed answers with 25 seconds. Fast answers and streaks score more. Running out of time counts as a miss.</p>
      <label class="opt"><span>Questions <span class="muted sm">(max ${cards.length})</span></span><input type="number" id="simN" min="3" max="${cards.length}" value="${Math.min(15, cards.length)}" style="width:100px"></label>
      ${best ? `<p>Best score: <b>${best.toLocaleString()}</b></p>` : ''}
      <div class="row end"><button class="btn primary big" id="simGo">Start <kbd>Enter</kbd></button></div></div>`;
    const go = () => run(Math.max(3, Math.min(cards.length, parseInt($('#simN').value) || 10)));
    $('#simGo').onclick = go;
    setKeys(e => {
      if (e.key === 'Enter' && !isTyping(e)) {
        e.preventDefault();
        go();
      }
    });
  }
  function run(n) {
    const qs = sample(cards, n);
    let i = 0,
      score = 0,
      streak = 0,
      bestStreak = 0;
    const res = [];
    const ask = () => {
      if (i >= qs.length) return results();
      const st = STAGES[Math.min(2, Math.floor(i / (n / 3)))],
        c = qs[i],
        q = qa(s, c);
      let left = st.sec,
        t0 = performance.now(),
        answered = false;
      stage.innerHTML = `<div class="simhud"><span>${st.name} · ${i + 1}/${n}</span><span>Streak ×${(1 + Math.min(streak, 10) * 0.1).toFixed(1)}</span><span>Score <b id="simS">${score.toLocaleString()}</b></span></div><div class="simbar"><i id="simT"></i></div><div id="simQ"></div>`;
      const ctl = presentQ(
        $('#simQ'),
        s,
        c,
        q,
        st.type,
        () => {
          i++;
          ask();
        },
        st.name,
        ok => {
          answered = true;
          clearInterval(tmr);
          const dt = (performance.now() - t0) / 1000;
          if (ok) {
            streak++;
            bestStreak = Math.max(bestStreak, streak);
            const pts = Math.round((100 + Math.max(0, st.sec - dt) * 10) * (1 + Math.min(streak - 1, 10) * 0.1));
            score += pts;
          } else streak = 0;
          res.push({ c, q, ok, dt, stage: st.name });
          $('#simS').textContent = score.toLocaleString();
        }
      );
      const bar = $('#simT');
      bar.style.transition = 'none';
      bar.style.width = '100%';
      void bar.offsetWidth;
      bar.style.transition = `width ${st.sec}s linear`;
      bar.style.width = '0%';
      clearInterval(tmr);
      tmr = setInterval(() => {
        left -= 0.25;
        if (left <= 0 && !answered) {
          clearInterval(tmr);
          ctl.timeout();
        }
      }, 250);
    };
    ask();
    function results() {
      clearInterval(tmr);
      setKeys(null);
      const ok = res.filter(r => r.ok).length,
        avg = res.reduce((a, r) => a + r.dt, 0) / res.length,
        best = DB.best[key] || 0,
        rec = score > best;
      if (rec) {
        DB.best[key] = score;
        save();
      }
      if (ok / res.length >= 0.8 || rec) touch(s);
      stage.innerHTML = `<div class="card score"><div class="ring" style="--p:${Math.round((ok / res.length) * 100)}">${Math.round((ok / res.length) * 100)}%</div><div><h2 style="margin:0 0 4px">${rec ? 'New best score' : 'Simulation complete'}: ${score.toLocaleString()}</h2><p style="margin:0 0 10px">${ok}/${res.length} correct · ${avg.toFixed(1)}s average · best streak ${bestStreak}</p><div class="row"><button class="btn primary" id="simAgain">Run again</button><a class="btn" href="#/detective">${V('Detective Mode', 'Weak spots')}</a></div></div></div>
        <div class="casestats card" style="margin-top:14px">${STAGES.map(st => {
          const r = res.filter(x => x.stage === st.name);
          return `<div><b>${r.length ? Math.round((r.filter(x => x.ok).length / r.length) * 100) : 0}%</b><small>${st.name} (${r.length})</small></div>`;
        }).join('')}<div><b>${avg.toFixed(1)}s</b><small>avg response</small></div></div>
        ${
          res.some(r => !r.ok)
            ? `<h2>Missed</h2><div class="card terms" style="padding:0">${res
                .filter(r => !r.ok)
                .map(
                  r =>
                    `<div class="t"><div class="tt">${nl(r.q.prompt)}</div><div>${nl(r.q.answer)}</div><span class="muted sm">${r.stage}</span></div>`
                )
                .join('')}</div>`
            : ''
        }`;
      $('#simAgain').onclick = intro;
    }
  }
  intro();
}
/* ========== exam plan (exam dates) ========== */
function examPlan(s) {
  if (!featureOn('examPlan') || !s.exam) return null;
  const days = Math.round((new Date(s.exam + 'T00:00') - new Date(ymd() + 'T00:00')) / DAY);
  if (days < 0) return null;
  const left = s.cards.filter(c => status(c) !== 'master').length,
    per = Math.ceil(left / Math.max(1, days)),
    today = ymd();
  const done = s.cards.filter(c => c.mAt && ymd(new Date(c.mAt)) === today).length;
  return { days, left, per, done };
}
