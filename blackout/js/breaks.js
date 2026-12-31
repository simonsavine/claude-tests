// Things that break when they are shot: windows, mirrors, the TV screen, chairs, plant pots, cups and bottles. The pieces come from js/shards.js, made with Cell Fracture.
// Nothing here changes a fight: doors, tables and shelves stay whole, and everything is mended at the start of a run.

const Shard = { // a cracked sheet of glass, as plain numbers: u across, v up
  clip(p, x0, x1, y0, y1) { // cut an outline down to a rectangle
    for (const [a, s, k] of [[0, 1, x0], [0, -1, -x1], [1, 1, y0], [1, -1, -y1]]) { const out = []; for (let i = 0; i < p.length; i++) { const A = p[i], B = p[(i + 1) % p.length], q = A[a] * s - k, r = B[a] * s - k; if (q >= 0) out.push(A); if (q * r < 0) { const t = q / (q - r); out.push([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t]); } } p = out; if (p.length < 3) return []; }
    return p;
  },
  area(p) { let a = 0; for (let i = 0; i < p.length; i++) { const A = p[i], B = p[(i + 1) % p.length]; a += A[0] * B[1] - B[0] * A[1]; } return a / 2; },
  has(p, u, v) { let odd = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > v) !== (p[j][1] > v) && u < (p[j][0] - p[i][0]) * (v - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) odd = !odd; return odd; },
  crack(sheet, r, u, v, turn) { // the shards of the pane r = [x0, x1, y0, y1], cracked round a hole at u, v
    const c = Math.cos(turn), s = Math.sin(turn), by = {}, ids = [], out = [];
    for (const q of sheet) { const p = [], id = []; for (let i = 0; i < q.length; i += 2) { p.push([u + q[i] * c - q[i + 1] * s, v + q[i] * s + q[i + 1] * c]); id.push(`${q[i]},${q[i + 1]}`); } const k = this.clip(p, ...r); if (k.length < 3 || Math.abs(this.area(k)) < 4e-6) continue; const at = k.reduce((a, w) => [a[0] + w[0] / k.length, a[1] + w[1] / k.length], [0, 0]), e = 1e-5; for (const w of id) (by[w] ||= []).push(out.length); ids.push(id); out.push({ p: k, at, gone: false, held: k.some(w => w[0] < r[0] + e || w[0] > r[1] - e || w[1] < r[2] + e || w[1] > r[3] - e) }); }
    out.forEach((q, i) => { q.near = [...new Set(ids[i].flatMap(w => by[w]))].filter(j => j !== i); }); return out;
  },
  knock(S, u, v, R, rnd = Math.random) { // a bullet: what it hits falls, then whatever the frame no longer holds. Returns the shards that fell
    const fell = [], drop = q => { if (!q.gone) { q.gone = true; fell.push(q); } }; for (const q of S) if (!q.gone && (this.has(q.p, u, v) || Math.hypot(q.at[0] - u, q.at[1] - v) < R * (.7 + rnd() * .6))) drop(q);
    for (const q of [...fell]) for (const j of q.near) if (rnd() < .22) drop(S[j]);
    const held = new Set(), go = S.filter(q => !q.gone && q.held); go.forEach(q => held.add(q)); while (go.length) for (const j of go.pop().near) if (!S[j].gone && !held.has(S[j])) { held.add(S[j]); go.push(S[j]); } for (const q of S) if (!held.has(q)) drop(q); return fell;
  }
};

