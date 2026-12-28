// Builds the visible flat from the layout in flat.js. Shapes are merged by material, so it draws quickly.
const srgb = h => new THREE.Color(h);

class Kit { // collects shapes per material
  constructor(mats) { this.mats = mats; this.b = {}; }
  raw(mat, pos, nor, uv, col) { const b = this.b[mat] ||= { p: [], n: [], u: [], c: [] }; for (let i = 0; i < pos.length; i++) { b.p.push(...pos[i]); b.n.push(...nor[i]); b.u.push(...uv[i]); const c = col.length ? col[i] : col; b.c.push(c.r, c.g, c.b); } }
  quad(mat, a, b, c, d, n, uv, tint = '#fff') { this.raw(mat, [a, b, c, a, c, d], [n, n, n, n, n, n], [uv[0], uv[1], uv[2], uv[0], uv[2], uv[3]], srgb(tint)); }
  add(mat, geo, m, tint = '#fff', scale = 1) { // texture is projected from the side each face points to
    const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, n = g.attributes.normal, C = g.attributes.color, col = srgb(tint), P = [], N = [], U = [], v = new THREE.Vector3(), w = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(m), seed = (m.elements[12] * 7.3 + m.elements[14] * 3.1) % 1;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i); const k = 3 * Math.floor(i / 3); w.fromBufferAttribute(n, k).add(new THREE.Vector3().fromBufferAttribute(n, k + 1)).add(new THREE.Vector3().fromBufferAttribute(n, k + 2));
      const X = Math.abs(w.x), Y = Math.abs(w.y), Z = Math.abs(w.z); U.push((Y > X && Y > Z ? [v.x, v.z] : X > Z ? [v.z, v.y] : [v.x, v.y]).map(q => q * scale + seed));
      const q = v.clone().applyMatrix4(m); P.push([q.x, q.y, q.z]); const r = new THREE.Vector3().fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); N.push([r.x, r.y, r.z]);
    }
    const keep = P.map((_, i) => { const [a, b, c] = [0, 1, 2].map(q => P[3 * Math.floor(i / 3) + q]), u = b.map((x, q) => x - a[q]), w = c.map((x, q) => x - a[q]); return Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]) > 1e-8; }), f = a => a.filter((_, i) => keep[i]); // slivers with no area render as sparks
    this.raw(mat, f(P), f(N), f(U), C ? f(P.map((_, i) => new THREE.Color().fromBufferAttribute(C, i).multiply(col))) : col);
  }
  box(mat, x, y, z, w, h, d, o = {}) { // x, z centre; y is the bottom
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0)); m.setPosition(x, y + h / 2, z);
    if (this.base) m.premultiply(this.base); this.add(mat, softBox(w, h, d, o.r ?? .006), m, o.tint, o.scale);
  }
  rod(mat, x, y, z, r0, r1, h, o = {}) { const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0)); m.setPosition(x, y + h / 2, z); if (this.base) m.premultiply(this.base); const geo = new THREE.CylinderGeometry(r1, r0, h, o.n || 14, 1, !!o.open); if (o.open) { const inside = geo.clone(), q = inside.index.array, N = inside.attributes.normal.array; for (let i = 0; i < q.length; i += 3) [q[i], q[i + 1]] = [q[i + 1], q[i]]; for (let i = 0; i < N.length; i++) N[i] = -N[i]; this.add(mat, inside, m, o.tint); } this.add(mat, geo, m, o.tint); }
  place(x, z, ry = 0) { this.base = new THREE.Matrix4().makeRotationY(ry).setPosition(x, 0, z); }
  build() {
    const g = new THREE.Group(); for (const k in this.b) { const b = this.b[k], geo = new THREE.BufferGeometry(); for (const [n, a, s] of [['position', b.p, 3], ['normal', b.n, 3], ['uv', b.u, 2], ['color', b.c, 3]]) geo.setAttribute(n, new THREE.Float32BufferAttribute(a, s)); const m = new THREE.Mesh(geo, this.mats[k]); m.castShadow = m.receiveShadow = true; g.add(m); }
    return g;
  }
}
function softBox(w, h, d, r) { // a box with rounded edges, which is what catches the light
  r = Math.min(r, w / 2, h / 2, d / 2); if (r < .002 || Math.max(w, h, d) / r > 300) return new THREE.BoxGeometry(w, h, d); // hair-thin bevels do not draw cleanly
  const k = r > .03 ? 7 : r > .007 ? 5 : 3, g = new THREE.BoxGeometry(1, 1, 1, k, k, k), p = g.attributes.position, n = g.attributes.normal, S = [w, h, d], v = [0, 0, 0], c = [0, 0, 0];
  const steps = { 7: [0, .3, .65, 1], 5: [0, .45, 1], 3: [0, 1] }[k];
  for (let i = 0; i < p.count; i++) {
    let l = 0; for (let a = 0; a < 3; a++) { const q = Math.round((p.array[i * 3 + a] + .5) * k), half = S[a] / 2, side = q <= k / 2 ? -1 : 1, j = Math.min(q, k - q), at = side * (half - r * steps[j]); c[a] = Math.max(-(half - r), Math.min(half - r, at)); v[a] = at - c[a]; l += v[a] * v[a]; }
    l = Math.sqrt(l) || 1; for (let a = 0; a < 3; a++) { p.array[i * 3 + a] = c[a] + v[a] / l * r; n.array[i * 3 + a] = v[a] / l; }
  }
  return g;
}

