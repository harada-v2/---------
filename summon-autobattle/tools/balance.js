// バランス確認：いくつかの置き方で氷屋と戦わせて結果を並べる。 node tools/balance.js
const Sim = require('../sim.js');
const { TYPES } = Sim;
const lanes = [280, 140, 420, 70, 490, 210, 350];

function strat(name, pick) { return { name, pick }; }
function buy(g, list) { // list: [[m,t,y?],...] in order; buys what fits
  let mana = g.mana[0]; const out = []; let li = 0;
  for (const [m, t, x, y] of list) {
    const c = TYPES[t][m]; if (c > mana) continue;
    mana -= c; out.push({ m, t, x: x || (m === 'word' ? 260 : 160), y: y || lanes[(g.jins.filter(j=>!j.side).length + out.length + li++) % lanes.length] });
  }
  return out;
}
const S = [
  strat('陣だけ（鋸と釘）', g => buy(g, [['jin','chainsaw'],['jin','nailgun'],['jin','chainsaw'],['jin','nailgun']])),
  strat('陣だけ（混成）', g => buy(g, [['jin',['chainsaw','shield','nailgun','ironball','fan'][g.round%5]],['jin','chainsaw'],['jin','fan']])),
  strat('一言だけ', g => buy(g, [['word','chainsaw'],['word','shield'],['word','nailgun'],['word','fan'],['word','chainsaw'],['word','chainsaw']])),
  strat('混成：陣1+一言', g => buy(g, [['jin',['shield','chainsaw','nailgun','ironball','fan'][g.round%5]],['word','chainsaw'],['word','nailgun'],['word','chainsaw']])),
  strat('考えた置き方', g => {
    const r = g.round;
    if (r === 1) return [{m:'jin',t:'shield',x:250,y:280},{m:'jin',t:'nailgun',x:120,y:280},{m:'word',t:'chainsaw',x:240,y:110}];
    if (r === 2) return [{m:'jin',t:'ironball',x:60,y:420},{m:'jin',t:'chainsaw',x:240,y:420},{m:'word',t:'chainsaw',x:240,y:150}];
    if (r === 3) return [{m:'jin',t:'fan',x:150,y:200},{m:'jin',t:'fan',x:150,y:360},{m:'word',t:'fan',x:200,y:280}];
    return buy(g, [['jin',['chainsaw','nailgun','ironball','fan','shield'][r%5]],['jin','chainsaw'],['word','chainsaw'],['word','chainsaw']]);
  }),
];
for (const flood of [true, false]) {
  console.log(`\n=== 大洪水 ${flood ? 'あり' : 'なし'} ===`);
  for (const s of S) {
    const g = Sim.newGame({ flood }); const log = [];
    let ms = 0, maxUnits = 0;
    while (!g.over && g.round <= 15) {
      const t0 = Date.now();
      const pr = Sim.playRound(g, s.pick(g));
      ms = Math.max(ms, Date.now() - t0);
      maxUnits = Math.max(maxUnits, pr.res.frames[0].u.length / 5);
      log.push(`R${pr.round}:${pr.res.dmgToEnemy}/${pr.res.dmgToPlayer}${pr.res.stats.snowmen?'☃'+pr.res.stats.snowmen:''}(${(pr.res.endTick/30).toFixed(0)}s)`);
      Sim.applyRound(g, pr);
    }
    console.log(`${s.name.padEnd(14)} ${g.over||'-'} HP ${g.hp.join(' / ')}  最大${maxUnits}体 ${ms}ms\n   ${log.join(' ')}`);
  }
}
// 同じ入力なら同じ結果になるか
const a = Sim.playRound(Sim.newGame(), [{m:'jin',t:'chainsaw',x:200,y:280}]);
const b = Sim.playRound(Sim.newGame(), [{m:'jin',t:'chainsaw',x:200,y:280}]);
console.log('\n決定性:', JSON.stringify(a.res.stats) === JSON.stringify(b.res.stats) && a.res.endTick === b.res.endTick ? 'OK' : 'NG');
