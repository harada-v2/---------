/* 召喚オートバトル 試作 — 戦闘シミュレーション
 * 描画を持たない。入力（陣・一言召喚・分身の位置・ラウンド）が同じなら、結果は必ず同じになる。
 * 乱数は使わない。ブラウザでは window.Sim、Node では require() で読める。
 */
(function (root) {
  'use strict';

  const W = 1000, H = 560;
  const TPS = 30;                 // 1秒あたりのtick数
  const DT = 1 / TPS;
  const LIMIT = 45 * TPS;         // 1ラウンドの上限（45秒）
  const REC = 2;                  // 2tickごとに記録
  const ZONE = [[24, 330], [670, 976]]; // 配置できるxの範囲 [便利屋, 氷屋]
  const MANA_PER_ROUND = 12;
  const START_HP = [100, 100];
  const HEAT_EVERY = 4 * TPS;     // 猛暑日：4秒ごと
  const FLOOD_TICK = 10 * TPS;    // 大洪水：3ラウンド目の10秒
  const CLOSING_TICK = 15 * TPS;  // 閉店間際：15秒でもう一波
  const STOCK_PER_SNOWMAN = 10;   // 在庫処分：氷10体ごと

  // 召喚物。1種類につき動きのルールは1つ。
  const TYPES = {
    chainsaw: {
      name: 'チェーンソーの群れ', short: '鋸', side: 0, count: 8, hp: 28, speed: 82, r: 5,
      range: 4, dmg: 6, cd: 0.5, targets: 'ground', move: 'rush', weight: 1, jin: 4, word: 2,
      color: '#ff8a3d', rule: '近い敵に突っ込む', strong: '単体の大物', weak: '範囲攻撃'
    },
    ironball: {
      name: '鉄球', short: '球', side: 0, count: 1, hp: 300, speed: 62, r: 16,
      contact: 45, move: 'roll', targets: 'ground', weight: 6, jin: 6, word: 3,
      color: '#c9ced6', rule: 'まっすぐ転がって轢く', strong: '群れ', weak: '飛ぶもの・大物に止められる'
    },
    shield: {
      name: '盾', short: '盾', side: 0, count: 2, hp: 340, speed: 26, r: 12,
      range: 4, dmg: 9, cd: 1.0, targets: 'ground', move: 'rush', blocker: true, rangedTaken: 0.4,
      weight: 4, jin: 5, word: 3,
      color: '#4f8cff', rule: 'ゆっくり進んで受け止める', strong: '遠距離攻撃（弾を止める）', weak: '鉄球'
    },
    nailgun: {
      name: '釘打ち機', short: '釘', side: 0, count: 3, hp: 55, speed: 0, r: 7,
      range: 280, minRange: 45, dmg: 10, cd: 0.9, proj: 520, targets: 'any', airMult: 2.5,
      move: 'static', weight: 2, jin: 5, word: 3,
      color: '#ffd23f', rule: '動かず遠くを撃つ', strong: '飛ぶもの', weak: '近づかれること（近すぎると撃てない）'
    },
    fan: {
      name: '扇風機', short: '扇', side: 0, count: 3, hp: 75, speed: 66, r: 8, flying: true,
      range: 6, dmg: 9, cd: 0.7, targets: 'any', move: 'rush', weight: 2, jin: 5, word: 3,
      color: '#7ee0a0', rule: '空を飛ぶ', strong: '鉄球・盾・地上の近接', weak: '釘打ち機・対空攻撃'
    },
    bunshin: {
      name: '便利屋の分身（支援型）', short: '分', side: 0, count: 3, hp: 130, speed: 55, r: 9,
      range: 70, dmg: 5, cd: 1.0, targets: 'any', move: 'support', weight: 2,
      aura: 85, buff: 1.3, debuff: 0.75,
      color: '#ff5fa2', rule: '前線の少し後ろにつく。輪の中の味方は与ダメ1.3倍、敵は与ダメ0.75倍',
      strong: '大軍のまとまり', weak: '散らばった配置'
    },

    shard: {
      name: '氷のかけら', short: '片', side: 1, count: 6, hp: 22, speed: 86, r: 5,
      range: 4, dmg: 5, cd: 0.5, targets: 'ground', move: 'rush', ice: true, weight: 1, jin: 4, word: 2,
      color: '#bfefff', rule: '近い敵に突っ込む', strong: '数で押す', weak: '鉄球・猛暑日'
    },
    freezer: {
      name: '冷凍庫', short: '庫', side: 1, count: 1, hp: 560, speed: 20, r: 17, heavy: true,
      range: 5, dmg: 24, cd: 1.2, splash: 26, targets: 'ground', move: 'rush', ice: true,
      weight: 6, jin: 6, word: 3,
      color: '#e8f6ff', rule: 'ゆっくり進んで周りごと殴る。鉄球を止める', strong: '群れ・鉄球', weak: '空から（殴れない）'
    },
    icicle: {
      name: 'つらら投げ', short: '氷', side: 1, count: 2, hp: 60, speed: 0, r: 8,
      range: 230, dmg: 11, cd: 1.4, splash: 28, proj: 300, targets: 'any', move: 'static', ice: true,
      weight: 2, jin: 5, word: 3,
      color: '#5cc8ff', rule: '動かず投げる。当たった周りも凍る', strong: '群れ・空', weak: '盾（弾を止められる）・近づかれること'
    },
    snowman: {
      name: '巨大雪だるま', short: '雪', side: 1, count: 1, hp: 500, speed: 28, r: 22, heavy: true,
      range: 6, dmg: 24, cd: 1.5, splash: 40, targets: 'ground', move: 'rush', weight: 8,
      color: '#ffffff', rule: '在庫処分で出る大物', strong: '地上の群れ', weak: 'チェーンソー・空'
    }
  };
  const TYPE_KEYS = Object.keys(TYPES);
  TYPE_KEYS.forEach((k, i) => { TYPES[k].key = k; TYPES[k].idx = i; });
  const PLAYER_CARDS = ['chainsaw', 'ironball', 'shield', 'nailgun', 'fan'];

  // 氷屋の手順。毎ラウンド同じ魔力で、決まった順に置く（読めば対処できる）。
  const ENEMY_SCRIPT = [
    [['jin', 'shard', 780, 280], ['jin', 'icicle', 900, 280], ['word', 'shard', 760, 110]],
    [['jin', 'freezer', 760, 420], ['jin', 'shard', 790, 140], ['word', 'shard', 740, 470]],
    [['jin', 'icicle', 910, 120], ['jin', 'shard', 800, 460], ['word', 'freezer', 760, 280]],
    [['jin', 'freezer', 770, 180], ['jin', 'icicle', 920, 440], ['word', 'shard', 740, 300]],
    [['jin', 'shard', 830, 60], ['jin', 'shard', 830, 500], ['word', 'icicle', 900, 330]],
    [['jin', 'freezer', 790, 320], ['jin', 'icicle', 950, 220], ['word', 'shard', 750, 200]]
  ];
  function enemyPlan(round, mana) {
    let steps = ENEMY_SCRIPT[round - 1];
    if (!steps) {
      // 7ラウンド目以降：つらら＋かけらを足し続ける
      const k = round - ENEMY_SCRIPT.length;
      const y1 = 60 + ((k * 170) % 440), y2 = 500 - ((k * 130) % 440);
      steps = [['jin', 'icicle', 940 - (k % 3) * 25, y1], ['jin', 'shard', 800 + (k % 2) * 40, y2], ['word', 'shard', 740, 280]];
    }
    const out = [];
    for (const [m, t, x, y] of steps) {
      const c = TYPES[t][m];
      if (c <= mana) { mana -= c; out.push({ m, t, x, y, side: 1 }); }
    }
    return out;
  }

  function formation(n, r) {
    const cols = Math.ceil(Math.sqrt(n)), gap = r * 2 + 3, rows = Math.ceil(n / cols), pts = [];
    for (let i = 0; i < n; i++) {
      const c = i % cols, w = Math.floor(i / cols);
      pts.push([(c - (cols - 1) / 2) * gap, (w - (rows - 1) / 2) * gap]);
    }
    return pts;
  }
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

  function emptyStats() {
    const s = { type: [{}, {}], mode: [{}, {}], killedBy: [{}, {}], buffExtra: 0, debuffSaved: 0,
      heat: [0, 0], heatKills: [0, 0], flood: [0, 0], snowmen: 0, closing: 0 };
    for (const k of TYPE_KEYS) for (const sd of [0, 1])
      s.type[sd][k] = { spawned: 0, died: 0, kills: 0, dealt: 0, taken: 0, survived: 0, hpHit: 0 };
    for (const sd of [0, 1]) for (const m of ['jin', 'word', 'bunshin', 'passive'])
      s.mode[sd][m] = { spawned: 0, kills: 0, dealt: 0, survived: 0, hpHit: 0 };
    return s;
  }

  /* 1ラウンドを最後まで計算する。
   * input: { round, jins:[{side,t,x,y}], words:[{side,t,x,y}], bunshin:{x,y}, iceStock, closing, flood }
   */
  function simulateRound(input) {
    const units = [], projs = [], frames = [], events = [], deaths = [];
    const st = emptyStats();
    let nextId = 1, tick = 0, iceStock = input.iceStock || 0;
    const cols = Math.ceil(W / 32), rows = Math.ceil(H / 32);
    const grid = [[], []]; // [地上, 空]
    for (let i = 0; i < cols * rows; i++) { grid[0].push([]); grid[1].push([]); }
    const pending = [];

    function spawn(side, t, x, y, mode) {
      const d = TYPES[t];
      for (const [ox, oy] of formation(d.count, d.r)) {
        const u = {
          id: nextId++, d, t, side, mode, x: clamp(x + (side ? -ox : ox), d.r, W - d.r), y: clamp(y + oy, d.r, H - d.r),
          hp: d.hp, alive: true, tgt: null, cd: d.cd ? d.cd * (0.2 + ((nextId * 37) % 10) / 20) : 0, hit: 0
        };
        units.push(u);
        st.type[side][t].spawned++;
        st.mode[side][mode].spawned++;
      }
    }

    // ラウンド開始：分身 → 陣 → 一言召喚
    if (input.bunshin) spawn(0, 'bunshin', input.bunshin.x, input.bunshin.y, 'bunshin');
    for (const j of input.jins) spawn(j.side, j.t, j.x, j.y, 'jin');
    for (const w of input.words) spawn(w.side, w.t, w.x, w.y, 'word');

    const enemyJins = input.jins.filter(j => j.side === 1);
    const closingPending = () => input.closing && tick < CLOSING_TICK && enemyJins.length > 0;

    function cellOf(x, y) { return clamp((x / 32) | 0, 0, cols - 1) + clamp((y / 32) | 0, 0, rows - 1) * cols; }
    function buildGrid() {
      for (const g of grid) for (const c of g) c.length = 0;
      for (const u of units) if (u.alive) grid[u.d.flying ? 1 : 0][cellOf(u.x, u.y)].push(u);
    }
    function near(layer, x, y, rad, fn) {
      const g = grid[layer];
      const x0 = clamp(((x - rad) / 32) | 0, 0, cols - 1), x1 = clamp(((x + rad) / 32) | 0, 0, cols - 1);
      const y0 = clamp(((y - rad) / 32) | 0, 0, rows - 1), y1 = clamp(((y + rad) / 32) | 0, 0, rows - 1);
      for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
        const c = g[cx + cy * cols];
        for (let i = 0; i < c.length; i++) fn(c[i]);
      }
    }

    let supports = [[], []];
    function auraMult(att) {
      let m = 1;
      for (const s of supports[att.side]) {
        const dx = s.x - att.x, dy = s.y - att.y;
        if (dx * dx + dy * dy <= s.d.aura * s.d.aura) { m *= s.d.buff; break; }
      }
      for (const s of supports[1 - att.side]) {
        const dx = s.x - att.x, dy = s.y - att.y;
        if (dx * dx + dy * dy <= s.d.aura * s.d.aura) { m *= s.d.debuff; break; }
      }
      return m;
    }

    function kill(v, killerKey, killerSide) {
      if (!v.alive) return;
      v.alive = false; v.hp = 0;
      st.type[v.side][v.t].died++;
      const kb = st.killedBy[v.side];
      kb[killerKey] = kb[killerKey] || {};
      kb[killerKey][v.t] = (kb[killerKey][v.t] || 0) + 1;
      deaths.push({ tick, x: v.x, y: v.y, side: v.side, ti: v.d.idx });
      if (v.d.ice) {
        iceStock++;
        if (iceStock % STOCK_PER_SNOWMAN === 0) pending.push(['snowman']);
      }
    }

    // amount は倍率をかける前の値
    function hurt(src, v, base, ranged) {
      if (!v.alive) return;
      const m = auraMult(src);
      let amt = base * m;
      if (ranged && v.d.rangedTaken) amt *= v.d.rangedTaken;
      if (src.d.airMult && v.d.flying) amt *= src.d.airMult;
      const real = Math.min(v.hp, amt);
      if (m > 1) st.buffExtra += real - real / m;
      if (m < 1 && src.side === 1) st.debuffSaved += amt / m - amt;
      v.hp -= amt; v.hit = tick;
      st.type[src.side][src.t].dealt += real;
      st.mode[src.side][src.mode].dealt += real;
      st.type[v.side][v.t].taken += real;
      if (v.hp <= 0) {
        st.type[src.side][src.t].kills++;
        st.mode[src.side][src.mode].kills++;
        kill(v, src.t, src.side);
      }
    }

    function canHit(a, v) { return v.alive && v.side !== a.side && (a.d.targets === 'any' || !v.d.flying); }

    function findTarget(a) {
      const d = a.d;
      let best = null, bd = Infinity;
      for (const v of units) {
        if (!canHit(a, v)) continue;
        const dx = v.x - a.x, dy = v.y - a.y, dd = dx * dx + dy * dy;
        if (d.move === 'static') {
          const reach = d.range + v.d.r;
          if (dd > reach * reach) continue;
          if (d.minRange && dd < d.minRange * d.minRange) continue;
        }
        if (dd < bd) { bd = dd; best = v; }
      }
      return best;
    }

    function attack(a, v) {
      const d = a.d;
      if (d.proj) {
        projs.push({ x: a.x, y: a.y, tgt: v, tx: v.x, ty: v.y, src: a, side: a.side, air: !!v.d.flying, spd: d.proj, alive: true });
      } else if (d.splash) {
        const rad = d.splash;
        near(0, v.x, v.y, rad + 20, w => {
          if (!canHit(a, w)) return;
          const dx = w.x - v.x, dy = w.y - v.y, rr = rad + w.d.r;
          if (dx * dx + dy * dy <= rr * rr) hurt(a, w, d.dmg, false);
        });
      } else {
        hurt(a, v, d.dmg, false);
      }
    }

    function moveToward(u, x, y, stopAt) {
      const dx = x - u.x, dy = y - u.y, dist = Math.sqrt(dx * dx + dy * dy);
      if (dist <= stopAt || dist === 0) return;
      const step = Math.min(u.d.speed * DT, dist - stopAt);
      u.x += dx / dist * step; u.y += dy / dist * step;
    }

    function updateUnit(u) {
      const d = u.d;
      if (d.move === 'roll') {
        const dir = u.side === 0 ? 1 : -1;
        let blocked = false;
        near(0, u.x, u.y, u.d.r + 30, v => {
          if (v.side === u.side || !v.alive) return;
          const dx = v.x - u.x, dy = v.y - u.y, rr = u.d.r + v.d.r;
          if (dx * dx + dy * dy > rr * rr) return;
          hurt(u, v, d.contact * DT, false);
          if (v.d.heavy || v.d.blocker) blocked = true;
        });
        if (!blocked) u.x = clamp(u.x + dir * d.speed * DT, d.r, W - d.r);
        return;
      }
      if (u.cd > 0) u.cd -= DT;
      if (!u.tgt || !u.tgt.alive || (tick + u.id) % 6 === 0) u.tgt = findTarget(u);
      const v = u.tgt;
      if (d.move === 'static') {
        if (v && u.cd <= 0) {
          const dx = v.x - u.x, dy = v.y - u.y, reach = d.range + v.d.r;
          if (dx * dx + dy * dy <= reach * reach) { attack(u, v); u.cd = d.cd; }
        }
        return;
      }
      if (d.move === 'support') {
        if (v) {
          const dx = v.x - u.x, dy = v.y - u.y, dist = Math.sqrt(dx * dx + dy * dy);
          if (dist > 85) moveToward(u, v.x, v.y, 85);
          else if (dist < 60) { u.x -= dx / dist * d.speed * DT * 0.6; u.y -= dy / dist * d.speed * DT * 0.6; }
          if (dist <= d.range + v.d.r && u.cd <= 0) { hurt(u, v, d.dmg, false); u.cd = d.cd; }
        }
        u.x = clamp(u.x, d.r, W - d.r); u.y = clamp(u.y, d.r, H - d.r);
        return;
      }
      // rush
      if (v) {
        const reach = d.range + d.r + v.d.r;
        const dx = v.x - u.x, dy = v.y - u.y;
        if (dx * dx + dy * dy <= reach * reach) {
          if (u.cd <= 0) { attack(u, v); u.cd = d.cd; }
        } else moveToward(u, v.x, v.y, reach * 0.9);
      } else {
        moveToward(u, u.side === 0 ? W - d.r : d.r, u.y, 0);
      }
    }

    function updateProj(p) {
      if (p.tgt.alive) { p.tx = p.tgt.x; p.ty = p.tgt.y; }
      const dx = p.tx - p.x, dy = p.ty - p.y, dist = Math.sqrt(dx * dx + dy * dy), step = p.spd * DT;
      if (!p.air) {
        // 地上を狙った弾は、途中の盾に止められる
        let blk = null;
        near(0, p.x, p.y, 40, v => {
          if (blk || !v.alive || v.side === p.side || !v.d.blocker || v === p.tgt) return;
          const ex = v.x - p.x, ey = v.y - p.y, rr = v.d.r + 3;
          if (ex * ex + ey * ey <= rr * rr) blk = v;
        });
        if (blk) { hurt(p.src, blk, p.src.d.dmg, true); p.alive = false; return; }
      }
      if (dist <= step) {
        p.alive = false;
        const sd = p.src.d;
        if (sd.splash) {
          for (const layer of [0, 1]) near(layer, p.tx, p.ty, sd.splash + 25, w => {
            if (!w.alive || w.side === p.side) return;
            const ex = w.x - p.tx, ey = w.y - p.ty, rr = sd.splash + w.d.r;
            if (ex * ex + ey * ey <= rr * rr) hurt(p.src, w, sd.dmg, true);
          });
        } else if (p.tgt.alive) hurt(p.src, p.tgt, sd.dmg, true);
        return;
      }
      p.x += dx / dist * step; p.y += dy / dist * step;
    }

    function separate() {
      for (const layer of [0, 1]) {
        const g = grid[layer];
        for (let ci = 0; ci < g.length; ci++) {
          const cx = ci % cols, cy = (ci / cols) | 0;
          for (const u of g[ci]) {
            if (!u.alive || u.d.move === 'roll') continue;
            for (let yy = cy - 1; yy <= cy + 1; yy++) for (let xx = cx - 1; xx <= cx + 1; xx++) {
              if (xx < 0 || yy < 0 || xx >= cols || yy >= rows) continue;
              for (const v of g[xx + yy * cols]) {
                if (v.id <= u.id || !v.alive || v.d.move === 'roll') continue;
                let dx = v.x - u.x, dy = v.y - u.y;
                const rr = u.d.r + v.d.r, dd = dx * dx + dy * dy;
                if (dd >= rr * rr) continue;
                let dist = Math.sqrt(dd);
                if (dist < 0.01) { dx = ((u.id * 7 + v.id) % 5) - 2 || 1; dy = ((u.id + v.id * 3) % 5) - 2; dist = Math.sqrt(dx * dx + dy * dy); }
                const push = (rr - dist) * 0.5;
                const mu = u.d.move === 'static' ? 0 : (u.d.heavy ? 0.15 : 1);
                const mv = v.d.move === 'static' ? 0 : (v.d.heavy ? 0.15 : 1);
                const tot = mu + mv; if (tot === 0) continue;
                const nx = dx / dist, ny = dy / dist;
                u.x -= nx * push * 2 * mu / tot; u.y -= ny * push * 2 * mu / tot;
                v.x += nx * push * 2 * mv / tot; v.y += ny * push * 2 * mv / tot;
              }
            }
          }
        }
      }
      for (const u of units) if (u.alive) { u.x = clamp(u.x, u.d.r, W - u.d.r); u.y = clamp(u.y, u.d.r, H - u.d.r); }
    }

    function record() {
      const live = units.filter(u => u.alive);
      const a = new Int16Array(live.length * 5);
      live.forEach((u, i) => {
        a[i * 5] = u.id; a[i * 5 + 1] = Math.round(u.x * 10); a[i * 5 + 2] = Math.round(u.y * 10);
        a[i * 5 + 3] = Math.max(1, Math.round(u.hp / u.d.hp * 100));
        a[i * 5 + 4] = u.d.idx | (u.side << 5) | (tick - u.hit < 4 ? 64 : 0);
      });
      const lp = projs.filter(p => p.alive), b = new Int16Array(lp.length * 3);
      lp.forEach((p, i) => { b[i * 3] = Math.round(p.x); b[i * 3 + 1] = Math.round(p.y); b[i * 3 + 2] = p.src.d.idx | (p.side << 5); });
      frames.push({ u: a, p: b });
    }

    function compact() {
      let j = 0;
      for (let i = 0; i < units.length; i++) if (units[i].alive) units[j++] = units[i];
      units.length = j;
      j = 0;
      for (let i = 0; i < projs.length; i++) if (projs[i].alive) projs[j++] = projs[i];
      projs.length = j;
    }

    record();
    let endReason = 'time';
    while (tick < LIMIT) {
      tick++;
      // 戦場全体に効くパッシブ
      if (tick % HEAT_EVERY === 0) {
        const dmg = 2 + input.round;
        events.push({ tick, kind: 'heat', text: '猛暑日 全員 -' + dmg });
        for (const u of units) {
          if (!u.alive) continue;
          const real = Math.min(u.hp, dmg);
          u.hp -= dmg; st.heat[u.side] += real; st.type[u.side][u.t].taken += real;
          if (u.hp <= 0) { st.heatKills[u.side]++; kill(u, 'heat', -1); }
        }
      }
      if (input.flood && input.round === 3 && tick === FLOOD_TICK) {
        events.push({ tick, kind: 'flood', text: '大洪水 地上のものが流された' });
        for (const u of units) if (u.alive && !u.d.flying) {
          u.alive = false; st.flood[u.side]++;
          deaths.push({ tick, x: u.x, y: u.y, side: u.side, ti: u.d.idx, flood: true });
        }
        for (const p of projs) p.alive = false;
      }
      if (input.closing && tick === CLOSING_TICK && enemyJins.length) {
        events.push({ tick, kind: 'closing', text: '閉店間際 全部の陣からもう一波' });
        st.closing++;
        for (const j of enemyJins) spawn(1, j.t, j.x, j.y, 'jin');
      }

      buildGrid();
      supports = [[], []];
      for (const u of units) if (u.alive && u.d.aura) supports[u.side].push(u);

      const n = units.length;
      for (let i = 0; i < n; i++) if (units[i].alive) updateUnit(units[i]);
      for (const p of projs) if (p.alive) updateProj(p);
      while (pending.length) {
        pending.shift();
        st.snowmen++;
        spawn(1, 'snowman', 930, 280, 'passive');
        events.push({ tick, kind: 'snowman', text: '在庫処分 巨大雪だるま', x: 930, y: 280 });
      }
      compact();
      buildGrid();
      separate();
      if (tick % REC === 0) record();

      let c0 = 0, c1 = 0;
      for (const u of units) if (u.side) c1++; else c0++;
      if (c0 === 0 && c1 === 0 && !closingPending()) { endReason = 'both'; break; }
      if (c1 === 0 && !closingPending()) { endReason = 'win'; break; }
      if (c0 === 0) { endReason = 'lose'; break; }
    }
    if (tick % REC !== 0) record();

    const hpHit = [0, 0], surv = [{}, {}];
    for (const u of units) {
      hpHit[u.side] += u.d.weight;
      st.type[u.side][u.t].survived++;
      st.type[u.side][u.t].hpHit += u.d.weight;
      st.mode[u.side][u.mode].survived++;
      st.mode[u.side][u.mode].hpHit += u.d.weight;
      surv[u.side][u.t] = (surv[u.side][u.t] || 0) + 1;
    }
    return {
      frames, events, deaths, stats: st, endTick: tick, endReason, survivors: surv,
      dmgToEnemy: hpHit[0], dmgToPlayer: hpHit[1], iceStock
    };
  }

  // 戦績を足し合わせる（全ラウンド合計用）
  function addStats(a, b) {
    for (const sd of [0, 1]) {
      for (const k of TYPE_KEYS) for (const f in b.type[sd][k]) a.type[sd][k][f] += b.type[sd][k][f];
      for (const m in b.mode[sd]) for (const f in b.mode[sd][m]) a.mode[sd][m][f] += b.mode[sd][m][f];
      for (const kk in b.killedBy[sd]) {
        a.killedBy[sd][kk] = a.killedBy[sd][kk] || {};
        for (const t in b.killedBy[sd][kk]) a.killedBy[sd][kk][t] = (a.killedBy[sd][kk][t] || 0) + b.killedBy[sd][kk][t];
      }
      a.heat[sd] += b.heat[sd]; a.heatKills[sd] += b.heatKills[sd]; a.flood[sd] += b.flood[sd];
    }
    a.buffExtra += b.buffExtra; a.debuffSaved += b.debuffSaved; a.snowmen += b.snowmen; a.closing += b.closing;
    return a;
  }

  // ---- 1戦の進行（画面とバランス確認スクリプトで共用） ----
  function newGame(opts) {
    opts = opts || {};
    return {
      round: 1, hp: START_HP.slice(), mana: [MANA_PER_ROUND, MANA_PER_ROUND], jins: [],
      bunshin: { x: 200, y: 280 }, iceStock: 0, flood: opts.flood !== false, over: null
    };
  }
  function orderCost(o) { return TYPES[o.t][o.m]; }

  // orders: 便利屋がこのラウンドに置くもの [{m:'jin'|'word', t, x, y}]
  function playRound(g, orders) {
    const spent = { jin: 0, word: 0 };
    let mana = g.mana[0];
    const ok = [];
    for (const o of orders) {
      const c = orderCost(o);
      if (c > mana) continue;
      mana -= c; spent[o.m] += c; ok.push(Object.assign({ side: 0 }, o));
    }
    const eplan = enemyPlan(g.round, g.mana[1]);
    const espent = eplan.reduce((a, o) => a + orderCost(o), 0);
    const closing = g.hp[1] <= START_HP[1] / 2;
    const newJins = ok.concat(eplan).filter(o => o.m === 'jin').map(o => ({ side: o.side, t: o.t, x: o.x, y: o.y, round: g.round }));
    const jins = g.jins.concat(newJins);
    const words = ok.concat(eplan).filter(o => o.m === 'word');
    const res = simulateRound({ round: g.round, jins, words, bunshin: g.bunshin, iceStock: g.iceStock, closing, flood: g.flood });
    return { round: g.round, res, eplan, orders: ok, spent, espent, closing, jins, manaLeft: [mana, g.mana[1] - espent] };
  }
  function applyRound(g, pr) {
    g.jins = pr.jins;
    g.hp = [g.hp[0] - pr.res.dmgToPlayer, g.hp[1] - pr.res.dmgToEnemy];
    g.mana = [pr.manaLeft[0] + MANA_PER_ROUND, pr.manaLeft[1] + MANA_PER_ROUND];
    g.iceStock = pr.res.iceStock;
    g.round++;
    if (g.hp[0] <= 0 || g.hp[1] <= 0) g.over = g.hp[1] <= 0 && g.hp[1] < g.hp[0] ? 'win' : 'lose';
    return g;
  }

  const Sim = {
    W, H, TPS, REC, LIMIT, ZONE, MANA_PER_ROUND, START_HP, HEAT_EVERY, FLOOD_TICK, CLOSING_TICK, STOCK_PER_SNOWMAN,
    TYPES, TYPE_KEYS, PLAYER_CARDS, ENEMY_SCRIPT, enemyPlan, formation, simulateRound, emptyStats, addStats, newGame, playRound, applyRound, orderCost
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = Sim;
  else root.Sim = Sim;
})(typeof window !== 'undefined' ? window : globalThis);
