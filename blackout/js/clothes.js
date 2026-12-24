// Clothes and shoes. Each one is a skin stretched over a stack of rings, with folds pressed into it.
// Garments are drawn hanging from a peg at 0,0: x is across, y is up, z is out from the wall.
const lerpAt = (keys, t) => { // smooth curve through [t, value] pairs
  let i = 1; while (i < keys.length - 1 && t > keys[i][0]) i++; const [a, u] = keys[i - 1], [b, v] = keys[i], k = Math.max(0, Math.min(1, (t - a) / (b - a))); return u + (v - u) * k * k * (3 - 2 * k);
};
const ridge = v => 1 - Math.abs(Math.sin(v)); // a fold: soft valley, sharper crest

function skin(rings, shades, capEnds = true) { // rings of [x, y, z]; shades are matching colours
  const n = rings[0].length, P = rings.flat(2), C = shades.flat().flatMap(c => [c.r, c.g, c.b]), I = [];
  for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n; I.push(a, b, a + n, b, b + n, a + n); }
  if (capEnds) for (const j of [0, rings.length - 1]) { const at = P.length / 3, m = [0, 1, 2].map(q => rings[j].reduce((s, p) => s + p[q], 0) / n), c = shades[j][0]; P.push(...m); C.push(c.r, c.g, c.b); for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n; j ? I.push(a, b, at) : I.push(b, a, at); } }
  let vol = 0; for (let i = 0; i < I.length; i += 3) { const [a, b, c] = [0, 1, 2].map(q => P.slice(I[i + q] * 3, I[i + q] * 3 + 3)); vol += a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0]); }
  if (vol < 0) for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]]; // face outward whichever way it was drawn
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}

function tube(path, radii, tint, o = {}) { // a sleeve or trim along a path; flat squashes it toward the wall
  const n = o.n || 18, c = srgb(tint), rings = [], shades = [], seed = o.seed || 0, L = path.length;
  for (let j = 0; j < L; j++) {
    const a = new THREE.Vector3(...path[Math.max(0, j - 1)]), b = new THREE.Vector3(...path[Math.min(L - 1, j + 1)]), d = b.sub(a).normalize(), s = new THREE.Vector3(0, 0, 1).addScaledVector(d, -d.z).normalize(), r = new THREE.Vector3().crossVectors(d, s), ring = [], sh = [];
    for (let i = 0; i < n; i++) {
      const w = i / n * Math.PI * 2, t = j / (L - 1), f = o.crease ? ridge(t * 17 + Math.cos(w + seed) * 1.6 + seed) * ridge(t * 5 + w * .5 + seed) : 0, R = radii(t) * (1 + (o.fuzz ? (hash(j * 7 + i, seed) - .5) * o.fuzz : 0)) + (o.crease || 0) * (f - .45);
      const x = Math.cos(w) * R, z = Math.sin(w) * R * (o.flat || 1); ring.push([0, 1, 2].map(q => path[j][q] + r.getComponent(q) * x + s.getComponent(q) * z)); sh.push(c.clone().multiplyScalar(o.crease ? .62 + f * .6 : .8 + hash(i, j) * .3));
    }
    rings.push(ring); shades.push(sh);
  }
  if (o.lining) { const dark = srgb(o.lining), last = rings[L - 1], m = [0, 1, 2].map(q => last.reduce((s, p) => s + p[q], 0) / n); for (const [k, up] of [[.84, 0], [.8, .05]]) { rings.push(last.map(p => p.map((v, q) => m[q] + (v - m[q]) * k + (q === 1 ? up : 0)))); shades.push(last.map(() => dark)); } } // you can see up the cuff
  return skin(rings, shades);
}

