// 1手先読みの総当たり気味な探索：上手な人ならどこまで戦えるかの目安。 node tools/search.js [候補数]
const Sim = require('../sim.js');
const N = +process.argv[2] || 30;
let seed = 12345; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
function randomOrders(g) {
  let mana = g.mana[0]; const out = [];
  for (let k = 0; k < 6 && mana >= 2; k++) {
    const t = Sim.PLAYER_CARDS[(rnd() * 5) | 0], m = rnd() < 0.5 ? 'jin' : 'word';
    const c = Sim.TYPES[t][m]; if (c > mana) continue;
    if (rnd() < 0.25 && out.length) break;
    mana -= c; out.push({ m, t, x: 30 + rnd() * 290, y: 30 + rnd() * 500 });
  }
  return out;
}
for (const flood of [true, false]) {
  const g = Sim.newGame({ flood }); const log = []; let jinMana = 0, wordMana = 0;
  while (!g.over && g.round <= 15) {
    let best = null, bs = -1e9;
    for (let i = 0; i < N; i++) {
      const o = randomOrders(g);
      const pr = Sim.playRound(JSON.parse(JSON.stringify(g)), o);
      const sc = pr.res.dmgToEnemy - pr.res.dmgToPlayer * 1.2 + pr.manaLeft[0] * 0.3 + pr.spent.jin * 0.6;
      if (sc > bs) { bs = sc; best = { o, pr }; }
    }
    const pr = Sim.playRound(g, best.o);
    jinMana += pr.spent.jin; wordMana += pr.spent.word;
    log.push(`R${pr.round}:${pr.res.dmgToEnemy}/${pr.res.dmgToPlayer}[陣${pr.spent.jin}言${pr.spent.word}]`);
    Sim.applyRound(g, pr);
  }
  console.log(`洪水${flood ? 'あり' : 'なし'} ${g.over} HP ${g.hp.join(' / ')} 陣に${jinMana} 一言に${wordMana}\n  ${log.join(' ')}`);
}
