/* 召喚オートバトル 試作 — 画面と操作。戦闘の中身は sim.js。 */
{
  const S = window.Sim, T = S.TYPES;
  const $ = id => document.getElementById(id);
  const cv = $('cv'), ctx = cv.getContext('2d');
  const clone = o => JSON.parse(JSON.stringify(o));
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const KEYS = S.TYPE_KEYS;
  const ROUND_HEAT = r => 2 + r;

  // ---------- 状態 ----------
  let g, pending, hist, phase, cur, sel, tries, lastLossAt, retryLog, viewRound, playTick, speed = 2, playing = true, hover = null, rafId = 0;
  let floodOpt = true, bunshinPos = { x: 200, y: 280 };

  function newRun(keepTries) {
    g = S.newGame({ flood: floodOpt });
    g.bunshin = clone(bunshinPos);
    pending = []; hist = []; cur = null; phase = 'prep'; viewRound = null;
    if (!keepTries) { tries = 1; retryLog = []; }
    sel = sel || { t: 'chainsaw', m: 'jin' };
  }

  // ---------- 保存（再読み込みで準備画面に戻る） ----------
  function snap() {
    return {
      v: 1, g, pending, tries, retryLog, floodOpt, bunshinPos, speed,
      hist: hist.map(h => Object.assign({}, h, { res: Object.assign({}, h.res, { frames: null, deaths: [] }) }))
    };
  }
  function boot(d) {
    newRun();
    if (d && d.v === 1 && d.g) {
      ({ g, pending, tries, retryLog, floodOpt, bunshinPos } = d);
      speed = d.speed || 2; hist = d.hist || [];
      phase = g.over ? 'end' : 'prep';
    }
    window.claude?.hot?.snapshot?.(() => snap());
    buildCards(); render(); resize();
    if (phase === 'end') showEnd();
  }

  // ---------- 表示用の小物 ----------
  const sideName = s => s ? '氷屋' : '便利屋';
  const modeName = m => ({ jin: '陣', word: '一言', bunshin: '分身', passive: 'パッシブ' }[m]);
  const killerName = k => k === 'heat' ? '猛暑日（パッシブ）' : T[k] ? T[k].name : k;
  const manaLeft = () => g.mana[0] - pending.reduce((a, o) => a + S.orderCost(o), 0);
  const fmt = n => Math.round(n).toLocaleString('ja-JP');

  function pendingValid(x, y, m) {
    const z = S.ZONE[0];
    if (x < z[0] || x > z[1] || y < 16 || y > S.H - 16) return '自陣（左側）にだけ置けます';
    if (m === 'jin') {
      const all = g.jins.filter(j => !j.side).concat(pending.filter(o => o.m === 'jin'));
      if (all.some(j => Math.hypot(j.x - x, j.y - y) < 34)) return 'ほかの陣と近すぎます';
    }
    if (S.orderCost({ m, t: sel.t }) > manaLeft()) return '魔力が足りません';
    return '';
  }

  // ---------- カード ----------
  function buildCards() {
    const list = S.PLAYER_CARDS.map((k, i) => {
      const d = T[k];
      return `<div class="uc${sel.t === k ? ' sel' : ''}" data-t="${k}">
        <h3><i style="background:${d.color}"></i>${i + 1}. ${d.name}<small style="font-weight:500;font-size:13px;color:var(--mute)">×${d.count}</small></h3>
        <p>${d.rule}</p>
        <p>強い：${d.strong}<br>弱い：${d.weak}</p>
        <p>体力 ${d.hp}・重さ ${d.weight}${d.flying ? '・飛ぶ' : ''}</p>
        <div class="btns">
          <button data-t="${k}" data-m="jin" class="${sel.t === k && sel.m === 'jin' ? 'on' : ''}">陣 ${d.jin}</button>
          <button data-t="${k}" data-m="word" class="${sel.t === k && sel.m === 'word' ? 'on' : ''}">一言 ${d.word}</button>
        </div></div>`;
    });
    const b = T.bunshin;
    if (g.round === 1 && phase === 'prep') list.push(`<div class="uc${sel.m === 'bunshin' ? ' sel' : ''}">
        <h3><i style="background:${b.color}"></i>分身（支援型）<small style="font-weight:500;font-size:13px;color:var(--mute)">×${b.count}・無料</small></h3>
        <p>${b.rule}</p>
        <p>毎ラウンド必ず出る。場所を選べるのは1ラウンド目だけ。</p>
        <div class="btns"><button data-m="bunshin" class="${sel.m === 'bunshin' ? 'on' : ''}">場所を変える</button></div></div>`);
    $('cards').innerHTML = list.join('');
  }
  $('cards').addEventListener('click', e => {
    const bt = e.target.closest('button'); if (!bt) return;
    sel = bt.dataset.m === 'bunshin' ? { t: 'bunshin', m: 'bunshin' } : { t: bt.dataset.t, m: bt.dataset.m };
    buildCards(); draw();
  });

  // ---------- HUD・操作列・サイド欄 ----------
  function render() {
    const shownHp = g.hp;
    $('meHp').style.width = Math.max(0, shownHp[0]) / S.START_HP[0] * 100 + '%';
    $('foeHp').style.width = Math.max(0, shownHp[1]) / S.START_HP[1] * 100 + '%';
    $('meHpT').textContent = `${Math.max(0, shownHp[0])} / ${S.START_HP[0]}`;
    $('foeHpT').textContent = `${Math.max(0, shownHp[1])} / ${S.START_HP[1]}`;
    const jins = cur ? cur.jins : g.jins;
    $('meInfo').textContent = `陣 ${jins.filter(j => !j.side).length + (phase === 'prep' ? pending.filter(o => o.m === 'jin').length : 0)}`;
    $('foeInfo').textContent = `陣 ${jins.filter(j => j.side).length}・魔力 ${g.mana[1]}`;
    $('tryLbl').textContent = `挑戦 ${tries}回目`;
    const r = (phase === 'replay' || phase === 'roundEnd' || phase === 'end') && viewRound ? viewRound : (cur ? cur.round : g.round);
    $('roundLbl').textContent = `ラウンド ${r}`;
    $('phaseLbl').textContent = { prep: '準備：陣を描くか一言を用意する', play: '戦闘中', roundEnd: 'ラウンド終了', end: g.over === 'win' ? '勝利' : '敗北', replay: 'リプレイ' }[phase];
    renderBar(); renderPassives(); renderPlaced();
    $('cards').style.opacity = phase === 'prep' ? 1 : .5;
    $('cards').style.pointerEvents = phase === 'prep' ? '' : 'none';
  }

  function renderBar() {
    const bar = $('bar');
    if (phase === 'prep') {
      const left = manaLeft();
      bar.innerHTML = `<span id="mana">魔力 ${left} <small>/ ${g.mana[0]}（毎ラウンド +${S.MANA_PER_ROUND}、余りは持ち越し）</small></span>
        <span class="sp"></span>
        <button id="undo" ${pending.length ? '' : 'disabled'}>取り消し</button>
        <button id="go" class="main">戦闘開始</button>`;
      $('undo').onclick = undo; $('go').onclick = startBattle;
    } else if (phase === 'play' || phase === 'replay' || phase === 'roundEnd') {
      const end = endTick() || 1;
      bar.innerHTML = `<button id="pp">${playing ? '一時停止' : '再生'}</button>
        ${[1, 2, 4].map(s => `<button data-sp="${s}" class="${speed === s ? 'on' : ''}">${s}倍</button>`).join('')}
        <input id="seek" type="range" min="0" max="${end}" step="1" value="${Math.round(playTick)}" aria-label="時間">
        ${phase === 'play' ? '<button id="skip">結果へ</button>' : ''}
        ${phase === 'replay' ? '<button id="back" class="main">戻る</button>' : ''}`;
      $('pp').onclick = togglePlay;
      bar.querySelectorAll('[data-sp]').forEach(b => b.onclick = () => { speed = +b.dataset.sp; renderBar(); });
      $('seek').oninput = e => { playTick = +e.target.value; if (phase === 'roundEnd') { phase = 'replay'; playing = false; $('ov').hidden = true; render(); loop(); } draw(); };
      if ($('skip')) $('skip').onclick = () => { playTick = cur.res.endTick; };
      if ($('back')) $('back').onclick = leaveReplay;
    } else {
      bar.innerHTML = `<button id="retry" class="main">再挑戦（R）</button><span class="sp"></span><span class="note">同じ置き方なら、必ず同じ結果になります。</span>`;
      $('retry').onclick = retry;
    }
  }
  function togglePlay() { playing = !playing; if (playing && playTick >= endTick()) playTick = 0; renderBar(); }

  function stockNow() {
    if (phase === 'prep' || phase === 'end' || phase === 'roundEnd') return g.iceStock;
    const pr = viewPr(); if (!pr) return g.iceStock;
    const base = pr.startStock;
    let n = 0;
    for (const d of pr.res.deaths) if (d.tick <= playTick && d.side === 1 && !d.flood && T[KEYS[d.ti]].ice) n++;
    return base + n;
  }

  function renderPassives() {
    const r = phase === 'replay' || phase === 'roundEnd' ? viewRound : (cur ? cur.round : g.round);
    const closingOn = cur ? cur.closing : (phase === 'replay' || phase === 'roundEnd' ? (hist.find(h => h.round === viewRound) || {}).closing : g.hp[1] <= S.START_HP[1] / 2);
    const st = stockNow();
    const items = [
      ['猛暑日', `毎ラウンド −${ROUND_HEAT(r)}`, false, `4秒ごとに、戦場の全員（両軍）の体力が ${ROUND_HEAT(r)} 削れる。ラウンドが進むほど強くなる。`],
      ['在庫処分', `${st % S.STOCK_PER_SNOWMAN} / ${S.STOCK_PER_SNOWMAN}`, false, `氷（氷屋の召喚物）が倒れるたびに数える。10体ごとに巨大雪だるまが出る。猛暑日で溶けた氷も数える。次のラウンドに持ち越す。`],
      ['閉店間際', closingOn ? '発動中' : '体力50以下で発動', closingOn, `氷屋の体力が半分以下でラウンドを始めると、15秒目に全部の陣からもう一波出る。`],
      ['大洪水（仮）', g.flood ? '3ラウンド目' : '切', r === 3 && g.flood, `3ラウンド目の10秒目に、地上のものがまとめて流される。飛ぶものだけ残る。`]
    ];
    $('passives').innerHTML = items.map(([n, v, hot, p], i) => `<div class="pas"><b>${n}<em class="${hot ? 'hot' : ''}">${esc(v)}</em></b><p>${p}</p>${i === 3 ? `<label><input type="checkbox" id="floodOpt" ${floodOpt ? 'checked' : ''}>大洪水を入れる（次の挑戦から）</label>` : ''}</div>`).join('');
    $('floodOpt').onchange = e => {
      floodOpt = e.target.checked;
      if (phase === 'prep' && g.round === 1 && !hist.length) g.flood = floodOpt;
      renderPassives();
    };
  }

  function renderPlaced() {
    const ul = $('placed');
    if (phase !== 'prep') { ul.innerHTML = '<li class="note">準備中に置いたものが並びます。</li>'; return; }
    if (!pending.length) { ul.innerHTML = `<li class="note">まだ何も置いていません。${g.round === 1 ? '分身は無料で毎ラウンド出ます。' : ''}</li>`; return; }
    ul.innerHTML = pending.map((o, i) => `<li><span>${modeName(o.m)}：${T[o.t].name}（${S.orderCost(o)}）</span><button data-i="${i}">外す</button></li>`).join('');
    ul.querySelectorAll('button').forEach(b => b.onclick = () => { pending.splice(+b.dataset.i, 1); render(); draw(); });
  }

  // ---------- 準備の操作 ----------
  function toField(e) {
    const r = cv.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width * S.W, y: (e.clientY - r.top) / r.height * S.H, px: e.clientX - r.left, py: e.clientY - r.top };
  }
  function pendingAt(x, y) {
    for (let i = pending.length - 1; i >= 0; i--) if (Math.hypot(pending[i].x - x, pending[i].y - y) < 16) return i;
    return -1;
  }
  function jinAt(x, y) {
    const jins = cur ? cur.jins : g.jins;
    return jins.find(j => Math.hypot(j.x - x, j.y - y) < 16);
  }
  cv.addEventListener('pointermove', e => {
    hover = toField(e);
    const tip = $('tip');
    const j = jinAt(hover.x, hover.y);
    let txt = '';
    if (j) { const d = T[j.t]; txt = `${sideName(j.side)}の陣：${d.name}<br>${d.rule}<br>${j.round}ラウンド目に描いた`; }
    else if (phase === 'prep' && sel.m !== 'bunshin') { const bad = pendingValid(hover.x, hover.y, sel.m); if (bad && hover.x < 500) txt = bad; }
    if (txt) { tip.innerHTML = txt; tip.style.display = 'block'; tip.style.left = Math.min(hover.px + 14, cv.clientWidth - 270) + 'px'; tip.style.top = hover.py + 14 + 'px'; }
    else tip.style.display = 'none';
    if (phase === 'prep') draw();
  });
  cv.addEventListener('pointerleave', () => { hover = null; $('tip').style.display = 'none'; if (phase === 'prep') draw(); });
  cv.addEventListener('contextmenu', e => { if (phase === 'prep') { e.preventDefault(); const p = toField(e), i = pendingAt(p.x, p.y); if (i >= 0) { pending.splice(i, 1); render(); draw(); } } });
  cv.addEventListener('pointerdown', e => {
    if (phase !== 'prep' || e.button === 2) return;
    const p = toField(e);
    hover = p;
    const i = pendingAt(p.x, p.y);
    if (i >= 0) { pending.splice(i, 1); render(); draw(); return; }
    if (sel.m === 'bunshin') {
      const z = S.ZONE[0];
      if (p.x < z[0] || p.x > z[1]) return;
      g.bunshin = { x: Math.round(p.x), y: Math.round(p.y) }; bunshinPos = clone(g.bunshin);
      draw(); return;
    }
    if (pendingValid(p.x, p.y, sel.m)) return;
    pending.push({ m: sel.m, t: sel.t, x: Math.round(p.x), y: Math.round(p.y) });
    render(); draw();
  });
  function undo() { if (phase === 'prep' && pending.length) { pending.pop(); render(); draw(); } }

  // ---------- 戦闘 ----------
  function startBattle() {
    if (phase !== 'prep') return;
    const start = clone(g), orders = pending.slice();
    const pr = S.playRound(g, orders);
    cur = Object.assign(pr, { start, startStock: g.iceStock, flood: g.flood, hpBefore: g.hp.slice() });
    pending = [];
    phase = 'play'; playTick = 0; playing = true;
    if (sel.m === 'bunshin') sel = { t: 'chainsaw', m: 'jin' };
    buildCards(); render(); loop();
  }
  const viewPr = () => phase === 'play' ? cur : hist.find(h => h.round === viewRound) || null;
  const endTick = () => { const p = viewPr(); return p ? p.res.endTick : 0; };

  let last = 0;
  function loop() {
    cancelAnimationFrame(rafId);
    last = performance.now();
    const step = now => {
      const dt = Math.max(0, Math.min(0.1, (now - last) / 1000)); last = now;
      if (phase !== 'play' && phase !== 'replay' && phase !== 'roundEnd') return;
      if (playing && phase !== 'roundEnd') {
        playTick = Math.min(endTick(), playTick + dt * S.TPS * speed);
        const sk = $('seek'); if (sk) sk.value = Math.round(playTick);
        if (playTick >= endTick()) {
          if (phase === 'play') { finishRound(); }
          else { playing = false; renderBar(); }
        }
      }
      draw();
      if (phase === 'play' || phase === 'replay') renderPassivesThrottled(now);
      rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);
  }
  let lastPas = 0;
  function renderPassivesThrottled(now) { if (now - lastPas > 250) { lastPas = now; renderPassives(); } }

  function finishRound() {
    S.applyRound(g, cur);
    cur.hpAfter = g.hp.slice();
    hist.push(cur);
    const pr = cur;
    cur = null; viewRound = pr.round;
    phase = g.over ? 'end' : 'roundEnd';
    playing = false;
    render();
    if (g.over) { lastLossAt = g.over === 'lose' ? performance.now() : null; retryLog.push({ n: tries, res: g.over, rounds: pr.round, hp: g.hp.slice() }); showEnd(); renderStats(); return; }
    showRoundEnd(pr);
    renderStats();
  }

  function survChips(surv, side) {
    const e = Object.entries(surv[side]);
    if (!e.length) return '<span class="chip">なし</span>';
    return e.map(([k, n]) => `<span class="chip">${T[k].name} ${n}（重さ ${T[k].weight * n}）</span>`).join('');
  }
  function eventLines(pr) {
    const s = pr.res.stats, out = [];
    if (s.snowmen) out.push(`在庫処分：巨大雪だるまが ${s.snowmen}体`);
    if (s.closing) out.push('閉店間際：もう一波が来た');
    if (s.flood[0] + s.flood[1]) out.push(`大洪水：便利屋 ${s.flood[0]}体・氷屋 ${s.flood[1]}体が流された`);
    out.push(`猛暑日：便利屋 ${s.heatKills[0]}体・氷屋 ${s.heatKills[1]}体が倒れた`);
    return out;
  }
  function showRoundEnd(pr) {
    const ov = $('ov'), r = pr.res;
    const why = { win: '氷屋の召喚物が全滅', lose: '便利屋の召喚物が全滅', both: '両軍とも全滅', time: '45秒たったので、残った分を数えた' }[r.endReason];
    ov.innerHTML = `<div class="card"><h2>ラウンド ${pr.round} 終了</h2>
      <p class="note">${why}</p>
      <p class="big"><span style="color:var(--me)">${r.dmgToEnemy}</span> <small style="font-size:18px">与えた</small>　<span style="color:var(--foe)">${r.dmgToPlayer}</span> <small style="font-size:18px">受けた</small></p>
      <p><b>残った便利屋の召喚物</b></p><div class="chips">${survChips(r.survivors, 0)}</div>
      <p><b>残った氷屋の召喚物</b></p><div class="chips">${survChips(r.survivors, 1)}</div>
      <p class="note">${eventLines(pr).join('<br>')}</p>
      <div class="btns"><button id="nx" class="main">次のラウンドへ（Enter）</button><button id="rw">もう一度見る</button><button id="st">戦績表</button></div></div>`;
    ov.hidden = false;
    $('nx').onclick = nextRound; $('nx').focus();
    $('rw').onclick = () => { viewRound = pr.round; phase = 'replay'; playTick = 0; playing = true; ov.hidden = true; render(); loop(); };
    $('st').onclick = () => { showTab('stats'); $('paneStats').scrollIntoView({ behavior: 'smooth' }); };
  }
  function nextRound() {
    if (phase !== 'roundEnd' && phase !== 'replay') return;
    $('ov').hidden = true; phase = 'prep'; viewRound = null; playing = true;
    buildCards(); render(); draw(); showTab('cards');
  }
  function leaveReplay() {
    $('ov').hidden = true;
    if (g.over) { phase = 'end'; render(); showEnd(); draw(); return; }
    nextRound();
  }

  function showEnd() {
    const ov = $('ov'), win = g.over === 'win';
    const lastH = hist[hist.length - 1];
    ov.innerHTML = `<div class="card"><h2>${win ? '勝利' : '敗北'}</h2>
      <p class="big" style="color:${win ? 'var(--good)' : 'var(--hot)'}">${win ? '氷屋を止めた' : '街が溶けた'}</p>
      <p>${hist.length}ラウンド　体力 便利屋 ${Math.max(0, g.hp[0])} / 氷屋 ${Math.max(0, g.hp[1])}</p>
      ${lastH ? `<p class="note">${insights(totalStats()).slice(0, 2).join('<br>')}</p>` : ''}
      <div class="btns"><button id="re" class="main">再挑戦（R）</button><button id="st2">戦績表とリプレイ</button></div></div>`;
    ov.hidden = false;
    $('re').onclick = retry; $('re').focus();
    $('st2').onclick = () => { ov.hidden = true; showTab('stats'); $('paneStats').scrollIntoView({ behavior: 'smooth' }); };
    showTab('stats');
  }

  function retry() {
    if (lastLossAt) retryLog[retryLog.length - 1].retrySec = (performance.now() - lastLossAt) / 1000;
    lastLossAt = null;
    tries++;
    newRun(true);
    $('ov').hidden = true; cancelAnimationFrame(rafId);
    buildCards(); render(); draw(); showTab('cards'); renderStats();
  }
  function restartFrom(round) {
    const h = hist.find(x => x.round === round); if (!h) return;
    g = clone(h.start); pending = []; hist = hist.filter(x => x.round < round); cur = null;
    phase = 'prep'; viewRound = null; tries++;
    $('ov').hidden = true; cancelAnimationFrame(rafId);
    buildCards(); render(); draw(); showTab('cards'); renderStats();
  }

  // ---------- 戦績表 ----------
  function totalStats() { return hist.reduce((a, h) => S.addStats(a, h.res.stats), S.emptyStats()); }
  let statRound = 0;
  function showTab(w) {
    $('tabCards').classList.toggle('on', w === 'cards'); $('tabStats').classList.toggle('on', w === 'stats');
    $('paneCards').hidden = w !== 'cards'; $('paneStats').hidden = w !== 'stats';
    if (w === 'stats') renderStats();
  }
  $('tabCards').onclick = () => showTab('cards');
  $('tabStats').onclick = () => showTab('stats');

  function insights(s) {
    const out = [];
    const kb = s.killedBy[0];
    const killers = Object.entries(kb).map(([k, v]) => [k, Object.values(v).reduce((a, b) => a + b, 0)]).sort((a, b) => b[1] - a[1]);
    const dead0 = Object.values(s.type[0]).reduce((a, v) => a + v.died, 0);
    if (killers.length) {
      const [k, n] = killers[0];
      const victims = Object.entries(kb[k]).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([t, c]) => `${T[t].name} ${c}`).join('、');
      out.push(`便利屋の召喚物を一番倒したのは ${killerName(k)}（${n}体／全${dead0}体。主に ${victims}）。`);
    }
    if (s.heatKills[0] >= 5) out.push(`猛暑日だけで便利屋の召喚物が ${s.heatKills[0]}体倒れた。体力の低い群れは長引くと溶ける。`);
    if (s.snowmen) out.push(`在庫処分で巨大雪だるまが ${s.snowmen}体出た。氷を倒すほど出る。猛暑日で溶けた氷も数に入る。`);
    if (s.closing) out.push(`閉店間際のもう一波が ${s.closing}回来た。氷屋の体力を一気に削るか、15秒目に備えて残す。`);
    if (s.flood[0] > 0) out.push(`大洪水で便利屋の地上の召喚物が ${s.flood[0]}体流された。3ラウンド目は飛ぶものが残る。`);
    const ng = s.type[0].nailgun;
    if (ng.spawned && ng.dealt < ng.spawned * 15) out.push(`釘打ち機がほとんど撃てていない（与ダメ ${fmt(ng.dealt)}）。届く距離（${T.nailgun.range}）に敵が来ていないかもしれない。`);
    const ball = s.type[0].ironball, kbF = kb.freezer || {}, kbS = kb.snowman || {};
    if (ball.spawned && (kbF.ironball || 0) + (kbS.ironball || 0) >= ball.spawned / 2) out.push('鉄球が冷凍庫や雪だるまに止められて壊されている。大物の通らない高さに置くと轢き続けられる。');
    const ch = s.type[0].chainsaw;
    if (ch.spawned >= 16 && (kb.icicle || {}).chainsaw >= ch.spawned / 3) out.push('チェーンソーがつらら投げの範囲攻撃でまとめて倒されている。盾を前に置くと、つららを止められる。');
    if (s.buffExtra > 0) out.push(`分身の輪で増えた与ダメ ${fmt(s.buffExtra)}、減らした被ダメ ${fmt(s.debuffSaved)}。`);
    return out;
  }

  function renderStats() {
    const el = $('paneStats');
    if (!hist.length) { el.innerHTML = '<div class="box"><h2>戦績表</h2><p class="note">ラウンドが終わると、ここに戦績が出ます。</p></div>'; return; }
    if (statRound && !hist.find(h => h.round === statRound)) statRound = 0;
    const h = statRound ? hist.find(x => x.round === statRound) : null;
    const s = h ? h.res.stats : totalStats();
    const tbl = side => {
      const rows = KEYS.filter(k => s.type[side][k].spawned).map(k => {
        const v = s.type[side][k];
        return `<tr><td><i style="display:inline-block;width:10px;height:10px;border-radius:${side ? 0 : 5}px;background:${T[k].color};border:1px solid #0004;margin-right:6px"></i>${T[k].name}</td><td>${v.spawned}</td><td>${v.kills}</td><td>${fmt(v.dealt)}</td><td>${v.died}</td><td>${v.survived}</td><td>${v.hpHit}</td></tr>`;
      });
      return `<div class="scroll"><table><thead><tr><th>${sideName(side)}</th><th>召喚</th><th>倒した</th><th>与ダメ</th><th>倒された</th><th>残った</th><th>体力への打点</th></tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
    };
    const modeRows = ['jin', 'word', 'bunshin'].map(m => {
      const v = s.mode[0][m];
      const mana = (h ? [h] : hist).reduce((a, x) => a + (m === 'bunshin' ? 0 : x.spent[m]), 0);
      return v.spawned ? `<tr><td>${modeName(m)}</td><td>${m === 'bunshin' ? '無料' : mana}</td><td>${v.spawned}</td><td>${v.kills}</td><td>${fmt(v.dealt)}</td><td>${v.hpHit}</td></tr>` : '';
    }).join('');
    const kb = s.killedBy[0];
    const killers = Object.entries(kb).map(([k, v]) => [k, Object.values(v).reduce((a, b) => a + b, 0)]).sort((a, b) => b[1] - a[1]);
    const kmax = Math.max(1, ...killers.map(x => x[1]));
    const kbE = s.killedBy[1];
    const killersE = Object.entries(kbE).map(([k, v]) => [k, Object.values(v).reduce((a, b) => a + b, 0)]).sort((a, b) => b[1] - a[1]);
    const kmaxE = Math.max(1, ...killersE.map(x => x[1]));
    const histRows = hist.map(x => `<tr><td>R${x.round}</td><td>${x.spent.jin}</td><td>${x.spent.word}</td><td>${x.res.frames ? x.res.frames[0].u.length / 5 : '-'}</td><td>${x.res.dmgToEnemy}</td><td>${x.res.dmgToPlayer}</td><td>${x.hpAfter ? x.hpAfter.map(v => Math.max(0, v)).join(' / ') : ''}</td>
      <td><button data-rp="${x.round}" ${x.res.frames ? '' : 'disabled title="再読み込みで消えました"'}>リプレイ</button> <button data-rs="${x.round}">ここからやり直す</button></td></tr>`).join('');
    const tryRows = retryLog.slice(-8).map(t => `<tr><td>${t.n}回目</td><td>${t.res === 'win' ? '勝ち' : '負け'}</td><td>R${t.rounds}</td><td>${t.hp.map(v => Math.max(0, v)).join(' / ')}</td><td>${t.retrySec != null ? t.retrySec.toFixed(1) + '秒' : '-'}</td></tr>`).join('');
    el.innerHTML = `<div class="rounds"><button data-sr="0" class="${statRound ? '' : 'on'}">全体</button>${hist.map(x => `<button data-sr="${x.round}" class="${statRound === x.round ? 'on' : ''}">R${x.round}</button>`).join('')}</div>
      <div class="box"><h2>気づいたこと</h2><ul class="ins">${insights(s).map(t => `<li>${t}</li>`).join('') || '<li>特になし</li>'}</ul></div>
      <div class="box"><h2>召喚物ごと</h2>${tbl(0)}<div style="height:10px"></div>${tbl(1)}</div>
      <div class="box"><h2>陣と一言の比べ</h2><div class="scroll"><table><thead><tr><th>出し方</th><th>使った魔力</th><th>召喚</th><th>倒した</th><th>与ダメ</th><th>体力への打点</th></tr></thead><tbody>${modeRows}</tbody></table></div></div>
      <div class="box"><h2>便利屋の召喚物を倒したもの</h2><div class="bars">${killers.map(([k, n]) => `<div><b style="font-weight:500">${killerName(k)}</b><span style="width:${n / kmax * 100}%"></span><em style="font-style:normal">${n}</em></div>`).join('') || '<p class="note">なし</p>'}</div>
        <h2 style="margin-top:12px">氷屋の召喚物を倒したもの</h2><div class="bars f">${killersE.map(([k, n]) => `<div><b style="font-weight:500">${killerName(k)}</b><span style="width:${n / kmaxE * 100}%"></span><em style="font-style:normal">${n}</em></div>`).join('') || '<p class="note">なし</p>'}</div></div>
      <div class="box"><h2>パッシブ</h2><p>猛暑日の被ダメ：便利屋 ${fmt(s.heat[0])}（${s.heatKills[0]}体）・氷屋 ${fmt(s.heat[1])}（${s.heatKills[1]}体）<br>在庫処分の雪だるま：${s.snowmen}体　閉店間際：${s.closing}回　大洪水で流された：便利屋 ${s.flood[0]}・氷屋 ${s.flood[1]}<br>分身の輪：与ダメ +${fmt(s.buffExtra)}・被ダメ −${fmt(s.debuffSaved)}</p></div>
      <div class="box"><h2>ラウンドの流れ</h2><div class="scroll"><table id="hist"><thead><tr><th>R</th><th>陣に魔力</th><th>一言に魔力</th><th>両軍の数</th><th>与えた</th><th>受けた</th><th>体力</th><th></th></tr></thead><tbody>${histRows}</tbody></table></div>
        <p class="note">「ここからやり直す」は試作用。そのラウンドの準備から置き直せる。</p></div>
      ${tryRows ? `<div class="box"><h2>挑戦の記録</h2><div class="scroll"><table><thead><tr><th>挑戦</th><th>結果</th><th>決着</th><th>体力</th><th>負けから再挑戦まで</th></tr></thead><tbody>${tryRows}</tbody></table></div></div>` : ''}`;
    el.querySelectorAll('[data-sr]').forEach(b => b.onclick = () => { statRound = +b.dataset.sr; renderStats(); });
    el.querySelectorAll('[data-rp]').forEach(b => b.onclick = () => {
      viewRound = +b.dataset.rp; phase = 'replay'; playTick = 0; playing = true; $('ov').hidden = true;
      render(); loop(); $('stage').scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
    el.querySelectorAll('[data-rs]').forEach(b => b.onclick = () => restartFrom(+b.dataset.rs));
  }

  // ---------- 描画 ----------
  let scale = 1, dpr = 1;
  function resize() {
    const w = $('stage').clientWidth;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    scale = w / S.W;
    cv.width = Math.round(w * dpr); cv.height = Math.round(w * S.H / S.W * dpr);
    draw();
  }
  const ro = new ResizeObserver(resize); ro.observe($('stage'));

  function field() {
    ctx.fillStyle = '#34302e'; ctx.fillRect(0, 0, S.W, S.H);
    ctx.fillStyle = 'rgba(255,138,61,0.07)'; ctx.fillRect(S.ZONE[0][0], 0, S.ZONE[0][1] - S.ZONE[0][0], S.H);
    ctx.fillStyle = 'rgba(92,200,255,0.08)'; ctx.fillRect(S.ZONE[1][0], 0, S.ZONE[1][1] - S.ZONE[1][0], S.H);
    ctx.strokeStyle = 'rgba(255,255,255,0.05)'; ctx.lineWidth = 1;
    for (let y = 70; y < S.H; y += 70) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(S.W, y); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(255,230,150,0.35)'; ctx.lineWidth = 3; ctx.setLineDash([22, 18]);
    ctx.beginPath(); ctx.moveTo(500, 0); ctx.lineTo(500, S.H); ctx.stroke(); ctx.setLineDash([]);
    ctx.font = '500 13px "Zen Kaku Gothic New",sans-serif'; ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.textAlign = 'left'; ctx.fillText('便利屋の陣地', S.ZONE[0][0] + 4, 16);
    ctx.textAlign = 'right'; ctx.fillText('氷屋の陣地', S.ZONE[1][1] - 4, 16);
  }

  function shape(side, x, y, r) {
    ctx.beginPath();
    if (side) ctx.rect(x - r, y - r, r * 2, r * 2); else ctx.arc(x, y, r, 0, Math.PI * 2);
  }
  function label(ch, x, y, size, color) {
    ctx.font = `700 ${size}px "Zen Kaku Gothic New",sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = color; ctx.fillText(ch, x, y + 1); ctx.textBaseline = 'alphabetic';
  }

  function marker(o, side, dashed, mode) {
    const d = T[o.t], c = d.color;
    ctx.save();
    ctx.lineWidth = 2; ctx.strokeStyle = c; ctx.setLineDash(dashed ? [4, 3] : []);
    if (mode === 'word') { ctx.beginPath(); ctx.arc(o.x, o.y, 14, 0, Math.PI * 2); ctx.globalAlpha = .9; ctx.stroke(); }
    else {
      ctx.globalAlpha = dashed ? .95 : .7;
      ctx.beginPath(); ctx.moveTo(o.x, o.y - 15); ctx.lineTo(o.x + 15, o.y); ctx.lineTo(o.x, o.y + 15); ctx.lineTo(o.x - 15, o.y); ctx.closePath(); ctx.stroke();
      ctx.fillStyle = c; ctx.globalAlpha = .14; ctx.fill();
    }
    ctx.globalAlpha = 1; ctx.setLineDash([]);
    label(d.short, o.x, o.y, 13, c);
    ctx.restore();
  }

  function rangeRing(x, y, d, color) {
    ctx.save(); ctx.strokeStyle = color; ctx.globalAlpha = .22; ctx.setLineDash([3, 6]); ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(x, y, d.range, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
  }

  function drawPrep() {
    field();
    for (const j of g.jins) {
      if (T[j.t].move === 'static') rangeRing(j.x, j.y, T[j.t], T[j.t].color);
      marker(j, j.side, false, 'jin');
    }
    for (const o of pending) { if (o.m === 'jin' && T[o.t].move === 'static') rangeRing(o.x, o.y, T[o.t], T[o.t].color); marker(o, 0, true, o.m); }
    // 分身
    const b = g.bunshin;
    ctx.save(); ctx.fillStyle = 'rgba(255,95,162,0.08)'; ctx.strokeStyle = 'rgba(255,95,162,0.45)'; ctx.setLineDash([5, 5]);
    ctx.beginPath(); ctx.arc(b.x, b.y, T.bunshin.aura, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.restore();
    shape(0, b.x, b.y, 11); ctx.fillStyle = T.bunshin.color; ctx.fill(); label('分', b.x, b.y, 12, '#3a0d22');
    // 置く前の影
    if (hover && sel.m !== 'bunshin') {
      const d = T[sel.t], bad = pendingValid(hover.x, hover.y, sel.m);
      if (hover.x < 500) {
        ctx.save(); ctx.globalAlpha = bad ? .25 : .6;
        for (const [ox, oy] of S.formation(d.count, d.r)) { shape(0, hover.x + ox, hover.y + oy, d.r); ctx.fillStyle = bad ? '#ff3b3b' : d.color; ctx.fill(); }
        if (d.move === 'static') rangeRing(hover.x, hover.y, d, d.color);
        if (d.move === 'roll') { ctx.strokeStyle = d.color; ctx.setLineDash([6, 6]); ctx.beginPath(); ctx.moveTo(hover.x, hover.y); ctx.lineTo(S.W, hover.y); ctx.stroke(); }
        ctx.restore();
      }
    } else if (hover && sel.m === 'bunshin' && hover.x < 500) {
      ctx.save(); ctx.globalAlpha = .4; ctx.strokeStyle = T.bunshin.color; ctx.beginPath(); ctx.arc(hover.x, hover.y, T.bunshin.aura, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    }
    // 次の熱
    ctx.font = '500 14px "Zen Kaku Gothic New",sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(255,255,255,0.55)';
    const enemyNew = g.round > 1 ? '' : '　氷屋の新しい陣と一言は、戦闘開始まで見えない';
    ctx.fillText(`準備中：${sel.m === 'bunshin' ? '分身の場所を選ぶ' : `${modeName(sel.m)}「${T[sel.t].name}」を置く`}${enemyNew}`, 500, S.H - 12);
  }

  function drawBattle(pr) {
    field();
    const t = playTick, res = pr.res;
    for (const j of pr.jins) marker(j, j.side, false, 'jin');
    for (const o of pr.orders.concat(pr.eplan)) if (o.m === 'word' && t < 20) marker(o, o.side, true, 'word');
    // 倒れた跡
    for (const d of res.deaths) {
      if (d.tick > t) break;
      if (d.flood) continue;
      const tp = T[KEYS[d.ti]];
      ctx.globalAlpha = .22; ctx.strokeStyle = d.side ? '#9fdcff' : '#ffb27a'; ctx.lineWidth = 1;
      shape(d.side, d.x, d.y, Math.max(3, tp.r * .7)); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // 記録の補間
    const fi = Math.max(0, Math.min(res.frames.length - 1, Math.floor(t / S.REC))), fr = (t / S.REC) - fi;
    const fa = res.frames[fi].u, fb = (res.frames[fi + 1] || res.frames[fi]).u;
    const pts = [];
    let j = 0;
    for (let i = 0; i < fa.length; i += 5) {
      const id = fa[i];
      while (j < fb.length && fb[j] < id) j += 5;
      let x = fa[i + 1] / 10, y = fa[i + 2] / 10;
      if (j < fb.length && fb[j] === id) { x += (fb[j + 1] / 10 - x) * fr; y += (fb[j + 2] / 10 - y) * fr; }
      pts.push([x, y, fa[i + 3], fa[i + 4]]);
    }
    // 分身の輪
    for (const [x, y, , code] of pts) {
      if ((code & 31) !== T.bunshin.idx) continue;
      ctx.fillStyle = 'rgba(255,95,162,0.07)'; ctx.strokeStyle = 'rgba(255,95,162,0.35)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(x, y, T.bunshin.aura, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    // 地上 → 空の順
    for (const layer of [0, 1]) for (const [x, y, hp, code] of pts) {
      const d = T[KEYS[code & 31]], side = (code >> 5) & 1, hit = code & 64;
      if (!!d.flying !== !!layer) continue;
      let yy = y;
      if (d.flying) { ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(x, y + 4, d.r, d.r * .45, 0, 0, Math.PI * 2); ctx.fill(); yy = y - 7; }
      shape(side, x, yy, d.r); ctx.fillStyle = d.color; ctx.fill();
      ctx.lineWidth = hit ? 2 : 1; ctx.strokeStyle = hit ? '#fff' : 'rgba(0,0,0,0.45)'; ctx.stroke();
      if (d.r >= 9) label(d.short, x, yy, Math.round(d.r * 1.05), '#1c1c1c');
      if (d.r >= 12 || d.move === 'support') {
        ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(x - d.r, yy - d.r - 6, d.r * 2, 3);
        ctx.fillStyle = side ? '#5cc8ff' : '#ff7a2e'; ctx.fillRect(x - d.r, yy - d.r - 6, d.r * 2 * hp / 100, 3);
      }
    }
    // 弾
    const pp = res.frames[fi].p;
    for (let i = 0; i < pp.length; i += 3) {
      const side = (pp[i + 2] >> 5) & 1;
      ctx.fillStyle = side ? '#d8f4ff' : '#ffe680';
      ctx.beginPath(); ctx.arc(pp[i], pp[i + 1], side ? 3.5 : 2.2, 0, Math.PI * 2); ctx.fill();
    }
    // 出来事
    let banner = null;
    for (const ev of res.events) {
      const age = t - ev.tick;
      if (age < 0 || age > 50) continue;
      if (ev.kind === 'heat' && age < 12) { ctx.fillStyle = `rgba(255,90,30,${0.22 * (1 - age / 12)})`; ctx.fillRect(0, 0, S.W, S.H); }
      if (ev.kind === 'flood' && age < 30) { const x = S.W - age / 20 * S.W; ctx.fillStyle = 'rgba(60,140,255,0.45)'; ctx.fillRect(Math.max(0, x), 0, S.W, S.H); }
      if (ev.kind === 'snowman') { ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(ev.x, ev.y, 20 + age * 1.5, 0, Math.PI * 2); ctx.stroke(); }
      if (ev.kind === 'closing' && age < 30) { ctx.fillStyle = `rgba(92,200,255,${0.18 * (1 - age / 30)})`; ctx.fillRect(S.ZONE[1][0], 0, S.W, S.H); }
      banner = ev;
    }
    if (banner) {
      ctx.font = '700 22px "Zen Kaku Gothic New",sans-serif'; ctx.textAlign = 'center';
      const w = ctx.measureText(banner.text).width + 30;
      ctx.fillStyle = banner.kind === 'heat' ? 'rgba(255,77,31,0.92)' : 'rgba(10,60,90,0.92)';
      ctx.fillRect(500 - w / 2, 34, w, 36); ctx.fillStyle = '#fff'; ctx.fillText(banner.text, 500, 60);
    }
    // 時間と数
    let c0 = 0, c1 = 0; for (const p of pts) ((p[3] >> 5) & 1) ? c1++ : c0++;
    ctx.font = '500 14px "Zen Kaku Gothic New",sans-serif'; ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.textAlign = 'left'; ctx.fillText(`${(t / S.TPS).toFixed(1)}秒　便利屋 ${c0}体`, 10, S.H - 12);
    ctx.textAlign = 'right'; ctx.fillText(`氷屋 ${c1}体`, S.W - 10, S.H - 12);
    if (phase === 'replay') { ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fillText(`リプレイ：ラウンド ${pr.round}`, 500, S.H - 12); }
  }

  function draw() {
    ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
    const pr = phase === 'prep' ? null : viewPr();
    if (pr && pr.res.frames) drawBattle(pr);
    else drawPrep();
  }

  // ---------- キー ----------
  addEventListener('keydown', e => {
    if (e.target.closest && e.target.closest('input')) return;
    const k = e.key;
    if (phase === 'prep') {
      if (k >= '1' && k <= '5') { sel = { t: S.PLAYER_CARDS[+k - 1], m: sel.m === 'bunshin' ? 'jin' : sel.m }; buildCards(); draw(); }
      else if (k === 'e' || k === 'E') { if (sel.m !== 'bunshin') { sel = { t: sel.t, m: sel.m === 'jin' ? 'word' : 'jin' }; buildCards(); draw(); } }
      else if (k === 'z' || k === 'Z' || k === 'Backspace') undo();
      else if (k === ' ') { e.preventDefault(); startBattle(); }
    } else if (phase === 'play' || phase === 'replay') {
      if (k === ' ') { e.preventDefault(); togglePlay(); }
    } else if (phase === 'roundEnd') {
      if (k === 'Enter') { e.preventDefault(); nextRound(); }
    }
    if ((k === 'r' || k === 'R') && phase === 'end') retry();
  });

  if (window.claude?.hot?.ready) window.claude.hot.ready(boot);
  else boot(window.claude?.hot?.data ?? null);
}