// Cuts differ only in these numbers: half widths and depths down the length, folds, and what is sewn on.
const CUTS = {
  overcoat: { len: 1.06, w: [[0, .045], [.05, .07], [.1, .1], [.19, .168], [.3, .165], [.6, .165], [1, .2]], d: [[0, .05], [.1, .1], [.25, .125], [.6, .115], [1, .14]], shoulder: [.148, -.2], arm: .66, armR: .047, fold: .019, gap: .05, collar: .075, lapel: true, buttons: 3, pocketY: -.66 },
  jacket: { len: .74, w: [[0, .045], [.07, .075], [.14, .105], [.27, .172], [.45, .168], [.86, .165], [.93, .15], [1, .152]], d: [[0, .05], [.14, .1], [.35, .135], [.86, .13], [1, .1]], shoulder: [.15, -.2], arm: .6, armR: .05, fold: .015, gap: .012, collar: .06, rib: .9, zip: true, pocketY: -.5 },
  parka: { len: .98, w: [[0, .02], [.06, .075], [.17, .118], [.27, .092], [.31, .1], [.42, .172], [.55, .17], [.9, .178], [1, .182]], d: [[0, .03], [.08, .11], [.18, .15], [.29, .115], [.45, .135], [.8, .13], [1, .14]], shoulder: [.15, -.415], arm: .56, armR: .052, fold: .017, gap: .014, hood: true, zip: true, waist: .68, pocketY: -.76 }
};