const Break = (() => {
  const ready = typeof SHARDS !== 'undefined', V = (x, y, z) => new THREE.Vector3(x, y, z), rnd = a => (Math.random() - .5) * a, got = {}, MOST = 36; let items = [], flat = null, scene = null, mats = null, glass = null, rim = null, piles = [], fresh = [];
  const pieces = name => got[name] ||= SHARDS[name].map(([n, c, text]) => { const b = Uint8Array.from(atob(text), q => q.charCodeAt(0)).buffer; return { n, p: new Uint16Array(b, 0, n * 3), u: new Uint16Array(b, n * 6, n * 2), s: new Int8Array(b, n * 10, n * 4), i: new Uint16Array(b, n * 14, c) }; });
  // A piece, standing where it belongs in the room. box: x, y, z, w, h, d, ry
  function placed(g, box, tint, raw) {
    const C = Math.cos(box.ry || 0), S = Math.sin(box.ry || 0), P = [], N = [], U = [], L = [], a = srgb(tint), b = srgb(raw); for (let i = 0; i < g.n; i++) { const x = (g.p[i * 3] / 65535 - .5) * box.w, y = g.p[i * 3 + 1] / 65535 * box.h, z = (g.p[i * 3 + 2] / 65535 - .5) * box.d, n = g.s[i * 4] / 127, m = g.s[i * 4 + 1] / 127, o = g.s[i * 4 + 2] / 127, c = g.s[i * 4 + 3] ? b : a; P.push(V(box.x + x * C + z * S, box.y + y, box.z - x * S + z * C)); N.push(V(n * C + o * S, m, o * C - n * S)); U.push([g.u[i * 2] / 65535, g.u[i * 2 + 1] / 65535]); L.push(c); }
    return { P, N, U, L, I: g.i };
  }

  // ---- building: called while a floor is being put together
  function track(K, make) { // remembers which corners of the merged shapes belong to one thing, so that it can vanish later
    const was = {}; for (const k in K.b) was[k] = K.b[k].p.length; make(); const own = []; for (const k in K.b) if (K.b[k].p.length > (was[k] || 0)) own.push([k, was[k] || 0, K.b[k].p.length]); return { K, own };
  }
  const add = (K, it) => { (K.breaks ||= []).push(it); };
  function solid(K, name, box, make, o) { if (!ready) return make(); const t = track(K, make); if (!t.own.length) return; const boxes = pieces(name).map(g => new THREE.Box3().setFromPoints(placed(g, box, '#fff', '#fff').P).expandByScalar(.006)); add(K, { ...t, name, box, boxes, hp: .5, life: .5, ...o }); }
  function vessel(K, name, x, y, z, w, h, tint, o = {}) { // a cup, a bottle or a bowl, drawn from its own pieces so that it looks whole until it is hit
    if (!ready) return false; const box = { x, y, z, w, h, d: w, ry: (x * 7 + z * 3) % 6 }; solid(K, name, box, () => { for (const g of pieces(name)) { const q = placed(g, box, tint, tint), I = []; for (let i = 0; i < g.i.length; i += 3) if (!g.s[g.i[i] * 4 + 3]) I.push(g.i[i], g.i[i + 1], g.i[i + 2]); K.raw('ceramic', I.map(i => q.P[i].toArray()), I.map(i => q.N[i].toArray()), I.map(i => [q.P[i].x + q.P[i].z, q.P[i].y]), I.map(i => q.L[i])); } }, { mat: 'ceramic', tint, raw: tint, hp: .1, life: .1, sound: 'glass', ...o }); return true;
  }
  const plane = (x, y, z, ry) => new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z); // u runs along local x, v up, and the front looks along local z
  function sheet(K, at, w, h, make, o) { if (!ready) return make(); add(K, { ...track(K, make), M: at, panes: [{ r: [-w / 2, w / 2, 0, h] }], ...o }); }
  function pane(K, w, mesh, solid_) { // a window: one sheet to look at, but each opening between the bars cracks by itself
    if (!ready) return; const X = w.axis === 'x', m = (w.a + w.b) / 2, L = w.b - w.a, H = w.y1 - w.y0, across = L > 1.3 ? [-L / 2, -L / 6, L / 6, L / 2] : [-L / 2, 0, L / 2], up = [0, H * .7, H], panes = []; for (let i = 1; i < across.length; i++) for (let j = 1; j < 3; j++) panes.push({ r: [across[i - 1], across[i], up[j - 1], up[j]] });
    const it = { M: X ? plane(w.at, w.y0, m, -Math.PI / 2) : plane(m, w.y0, w.at, 0), panes, window: mesh, whole: mesh.geometry, place: mesh.matrix.clone(), own: [], K }; solid_.pane = it; add(K, it);
  }

  // ---- breaking
  function show(it, on) { // take the whole thing out of the merged shapes, or put it back
    for (const [k, a, b] of it.own) { const M = it.K.made[k], t = a / 9, p = M.geos[M.part[t]].index, from = M.slot[t] * 3, n = (b - a) / 3; if (on) { if (it.kept?.[k]) p.array.set(it.kept[k], from); } else { (it.kept ||= {})[k] ||= p.array.slice(from, from + n); p.array.fill(p.array[from], from, from + n); } p.addUpdateRange(from, n); p.needsUpdate = true; } // its triangles all shrink to one corner
  }
  function geo(P, N, L, I, U) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U || new Array(P.length / 3 * 2).fill(.5), 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(L, 3)); if (I) g.setIndex([...I]); return g; }
  function loose(q, mat, v, w) { // let go of one piece: q has its points in the room
    const c = V(0, 0, 0); for (const p of q.P) c.addScaledVector(p, 1 / q.P.length); const rel = q.P.map(p => p.clone().sub(c)), far = {}; let I = 0; for (const p of rel) { I += p.lengthSq() / rel.length; for (const [k, x] of [['a', p.x], ['b', -p.x], ['c', p.y], ['d', -p.y], ['e', p.z], ['f', -p.z], ['g', p.x + p.y + p.z], ['h', p.x + p.y - p.z], ['i', p.x - p.y + p.z], ['j', p.x - p.y - p.z], ['k', -p.x + p.y + p.z], ['l', -p.x + p.y - p.z], ['m', -p.x - p.y + p.z], ['n', -p.x - p.y - p.z]]) if (!far[k] || x > far[k][0]) far[k] = [x, p]; }
    const m = new THREE.Mesh(geo(rel.flatMap(p => p.toArray()), q.N.flatMap(n => n.toArray()), q.L.flatMap(c => [c.r, c.g, c.b]), q.I, q.U.flat()), mat); m.position.copy(c); m.receiveShadow = true; m.castShadow = mat !== glass; scene.add(m); fresh.push({ m, v, w, pts: [...new Set(Object.values(far).map(f => f[1]))], I: Math.max(I * .8, 2e-5), t: 0, calm: 0 });
  }
  function slab(it, p, thick) { // one shard as a solid sliver
    const q = { P: [], N: [], U: [], L: [], I: [] }, n = p.length, turn = Shard.area(p) > 0, put = (u, v, z, nx, ny, nz, c) => { q.P.push(V(u, v, z).applyMatrix4(it.M)); q.N.push(V(nx, ny, nz).transformDirection(it.M)); q.U.push([u, v]); q.L.push(c); }, face = srgb(it.tint || '#fff'), edge = srgb(it.edge || '#fff'), back = srgb(it.back || it.tint || '#fff'); if (!turn) p = [...p].reverse();
    for (const [u, v] of p) put(u, v, thick, 0, 0, 1, face); for (const [u, v] of p) put(u, v, 0, 0, 0, -1, back); for (let i = 1; i < n - 1; i++) q.I.push(0, i, i + 1, n, n + i + 1, n + i);
    for (let i = 0; i < n; i++) { const A = p[i], B = p[(i + 1) % n], l = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, x = (B[1] - A[1]) / l, y = (A[0] - B[0]) / l, k = q.P.length; put(...A, 0, x, y, 0, edge); put(...B, 0, x, y, 0, edge); put(...B, thick, x, y, 0, edge); put(...A, thick, x, y, 0, edge); q.I.push(k, k + 1, k + 2, k, k + 2, k + 3); }
    return q;
  }
  function left(it) { // what still stands in the frame: the shards themselves, and a bright line along every crack
    const P = [], N = [], L = [], U = [], RP = [], RN = [], RL = [], n = V(0, 0, 1).transformDirection(it.M), c = srgb(it.tint || '#fff'), e = srgb('#dfe9ec'), z = it.window ? 0 : .003, at = (u, v, o = 0) => V(u, v, z + o).applyMatrix4(it.M).toArray();
    const tri = (a, b, d) => { for (const q of [a, b, d]) { P.push(...at(...q)); N.push(...n); L.push(c.r, c.g, c.b); U.push(...q); } };
    for (const s of it.panes) { const [x0, x1, y0, y1] = s.r; if (!s.shards) { if (it.window) { tri([x0, y0], [x1, y0], [x1, y1]); tri([x0, y0], [x1, y1], [x0, y1]); } continue; }
      for (const q of s.shards) if (!q.gone) { const p = Shard.area(q.p) > 0 ? q.p : [...q.p].reverse(); for (let i = 1; i < p.length - 1; i++) tri(p[0], p[i], p[i + 1]);
        for (let i = 0; i < p.length; i++) { const A = p[i], B = p[(i + 1) % p.length], l = Math.hypot(B[0] - A[0], B[1] - A[1]); if (l < .004) continue; const x = (A[1] - B[1]) / l * .0016, y = (B[0] - A[0]) / l * .0016; for (const [u, v] of [A, B, [B[0] + x, B[1] + y], A, [B[0] + x, B[1] + y], [A[0] + x, A[1] + y]]) { RP.push(...at(u, v, .0025)); RN.push(...n); RL.push(e.r, e.g, e.b); } } } }
    for (const m of it.rest || []) { m.removeFromParent(); m.geometry.dispose(); } it.rest = []; const mesh = (g, mat) => { const m = new THREE.Mesh(g, mat); m.receiveShadow = true; scene.add(m); it.rest.push(m); };
    if (it.window) { if (it.window.geometry !== it.whole) it.window.geometry.dispose(); it.window.geometry = geo(P, N, L, null, U); it.window.position.set(0, 0, 0); it.window.rotation.set(0, 0, 0); } else { const [x0, x1, y0, y1] = it.panes[0].r, b = srgb(it.board), Q = [[x0, y0], [x1, y0], [x1, y1], [x0, y0], [x1, y1], [x0, y1]]; mesh(geo(Q.flatMap(q => V(...q, .001).applyMatrix4(it.M).toArray()), Q.flatMap(() => n.toArray()), Q.flatMap(() => [b.r, b.g, b.b]), null, Q.flat()), mats.painted); if (P.length) mesh(geo(P, N, L, null, U), mats[it.mat]); }
    if (RP.length) mesh(geo(RP, RN, RL), rim);
  }
  function hitGlass(it, at, d, power) { // false if the bullet went through a hole that was already there
    const p = at.clone().applyMatrix4(it.M.clone().invert()), s = it.panes.reduce((a, q) => { const o = Math.max(q.r[0] - p.x, p.x - q.r[1], q.r[2] - p.y, p.y - q.r[3]); return !a || o < a.o ? { o, q } : a; }, null).q, u = Math.max(s.r[0] + .002, Math.min(s.r[1] - .002, p.x)), v = Math.max(s.r[2] + .002, Math.min(s.r[3] - .002, p.y)), first = !s.shards;
    if (!first && s.shards.some(q => q.gone && Shard.has(q.p, u, v))) return false; if (first) s.shards = Shard.crack(SHARDS.pane[Math.floor(Math.random() * SHARDS.pane.length)], s.r, u, v, Math.random() * 6.28);
    for (const q of Shard.knock(s.shards, u, v, (first ? .07 : .11) + .07 * Math.min(1.5, power))) { const near = 1 / (1 + Math.hypot(q.at[0] - u, q.at[1] - v) * 9), back = !it.window || Math.random() < .3 ? -1 : 1; loose(slab(it, q.p, it.window ? .004 : .003), it.window ? glass : mats[it.mat], d.clone().multiplyScalar(back * near * (1 + Math.random() * (back > 0 ? 4 : 1.6))).add(V(rnd(.7), rnd(.5), rnd(.7))), V(rnd(9), rnd(9), rnd(9))); }
    if (!it.window && it.own.length && !it.hidden) { it.hidden = true; if (!it.keep) show(it, false); } it.dirty = true; return true;
  }
  function hit(it, at, d, power, stats) { // returns how much of the bullet's force is left
    if (it.panes) { if (hitGlass(it, at, d, power)) Sound.play('glass', at); return 1; }
    Rich.impact(it.crumb || 'plaster', at, d.clone().negate(), d, stats); if ((it.life -= power) > 0) return .85; it.broken = true; show(it, false); if (it.solid) it.solid.off = true; Sound.play(it.sound || 'bash', at);
    for (const g of pieces(it.name)) { const q = placed(g, it.box, it.tint || '#fff', it.raw || '#fff'); if (it.mat !== 'stuff') q.U = q.P.map(p => [p.x + p.z, p.y]); fly(q, mats[it.mat], at, d, it.push || 2.4); }
    if (it.name === 'jar') { for (const b of fresh.slice(-pieces('jar').length)) { const o = V(b.m.position.x - it.box.x, 0, b.m.position.z - it.box.z).normalize(); b.v.addScaledVector(o, .7 + Math.random() * .6); b.w.set(o.z, 0, -o.x).multiplyScalar(4 + Math.random() * 3); } /* the sides fall outward */ const q = plantless(it), a = Math.random() * 6.28; fly(q.stuff, mats.stuff, at, d, .5); fresh[fresh.length - 1].w.set(Math.cos(a) * 3.2, 0, Math.sin(a) * 3.2); /* top-heavy, so it goes over */ if (q.leaf) { const b = fresh[fresh.length - 1], c = b.m.position, m = new THREE.Mesh(geo(q.leaf.P.flatMap(p => [p.x - c.x, p.y - c.y, p.z - c.z]), q.leaf.N.flatMap(n => n.toArray()), q.leaf.L.flatMap(c => [c.r, c.g, c.b]), q.leaf.I, q.leaf.U.flat()), mats.leaf); m.castShadow = m.receiveShadow = true; b.m.add(m); } } return .8;
  }
  function fly(q, mat, at, d, push) { const c = q.P.reduce((a, p) => a.addScaledVector(p, 1 / q.P.length), V(0, 0, 0)), l = c.distanceTo(at), near = 1 / (1 + l * l * 22); loose(q, mat, d.clone().multiplyScalar(push * near * (.6 + Math.random() * .8)).add(c.sub(at).normalize().multiplyScalar(.35 + Math.random() * .5)).add(V(rnd(.3), Math.random() * .4, rnd(.3))), V(rnd(7), rnd(7), rnd(7)).multiplyScalar(.3 + near)); }

  // ---- everything a straight line meets that can break, apart from the windows, which are in the walls
  const line = new THREE.Ray(), spot = V(0, 0, 0);
  function ray(o, d) {
    const out = []; line.origin.copy(o); line.direction.copy(d);
    for (const it of items) { if (it.window || it.broken) continue; let t = null; if (it.panes) { const n = V(0, 0, 1).transformDirection(it.M), k = d.dot(n); if (k > -.02) continue; t = V(0, 0, 0).setFromMatrixPosition(it.M).sub(o).dot(n) / k; const p = o.clone().addScaledVector(d, t).applyMatrix4(it.M.clone().invert()), r = it.panes[0].r; if (t < 0 || p.x < r[0] || p.x > r[1] || p.y < r[2] || p.y > r[3]) continue; } else for (const b of it.boxes) if (line.intersectBox(b, spot)) { const q = spot.distanceTo(o); if (t === null || q < t) t = q; } if (t !== null) out.push({ t, out: t, n: { x: -d.x, y: -d.y, z: -d.z }, s: { kind: 'loose', loose: it } }); }
    return out;
  }

  // ---- falling: each piece is a stiff body that lands on its own corners
  const r = V(0, 0, 0), vp = V(0, 0, 0), j = V(0, 0, 0), x = V(0, 0, 0), turn = new THREE.Quaternion();
  function touch(b, n, deep) { x.crossVectors(b.w, r); vp.copy(b.v).add(x); const vn = vp.dot(n); if (vn < 0) { const k = 1 + x.crossVectors(r, n).lengthSq() / b.I, f = -(vn < -.5 ? 1.22 : 1) * vn / k; vp.addScaledVector(n, -vn); const s = vp.length(), g = Math.min(f * .55, s / (1 + r.lengthSq() / b.I)); j.copy(n).multiplyScalar(f); if (s > 1e-5) j.addScaledVector(vp, -g / s); b.v.add(j); b.w.add(x.crossVectors(r, j).multiplyScalar(1 / b.I)); } b.m.position.addScaledVector(n, deep * .7); }
  const up = V(0, 1, 0), side = V(0, 0, 0);
  function move(pile, b, h) {
    b.v.y -= 9.8 * h; b.m.position.addScaledVector(b.v, h); const s = b.w.length(); if (s > 40) b.w.multiplyScalar(40 / s); if (s > 1e-4) { turn.setFromAxisAngle(x.copy(b.w).multiplyScalar(1 / s), Math.min(s, 40) * h); b.m.quaternion.premultiply(turn); } b.w.multiplyScalar(1 - .6 * h); let hit_ = false; const p = b.m.position, inside = p.x < 10.1 && (p.z > -.1 && p.z < 8.7 || p.x < 0);
    for (const q of b.pts) { r.copy(q).applyQuaternion(b.m.quaternion); const X = p.x + r.x, Y = p.y + r.y, Z = p.z + r.z;
      if (inside) { const low = ground(X, Z, Math.max(Y, 0), true) + .002; if (Y < low) { touch(b, up, low - Y); hit_ = true; } }
      for (const c of pile.near) { if (c.off || X < c.x0 || X > c.x1 || Y < c.y0 || Y > c.y1 || Z < c.z0 || Z > c.z1) continue; const D = [X - c.x0, c.x1 - X, c.y1 - Y, Z - c.z0, c.z1 - Z], k = D.indexOf(Math.min(...D)); touch(b, k < 2 ? side.set(k ? 1 : -1, 0, 0) : k === 2 ? up : side.set(0, 0, k === 4 ? 1 : -1), Math.min(D[k], .03)); hit_ = true; break; } }
    b.t += h; if (hit_) { b.v.multiplyScalar(.985); b.w.multiplyScalar(.96); } if (b.v.lengthSq() < .06 && b.w.lengthSq() < 6) { b.calm += h; b.w.multiplyScalar(.95); } else b.calm = Math.max(0, b.calm - h); if (hit_ && !pile.rang && b.t > .1 && pile.glass) { pile.rang = true; Sound.play('glass', p); } return b.calm > .2 || b.t > 4 || p.y < -9;
  }
  function settle(pile) { // once everything lies still, one shape per material takes the place of all the pieces
    const by = new Map(); for (const b of pile.b) { b.m.removeFromParent(); if (b.m.position.y < -1) { b.m.geometry.dispose(); continue; } b.m.updateMatrix(); for (const m of [b.m, ...b.m.children]) { m.geometry.applyMatrix4(b.m.matrix); if (!by.has(m.material)) by.set(m.material, []); by.get(m.material).push(m.geometry); } } pile.b = []; pile.m = [];
    for (const [mat, L] of by) { const P = [], N = [], U = [], C = [], I = []; for (const g of L) { const k = P.length / 3, a = g.attributes; for (const [to, from] of [[P, a.position], [N, a.normal], [U, a.uv], [C, a.color]]) for (const q of from.array) to.push(q); for (const q of g.index.array) I.push(q + k); g.dispose(); } const m = new THREE.Mesh(geo(P, N, C, I, U), mat); m.receiveShadow = true; m.castShadow = mat !== glass; scene.add(m); pile.m.push(m); }
  }
  const gone = pile => { for (const m of [...pile.m, ...pile.b.map(b => b.m)]) { m.removeFromParent(); m.geometry.dispose(); } };
  function step(dt) { // returns true when shadows need drawing again
    for (const it of items) if (it.dirty) { it.dirty = false; left(it); }
    if (fresh.length) { const c = fresh[0].m.position; piles.push({ b: fresh, m: [], glass: fresh.some(b => b.m.material !== mats.stuff), near: flat.solids.filter(s => !s.ghost && !s.soft && !s.thin && s.kind !== 'glass' && s.kind !== 'floor' && s.x1 > c.x - 3 && s.x0 < c.x + 3 && s.z1 > c.z - 3 && s.z0 < c.z + 3) }); fresh = []; while (piles.length > MOST) gone(piles.shift()); }
    let moved = false; const n = Math.max(1, Math.min(4, Math.ceil(dt * 90))), h = Math.min(dt, .05) / n; for (const pile of piles) if (pile.b.length) { moved = true; let still = true; for (const b of pile.b) { if (b.rest) continue; for (let i = 0; i < n && !b.rest; i++) b.rest = move(pile, b, h); if (!b.rest) still = false; } if (still) settle(pile); } return moved;
  }
  function mend(f) { // a new run: everything whole again
    for (const p of piles) gone(p); for (const b of fresh) b.m.removeFromParent(); piles = []; fresh = [];
    for (const it of items) { if (it.broken || it.hidden) { if (!it.keep) show(it, true); it.broken = it.hidden = false; } if (it.hp) it.life = it.hp; if (it.solid) delete it.solid.off; for (const m of it.rest || []) { m.removeFromParent(); m.geometry.dispose(); } it.rest = null; it.dirty = false; if (it.panes) for (const s of it.panes) s.shards = null; if (it.window && it.window.geometry !== it.whole) { it.window.geometry.dispose(); it.window.geometry = it.whole; it.place.decompose(it.window.position, it.window.quaternion, it.window.scale); } }
    flat = f; items = f.breaks || [];
  }
  function setup(view, m) { scene = view.scene; mats = m; glass = new THREE.MeshStandardMaterial({ color: '#a9c3cb', transparent: true, opacity: .3, roughness: .1, metalness: .15, vertexColors: true, side: THREE.DoubleSide, depthWrite: false }); rim = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .35, side: THREE.DoubleSide, transparent: true, opacity: .7 }); for (const q of [glass, rim]) Rich.shade(q); }
  // The plant without its pot, lifted out of the merged shapes. The pot's own triangles are listed in shards.js
  function plantless(it) { const pot = new Set(SHARDS.pot.tris), take = (k, skip) => { const own = it.own.find(o => o[0] === k); if (!own) return null; const M = it.K.made[k], b = M.geos[M.part[own[1] / 9]].attributes, q = { P: [], N: [], U: [], L: [], I: [] }; for (let i = 0; i < it.kept[k].length / 3; i++) if (!skip || !skip.has(i)) for (let c = 0; c < 3; c++) { const w = it.kept[k][i * 3 + c]; q.I.push(q.P.length); q.P.push(V(0, 0, 0).fromBufferAttribute(b.position, w)); q.N.push(V().fromBufferAttribute(b.normal, w)); q.U.push([b.uv.getX(w), b.uv.getY(w)]); q.L.push(new THREE.Color().fromBufferAttribute(b.color, w)); } return q; }; const q = take('stuff', pot), l = take('leaf'); return { stuff: q, leaf: l }; }
  return { ready, solid, vessel, sheet, plane, pane, hitGlass, hit, ray, step, mend, setup, plantless, get items() { return items; }, get piles() { return piles; } };
})();
