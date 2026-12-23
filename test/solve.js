// Proves each level can be finished: searches for a winning run using the real game rules.
// Run with: node test/solve.js          (or one level: node test/solve.js 2)
const fs = require('fs'), path = require('path'), read = f => fs.readFileSync(path.join(__dirname, '../js', f), 'utf8');
const { LEVELS, makeWorld, step } = new Function(read('levels.js') + read('engine.js').replace(/if \(typeof module.*/, '') + ';return{LEVELS,makeWorld,step}')();
const ACTS = [[1, 1], [1, 0], [0, 0], [-1, 1], [-1, 0], [0, 1]];
function clone(w) {
  const { L, solid, embers, ...rest } = w, ri = [...w.movers, ...w.crumble].indexOf(w.p.ride);
  rest.p = { ...w.p, ride: null };
  const c = structuredClone(rest); c.L = L; c.solid = solid; c.embers = []; c.events = [];
  c.p.ride = ri < 0 ? null : [...c.movers, ...c.crumble][ri];
  return c;
}
let bad = 0, r = 7;
const only = +process.argv[2] || 0, rand = () => (r = r * 16807 % 2147483647) / 2147483647; // fixed seed: same result every run
LEVELS.forEach((L, i) => {
  if (only && only !== i + 1) return;
  const start = makeWorld(i, i > 1), seen = new Set(), buckets = new Map(); let win = null, n = 0, best = 0;
  const push = w => { const k = Math.max(0, Math.floor((w.goal.x - w.p.x) / 48)); (buckets.get(k) || buckets.set(k, []).get(k)).push(w); };
  push(start);
  while (!win && n < 600000) {
    const ks = [...buckets.keys()].sort((a, b) => a - b); if (!ks.length) break;
    const k = ks[Math.floor(rand() ** 2 * Math.min(ks.length, 10))], q = buckets.get(k); // mostly the furthest along
    const at = Math.floor(rand() * q.length), w = q[at]; q[at] = q[q.length - 1]; q.pop(); if (!q.length) buckets.delete(k);
    for (const [x, j] of ACTS) {
      const c = clone(w); n++;
      for (let s = 0; s < 12 && !c.won; s++) step(c, { x, jump: !!j });
      if (c.won) { win = c; break; }
      if (c.p.hp < 3 || c.falls || c.p.y > 580) continue; // only accept a run without a scratch
      const p = c.p, key = [p.x / 14 | 0, p.y / 14 | 0, Math.round(p.vy / 160), Math.sign(p.vx), p.air, p.held, c.t / .5 % 8 | 0].join();
      if (seen.has(key)) continue; seen.add(key); best = Math.max(best, p.x / 32); push(c);
    }
  }
  if (!win) bad++;
  console.log(win ? 'ok  ' : 'FAIL', L.name, win ? `no-damage run in ${win.t.toFixed(1)}s` : `stuck near column ${best.toFixed(0)}`, `(${n} tries)`);
});
process.exit(bad);