function garment(K, kind, x, y, z, tint, lining, o = {}) {
  const c = CUTS[kind], seed = o.seed || 1, main = srgb(tint), inner = srgb(lining), put = (g, mat = 'cloth') => K.add(mat, g, new THREE.Matrix4().makeRotationZ(o.lean || 0).setPosition(x, y, z));
  const gapAt = t => c.gap * Math.max(0, t - .3) / .7, open = t => .012 + Math.sin(t * 5 + seed) * .008; // where the two fronts meet
  const fold = (u, t) => { const k = Math.min(1, t * 2.2) * c.fold * (.45 + t * .75), v = u * 5.2 + seed + Math.sin(t * 3 + seed) * .5; return k * (ridge(v) * .75 + ridge(v * 1.9 + seed * 2 + t) * .45 - .55); };
  const front = (px, t) => { // how far the cloth stands off the wall at this spot
    const W = lerpAt(c.w, t), D = lerpAt(c.d, t), u = Math.max(-1, Math.min(1, px / W)), s = Math.pow(1 - Math.pow(Math.abs(u), 2.6), .5); let h = .014 + D * (.35 + .65 * s) * (s > 0 ? 1 : 0) + fold(u, t) * s;
    if (c.rib && t > c.rib) h += Math.sin(px * 420) * .0022 * s; if (c.waist) h -= .016 * Math.exp(-(((t - c.waist) / .018) ** 2)) * s; return h;
  };
  const rings = [], shades = [], F = 78, B = 10, H = 64;
  for (let j = 0; j <= H; j++) {
    const t = j / H, W = lerpAt(c.w, t) * (1 + Math.sin(t * 9 + seed) * .018), ring = [], sh = [], hem = Math.sin(seed) * .01;
    for (let i = 0; i < F; i++) {
      const u = -Math.cos(i / (F - 1) * Math.PI) * .35 + (i / (F - 1) * 2 - 1) * .65, px = u * W, s = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), 2.6)), .5), at = px - open(t), g = gapAt(t); let h = front(px, t), col = main.clone().multiplyScalar(.66 + .42 * Math.max(0, Math.min(1, .5 + fold(u, t) / (c.fold * 1.3))));
      if (at < 0 && at > -.09 && !c.zip) h += .006; // the buttoned side lies on top
      if (g > .004 && at > 0 && at < g && t > .3) { h -= .045 * s; col = inner.clone().multiplyScalar(.5); } else if (Math.abs(at) < .005 && t > .12) col.multiplyScalar(.45);
      if (c.hood) { const e = Math.hypot(px / .066, (t * c.len - .158) / .105); if (e < 1) { h -= .075 * (1 - e * e * e); col = inner.clone().multiplyScalar(.12 + e * .5); } }
      ring.push([px, -t * c.len + hem * u * t + Math.sin(u * 6 + seed) * .006 * t, Math.max(.006, h)]); sh.push(col);
    }
    for (let i = 1; i <= B; i++) { ring.push([W * (1 - 2 * i / (B + 1)), -t * c.len, .003]); sh.push(main); }
    rings.push(ring); shades.push(sh);
  }
  const last = rings[H]; rings.push(last.map(p => [p[0] * .95, p[1], .004 + p[2] * .9]), last.map(p => [p[0] * .9, p[1] + .07, .006 + p[2] * .8])); shades.push(last.map(() => inner), last.map(() => inner.clone().multiplyScalar(.4))); // hem, then the dark inside
  put(skin(rings, shades));

  for (const s of [-1, 1]) { // empty sleeves, hanging from the shoulder and a little forward
    const path = []; for (let j = 0; j <= 34; j++) { const t = j / 34, k = t * c.arm; path.push([s * (c.shoulder[0] - .05 + .088 * Math.sin(Math.min(1, t * 2.6) * 1.57) - .016 * t * t + Math.sin(t * 4 + seed * s) * .005), c.shoulder[1] + .022 - k, .066 + .03 * t + .02 * Math.sin(t * 3.1)]); }
    put(tube(path, t => (c.armR + .01 * Math.max(0, 1 - t * 3)) * Math.sqrt(Math.min(1, .06 + t * 6)) * (c.rib && t > .92 ? .74 : 1 - t * .12), tint, { crease: .014, flat: .74, seed: seed * 3 + s, lining }));
    if (!c.rib) { const y0 = c.shoulder[1] + .022 - c.arm; K.add('cloth', softBox(.075, .012, .06, .005), new THREE.Matrix4().setPosition(x + s * (c.shoulder[0] + .021), y + y0 + .085, z + .097), tint); }
  }

  const patch = (q, lift, col, m = 14) => { // a flat piece laid over the front: lapel, pocket flap, zip strip. q is four corners, x then y
    const top = [], sh = [], at = (u, v) => [0, 1].map(k => (q[0][k] * (1 - u) + q[1][k] * u) * (1 - v) + (q[3][k] * (1 - u) + q[2][k] * u) * v), T = srgb(col);
    for (let j = 0; j <= m; j++) { const ring = [], cs = []; for (const back of [0, 1]) for (let i = 0; i <= m; i++) { const u = back ? 1 - i / m : i / m, [px, py] = at(u, j / m); ring.push([px, py, front(px, Math.min(1, -py / c.len)) + (back ? -.008 : lift + .003 * Math.sin(u * 3.14))]); cs.push(T.clone().multiplyScalar(i === 0 || i === m || j === 0 || j === m ? .72 : 1)); } top.push(ring); sh.push(cs); }
    put(skin(top, sh));
  };
  const pale = o.trim || '#' + main.clone().multiplyScalar(.92).getHexString();
  for (const s of [-1, 1]) patch(c.lapel ? [[s * .06, c.pocketY], [s * .145, c.pocketY + .012], [s * .147, c.pocketY - .045], [s * .062, c.pocketY - .057]] : [[s * .055, c.pocketY], [s * .14, c.pocketY + .008], [s * .142, c.pocketY - .075], [s * .057, c.pocketY - .083]], .009, pale);
  if (c.lapel) for (const s of [-1, 1]) { patch([[s * .038, -.075], [s * .098, -.17], [s * .072, -.235], [s * .012, -.4]], .012, pale); }
  if (c.zip) { const a = c.hood ? -.29 : -.1, b = -c.len + .02; for (let i = 0; i < 6; i++) { const y0 = a + (b - a) * i / 6, y1 = a + (b - a) * (i + 1) / 6, xs = v => open(-v / c.len); patch([[xs(y0) - .011, y0], [xs(y0) + .011, y0], [xs(y1) + .011, y1], [xs(y1) - .011, y1]], .004, c.hood ? pale : '#2b2826', 5); } const py = a - .03; K.box('metal', x + open(-py / c.len), y + py - .02, z + front(0, -py / c.len) + .009, .007, .026, .004, { tint: '#c0b48c', r: .001 }); }
  for (let i = 0; i < (c.buttons || 0); i++) { const py = -.43 - i * .125, t = -py / c.len, px = open(t) - .024; K.rod('ceramic', x + px, y + py, z + front(px, t) + .01, .011, .011, .005, { rx: 1.57, tint: '#15130f', n: 14 }); }

  if (c.collar) for (const s of [-1, 1]) { // the collar folds over from the back of the neck, one half each side
    const R = [], C = [], T = srgb(o.collar || pale); for (let j = 0; j <= 16; j++) { const v = j / 16, a = -1.35 + v * 2.55, nx = Math.cos(a) * .062, nz = .062 + Math.sin(a) * .05, y0 = -.028 - v * .035, fall = c.collar * (.75 + .5 * v), ring = []; for (const [out, dy] of [[-.004, 0], [.003, .012], [.012, .008], [.02 + .012 * v, -fall * .5], [.032 + .014 * v, -fall], [.024 + .014 * v, -fall], [.008, -fall * .5], [-.004, -.03]]) { const k = 1 + out / .056; ring.push([s * nx * k, y0 + dy, Math.max(.005, .062 + (nz - .062) * k + (v > .7 ? (v - .7) * .05 : 0))]); C[j] = (C[j] || []).concat(T.clone().multiplyScalar(dy < -.02 && out > .015 ? 1 : .7)); } R.push(ring); }
    put(skin(R, C));
  }
  if (c.hood) { const P = []; for (let i = 0; i <= 44; i++) { const a = i / 44 * Math.PI * 2, px = Math.sin(a) * .07, py = -.158 + Math.cos(a) * .108; P.push([px, py, front(px, -py / c.len) + .006]); } put(tube(P, () => .017, o.fur || '#a08a68', { n: 9, fuzz: .75, seed: 4 })); for (const s of [-1, 1]) put(tube([0, 1, 2, 3, 4, 5].map(i => [s * (.03 + i * .002), -.27 - i * .026, front(s * .035, (.27 + i * .026) / c.len) + .008]), () => .0032, '#c9c0a8', { n: 6 })); }
}

