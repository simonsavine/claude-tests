// Checks the flat makes sense: everyone can reach everywhere, and walls and doors behave.
// Run with: node test/flat.test.js
const fs = require('fs'), path = require('path'), src = fs.readFileSync(path.join(__dirname, '../js/flat.js'), 'utf8');
const G = new Function(src + ';return{makeFlat,makeNav,clear,push,ray,placeDoor,roomAt,POSTS,HIDES,START}')();
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL', m); } };
const flat = G.makeFlat(), nav = G.makeNav(flat);
for (const p of [...G.POSTS, ...G.HIDES]) {
  ok(G.roomAt(p.x, p.z) === p.room, `${p.room} ${p.x},${p.z} is in ${G.roomAt(p.x, p.z)}`);
  const w = nav(G.START, p), e = w && w[w.length - 1]; ok(w && Math.hypot(e.x - p.x, e.z - p.z) < .3, `no way to ${p.room} ${p.x},${p.z}`);
  const q = { ...p }; G.push(flat, q, .24); ok(Math.hypot(q.x - p.x, q.z - p.z) < .12, `${p.room} ${p.x},${p.z} is inside something`);
}
const out = { x: -1, y: 1.6, z: 4.1 }, inn = { x: 3, y: 1.6, z: 4.1 }, front = flat.doors.find(d => d.id === 'front');
ok(!G.clear(flat, out, inn), 'closed front door should block sight');
const p = { x: -.3, z: 4.1 }; G.push(flat, p, .24); ok(p.x < -.2, 'closed door should block walking');
front.open = 1; G.placeDoor(front); ok(G.clear(flat, out, inn), 'open front door should not block sight');
ok(!G.clear(flat, { x: 3, y: 1.6, z: 1.5 }, { x: 3, y: 1.6, z: 4.1 }), 'kitchen wall should block sight');
ok(!G.clear(flat, { x: 7.6, y: .5, z: 2.7 }, { x: 7.6, y: .5, z: 4.3 }), 'sofa should hide someone crouching');
ok(G.clear(flat, { x: 7.6, y: 1.6, z: 2.7 }, { x: 7.6, y: 1.6, z: 4.3 }), 'you should see over the sofa');
console.log(bad ? `${bad} problems` : `ok: ${flat.solids.length} solids, ${flat.doors.length} doors, all ${G.POSTS.length + G.HIDES.length} spots reachable`); process.exit(bad ? 1 : 0);
