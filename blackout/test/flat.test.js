// Checks the building makes sense: everyone can reach everywhere on every floor, walls and doors behave, and the stairs work.
// Run with: node test/flat.test.js
const fs = require('fs'), path = require('path'), src = ['flat', 'roof'].map(f => fs.readFileSync(path.join(__dirname, `../js/${f}.js`), 'utf8')).join('\n');
const G = new Function(src + ';return{PLANS,usePlan,makeFlat,makeNav,clear,push,ray,placeDoor,roomAt,ground,climb,CLIMB,WELL,STOREY,HALF,SHAFT,CEIL,get POSTS(){return POSTS},get HIDES(){return HIDES},get FURNITURE(){return FURNITURE},get WALLS(){return WALLS},START}')();
let bad = 0, spots = 0, all; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL', m); } };
G.PLANS.forEach((plan, i) => {
  G.usePlan(i); const flat = G.makeFlat(), nav = G.makeNav(flat), t = `flat ${plan.flat}: `; if (!i) all = { flat, nav };
  for (const p of [...G.POSTS, ...G.HIDES, ...plan.covers, ...plan.key ? [{ ...plan.key, z: plan.key.z - .5 }] : []]) {
    spots++; if (p.room) ok(G.roomAt(p.x, p.z) === p.room, `${t}${p.room} ${p.x},${p.z} is in ${G.roomAt(p.x, p.z)}`);
    const w = nav(G.START, p), e = w && w[w.length - 1]; ok(w && Math.hypot(e.x - p.x, e.z - p.z) < .3, `${t}no way to ${p.room} ${p.x},${p.z}`);
    const q = { ...p }; G.push(flat, q, .24); ok(Math.hypot(q.x - p.x, q.z - p.z) < .12, `${t}${p.room} ${p.x},${p.z} is inside something`);
  }
  for (const d of flat.doors) { d.open = 1; G.placeDoor(d); } for (const h of G.HIDES) { const at = { x: h.x, y: .75, z: h.z }; let seen = 0; for (let a = 0; a < 6.28; a += .2) for (const r of [.8, 1.2, 1.7]) { const q = { x: h.x + Math.cos(a) * r, z: h.z + Math.sin(a) * r }, t = { ...q }; G.push(flat, t, .24); if (Math.hypot(t.x - q.x, t.z - q.z) < .01 && nav(G.START, q) && G.clear(flat, { ...q, y: 1.6 }, at)) seen++; } ok(seen > 5, `${t}you can hardly get to whoever hides at ${h.x},${h.z} (${seen})`); } for (const d of flat.doors) { d.open = 0; G.placeDoor(d); }
  // Furniture stays inside its room and off the doorways, windows and other furniture.
  const F = G.FURNITURE.filter(f => f.h); for (const f of F) { const s = { x0: f.x - f.w / 2, x1: f.x + f.w / 2, z0: f.z - f.d / 2, z1: f.z + f.d / 2 };
    if (!['meter', 'pillar', 'parapet'].includes(f.k)) for (const w of G.WALLS) { const [a0, a1, u0, u1] = w.axis === 'x' ? [s.x0, s.x1, s.z0, s.z1] : [s.z0, s.z1, s.x0, s.x1]; if (a1 > w.at - w.t / 2 + .02 && a0 < w.at + w.t / 2 - .02 && u1 > w.from && u0 < w.to) ok(false, `${t}${f.k} ${f.x},${f.z} is in a wall`);
      for (const h of w.holes) if (!h.sill && a1 > w.at - .5 && a0 < w.at + .5 && u1 > h.a + .02 && u0 < h.b - .02) ok(false, `${t}${f.k} ${f.x},${f.z} blocks a doorway`); }
    for (const g of F) if (g !== f && Math.abs(f.x - g.x) < (f.w + g.w) / 2 - .01 && Math.abs(f.z - g.z) < (f.d + g.d) / 2 - .01 && (f.y || 0) < (g.y || 0) + g.h && (g.y || 0) < (f.y || 0) + f.h && !(f.k === 'chair' || g.k === 'chair')) ok(false, `${t}${f.k} ${f.x},${f.z} overlaps ${g.k} ${g.x},${g.z}`);
  }
  for (const w of G.WALLS) for (const v of G.WALLS) if (v.axis !== w.axis && v.kind === 'plaster') for (const h of w.holes) if (h.sill && v.at > h.a && v.at < h.b && (Math.abs(v.from - w.at) < .1 || Math.abs(v.to - w.at) < .1)) ok(false, `${t}a wall at ${v.axis} ${v.at} runs into a window`);
});
G.usePlan(0); const { flat, nav } = all;
const out = { x: -1, y: 1.6, z: 4.1 }, inn = { x: 3, y: 1.6, z: 4.1 }, front = flat.doors.find(d => d.id === 'front');
ok(!G.clear(flat, out, inn), 'closed front door should block sight');
const p = { x: -.3, z: 4.1 }; G.push(flat, p, .24); ok(p.x < -.2, 'closed door should block walking');
front.open = 1; G.placeDoor(front); ok(G.clear(flat, out, inn), 'open front door should not block sight');
ok(!G.clear(flat, { x: 3, y: 1.6, z: 1.5 }, { x: 3, y: 1.6, z: 4.1 }), 'kitchen wall should block sight');
ok(!G.clear(flat, { x: 7.6, y: .5, z: 2.7 }, { x: 7.6, y: .5, z: 4.3 }), 'sofa should hide someone crouching');
ok(G.clear(flat, { x: 7.6, y: 1.6, z: 2.7 }, { x: 7.6, y: 1.6, z: 4.3 }), 'you should see over the sofa');
{ const chair = flat.solids.find(s => s.f?.k === 'chair'), x = (chair.x0 + chair.x1) / 2, z = (chair.z0 + chair.z1) / 2, hidden = () => G.ray(flat, { x, y: chair.y1 - .1, z: chair.z0 - .3 }, { x: 0, y: 0, z: 1 }, 1).some(h => h.s === chair); ok(hidden(), 'a chair should hide what is behind it'); chair.off = true; ok(!hidden(), 'a broken chair should hide nothing'); delete chair.off; }
// The stairs. Walk from the landing up a storey and back down, in small steps, always pushed out of the walls.
const walk = (from, to, name) => { const q = { ...from }, way = nav(from, to); let n = 0, jump = 0; while (way.length && n++ < 9000) { const c = way[0], d = Math.hypot(c.x - q.x, c.z - q.z); if (d < .1) { way.shift(); continue; } q.x += (c.x - q.x) / d * .02; q.z += (c.z - q.z) / d * .02; G.push(flat, q, .24); const y = G.ground(q.x, q.z, q.y); jump = Math.max(jump, Math.abs(y - q.y)); q.y = y; } ok(!way.length, `${name}: stuck at ${q.x.toFixed(2)}, ${q.y.toFixed(2)}, ${q.z.toFixed(2)}`); ok(Math.abs(q.y - (to.y || 0)) < .06, `${name}: ended at height ${q.y.toFixed(2)}`); ok(jump < .2, `${name}: the floor jumps by ${jump.toFixed(2)}`); };
for (const d of flat.doors) { d.open = 1; G.placeDoor(d); } const land = { x: -1, z: 10.3, y: 0 }, half = { x: -.45, z: 13.85, y: G.HALF }, down = { x: -1.55, z: 13.85, y: -G.HALF }, over = { x: -.4, z: 10.75, y: G.STOREY };
walk(land, half, 'up to the half landing'); walk(half, land, 'back down'); walk(land, down, 'down to the half landing'); walk(land, over, 'up a whole storey'); walk({ x: -1, z: 6, y: 0 }, half, 'from the corridor up'); walk(down, { x: -1, z: 6, y: 0 }, 'from below into the corridor');
ok(!G.clear(flat, { x: -.4, y: 1.6, z: 12 }, { x: -.4, y: 4.2, z: 12 }), 'you should not see through a flight of stairs'); ok(G.clear(flat, { x: -1, y: 1.6, z: 10.2 }, { x: -1.7, y: 2.9, z: 13.9 }), 'you should see up to the half landing');
for (const y of [0, 1.45, 2.9, -1.45]) for (const x of [-1.7, -.3]) for (let z = 9.7; z < 14.4; z += .1) ok(Math.abs(G.ground(x, z, y + G.STOREY) - G.ground(x, z, y) - G.STOREY) < 1e-6, 'the stairwell should repeat every storey');
// A door's shape comes from the plan. Changing it during play once made every door swing the wrong way.
for (const f of ['main', 'minds', 'scene']) for (const m of fs.readFileSync(path.join(__dirname, `../js/${f}.js`), 'utf8').matchAll(/\b(d|red|back|door|front)\.(side|axis|hinge|at|a|b|id) = /g)) ok(false, `${f}.js changes a door's ${m[2]}: ${m[0]}`);
console.log(bad ? `${bad} problems` : `ok: ${G.PLANS.length} floors, ${flat.solids.length} solids and ${G.SHAFT.solids.length} in the stairwell, ${flat.doors.length} doors, all ${spots} spots reachable, stairs climbable`); process.exit(bad ? 1 : 0);