function scarf(K, x, y, z, tint, stripe) { // looped over the peg, one end longer
  const A = srgb(tint), S = srgb(stripe);
  for (const [s, len, out] of [[-1, .72, .05], [1, .52, .066]]) {
    const R = [], C = [], n = 22, H = 46; for (let j = 0; j <= H; j++) { const t = j / H, w = .024 + .03 * Math.min(1, t * 3.2), cx = s * (.006 + .052 * Math.min(1, t * 2.4)), ring = [], cs = []; const col = [[.1, .13], [.7, .75], [.78, .8], [.83, .88]].some(([a, b]) => t > a && t < b) ? S : A;
      for (const back of [0, 1]) for (let i = 0; i <= n; i++) { const u = (back ? 1 - i / n : i / n) * 2 - 1, f = ridge(u * 4.1 + s + t * .6) * .015 * (1 - t * .45); ring.push([cx + u * w, .012 - t * len, out * (1 - .45 * t) + f + (back ? -.009 : 0) - .02 * u * u]); cs.push(col.clone().multiplyScalar(.6 + f * 34)); } R.push(ring); C.push(cs); }
    K.add('cloth', skin(R, C), new THREE.Matrix4().setPosition(x, y, z)); for (let i = 0; i < 13; i++) K.rod('cloth', x + s * .058 + (i / 12 * 2 - 1) * .051, y - len - .036, z + out * .55 + .004 + hash(i, 3) * .006, .0016, .003, .05, { tint, n: 5, rz: (hash(i, 8) - .5) * .25 });
  }
}