function buildScene(flat, mats) {
  const root = new THREE.Group(), K = new Kit(mats);
  const wallMat = r => r ? r : 'ceramic';
  for (const s of flat.pieces) { // each wall face takes the look of the room it faces
    const x = (s.x0 + s.x1) / 2, z = (s.z0 + s.z1) / 2, { x0, x1, y0, y1, z0, z1 } = s;
    for (const q of [-1, 1]) {
      if (s.axis === 'x') { const X = q > 0 ? x1 : x0, r = roomAt(X + q * .1, z); if (r) K.quad(r, ...(q > 0 ? [[X, y0, z1], [X, y0, z0], [X, y1, z0], [X, y1, z1]] : [[X, y0, z0], [X, y0, z1], [X, y1, z1], [X, y1, z0]]), [q, 0, 0], q > 0 ? [[-z1, y0], [-z0, y0], [-z0, y1], [-z1, y1]] : [[z0, y0], [z1, y0], [z1, y1], [z0, y1]]); if (r && y0 === 0 && !['corridor', 'bathroom'].includes(r)) K.box('painted', X + q * .007, 0, z, .014, .09, z1 - z0, { r: .003 }); }
      else { const Z = q > 0 ? z1 : z0, r = roomAt(x, Z + q * .1); if (r) K.quad(r, ...(q > 0 ? [[x0, y0, Z], [x1, y0, Z], [x1, y1, Z], [x0, y1, Z]] : [[x1, y0, Z], [x0, y0, Z], [x0, y1, Z], [x1, y1, Z]]), [0, 0, q], q > 0 ? [[x0, y0], [x1, y0], [x1, y1], [x0, y1]] : [[-x1, y0], [-x0, y0], [-x0, y1], [-x1, y1]]); if (r && y0 === 0 && !['corridor', 'bathroom'].includes(r)) K.box('painted', x, 0, Z + q * .007, x1 - x0, .09, .014, { r: .003 }); }
    }
  }
  const FLOOR = { corridor: 'terrazzo', hall: 'parquet', living: 'parquet', bedroom: 'carpet', study: 'parquet', kitchen: 'lino', bathroom: 'bathfloor' };
  for (const id in ROOMS) { const r = ROOMS[id], q = [[r.x0, r.z1], [r.x1, r.z1], [r.x1, r.z0], [r.x0, r.z0]]; K.quad(FLOOR[id], ...q.map(([x, z]) => [x, 0, z]), [0, 1, 0], q); const c = [...q].reverse(); K.quad('ceiling', ...c.map(([x, z]) => [x, CEIL, z]), [0, -1, 0], c); if (id !== 'corridor') { K.rod('ceramic', (r.x0 + r.x1) / 2, CEIL - .02, (r.z0 + r.z1) / 2, .05, .05, .02); K.rod('metal', (r.x0 + r.x1) / 2, CEIL - .4, (r.z0 + r.z1) / 2, .004, .004, .4, { tint: '#333' }); K.rod('cloth', (r.x0 + r.x1) / 2, CEIL - .62, (r.z0 + r.z1) / 2, .19, .1, .24, { tint: '#c9b38a', open: true, n: 24 }); } }
  // A roof and outer shell that only block moonlight.
  const shell = new THREE.Mesh(new THREE.BoxGeometry(13, .1, 12), new THREE.MeshBasicMaterial({ color: 0 })); shell.position.set(4, CEIL + .1, 4); shell.castShadow = true; root.add(shell);

  // Frames round every hole, and glass in the windows.
  for (const w of WALLS) for (const h of w.holes) {
    if (h.metal) continue; // the lift and the stair door have steel frames of their own
    const X = w.axis === 'x', t = w.t + .05, y0 = h.sill || 0, y1 = h.sill ? 2.2 : DOOR, put = (u, y, len, hh, dd = t, o = {}) => X ? K.box('painted', w.at, y, u, dd, hh, len, { r: .005, ...o }) : K.box('painted', u, y, w.at, len, hh, dd, { r: .005, ...o }), m = (h.a + h.b) / 2, L = h.b - h.a;
    put(h.a, y0, .07, y1 - y0 + .035); put(h.b, y0, .07, y1 - y0 + .035); put(m, y1 - .035, L + .07, .07);
    if (h.sill) { put(m, y0 - .03, L + .16, .04, t + .14); for (const u of L > 1.3 ? [h.a + L / 3, h.b - L / 3] : [m]) put(u, y0, .05, y1 - y0, .06); put(m, y0 + (y1 - y0) * .7, L, .045, .06); }
    else K.box('metal', X ? w.at : m, 0, X ? m : w.at, X ? t : L, .012, X ? L : t, { tint: '#8a7a5a' });
  }
  const glass = new THREE.MeshStandardMaterial({ color: '#9fb4c0', transparent: true, opacity: .1, roughness: .04, metalness: 0, depthWrite: false });
  for (const w of flat.windows) { const g = new THREE.Mesh(new THREE.PlaneGeometry(w.b - w.a, w.y1 - w.y0), glass); if (w.axis === 'x') { g.position.set(w.at, (w.y0 + w.y1) / 2, (w.a + w.b) / 2); g.rotation.y = -Math.PI / 2; } else g.position.set((w.a + w.b) / 2, (w.y0 + w.y1) / 2, w.at); root.add(g); }

  for (const f of FURNITURE) furnish(K, f);
  dress(K);
  root.add(K.build());

  // Curtains: folded sheets hung either side of each window.
  const cloth = mats.cloth.clone(); cloth.side = THREE.DoubleSide;
  for (const w of flat.windows) for (const e of [0, 1]) {
    const L = (w.b - w.a) * .3 + .12, g = new THREE.PlaneGeometry(L, w.y1 + .22 - .12, 40, 1), p = g.attributes.position, c = []; const col = srgb(w.axis === 'z' && w.a < 3.1 ? '#b7a98a' : w.a > 5 && w.axis === 'x' ? '#5d6f7c' : '#7c4a3c');
    for (let i = 0; i < p.count; i++) { p.setZ(i, Math.sin(p.getX(i) * 62 + e) * .028 + Math.sin(p.getX(i) * 25) * .012); c.push(col.r, col.g, col.b); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, cloth), u = e ? w.b + .1 - L / 2 : w.a - .1 + L / 2, y = (w.y1 + .22 + .12) / 2, inn = w.axis === 'x' ? -.3 : w.at > 4 ? -.3 : .3;
    if (w.axis === 'x') { m.position.set(w.at + inn, y, u); m.rotation.y = Math.PI / 2; } else m.position.set(u, y, w.at + inn); m.castShadow = m.receiveShadow = true; if (!(w.axis === 'z' && w.a < 3.1)) root.add(m); // none over the sink
  }

  // Doors are separate, because they move.
  for (const d of flat.doors) {
    const k = new Kit(mats), L = d.b - d.a - .06, H = DOOR - .05, front = d.id === 'front', mat = front ? 'oak' : 'painted', col = front ? '#a8917c' : '#d9d2c0', dim = front ? '#8c7866' : '#cdc5b2', W = .115;
    // Joined like a real door: two uprights, three rails between them, and a raised panel set into each gap.
    k.box(mat, L / 2, .01, 0, L - .02, H, .022, { r: 0, tint: dim }); for (const x of [W / 2, L - W / 2]) k.box(mat, x, .01, 0, W, H, .04, { r: .003, tint: col });
    const rails = [[.01, .21], [.86, .15], [H + .01 - W, W]]; for (const [y, h] of rails) k.box(mat, L / 2, y + h / 2 - (L - 2 * W) / 2, 0, h, L - 2 * W + .002, .0396, { r: .003, tint: col, rz: Math.PI / 2 });
    for (const i of [0, 1]) { const y0 = rails[i][0] + rails[i][1], y1 = rails[i + 1][0], w = L - 2 * W; for (const s of [-1, 1]) { k.box(mat, L / 2, y0 + .045, s * .0125, w - .09, y1 - y0 - .09, .011, { r: .005, tint: col }); for (const x of [W + .006, L - W - .006]) k.box(mat, x, y0, s * .0135, .014, y1 - y0, .009, { r: .004, tint: dim }); for (const y of [y0, y1 - .014]) k.box(mat, L / 2, y + .007 - w / 2, s * .0135, .014, w, .009, { r: .004, tint: dim, rz: Math.PI / 2 }); } }
    for (const s of [-1, 1]) { k.rod('metal', L - .06, .98, s * .045, .011, .011, .05, { rx: Math.PI / 2, tint: '#b59a5a' }); k.box('metal', L - .105, .97, s * .068, .12, .02, .016, { r: .007, tint: '#b59a5a' }); k.box('metal', L - .06, .9, s * .023, .035, .17, .006, { tint: '#a08a55' }); }
    d.mesh = k.build(); d.mesh.position.set(d.axis === 'x' ? d.at : (d.hinge === 'a' ? d.a + .03 : d.b - .03), 0, d.axis === 'x' ? (d.hinge === 'a' ? d.a + .03 : d.b - .03) : d.at);
    const dir = d.hinge === 'a' ? 1 : -1; d.shut = d.axis === 'x' ? -dir * Math.PI / 2 : dir > 0 ? 0 : Math.PI; d.turn = d.axis === 'x' ? dir * d.side * Math.PI / 2 : -dir * d.side * Math.PI / 2; root.add(d.mesh);
    if (d.id === 'front') { const n = label('12', '#d8b25a', 128, 128, 84); n.scale.set(.16, .16, 1); n.position.set(L / 2, 1.62, -.032); n.rotation.y = Math.PI; d.mesh.add(n); }
  }
  root.add(buildLift(flat, mats), buildStairs(flat, mats)); swingDoors(flat, 0); root.add(city());
  return root;
}
function swingDoors(flat, dt) {
  let moved = false; for (const d of flat.doors) { if (d.open !== d.target) { d.open = d.open < d.target ? Math.min(d.target, d.open + d.speed * dt) : Math.max(d.target, d.open - d.speed * dt); placeDoor(d); moved = true; } if (d.mesh) { const e = d.open * d.open * (3 - 2 * d.open); d.mesh.rotation.y = d.shut + d.turn * e; } }
  return moved;
}
function buildLift(flat, mats) { // the car behind the doors, two sliding leaves, and the floor number above them
  const g = new THREE.Group(), K = new Kit(mats), { x0, x1, z0, z1 } = LIFT, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0;
  K.box('metal', cx, -.01, cz - .03, w, .014, d + .2, { tint: '#4a4c4e', r: 0 }); K.box('metal', cx, 2.28, cz, w, .04, d, { tint: '#9a9c9a', r: 0 }); K.box('metal', cx, 0, z0 - .02, w, 2.3, .04, { tint: '#9aa09e', r: 0 }); for (const x of [x0 - .02, x1 + .02]) K.box('metal', x, 0, cz, .04, 2.3, d, { tint: '#8f9593', r: 0 });
  for (const x of [cx - .3, cx + .3]) K.box('metal', x, .12, z0 + .008, .56, 1.98, .012, { tint: '#b4b8b4', r: .004 }); K.rod('metal', cx, .95 - .5, z0 + .06, .018, .018, w - .16, { rz: Math.PI / 2, tint: '#c8c8c4' }); K.box('metal', x1 - .012, .95, z1 - .28, .014, .5, .16, { tint: '#c4c6c2', r: .004 }); // panelled back, handrail and buttons
  for (const s of [-1, 1]) K.box('metal', -1 + s * .6, 0, -1.5, .1, DOOR + .02, .22, { tint: '#6a6e6c' }); K.box('metal', -1, 0, -1.5, 1.1, .008, .24, { tint: '#777' }); g.add(K.build());
  const tube = new THREE.Mesh(new THREE.PlaneGeometry(.7, .5), new THREE.MeshBasicMaterial({ color: '#dfeaff' })); tube.rotation.x = Math.PI / 2; tube.position.set(cx, 2.275, cz); g.add(tube); const l = flat.lift; l.tube = tube; l.meshes = l.leaves.map(s => { const k = new Kit(mats); k.box('metal', 0, .008, 0, .545, DOOR - .012, .04, { tint: '#8a8e8c', r: .003 }); k.box('metal', -s.side * .24, .008, .021, .012, DOOR - .02, .003, { tint: '#767a78', r: 0 }); const m = k.build(); m.position.z = -1.5; g.add(m); return m; });
  const plate = new Kit(mats); plate.box('metal', -1, 2.2, -1.345, .3, .17, .03, { tint: '#2a2c2c', r: .006 }); g.add(plate.build()); l.lamps = ['', '1', '2', '3', '4'].map(n => { const m = label(n, '#ffb04a', 128, 96, 88, '#0b0806'); m.material = new THREE.MeshBasicMaterial({ map: m.material.map }); if (n) m.material.color.setScalar(2.2); m.scale.set(.18, .125, 1); m.position.set(-1, 2.285, -1.328); m.visible = false; g.add(m); return m; });
  l.show = n => l.lamps.forEach((m, i) => { m.visible = i === n; }); l.show(0); slideLift(flat, 0); return g;
}
function slideLift(flat, dt) { const l = flat.lift, was = l.open; l.open = l.open < l.target ? Math.min(l.target, l.open + dt / 1.3) : Math.max(l.target, l.open - dt / 1.3); placeLift(l); l.meshes?.forEach((m, i) => { m.position.x = (l.leaves[i].x0 + l.leaves[i].x1) / 2; }); return l.open !== was; }
function buildStairs(flat, mats) { // the red fire door, and the dark landing behind it
  const g = new THREE.Group(), K = new Kit(mats), k = new Kit(mats); K.box('terrazzo', -1, -.02, 10.1, 1.5, .02, 1.4, { r: 0 }); K.box('ceramic', -1, 0, 10.8, 1.5, 2.6, .04, { tint: '#4a4c48', r: 0 }); for (const x of [-1.76, -.24]) K.box('ceramic', x, 0, 10.1, .04, 2.6, 1.4, { tint: '#4a4c48', r: 0 }); K.box('ceramic', -1, 2.58, 10.1, 1.5, .04, 1.4, { tint: '#333', r: 0 });
  for (let i = 0; i < 5; i++) K.box('terrazzo', -.62, i * .17, 10.05 + i * .16, .72, .17, .3, { tint: '#8a8a86', r: .004 }); g.add(K.build());
  k.box('metal', .475, .006, 0, .94, DOOR - .012, .045, { tint: '#8a3a30', r: .004 }); k.box('metal', .475, .95, -.05, .7, .05, .05, { tint: '#aaa' }); for (const x of [.14, .81]) k.box('metal', x, .93, -.03, .05, .09, .03, { tint: '#888' }); const m = flat.stairs = k.build(); m.position.set(-1.475, 0, 9.43); g.add(m); return g;
}
function label(text, color, w, h, size, back) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); if (back) { g.fillStyle = back; g.fillRect(0, 0, w, h); } g.fillStyle = color; g.font = `700 ${size}px "Barlow Semi Condensed",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ map: t, transparent: !back, roughness: .5 }));
}

function furnish(K, f) {
  const { x, z, w, d, h } = f, L = x - w / 2, R = x + w / 2, N = z - d / 2, S = z + d / 2; K.base = null;
  const legs = (H, t, tint, mat = 'wood', inset = .03) => { for (const a of [L + inset + t / 2, R - inset - t / 2]) for (const b of [N + inset + t / 2, S - inset - t / 2]) K.box(mat, a, 0, b, t, H, t, { tint }); };
  const drawers = (n, cols, side, y0, y1, tint) => { for (let c = 0; c < cols; c++) for (let i = 0; i < n; i++) { const H = (y1 - y0) / n, W = (side.x ? d : w) / cols, u = (side.x ? N : L) + W * (c + .5), y = y0 + H * i; if (side.x) { K.box('wood', side.x > 0 ? R : L, y + .008, u, .02, H - .016, W - .016, { tint }); K.rod('metal', (side.x > 0 ? R : L) + side.x * .02, y + H / 2 - .008, u, .009, .009, .016, { tint: '#bba068' }); } else { K.box('wood', u, y + .008, side.z > 0 ? S : N, W - .016, H - .016, .02, { tint }); K.box('metal', u, y + H * .7, (side.z > 0 ? S : N) + side.z * .02, .1, .012, .014, { tint: '#aaa' }); } } };
  ({
    rug() { K.box('cloth', x, 0, z, w, .012, d, { tint: '#6a2f2a', r: .004 }); K.box('cloth', x, .004, z, w - .24, .012, d - .24, { tint: '#b79c74', r: .002 }); K.box('cloth', x, .007, z, w - .34, .012, d - .34, { tint: '#7a3a30', r: .002 }); K.box('cloth', x, .009, z, .8, .012, .8, { tint: '#b79c74', ry: Math.PI / 4, r: .002 }); K.box('cloth', x, .011, z, .62, .012, .62, { tint: '#3c4a52', ry: Math.PI / 4, r: .002 }); },
    tv() { K.box('wood', x, .1, z, w, h - .1, d, { tint: '#6a4a36' }); drawers(1, 3, { z: 1 }, .13, h - .03, '#7a5640'); legs(.1, .05, '#3a2a20'); K.box('ceramic', x, h, z, .3, .025, .2, { tint: '#111' }); K.box('ceramic', x, h + .02, z, .06, .08, .04, { tint: '#111' }); K.box('ceramic', x, h + .07, z, 1.1, .64, .045, { tint: '#0a0a0b', r: .01 }); K.box('ceramic', x, h + .09, z + .02, 1.06, .59, .01, { tint: '#020203', r: .002 }); K.box('metal', x + .72, h, z, .16, .05, .22, { tint: '#333' }); },
    sofa() { const t = '#5a6660'; K.box('cloth', x, .1, z, w, .2, d, { tint: t, r: .03 }); K.box('cloth', x, .25, S - .13, w - .1, .56, .25, { tint: t, r: .07 }); for (const a of [L + .1, R - .1]) K.box('cloth', a, .1, z, .21, .5, d, { tint: t, r: .07 }); for (const s of [-1, 1]) { K.box('cloth', x + s * .42, .28, z - .1, .82, .17, .64, { tint: '#64716a', r: .06 }); K.box('cloth', x + s * .42, .42, z + .2, .8, .38, .17, { tint: '#64716a', r: .07, rx: .16 }); } K.box('cloth', x - .62, .44, z + .02, .4, .36, .13, { tint: '#a8633c', r: .06, rx: .35, ry: .3 }); K.box('cloth', x + .55, .45, z - .02, .7, .05, .55, { tint: '#b8a888', r: .02, rx: .04, ry: .2 }); legs(.1, .05, '#2a201a', 'wood', .06); },
    armchair() { const t = '#7c5038'; K.box('cloth', x, .1, z, w, .22, d, { tint: t, r: .04 }); K.box('cloth', R - .12, .2, z, .22, .62, d - .08, { tint: t, r: .08 }); for (const a of [N + .09, S - .09]) K.box('cloth', x, .1, a, w, .48, .18, { tint: t, r: .07 }); K.box('cloth', x - .08, .3, z, .58, .16, .46, { tint: '#8a5c42', r: .06 }); legs(.1, .05, '#2a201a', 'wood', .06); },
    coffee() { K.box('wood', x, h - .04, z, w, .04, d, { tint: '#8a6046', r: .012 }); K.box('wood', x, .14, z, w - .16, .02, d - .12, { tint: '#8a6046' }); legs(h - .04, .05, '#6a4632'); K.box('painted', x - .22, h, z + .05, .22, .012, .3, { tint: '#8a9aa0', ry: .3 }); K.box('painted', x - .2, h + .012, z + .04, .19, .018, .26, { tint: '#a34a38', ry: -.15 }); K.rod('ceramic', x + .25, h, z - .1, .035, .042, .09, { tint: '#d8cdb4' }); K.rod('ceramic', x + .36, h, z + .08, .07, .1, .035, { tint: '#54707a', open: true }); },
    shelf() { const t = '#5e4232'; for (const a of [N + .015, S - .015]) K.box('wood', x, 0, a, w, h, .03, { tint: t }); K.box('wood', L + .01, 0, z, .02, h, d, { tint: t }); const C = ['#7a2f28', '#2f4650', '#b59a68', '#3d4a38', '#8c8578', '#55313a', '#c4b594', '#26292c', '#96603a']; for (let i = 0; i < 6; i++) { const y = .06 + i * .38; K.box('wood', x, y, z, w, .025, d - .04, { tint: t }); if (i === 5) break; let a = N + .05, j = 0; while (a < S - .1) { const r = hash(i * 31 + j, 7), bw = .018 + r * .035, bh = .2 + hash(j, i + 3) * .11; if (hash(i, j + 40) > .9) a += .09; else { K.box('painted', x - .03 + r * .02, y + .025, a + bw / 2, .19 + r * .05, bh, bw - .002, { tint: C[Math.floor(hash(j * 3, i * 5) * 9)], r: .003 }); a += bw; } j++; } } },
    lamp() { K.rod('metal', x, 0, z, .14, .13, .025, { tint: '#444' }); K.rod('metal', x, .02, z, .011, .011, 1.35, { tint: '#555' }); K.rod('cloth', x, 1.3, z, .19, .13, .28, { tint: '#d0bd94', open: true, n: 24 }); },
    plant() { K.rod('ceramic', x, 0, z, .11, .16, .3, { tint: '#a0583a' }); K.rod('carpet', x, .27, z, .14, .14, .02, { tint: '#3a2a20' }); for (let i = 0; i < 26; i++) { const a = i * 2.4, r = .06 + hash(i, 2) * .16, H = .35 + hash(i, 5) * .75; K.box('cloth', x + Math.cos(a) * r, H, z + Math.sin(a) * r, .055, .24, .004, { tint: i % 3 ? '#3f5a3a' : '#54703f', ry: -a + 1.57, rx: .5 + hash(i, 9) * .5, r: 0 }); K.rod('cloth', x + Math.cos(a) * r * .5, .28, z + Math.sin(a) * r * .5, .003, .003, H - .15, { tint: '#3a4a30', n: 5 }); } },
    table() { K.box('wood', x, h - .035, z, w, .035, d, { tint: '#a07850', r: .012 }); K.box('wood', x, h - .11, z, w - .12, .08, d - .12, { tint: '#8a6646' }); legs(h - .03, .055, '#8a6646'); K.rod('ceramic', x + .16, h, z - .08, .035, .042, .1, { tint: '#8a4030' }); K.rod('ceramic', x - .15, h, z + .05, .06, .12, .022, { tint: '#d8d4c8' }); K.rod('ceramic', x - .32, h, z - .15, .036, .036, .2, { tint: '#2f4a3a' }); K.rod('ceramic', x - .32, h + .2, z - .15, .034, .013, .06, { tint: '#2f4a3a' }); },
    chair() { K.place(x, z, f.face); const t = '#9a7450'; K.box('wood', 0, .43, 0, .42, .03, .42, { tint: t, r: .012 }); for (const a of [-.18, .18]) { K.box('wood', a, 0, -.18, .035, .44, .035, { tint: t }); K.box('wood', a, 0, .18, .035, .92, .035, { tint: t, rx: .04 }); } for (const y of [.58, .7, .82]) K.box('wood', 0, y, .19, .36, .06, .016, { tint: t }); K.base = null; },
    counter() { K.box('wood', x, .1, z - .02, w, h - .14, d - .04, { tint: '#b9b2a0' }); K.box('wood', x, 0, z - .05, w, .1, d - .1, { tint: '#3a3430' }); K.box('terrazzo', x, h - .04, z + .01, w + .02, .04, d + .03, { tint: '#8a8a88', r: .008 }); const n = 6; for (let i = 0; i < n; i++) { const W = w / n, u = L + W * (i + .5); if (i === 1) { K.box('ceramic', u, .12, S - .03, W - .01, .7, .02, { tint: '#1a1a1c' }); K.box('metal', u, .7, S, W - .1, .02, .03, {}); K.box('ceramic', u, h, z, W - .04, .012, d - .08, { tint: '#141416' }); for (const a of [-.13, .13]) for (const b of [-.12, .12]) K.rod('metal', u + a, h + .012, z + b, .075, .07, .015, { tint: '#222' }); for (let k = 0; k < 4; k++) K.rod('metal', u - .18 + k * .12, .78, S, .018, .016, .03, { rx: 1.57, tint: '#888' }); } else { K.box('wood', u, .13, S - .035, W - .012, .55, .02, { tint: '#c9c2ae' }); K.box('wood', u, .7, S - .035, W - .012, .14, .02, { tint: '#c9c2ae' }); K.box('metal', u, .77, S - .018, .12, .012, .016, {}); } } K.box('metal', 2.4, h - .03, z, .6, .035, .4, { tint: '#ccc' }); K.box('ceramic', 2.4, h - .005, z, .5, .012, .32, { tint: '#333' }); K.rod('metal', 2.4, h, N + .06, .012, .012, .24, {}); K.rod('metal', 2.4, h + .17, N + .13, .01, .01, .15, { rx: 1.57 }); K.rod('metal', 3.2, h, z, .08, .085, .17, { tint: '#ddd' }); K.box('wood', 3.45, h, z - .15, .02, .3, .2, { tint: '#a88058', rx: .15 }); },
    cupboard() { K.box('wood', x, f.y, z, w, h, d, { tint: '#b9b2a0' }); for (let i = 0; i < 4; i++) { const W = w / 4; K.box('wood', L + W * (i + .5), f.y + .01, S, W - .012, h - .02, .02, { tint: '#c9c2ae' }); K.box('metal', L + W * (i + .5) + (i % 2 ? -1 : 1) * W * .36, f.y + .05, S + .018, .012, .12, .016, {}); } },
    fridge() { K.box('ceramic', x, .03, z, w, h - .03, d, { tint: '#d8d6cc', r: .03 }); K.box('ceramic', R, .06, z, .05, 1.05, d - .03, { tint: '#dedcd2', r: .02 }); K.box('ceramic', R, 1.14, z, .05, .58, d - .03, { tint: '#dedcd2', r: .02 }); K.box('metal', R + .045, .8, S - .08, .025, .28, .025, {}); K.box('metal', R + .045, 1.18, S - .08, .025, .2, .025, {}); for (let i = 0; i < 6; i++) K.box('painted', R + .026, 1.22 + hash(i, 1) * .36, N + .1 + hash(i, 2) * .36, .004, .08 + hash(i, 3) * .06, .07, { tint: ['#c8b060', '#a0503c', '#d8d0bc', '#50707c', '#b8b8a8', '#c07a4a'][i], r: 0, rx: hash(i, 4) * .3 - .15 }); },
    bed() { K.box('wood', x, .08, z, w, .22, d, { tint: '#6e4c38' }); K.box('wood', x, 0, S + .01, w + .06, 1.05, .05, { tint: '#6e4c38', r: .012 }); K.box('cloth', x, .28, z, w - .06, .22, d - .06, { tint: '#d8d2c4', r: .05 }); K.box('cloth', x + .04, .36, z - .3, w + .06, .22, d - .55, { tint: '#7f8d98', r: .09 }); K.box('cloth', x + .1, .47, z + .3, w - .1, .1, .4, { tint: '#aab4ba', r: .045, ry: .05 }); for (const s of [-1, 1]) K.box('cloth', x + s * .4, .48, z + .76, .66, .15, .4, { tint: '#e0dace', r: .07, ry: s * .08, rx: -.2 }); },
    cot() { K.box('wood', x, .06, z, w, .24, d, { tint: '#a88460' }); K.box('wood', x, 0, N, w, .62, .04, { tint: '#a88460' }); K.box('wood', x, 0, S, w, .8, .04, { tint: '#a88460' }); K.box('cloth', x, .28, z, w - .05, .18, d - .08, { tint: '#d0c8b8', r: .05 }); K.box('cloth', x, .34, z - .25, w + .02, .17, d - .6, { tint: '#8a5a3a', r: .07 }); K.box('cloth', x, .44, z + .72, w - .16, .13, .34, { tint: '#ded6c8', r: .06 }); },
    stand() { K.box('wood', x, .06, z, w, h - .06, d, { tint: '#6e4c38' }); drawers(2, 1, { z: -1 }, .08, h - .03, '#7c5842'); K.rod('ceramic', x, h, z + .04, .07, .05, .16, { tint: '#6c7f84' }); K.rod('cloth', x, h + .16, z + .04, .12, .08, .17, { tint: '#cdbb96', open: true, n: 20 }); },
    wardrobe() { K.box('wood', x, .06, z, w, h - .06, d, { tint: '#6a4a38' }); K.box('wood', x, h - .02, z, w + .05, .04, d + .05, { tint: '#5c4030', r: .01 }); for (let i = 0; i < 3; i++) { const W = d / 3; K.box('wood', R, .1, N + W * (i + .5), .022, h - .16, W - .012, { tint: '#7a563f' }); K.box('wood', R + .012, .2, N + W * (i + .5), .012, h - .36, W - .13, { tint: '#6a4a38' }); K.rod('metal', R + .03, 1, N + W * (i + .5) + (i % 2 ? -1 : 1) * W * .4, .012, .012, .02, { rz: 1.57, tint: '#b59a5a' }); } K.box('painted', x, h + .02, z - .4, .42, .24, .5, { tint: '#8a7050', ry: .1 }); },
    dresser() { K.box('wood', x, .08, z, w, h - .08, d, { tint: '#6e4c38' }); drawers(3, 2, { z: 1 }, .1, h - .03, '#7c5842'); legs(.08, .05, '#3a2a20'); K.box('wood', x, h + .02, N + .05, .8, .75, .03, { tint: '#6e4c38', r: .012 }); K.box('ceramic', x, h + .07, N + .062, .7, .65, .012, { tint: '#8c9aa0', r: .003 }); for (let i = 0; i < 4; i++) K.rod('ceramic', x - .45 + i * .11, h, z + hash(i, 4) * .1, .02, .018, .07 + hash(i, 6) * .08, { tint: ['#a87868', '#d8d0c0', '#7a8a78', '#c0a060'][i] }); },
    tub() { K.box('ceramic', x, 0, N + .02, w, h, .04, { r: .012 }); K.box('ceramic', x, 0, S - .02, w, h, .04, { r: .012 }); K.box('ceramic', L + .03, 0, z, .06, h, d, { r: .012 }); K.box('ceramic', R - .03, 0, z, .06, h, d, { r: .012 }); K.box('ceramic', x, .1, z, w - .08, .06, d - .06); K.rod('metal', R - .1, h, z, .014, .014, .16, {}); K.rod('metal', R - .16, h + .13, z, .012, .012, .14, { rz: 1.57 }); K.rod('metal', x, 2, N + .02, .011, .011, w, { rz: 1.57 }); for (let i = 0; i < 16; i++) K.box('cloth', L + .06 + i * .042, .3, N + .02 + (i % 2) * .03, .05, 1.68, .012, { tint: '#b8c4c0', r: .005, ry: i % 2 ? .5 : -.5 }); },
    toilet() { K.box('ceramic', x - .08, 0, z, .3, .36, .22, { r: .06 }); K.box('ceramic', x - .1, .34, z, .46, .06, .37, { r: .028 }); K.box('ceramic', x - .1, .39, z, .46, .025, .38, { r: .012, tint: '#d8d4c8' }); K.box('ceramic', R - .1, .36, z, .18, .42, .38, { r: .03 }); },
    basin() { K.box('ceramic', x + .05, 0, z, .18, .68, .2, { r: .05 }); K.box('ceramic', x, .68, z, w, .15, d, { r: .05 }); K.box('ceramic', x - .02, .826, z, w - .14, .008, d - .14, { tint: '#8a9290' }); K.rod('metal', R - .05, .83, z, .014, .012, .11, {}); K.box('metal', 2.125, 1.2, z, .012, .6, .5, { tint: '#8c9aa0', r: .003 }); K.box('painted', 2.12, 1.16, z, .05, .02, .52, {}); },
    washer() { K.box('ceramic', x, 0, z, w, h, d, { r: .02 }); K.rod('metal', R, .28, z, .19, .19, .03, { rz: 1.57, n: 28, tint: '#999' }); K.rod('ceramic', R + .01, .3, z, .15, .15, .025, { rz: 1.57, n: 28, tint: '#15181a' }); K.box('ceramic', R, h - .13, z, .02, .1, d - .05, { tint: '#c0c0ba' }); K.box('cloth', x, h, z, .4, .1, .35, { tint: '#8a9ca0', r: .04, ry: .3 }); },
    desk() { K.box('wood', x, h - .03, z, w, .03, d, { tint: '#8c6a4c', r: .008 }); K.box('wood', x, 0, N + .02, w - .05, h - .03, .03, { tint: '#8c6a4c' }); K.box('wood', x + .05, 0, S - .2, w - .12, h - .03, .38, { tint: '#8c6a4c' }); K.box('ceramic', x + .1, h, z, .03, .34, .5, { tint: '#0a0a0b', r: .008 }); K.box('ceramic', x + .1, h, z, .14, .015, .2, { tint: '#111' }); K.box('ceramic', x - .13, h, z, .13, .016, .4, { tint: '#26282a' }); K.box('painted', x - .05, h, z + .42, .21, .05, .29, { tint: '#a08a68', ry: .2 }); },
    boxes() { K.box('painted', x, 0, z, w, .48, d, { tint: '#9a7c56', r: .008 }); K.box('painted', x + .02, .48, z - .02, w - .1, .4, d - .08, { tint: '#a88a62', ry: .16, r: .008 }); K.box('ceramic', x, .1, z, w + .004, .05, d + .004, { tint: '#b8a47c', r: 0 }); },
    meter() { K.box('ceramic', x + .02, f.y, z, w - .04, h, d, { tint: '#5d6866', r: .012 }); K.box('ceramic', L + .025, f.y + .03, z, .012, h - .06, d - .06, { tint: '#68746f' }); K.box('metal', L + .01, f.y + .42, z + .26, .02, .09, .02, { tint: '#333' }); K.rod('metal', x + .04, f.y + h, z - .2, .02, .02, CEIL - f.y - h, { tint: '#777' }); K.rod('metal', x + .04, f.y + h, z - .1, .014, .014, CEIL - f.y - h, { tint: '#777' }); }
  })[f.k]();
}

function dress(K) { // the small stuff that makes it lived in
  K.base = null;
  for (const z of [1.6, 6.9]) { K.box('oak', -1.87, 0, z, .05, 2.04, .92, { tint: '#a08a74', r: .006 }); for (const [y, h] of [[.18, .62], [.96, .9]]) K.box('oak', -1.84, y, z, .02, h, .64, { tint: '#b09a84' }); for (const s of [-1, 1]) K.box('painted', -1.87, 0, z + s * .5, .07, 2.1, .08, { tint: '#8a8674' }); K.box('painted', -1.87, 2.04, z, .07, .08, 1.08, { tint: '#8a8674' }); K.box('metal', -1.82, .98, z + .36, .03, .02, .12, { tint: '#b59a5a' }); K.box('carpet', -1.5, 0, z, .42, .015, .7, { tint: '#8a6a4a', r: .003 }); }
  K.box('carpet', -.4, 0, 4.1, .42, .015, .74, { tint: '#6a4a38', r: .003 });
  for (const s of [-1, 1]) K.box('metal', -1 + s * .6, 0, -1.35, .1, 2.2, .08, { tint: '#6a6e6c' }); K.box('metal', -1, 2.1, -1.35, 1.3, .12, .08, { tint: '#6a6e6c' });
  for (const s of [-1, 1]) K.box('metal', -1 + s * .52, 0, 9.36, .08, 2.12, .08, { tint: '#6a6e6c' });
  for (const x of [-1.72, -1.62]) K.rod('metal', x, CEIL - .14, 4, .022, .022, 10.8, { rx: Math.PI / 2, tint: '#8c8a80' });
  K.rod('metal', -1.75, .5, 4.6, .07, .07, .45, { tint: '#a02a22' }); K.rod('metal', -1.75, .95, 4.6, .03, .02, .08, { tint: '#222' });
  coatRack(K, 3.36); // hall: coats, shoes and a mirror
  K.box('wood', 4.3, 1, 4.825, .02, .01, .01, {}); K.box('wood', 2.55, 1.15, 4.825, .5, .8, .02, { tint: '#8a6a44', r: .006 }); K.box('ceramic', 2.55, 1.19, 4.81, .42, .72, .008, { tint: '#8c9aa0', r: .002 });
  const art = (x, y, z, w, h, side, c1, c2) => { const X = side === 'x'; K.box('wood', x, y, z, X ? .025 : w, h, X ? w : .025, { tint: '#3a2c22' }); K.box('painted', x, y + .03, z, X ? .03 : w - .06, h - .06, X ? w - .06 : .03, { tint: c1, r: 0 }); K.box('painted', x, y + .03, z, X ? .032 : w - .06, h * .36, X ? w - .06 : .032, { tint: c2, r: 0 }); };
  art(6.95, 1.3, 4.828, .5, .6, 'z', '#a8b0a4', '#5c6a5a'); art(8, 1.25, 4.828, .8, .55, 'z', '#c0a888', '#5a4238'); art(9.0, 1.3, 4.828, .35, .45, 'z', '#8a5a48', '#2f3c44'); art(4.672, 1.35, 6.45, .4, .5, 'x', '#b8b09c', '#74604c'); art(2.272, 1.3, 7.4, .9, .6, 'x', '#7c8c94', '#3c4a40'); art(.112, 1.4, 2, .4, .5, 'x', '#c0b490', '#8a4a36');
  for (const [x, z, X, w] of [[9.8, 1.55, 1, .9], [9.8, 3.25, 1, .9], [9.8, 6.7, 1, 1.1], [3.75, 8.42, 0, .7]]) { K.box('ceramic', x, .12, z, X ? .08 : w, .55, X ? w : .08, { tint: '#cfcabb', r: .02 }); for (let i = 0; i < w / .06 - 1; i++) K.box('ceramic', X ? x : x - w / 2 + .05 + i * .06, .14, X ? z - w / 2 + .05 + i * .06 : z, X ? .1 : .035, .51, X ? .035 : .1, { tint: '#d8d3c4', r: .012 }); }
}

function city() { // the skyline outside: a dead district, with lights still on across the river
  const c = document.createElement('canvas'); c.width = 2048; c.height = 512; const g = c.getContext('2d'), s = g.createLinearGradient(0, 0, 0, 512);
  s.addColorStop(0, '#0b141c'); s.addColorStop(.55, '#22323c'); s.addColorStop(.72, '#4a4a44'); s.addColorStop(1, '#1a2024'); g.fillStyle = s; g.fillRect(0, 0, 2048, 512);
  for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(150,165,170,${.02 + Math.random() * .03})`; g.beginPath(); g.ellipse(Math.random() * 2048, 40 + Math.random() * 220, 90 + Math.random() * 160, 8 + Math.random() * 18, 0, 0, 7); g.fill(); }
  for (let k = 0; k < 3; k++) { let x = -20; while (x < 2048) { const w = 40 + Math.random() * 90, h = [150, 130, 90][k] + Math.random() * [110, 130, 150][k]; g.fillStyle = ['#232d33', '#141b20', '#0a0e11'][k]; g.fillRect(x, 512 - h, w, h); if (Math.random() > .6) g.fillRect(x + w * .4, 512 - h - 26, 3, 26); for (let a = x + 5; a < x + w - 6; a += 9) for (let b = 512 - h + 8; b < 500; b += 13) if (Math.random() < [.16, .008, .012][k]) { g.fillStyle = Math.random() > .3 ? '#e2b877' : '#c6d4d8'; g.fillRect(a, b, 4, 6); } x += w + Math.random() * 12; } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.repeat.set(2, 1);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(45, 45, 34, 48, 1, true), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, fog: false })); m.position.set(4, 4, 4); return m;
}
