// Checks two things that once went wrong on a phone: walls you could see through at a corner, and a gun thrown out of sight by its own recoil.
// Run with: node test/feel.test.js
const fs = require('fs'), path = require('path'), read = f => fs.readFileSync(path.join(__dirname, `../js/${f}.js`), 'utf8');
const G = new Function(['flat', 'roof'].map(read).join('\n') + ';return{PLANS,usePlan,makeFlat,push,headroom,LEAN,get WALLS(){return WALLS}}')();
let bad = 0, corners = 0, leans = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL', m); } };
G.PLANS.forEach((plan, i) => {
  if (plan.open) return; G.usePlan(i); const flat = G.makeFlat(), P = G.WALLS.filter(w => w.kind === 'plaster'), solid = (x, z) => flat.solids.some(s => s.y0 < 1.6 && s.y1 > 1.6 && x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1);
  for (const a of P) for (const b of P) if (a.axis === 'x' && b.axis === 'z') for (const z of [a.from, a.to]) for (const x of [b.from, b.to]) if (Math.abs(z - b.at) < .01 && Math.abs(x - a.at) < .01) { corners++; for (const u of [-.05, .05]) for (const v of [-.05, .05]) ok(solid(x + u, z + v), `flat ${plan.flat}: a hole in the corner at ${x},${z}`); }
  for (let x = .3; x < 9.8; x += .47) for (let z = .3; z < 8.4; z += .47) { // wherever you stand and look, a lean never brings your eyes to a wall
    const p = { x, z, y: 0 }; for (let k = 0; k < 5; k++) G.push(flat, p, .24, 1.7, true); const q = { ...p }; G.push(flat, q, .23, 1.7, true); if (Math.hypot(q.x - p.x, q.z - p.z) > 1e-6) continue;
    for (let yaw = 0; yaw < 6.28; yaw += .3) for (const s of [-1, 1]) { leans++; const l = G.headroom(flat, { ...p, yaw }, 1.6, s) * G.LEAN, ex = p.x + Math.cos(yaw) * l, ez = p.z - Math.sin(yaw) * l; ok(!flat.solids.some(b => b.kind !== 'floor' && !b.ghost && b.y0 < 1.65 && b.y1 > 1.55 && Math.hypot(ex - Math.max(b.x0, Math.min(b.x1, ex)), ez - Math.max(b.z0, Math.min(b.z1, ez))) < .085), `flat ${plan.flat}: leaning at ${p.x.toFixed(2)},${p.z.toFixed(2)} facing ${yaw.toFixed(1)} puts your eyes in a wall`); }
  }
});
const m = read('main').match(/spr = (\(x, v, k, d\) => \{.*?return \[x, v\]; \})/); ok(m, 'the recoil spring is missing from main.js'); // the real one, at every speed a phone might manage
if (m) for (const [k, d] of [[520, 30], [900, 42]]) for (const fps of [120, 60, 40, 30, 28, 25, 20]) { const spr = new Function('dt', `return ${m[1]}`)(1 / fps); let x = 0, v = 0, most = 0; for (let i = 0, wait = 0; i < fps * 3; i++) { if ((wait -= 1 / fps) <= 0) { v += 1.25; wait = .086; } [x, v] = spr(x, v, k, d); most = Math.max(most, Math.abs(x)); } ok(most < .06, `at ${fps} pictures a second the recoil reaches ${most}`); }
console.log(bad ? `${bad} problems` : `ok: ${corners} wall corners closed, ${leans} leans clear of the walls, recoil steady from 20 to 120 pictures a second`); process.exit(bad ? 1 : 0);