function shoe(K, x, z, ry, side, o) { // toe points along +z
  const L = .285, N = 30, n = 26, R = [], C = [], sole = [], sc = [], up = srgb(o.tint), dark = srgb('#0d0b0a'), under = srgb(o.sole), m = new THREE.Matrix4().makeRotationY(ry).setPosition(x, 0, z);
  const wide = t => lerpAt([[0, .006], [.05, .026], [.2, .033], [.45, .032], [.72, .046], [.9, .036], [1, .005]], t), bend = t => side * .012 * Math.sin(t * 3.1), tall = t => lerpAt([[0, o.back * .8], [.06, o.back], [.38, o.back * .97], [.58, .078], [.8, .052], [.94, .044], [1, .026]], t), base = t => o.heel && t < .3 ? .03 : .02;
  for (let j = 0; j <= N; j++) {
    const t = .5 - .5 * Math.cos(j / N * Math.PI), W = wide(t), T = tall(t), ring = [], cs = [], rs = [], ss = [], mouth = t > .05 && t < .47;
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, cx = Math.cos(a), cy = Math.sin(a), h = Math.max(0, cy), top = mouth && cy > .72; ring.push([bend(t) + Math.sign(cx) * Math.pow(Math.abs(cx), .8) * W * (h > .5 ? 1 - (h - .5) * .35 : 1), base(t) - .004 + (T - base(t)) * (top ? .5 : Math.pow(h, .75)), t * L - L / 2]); cs.push(top ? dark : up.clone().multiplyScalar((o.cap && t > .8 ? .8 : 1) * (.75 + h * .3)));
      rs.push([bend(t) + cx * (W + .004), cy > 0 ? base(t) + .002 : o.heel && t > .3 && t < .5 ? .009 : 0, (t * L - L / 2) * 1.02]); ss.push(under); }
    R.push(ring); C.push(cs); sole.push(rs); sc.push(ss);
  }
  K.add(o.mat || 'ceramic', skin(R, C), m); K.add('cloth', skin(sole, sc), m); for (let i = 0; i < 5; i++) { const t = .5 + i * .05, b = new THREE.Matrix4().makeRotationX(.5).setPosition(bend(t), tall(t) + .001, t * L - L / 2).premultiply(m); K.add('cloth', softBox(.042 - i * .003, .004, .006, .0015), b, o.lace); }
}

function coatRack(K, wall) { // the hall: a board of pegs, what hangs on it, and shoes underneath
  const y = 1.76, pegs = [2.66, 3.06, 3.42, 3.78]; K.box('wood', 3.22, y - .06, wall + .012, 1.42, .11, .024, { tint: '#7a563f', r: .005 });
  for (const x of pegs) { K.rod('metal', x, y - .035, wall + .056, .009, .009, .07, { rx: 1.57, tint: '#c2a868' }); K.rod('metal', x, y - .008, wall + .09, .017, .017, .016, { rx: 1.57, tint: '#c2a868', n: 18 }); }
  garment(K, 'overcoat', pegs[0], y + .012, wall, '#3f4852', '#6b2f2c', { seed: 1.3, lean: .012 });
  garment(K, 'jacket', pegs[1], y + .012, wall, '#7d4a30', '#c9b48c', { seed: 2.7, collar: '#4a3426', lean: -.02 });
  scarf(K, pegs[2], y + .02, wall + .022, '#8f8a7c', '#7a2f2c');
  garment(K, 'parka', pegs[3], y + .012, wall, '#565c40', '#8a5a34', { seed: 4.2, lean: .016 });
  const S = [[2.6, 3.56, .1, { tint: '#2a211c', sole: '#14110f', lace: '#0e0c0a', back: .1, heel: 1, cap: 1 }], [3.02, 3.57, -.08, { tint: '#cfcac0', sole: '#e9e5da', lace: '#f2efe8', back: .085, mat: 'cloth' }], [3.72, 3.55, .16, { tint: '#6a4428', sole: '#1d1814', lace: '#b9a070', back: .15, heel: 1 }]];
  S.forEach(([x, z, r, o], i) => { shoe(K, x - .058, z, r + .05, 1, o); shoe(K, x + .058, z + (i === 1 ? .05 : .008), r - .12, -1, o); });
}
