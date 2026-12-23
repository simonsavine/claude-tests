// Checks every map is connected, then has a clumsy bot play each level several times.
// Run with: node test/bot.js [level]
const fs = require('fs'), path = require('path'), read = f => fs.readFileSync(path.join(__dirname, '../js', f), 'utf8');
const G = new Function(read('levels.js') + read('rules.js') + ';return{LEVELS,makeWorld,tick,flow,downhill,sees,solidAt,lampInView,lightAt,EYE}')();
let seed = 5; Math.random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const only = +process.argv[2] || 0; let bad = 0;
const field = (w, x, z) => { const o = { ...w, p: { x, z } }; G.flow(o); return o.field; };
G.LEVELS.forEach((L, i) => {
  if (only && only !== i + 1) return;
  const w0 = G.makeWorld(i), f0 = field(w0, w0.p.x, w0.p.z);
  const spots = [...L.lamps, ...L.dark, ...L.fuses, L.exit, ...(L.boss ? [L.boss] : []), ...L.foes.map(f => f.slice(1)), ...L.fuses.flatMap(f => f[2].map(a => a.slice(1)))];
  for (const [x, y] of spots) if (f0[y * L.w + x] < 0) { bad++; console.log('BLOCKED', L.name, x, y); }
  const res = [];
  for (let run = 0; run < 12; run++) {
    const w = G.makeWorld(i); let low = 100, aimErr = 0, next = 0, tgt = null, goalField = null, goalAt = -9, used = 0;
    while (!w.won && !w.dead && w.t < 600) {
      const p = w.p, inp = { x: 0, z: 0, gun: 0 };
      const foe = w.foes.filter(f => !f.dead && f.awake && G.sees(w, p.x, p.z, f.x, f.z)).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
      const aim = (x, y, z, rate) => { const a = Math.atan2(x - p.x, -(z - p.z)); let d = (a - p.yaw) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; p.yaw += Math.max(-rate, Math.min(rate, d)); p.pitch = Math.atan2(y - p.y - G.EYE, Math.hypot(x - p.x, z - p.z)); return Math.abs(d); };
      if (w.t > next) { aimErr = (Math.random() - .5) * .16; next = w.t + .35; }
      const lamp = p.charge < 14 && w.lamps.find(l => l.on && Math.hypot(l.x - p.x, l.z - p.z) < 4.5 && G.sees(w, p.x, p.z, l.x, l.z));
      if (foe) {
        const d = Math.hypot(foe.x - p.x, foe.z - p.z);
        if (aim(foe.x, foe.h * .5, foe.z, .06) < .12) { p.yaw += aimErr * .4; inp.gun = d < 2 && p.charge > 12 ? 1 : 0; inp.fire = true; }
        inp.z = d < 3.5 ? -1 : 0; inp.x = Math.sin(w.t * 1.3) > 0 ? 1 : -1;
      }
      if (lamp && (!foe || p.charge < 1.5)) { aim(lamp.x, lamp.y, lamp.z, 1); inp.use = w.t > used; if (inp.use) used = w.t + .4; inp.fire = false; }
      else if (!foe && !(p.hp < 60 && G.lightAt(w, p.x, p.z) > .3)) {
        if (w.t - goalAt > .5) {
          goalAt = w.t; const g = w.fuses.filter(f => !f.got).map(f => [f0[(f.z | 0) * w.W + (f.x | 0)], f]).sort((a, b) => a[0] - b[0])[0];
          const boss = w.foes.find(f => f.kind === 'boss'); tgt = g ? g[1] : boss || w.exit; goalField = field(w, tgt.x, tgt.z);
        }
        let [x, z] = G.downhill(w, goalField, p.x, p.z); if ((x | 0) === (p.x | 0) && (z | 0) === (p.z | 0)) { x = tgt.x; z = tgt.z; }
        aim(x, G.EYE, z, .1); const a = Math.atan2(x - p.x, -(z - p.z)) - p.yaw; inp.z = Math.cos(a); inp.x = Math.sin(a);
      }
      G.tick(w, inp, 1 / 60); w.events.length = 0; low = Math.min(low, p.hp);
    }
    res.push(w.won ? `won ${w.t | 0}s low ${low | 0}` : w.dead ? `died ${w.t | 0}s ${w.fuses.filter(f => f.got).length} fuses${w.bossOut ? ' boss ' + (w.foes.find(f => f.kind === 'boss')?.hp | 0) : ''}` : `timeout ${w.p.x | 0},${w.p.z | 0}`);
  }
  const wins = res.filter(r => r.startsWith('won')).length; if (!wins) bad++;
  console.log(`${L.name}: bot won ${wins}/12\n  ${res.join(' | ')}`);
});
process.exit(bad ? 1 : 0);
