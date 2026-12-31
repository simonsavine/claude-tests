// People. A body is a handful of rounded limbs melted into one smooth skin, then bent by a skeleton.
// Everything is posed by joint positions, so walking, aiming and falling all share the same path.
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const limb = (a, b, ra, rb, bone, mat, sz = 1) => ({ a, b, ra, rb, bone, mat, sz });

function field(P, x, y, z, k, out) { // distance to the melted shape; out gets the nearest limb
  let d = 1e9, best = 1e9;
  for (let i = 0; i < P.length; i++) {
    const p = P[i], a = p.a, b = p.b, px = x - a[0], py = y - a[1], pz = (z - a[2]) * p.sz, bx = b[0] - a[0], by = b[1] - a[1], bz = (b[2] - a[2]) * p.sz, bb = bx * bx + by * by + bz * bz;
    const h = bb ? Math.max(0, Math.min(1, (px * bx + py * by + pz * bz) / bb)) : 0, q = Math.hypot(px - bx * h, py - by * h, pz - bz * h) - (p.ra + (p.rb - p.ra) * h);
    if (!p.cut) { if (out) out.d[i] = q; if (q < best) { best = q; if (out) out.i = i; } }
    if (p.cut) { if (out) out.d[i] = 9; const kk = p.k, e = Math.max(kk - Math.abs(d + q), 0) / kk; d = Math.max(d, -q) + e * e * kk * .25; continue; }
    const kk = p.k ?? k, e = Math.max(kk - Math.abs(d - q), 0) / kk; d = Math.min(d, q) - e * e * kk * .25;
  }
  return d;
}

function mould(P, h, k, color, bones, soft = .016) { // turn the shape into a mesh (surface nets)
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const p of P) for (const q of [p.a, p.b]) for (let i = 0; i < 3; i++) { const r = Math.max(p.ra, p.rb) + h * 2 + k * .3; lo[i] = Math.min(lo[i], q[i] - r); hi[i] = Math.max(hi[i], q[i] + r); }
  const [nx, ny, nz] = [0, 1, 2].map(i => Math.ceil((hi[i] - lo[i]) / h) + 1), F = new Float32Array(nx * ny * nz), id = new Int32Array(nx * ny * nz).fill(-1), at = (i, j, l) => i + nx * (j + ny * l);
  for (let l = 0; l < nz; l++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) F[at(i, j, l)] = field(P, lo[0] + i * h, lo[1] + j * h, lo[2] + l * h, k);
  const pos = [], nor = [], col = [], uv = [], si = [], sw = [], idx = [], out = { d: new Float32Array(P.length), i: 0 };
  for (let l = 0; l < nz - 1; l++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let sx = 0, sy = 0, sz = 0, n = 0;
    const edge = (a, b) => { const fa = F[at(i + a[0], j + a[1], l + a[2])], fb = F[at(i + b[0], j + b[1], l + b[2])]; if (fa < 0 !== fb < 0) { const t = fa / (fa - fb); sx += a[0] + (b[0] - a[0]) * t; sy += a[1] + (b[1] - a[1]) * t; sz += a[2] + (b[2] - a[2]) * t; n++; } };
    for (const a of [0, 1]) for (const b of [0, 1]) { edge([0, a, b], [1, a, b]); edge([a, 0, b], [a, 1, b]); edge([a, b, 0], [a, b, 1]); }
    if (!n) continue;
    let x = lo[0] + (i + sx / n) * h, y = lo[1] + (j + sy / n) * h, z = lo[2] + (l + sz / n) * h; const e = h * .4;
    let gx = field(P, x + e, y, z, k) - field(P, x - e, y, z, k), gy = field(P, x, y + e, z, k) - field(P, x, y - e, z, k), gz = field(P, x, y, z + e, k) - field(P, x, y, z - e, k); const gl = Math.hypot(gx, gy, gz) || 1; gx /= gl; gy /= gl; gz /= gl;
    const d = field(P, x, y, z, k, out); x -= gx * d; y -= gy * d; z -= gz * d;
    if (P[out.i].mat === 'top' || P[out.i].mat === 'legs') { // cloth folds
      const fold = (a, b, c) => noise(a * 13 + b * 9 + 90, b * 34 + c * 13 + 90, 9999) + .5 * noise(a * 30 + 50, b * 60 + c * 34 + 90, 9999), f0 = fold(x, y, z), q = .02, s = .0085;
      gx -= (fold(x + q, y, z) - f0) / q * s; gy -= (fold(x, y + q, z) - f0) / q * s; gz -= (fold(x, y, z + q) - f0) / q * s; const l2 = Math.hypot(gx, gy, gz); gx /= l2; gy /= l2; gz /= l2;
    }
    if (P[out.i].mat === 'hair') { // strands running down and back
      const hair = (a, b, c) => noise(a * 260 + 90, b * 26 + c * 26 + 90, 9999) + .6 * noise(c * 170 + 90, b * 30 + a * 40 + 90, 9999), f0 = hair(x, y, z), q = .002, s = .0011; gx -= (hair(x + q, y, z) - f0) / q * s; gy -= (hair(x, y + q, z) - f0) / q * s; gz -= (hair(x, y, z + q) - f0) / q * s; const l2 = Math.hypot(gx, gy, gz); gx /= l2; gy /= l2; gz /= l2;
    }
    id[at(i, j, l)] = pos.length / 3; pos.push(x, y, z); nor.push(gx, gy, gz); const c = color(P[out.i], x, y, z, gx, gy, gz); col.push(c.r, c.g, c.b);
    uv.push(...(Math.abs(gy) > .75 ? [x, z] : Math.abs(gx) > Math.abs(gz) ? [z, y] : [x, y]));
    if (bones) { const w = {}; const m = out.d[out.i]; P.forEach((p, q) => { const s = Math.exp(-(out.d[q] - m) / soft); w[p.bone] = Math.max(w[p.bone] || 0, s); }); const top = Object.entries(w).sort((a, b) => b[1] - a[1]).slice(0, 4), t = top.reduce((s, a) => s + a[1], 0); for (let q = 0; q < 4; q++) { si.push(top[q] ? bones.indexOf(top[q][0]) : 0); sw.push(top[q] ? top[q][1] / t : 0); } }
  }
  const face = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; flip ? idx.push(a, c, b, a, d, c) : idx.push(a, b, c, a, c, d); };
  for (let l = 1; l < nz - 1; l++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = F[at(i, j, l)] < 0;
    if (s !== F[at(i + 1, j, l)] < 0) face(id[at(i, j - 1, l - 1)], id[at(i, j, l - 1)], id[at(i, j, l)], id[at(i, j - 1, l)], !s);
    if (s !== F[at(i, j + 1, l)] < 0) face(id[at(i - 1, j, l - 1)], id[at(i - 1, j, l)], id[at(i, j, l)], id[at(i, j, l - 1)], !s);
    if (s !== F[at(i, j, l + 1)] < 0) face(id[at(i - 1, j - 1, l)], id[at(i, j - 1, l)], id[at(i, j, l)], id[at(i - 1, j, l)], !s);
  }
  const g = new THREE.BufferGeometry(); g.setIndex(idx); for (const [n, a, s] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['color', col, 3]]) g.setAttribute(n, new THREE.Float32BufferAttribute(a, s));
  if (bones) { g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4)); } return g;
}

// Joints at rest: arms angled out, facing north. +x is the person's right.
const REST = {
  pelvis: [0, .95, 0], neck: [0, 1.5, 0], head: [0, 1.66, -.01], shR: [.18, 1.44, 0], elR: [.354, 1.208, 0], wrR: [.516, .992, 0], haR: [.564, .928, 0], shL: [-.18, 1.44, 0], elL: [-.354, 1.208, 0], wrL: [-.516, .992, 0], haL: [-.564, .928, 0],
  hipR: [.095, .93, 0], knR: [.1, .5, 0], anR: [.105, .09, 0], toR: [.11, .035, -.15], hipL: [-.095, .93, 0], knL: [-.1, .5, 0], anL: [-.105, .09, 0], toL: [-.11, .035, -.15]
};
const BONES = ['hips', 'chest', 'head', 'uaR', 'faR', 'hdR', 'uaL', 'faL', 'hdL', 'thR', 'snR', 'ftR', 'thL', 'snL', 'ftL'];

const Z0 = v3();
function frame(o, y, xh) { const Y = y.clone().normalize(), Z = xh.clone().cross(Y).normalize(), X = Y.clone().cross(Z); return new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(o); }
function frames(J, hinge) { // one matrix per bone, from joint positions
  const s = (a, b) => J[a].clone().sub(J[b]), out = [], up = s('neck', 'pelvis'), right = s('hipR', 'hipL').normalize();
  out.push(frame(J.pelvis, up, s('hipR', 'hipL')), frame(J.neck, up, s('shR', 'shL')));
  const hu = s('head', 'neck').normalize(), hr = J.face.clone().cross(hu); out.push(frame(J.neck, hu, hr.lengthSq() > .01 ? hr : right));
  for (const q of ['R', 'L']) { const a = s('el' + q, 'sh' + q), b = s('wr' + q, 'el' + q), n = a.clone().cross(b), k = 'a' + q; if (n.length() > .008) { n.normalize(); if (J.limp && hinge[k] && n.dot(hinge[k]) < 0) n.negate(); hinge[k] = n; } const x = hinge[k] || v3(.8, q === 'R' ? .6 : -.6, 0); out.push(frame(J['sh' + q], a, x), frame(J['el' + q], b, x), frame(J['wr' + q], s('ha' + q, 'wr' + q), x)); }
  for (const q of ['R', 'L']) { const a = s('kn' + q, 'hip' + q), b = s('an' + q, 'kn' + q), n = a.clone().cross(b); if (n.length() < .01) n.copy(right).negate(); else if (J.limp && n.dot(right) > 0) n.negate(); n.normalize(); out.push(frame(J['hip' + q], a, n), frame(J['kn' + q], b, n), frame(J['an' + q], s('to' + q, 'an' + q), n)); }
  return out;
}
const restJ = () => { const J = {}; for (const k in REST) J[k] = v3(...REST[k]); J.face = v3(0, 0, -1); return J; };

function bodyShape(o) {
  const R = REST, P = [], T = o.bulk, L = (a, b, ra, rb, bone, mat, sz) => P.push(limb(a, b, ra, rb, bone, mat, sz));
  L([-.085, 1.36, .005], [.085, 1.36, .005], .116 * T, .116 * T, 'chest', 'top', 1.2); L([-.07, 1.2, 0], [.07, 1.2, 0], .104 * T, .104 * T, 'chest', 'top', 1.12); L([-.065, 1.06, 0], [.065, 1.06, 0], .118 * T, .118 * T, 'hips', 'top', 1.15);
  L([-.07, .945, .01], [.07, .945, .01], .112, .112, 'hips', 'legs', 1.05); L([0, 1.42, .01], [0, 1.53, .008], .055, .044, 'chest', 'skin');
  if (o.hood) { L([-.06, 1.475, .045], [.06, 1.475, .045], .055, .055, 'chest', 'top'); L([-.075, 1.47, -.02], [-.02, 1.42, -.085], .028, .02, 'chest', 'top'); L([.075, 1.47, -.02], [.02, 1.42, -.085], .028, .02, 'chest', 'top'); }
  for (const q of ['R', 'L']) {
    const s = q === 'R' ? 1 : -1; L([s * .12, 1.455, 0], R['sh' + q], .056, .062 * T, 'chest', 'top'); L(R['sh' + q], R['el' + q], .056 * T, .044 * T, 'ua' + q, 'top'); L(R['el' + q], [s * .496, 1.018, 0], .045 * T, .036 * T, 'fa' + q, 'top');
    L(R['hip' + q], R['kn' + q], .084, .057, 'th' + q, 'legs'); L(R['kn' + q], [s * .104, .14, 0], .056, .046, 'sn' + q, 'legs'); L([s * .1, .37, .022], [s * .1, .3, .02], .044, .04, 'sn' + q, 'legs');
    L([s * .105, .075, .02], [s * .11, .045, -.13], .046, .038, 'ft' + q, 'shoe'); L([s * .105, .03, .04], [s * .11, .028, -.14], .036, .034, 'ft' + q, 'sole');
  }
  if (o.vest) { L([-.09, 1.35, -.035], [.09, 1.35, -.035], .1, .1, 'chest', 'vest', 1); L([-.085, 1.18, -.03], [.085, 1.18, -.03], .1, .1, 'chest', 'vest', 1); L([-.085, 1.35, .045], [.085, 1.35, .045], .095, .095, 'chest', 'vest', 1); for (const x of [-.08, 0, .08]) L([x, 1.12, -.135], [x, 1.2, -.14], .03, .03, 'chest', 'pouch'); }
  if (o.plate) { // flat plates front and back, a high collar, pads on the shoulders and a helmet with a rim
    const slab = (z, w, y0, y1, r) => { const n = Math.ceil((y1 - y0) / .045); for (let i = 0; i <= n; i++) { const y = y0 + (y1 - y0) * i / n; L([-w, y, z], [w, y, z], r, r, 'chest', 'vest'); } }; slab(-.128, .098, 1.14, 1.4, .042); slab(.108, .1, 1.12, 1.42, .042); slab(-.02, .165, 1.12, 1.26, .034);
    for (const a of [-1, 1]) L([a * .05, 1.468, -.055], [a * .06, 1.478, .05], .034, .034, 'chest', 'vest'); for (const s of [-1, 1]) L([s * .188, 1.452, 0], [s * .214, 1.36, 0], .06, .056, s > 0 ? 'uaR' : 'uaL', 'vest');
    L([0, 1.742, .004], [0, 1.738, .03], .105, .104, 'head', 'vest'); L([-.05, 1.724, -.088], [.05, 1.724, -.088], .011, .011, 'head', 'vest'); for (const s of [-1, 1]) L([s * .078, 1.7, .01], [s * .074, 1.655, .014], .024, .02, 'head', 'vest');
  }
  for (const p of P) if (p.mat === 'vest' || p.mat === 'pouch') p.k = .008; return P;
}
// ---- hands. Each is its own fine-grained mesh with a joint at every knuckle; the body's skin is far too coarse for fingers.
// This is a left hand lying palm down: fingers along -z, thumb toward +x, wrist at the origin. A right hand is the same thing mirrored.
const DIGITS = [[[.026, 0, -.086], [.041, .025, .02], .0082], [[.0088, .002, -.09], [.045, .028, .021], .0085], [[-.009, .001, -.086], [.041, .026, .02], .0081], [[-.0255, -.003, -.078], [.032, .02, .018], .0071]];
const THUMB = [[.017, -.007, -.022], [.04, -.013, -.05], [.052, -.015, -.078], [.058, -.016, -.102]], HAND_NAMES = ['palm', 'arm', ...[0, 1, 2, 3].flatMap(i => [0, 1, 2].map(j => 'f' + i + j)), 't0', 't1', 't2'], HAND_AT = { palm: [0, 0, 0], arm: [0, 0, 0] };
DIGITS.forEach(([k, len], i) => { let z = k[2]; len.forEach((l, j) => { HAND_AT['f' + i + j] = [k[0], k[1], z]; z -= l; }); }); THUMB.slice(0, 3).forEach((t, j) => { HAND_AT['t' + j] = t; });
function handGeo(skin, glove) {
  const P = [], add = (a, b, ra, rb, bone, k = .006, sz = 1) => P.push({ ...limb(a, b, ra, rb, bone, 'hand', sz), k }), g = glove ? 1.12 : 1;
  add([0, 0, .06], [0, 0, .004], .026 * g, .0215 * g, 'arm', .01);
  DIGITS.forEach(([k, len, r], i) => { add([k[0] * .5, k[1] - .002, -.01], [k[0] * .97, k[1] - .0015, k[2] + .006], .0142 * g, .0104 * g, 'palm', .012); let z = k[2]; len.forEach((l, j) => { const n = 'f' + i + j; add([k[0], k[1], z], [k[0], k[1], z - l + (j === 2 ? r * .7 : 0)], r * g * (1 - j * .07), r * g * (.93 - j * .07), n, .005); if (!glove && !j) add([k[0], k[1] + r * .12, z], [k[0], k[1] + r * .12, z - .001], r * 1.08, r * 1.08, n, .008); z -= l; }); });
  add([.022, -.013, -.026], [.028, -.014, -.052], .015 * g, .0115 * g, 'palm', .012); add([-.02, -.011, -.022], [-.022, -.009, -.058], .0135 * g, .0105 * g, 'palm', .012); // heel of the thumb, edge of the hand
  for (let j = 0; j < 3; j++) add(THUMB[j], THUMB[j + 1], (.0132 - j * .0019) * g, (.0108 - j * .0012) * g, 't' + j, .006);
  const pink = skin.clone().multiply(new THREE.Color(1.1, .84, .8)), pale = skin.clone().lerp(new THREE.Color(.72, .55, .48), .3), nail = skin.clone().lerp(new THREE.Color(.8, .6, .54), .45);
  const tone = (p, x, y, z, nx, ny) => { const n = .92 + .12 * noise(x * 220 + 90, y * 220 + z * 120 + 90, 9999); if (glove) return glove.clone().multiplyScalar(n * (.8 + .3 * noise(x * 60 + 90, z * 60 + 90, 999)));
    const c = skin.clone().lerp(pale, step01(.2, -.6, ny) * .8), i = p.bone[0] === 'f' ? +p.bone[1] : -1; if (i >= 0) { const [k, len, r] = DIGITS[i]; let zz = k[2]; for (let j = 0; j < 3; j++) { const d = Math.abs(z - zz); if (ny > .2) c.lerp(pink, Math.exp(-(d * d) / 3e-5) * .55); if (j) c.multiplyScalar(1 - .3 * Math.exp(-(d * d) / 1.6e-6)); zz -= len[j]; } const u = z - zz; if (ny > .35 && u < .0125 && u > .0015 && Math.abs(x - k[0]) < r * .62) c.copy(nail); }
    if (p.bone === 't2' && ny > .3 && z < -.09 && z > -.108) c.copy(nail); return c.multiplyScalar(n); };
  return mould(P, .0036, .006, tone, HAND_NAMES, .0028);
}
// How the fingers sit: bend at each knuckle, extra bend toward the little finger, spread, then the thumb's three joints.
const GRASP = {
  loose: { f: [.35, .5, .3], g: [.07, .07, .03], s: .5, t: [-.05, -.15, 0, -.1, .1, 0, -.15, .1, 0] },
  plead: { f: [.02, .16, .12], g: [.03, .05, .02], s: 2.4, t: [.05, -.5, 0, 0, -.1, 0, -.1, 0, 0] },
  phone: { f: [.12, 1.05, .95], g: [.0, .05, .05], s: .3, t: [-.55, -.1, 0, -.35, .35, 0, -.45, .25, 0] },
  cover: { f: [.45, .5, .35], g: [.02, .03, .02], s: 1.5, t: [-.1, -.3, 0, -.1, 0, 0, -.1, 0, 0] },
  trigger: { f: [.55, 1.25, .75], g: [.16, .06, .02], s: 0, t: [-.5, .15, 0, -.25, .25, 0, -.35, .1, 0] },
  support: { f: [.42, 1.0, .7], g: [.02, .02, .02], s: .4, t: [-.55, -.35, 0, -.3, .1, 0, -.3, .1, 0] },
  grip: { f: [.95, 1.3, .8], g: [.06, .03, .02], s: 0, t: [-.75, .1, 0, -.3, .3, 0, -.4, .2, 0] }, // a modelled hand, closed round the pistol grip
  guard: { f: [.8, 1.05, .7], g: [.02, .02, .02], s: .1, t: [-.1, -.6, 0, -.1, -.1, 0, -.1, 0, 0] } // and round the hand guard
};
const flatGrasp = o => [...o.f, ...o.g, o.s, ...o.t], GR = Object.fromEntries(Object.entries(GRASP).map(([k, o]) => [k, flatGrasp(o)]));
class PersonHand {
  constructor(geo, mat, right) {
    const B = this.b = {}; for (const n of HAND_NAMES) { const b = B[n] = new THREE.Bone(), up = n[0] === 'f' && +n[2] ? 'f' + n[1] + (n[2] - 1) : n[0] === 't' && +n[1] ? 't' + (n[1] - 1) : n === 'palm' ? null : 'palm'; b.position.set(...HAND_AT[n]); if (up) { b.position.sub(v3(...HAND_AT[up])); B[up].add(b); } }
    const m = this.mesh = new THREE.SkinnedMesh(geo, mat); m.add(B.palm); m.updateMatrixWorld(true); m.bind(new THREE.Skeleton(HAND_NAMES.map(n => B[n]))); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; this.flip = right ? -1 : 1;
  }
  set(at, f, n, back, c) { // wrist, where the fingers point, where the palm faces, the way back to the elbow, and the grasp
    const y = n.clone().addScaledVector(f, -n.dot(f)); if (y.lengthSq() < 1e-6) y.set(f.y, f.z, f.x); y.normalize().negate(); const z = f.clone().negate(), x = y.clone().cross(z), m = this.mesh, B = this.b, s = this.flip;
    m.matrix.makeBasis(x.clone().multiplyScalar(s), y, z).setPosition(at); m.matrixWorldNeedsUpdate = true;
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) B['f' + i + j].rotation.set(-c[j] - c[3 + j] * i, j ? 0 : (1.5 - i) * -.07 * c[6], 0); for (let j = 0; j < 3; j++) B['t' + j].rotation.set(c[7 + j * 3], c[8 + j * 3], c[9 + j * 3]);
    B.arm.quaternion.setFromUnitVectors(v3(0, 0, 1), v3(back.dot(x) * s, back.dot(y), back.dot(z)).normalize());
  }
}

function headShape(o) { // eyes sit at half the height of the head; the skull is deeper than it is wide
  const f = o.hair > 1 ? .86 : 1, P = [], S = (a, b, ra, rb, k = .014, mat = 'skin') => P.push({ ...limb(a, b, ra, rb, 'head', mat), k }), cut = (a, b, r, k) => P.push({ ...limb(a, b, r, r, 'head', 'skin'), k, cut: true });
  S([0, 1.71, .022], [0, 1.713, -.016], .078, .073); S([0, 1.665, -.03], [0, 1.618, -.041], .059, .046, .03); S([0, 1.45, .016], [0, 1.64, .014], .062, .052, .02); // skull, face, neck
  for (const s of [-1, 1]) { S([s * .046 * f, 1.63, .002], [s * .022 * f, 1.59, -.05], .021, .0185, .03); S([s * .034 * f, 1.632, -.05], [s * .034 * f, 1.632, -.05], .023, .023, .03); S([s * .043, 1.654, -.058], [s * .058, 1.664, -.018], .0165, .019, .02); S([s * .011, 1.697, -.079], [s * .038, 1.699, -.066], .0105, .011, .016); } // jaw, cheekbones, brow
  S([-.008, 1.584, -.071], [.008, 1.584, -.069], .0128, .0128, .03); S([-.014, 1.612, -.07], [.014, 1.612, -.07], .0185, .0185, .032); // chin, and the round of the mouth
  for (const s of [-1, 1]) cut([s * .029, 1.678, -.103], [s * .037, 1.677, -.098], .0168, .014);
  S([0, 1.692, -.082], [0, 1.653, o.mask ? -.092 : -.1], .0065, .0085, .012); if (o.mask) S([0, 1.65, -.09], [0, 1.625, -.082], .009, .014, .035); else S([0, 1.6475, -.1005], [0, 1.6465, -.099], .0088, .0088, .01);
  if (!o.mask) { for (const s of [-1, 1]) S([s * .0105, 1.6445, -.094], [s * .012, 1.645, -.089], .0062, .006, .006); S([-.012, 1.6185, -.0875], [.012, 1.6185, -.0875], .0052, .0052, .005); S([-.009, 1.6075, -.0865], [.009, 1.6075, -.0865], .0062, .0062, .005); cut([-.021, 1.613, -.0955], [.021, 1.613, -.0955], .0032, .004); }
  for (const s of [-1, 1]) { S([s * .077, 1.689, .02], [s * .076, 1.655, .008], .0085, .0065, .008); S([s * .081, 1.688, .03], [s * .078, 1.66, .02], .0075, .006, .008); }
  if (o.mask) for (const p of P) if (!p.cut) { p.ra += .003; p.rb += .003; }
  if (o.hair) { const H = (a, b, ra, rb, k = .006) => S(a, b, ra, rb, k, 'hair'); H([0, 1.722, .03], [0, 1.733, -.008], .081, .069); H([0, 1.68, .045], [0, 1.62, .048], .066, .046, .03); for (const s of [-1, 1]) H([s * .068, 1.71, .004], [s * .0695, 1.672, -.004], .013, .007);
    if (o.hair > 1) { for (const s of [-1, 1]) { H([s * .056, 1.735, .01], [s * .072, 1.66, .026], .03, .024, .02); H([s * .072, 1.66, .026], [s * .058, 1.53, .036], .024, .026, .02); } H([0, 1.66, .062], [0, 1.54, .06], .062, .05, .02); H([-.04, 1.53, .05], [.04, 1.53, .05], .036, .036, .03); } }
  return P;
}
const EYE = [.031, 1.6765, -.0735], EYE_R = .0128, eyeMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .22 });
function onHead(pos, nor, col, idx) { // a small hand-made part, fixed to the head bone
  const g = new THREE.BufferGeometry(), n = pos.length / 3, b = BONES.indexOf('head'); g.setIndex(idx); for (const [k, a, s] of [['position', pos, 3], ['normal', nor, 3], ['uv', new Array(n * 2).fill(0), 2], ['color', col, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(Array.from({ length: n * 4 }, (_, i) => i % 4 ? 0 : b), 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(Array.from({ length: n * 4 }, (_, i) => i % 4 ? 0 : 1), 4)); return g;
}
function eyeballs(iris) { // rings from the pupil outwards, so the iris is a true circle
  const pos = [], nor = [], col = [], idx = [], white = srgb('#b9aea2'), dark = srgb('#070504'), rim = iris.clone().multiplyScalar(.35), A = [0, .1, .17, .2, .28, .37, .43, .48, .53, .7, 1, 1.4], N = 24;
  for (const s of [-1, 1]) { const o = pos.length / 3; A.forEach((a, r) => { for (let i = 0; i <= N; i++) { const t = i / N * 6.2832, n = [Math.sin(a) * Math.cos(t), Math.sin(a) * Math.sin(t), -Math.cos(a)]; pos.push(s * EYE[0] + n[0] * EYE_R, EYE[1] + n[1] * EYE_R, EYE[2] + n[2] * EYE_R); nor.push(...n); const c = a < .19 ? dark : a < .4 ? iris.clone().multiplyScalar(.75 + .5 * hash(i % N, 7)) : a < .5 ? rim : white.clone().multiplyScalar(1.05 - .35 * a); col.push(c.r, c.g, c.b); if (r && i < N) { const q = o + r * (N + 1) + i, w = q - N - 1; idx.push(w, q + 1, q, w, w + 1, q + 1); } } }); }
  return onHead(pos, nor, col, idx);
}
function eyelids(skin) { // two curved shutters over each eyeball, with a dark lash line on the edge
  const pos = [], nor = [], col = [], idx = [], N = 18, M = 7, lash = srgb('#120c09');
  for (const s of [-1, 1]) for (const up of [1, -1]) { const o = pos.length / 3; for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) {
    const th = (i / N * 2 - 1) * 1.25, open = Math.max(0, 1 - (th / 1.0) ** 2) ** .75 * (up > 0 ? .3 : .27), k = j / M, el = up * (open + k * (1.25 - open)) + (s * th > 0 ? .05 : -.05) * Math.abs(th), r = EYE_R * (1.035 + (up > 0 ? .075 : .03) * Math.min(1, k * 3)), n = [Math.sin(th) * Math.cos(el), Math.sin(el), -Math.cos(th) * Math.cos(el)];
    pos.push(s * EYE[0] + n[0] * r, EYE[1] + n[1] * r, EYE[2] + n[2] * r); nor.push(...v3(...n).lerp(v3(0, up * .15, -1), k * .8).normalize().toArray()); const c = j ? skin.clone().multiplyScalar(j === 1 ? .5 : up > 0 && j === 3 ? .62 : .74) : up > 0 ? lash : skin.clone().multiplyScalar(.42); col.push(c.r, c.g, c.b);
    if (j && i < N) { const q = o + j * (N + 1) + i, w = q - N - 1; up > 0 ? idx.push(w, q, q + 1, w, q + 1, w + 1) : idx.push(w, q + 1, q, w, w + 1, q + 1); } } }
  return onHead(pos, nor, col, idx);
}

const maskCover = (x, y, z) => step01(.8, 1.12, Math.max(Math.hypot(Math.max(0, Math.abs(x) - .03) / .027, (y - 1.6785) / .0185), z > -.03 ? 2 : 0)); // 1 under the balaclava, 0 in the eye opening
function stripes(o, c) { // knitted-in bands, worked out for each pixel so the edges stay straight
  if (!o.stripeColor) return o.cloth; const m = o.cloth.clone(), t = c.top, s = c.stripe; m.onBeforeCompile = p => { p.uniforms.band = { value: new THREE.Vector3(s.r / t.r, s.g / t.g, s.b / t.b) };
    p.vertexShader = p.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest=position;');
    p.fragmentShader = p.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;uniform vec3 band;').replace('#include <color_fragment>', `#include <color_fragment>
      {float ax=abs(vRest.x),arm=smoothstep(.185,.2,ax-max(0.,vRest.y-1.36)*.35),u=mix(1.48-vRest.y,length(vec2(ax-.18,vRest.y-1.44)),step(.5,arm)),q=fract(u*11.),w=fwidth(u)*11.+.02,on=smoothstep(0.,w,q)*(1.-smoothstep(.42,.42+w,q));
      on*=mix(step(1.,vRest.y)*step(vRest.y,1.47),step(u,.5),step(.5,arm));diffuseColor.rgb*=mix(vec3(1.),band,on);}`); }; m.customProgramCacheKey = () => 'stripes'; return Rich.rim(m);
}
const MOULDS = {}; // each look is moulded once, then reused, so a restart is instant
const DIM = { torso: .55, sh: .18, back: 0, hip: .095, ankle: .09, stand: .93, ua: .29, fa: .27, th: .43, sn: .41 }; // the moulded body's measurements. The modelled one has its own, in real.js
class Person {
  constructor(scene, o) {
    this.o = o; this.hinge = {}; this.J = restJ(); this.pos = v3(); this.yaw = 0; this.phase = 0; this.move = v3(); this.w = { aim: 0, up: 0, cower: 0, phone: 0, crouch: 0, kneel: 0, dazzle: 0 }; this.want = {}; this.pitch = 0; this.t = Math.random() * 9; this.flinch = 0; this.limp = null; this.reels = []; this.run = this.lean = 0; this.grip = [GR.loose.slice(), GR.loose.slice()]; this.dim = o.real && Real.has(o.real) ? Real.dim(o.real) : DIM;
    if (o.real && Real.has(o.real)) { this.real = new Real.Body(scene, o); this.meshes = this.real.meshes; return; }
    const c = {}; for (const k of ['top', 'legs', 'skin', 'shoe', 'sole', 'vest', 'pouch', 'hair', 'mask', 'glove', 'stripe']) c[k] = srgb(o[k + 'Color'] || '#222'); c.iris = srgb(o.eyeColor || '#4a3220'); c.lip = srgb(o.skinColor).multiply(new THREE.Color(.74, .5, .5)); c.brow = srgb(o.hairColor || '#2a201a');
    const shade = (p, x, y, z, nx, ny) => { const n = .86 + .2 * noise(x * 14 + 40, y * 14 + z * 9, 999), m = p.mat === 'hand' ? (o.gloveColor ? 'glove' : 'skin') : p.mat; let k = n; if (p.mat === 'top' && !o.vest && Math.abs(x) < .006 && z < -.06) k *= .45; if (p.mat === 'legs' && y > .985) k *= .6; if (p.mat === 'top') { const arm = p.bone[1] === 'a' && Math.abs(x) > .2, u = arm ? Math.hypot(Math.abs(x) - .18, y - 1.44) : 1.48 - y; if (y < 1.0 && !arm || arm && u > .5) k *= .68; } return c[m].clone().multiplyScalar(k); };
    const near = (x, y, w, h) => Math.exp(-(x * x / (w * w) + y * y / (h * h))), face = (p, x, y, z, nx, ny, nz) => { // everything fades in and out: hard edges are what made it a doll
      const ax = Math.abs(x), f1 = o.hair > 1; if (p.mat === 'hair') return c.hair.clone().multiplyScalar(.7 + .45 * noise(x * 420 + 99, y * 60 + z * 60 + 99, 9999));
      const front = step01(-.03, -.06, z); const cover = o.mask ? maskCover(x, y, z) : 0, wool = c.mask.clone().multiplyScalar(.75 + .3 * noise(x * 90 + 99, y * 90, 999)); if (cover === 1) return wool;
      const k = c.skin.clone().multiplyScalar(.93 + .1 * noise(x * 60 + 99, y * 60 + z * 40, 999)), blush = Math.min(1, near(ax - .045, y - 1.648, .02, .016) * .5 + near(x, y - 1.645, .013, .01) * .7) * front + step01(.074, .08, ax) * .5; k.r *= 1 + .06 * blush; k.g *= 1 - .13 * blush; k.b *= 1 - .15 * blush;
      k.multiplyScalar(1 - .3 * near(ax - .029, y - 1.674, .017, .012) * front); if (z < -.08 && ny < -.45 && y > 1.632 && y < 1.65) k.multiplyScalar(.5);
      if (o.mask) return k.lerp(wool, cover);
      if (o.stubble) k.multiplyScalar(1 - o.stubble * step01(1.645, 1.615, y) * step01(1.555, 1.572, y) * step01(.03, -.02, z) * (.75 + .5 * noise(x * 500 + 99, y * 500, 9999)));
      const lip = step01(1.05, .75, Math.hypot(x / .0235, (y - (y > 1.613 ? 1.613 + .002 * near(ax - .006, 0, .006, 1) : 1.613)) / (y > 1.613 ? .0088 : .0105))) * front; k.lerp(c.lip, lip * (f1 ? .7 : .45)); k.multiplyScalar(1 - .5 * step01(.0045, .0005, Math.abs(y - 1.613)) * step01(.027, .02, ax) * front);
      const brow = step01(.0052, .002, Math.abs(y - (1.6965 + .0035 * Math.sin((ax - .012) * 75)))) * step01(.009, .015, ax) * step01(.05, .042, ax) * front; return k.lerp(c.brow, brow * (.55 + .4 * noise(x * 600 + 99, y * 200, 9999)));
    };
    const headGeo = () => { const g = mould(headShape(o), .0042, .014, face, BONES), q = g.attributes.position, n = g.attributes.normal; // knitted cloth stands a little proud of the skin
      if (o.mask) for (let i = 0; i < q.count; i++) { const t = maskCover(q.getX(i), q.getY(i), q.getZ(i)) * .0028; q.setXYZ(i, q.getX(i) + n.getX(i) * t, q.getY(i) + n.getY(i) * t, q.getZ(i) + n.getZ(i) * t); } return g; };
    this.bones = BONES.map(() => { const b = new THREE.Bone(); b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false; return b; }); this.inv = frames(restJ(), {}).map(m => m.invert());
    const sk = this.skel = new THREE.Skeleton(this.bones, this.bones.map(() => new THREE.Matrix4())), mk = (g, mat) => { const m = new THREE.SkinnedMesh(g, mat); m.bind(sk, new THREE.Matrix4()); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; scene.add(m); return m; };
    const M = MOULDS[o.topColor] ||= [mould(bodyShape(o), .0165, .03, shade, BONES), headGeo(), eyelids(c.skin), eyeballs(c.iris), handGeo(c.skin, o.gloveColor && c.glove), stripes(o, c)]; this.meshes = [mk(M[0], M[5]), mk(M[1], o.flesh), mk(M[2], o.flesh), mk(M[3], eyeMat)];
    this.hands = [1, 0].map(r => { const h = new PersonHand(M[4], o.gloveColor ? o.cloth : o.flesh, r); scene.add(h.mesh); this.meshes.push(h.mesh); return h; });
  }
  remove() { if (this.real) return this.real.remove(); for (const m of this.meshes) { m.parent?.remove(m); } this.skel.dispose(); for (const h of this.hands) h.mesh.skeleton.dispose(); }

  pose(dt) { // work out every joint for this moment, standing at pos and facing yaw
    this.t += dt; const real = this.real, D = this.dim; real?.face(dt, this.limp, 1 - this.w.aim * .8); if (this.limp) { this.fall(dt); return this.apply(); }
    const w = this.w; for (const k in w) { const g = this.want[k] || 0, r = { aim: 7, up: 6, cower: 5, phone: 9, crouch: 6, kneel: 1.7, dazzle: 7 }[k] * dt; w[k] += Math.max(-r, Math.min(r, g - w[k])); } this.flinch = Math.max(0, this.flinch - dt * (real ? 2.6 : 4));
    const S = x => x * x * (3 - 2 * x), aim = S(w.aim), up = S(w.up), cow = S(w.cower), ph = S(w.phone), cr = Math.max(S(w.crouch), cow), kn = S(w.kneel), dz = S(w.dazzle), speed = this.move.length(); this.run += Math.max(-dt * 5, Math.min(dt * 5, Math.max(0, Math.min(1, (speed - 1.9) / .7)) - this.run)); this.lean += ((this.want.lean || 0) - this.lean) * Math.min(1, dt * 7); this.phase += real ? speed * dt / (Real.stride + (2.15 - Real.stride) * this.run) * Math.PI * 2 : speed * dt * 3.6;
    for (const m of this.reels) { m.t += dt; if (m !== this.reels[this.reels.length - 1]) m.k -= dt * 9; } this.reels = this.reels.filter(m => m.k > 0 && m.t < Motion.long(m.clip)); const list = Math.abs(this.lean) > .01 ? [...this.reels, { clip: 'lean', t: 9, k: Math.abs(this.lean), flip: this.lean < 0, still: true }] : this.reels, more = real && list.length ? Motion.added(list, D.stand) : null, rush = real ? this.run : 0, jolt = this.reels.length ? 0 : this.flinch, stride = rush > .01 ? Motion.at('run', (this.phase / Math.PI / 2 % 1) * Motion.long('run'), D.stand) : null;
    if (real) real.fear = this.o.armed ? 0 : Math.max(up, ph, cow, this.flinch); const J = this.J, st = Math.min(1, speed / 1.2), br = Math.sin(this.t * 1.7) * .004, u = this.phase / Math.PI / 2, fl = real ? Math.sin(Math.min(1, jolt) * 2.6) : 0, P = v3(Math.sin(this.phase) * .012 * st, D.stand - cr * .42 - kn * .4 - .02 - Math.abs(Math.cos(this.phase)) * .025 * st + br, cr * .1);
    if (real) { P.y = D.stand + (Real.curve(4, u) + .02 - .905) * st - cr * .42 - kn * .39 + br * .5 - fl * (this.struck === 'leg' ? .13 : .035); P.x = Math.sin(this.t * .43) * .014 * (1 - st) * (1 - cr); if (stride) P.y += (stride.pelvis.y - .02 - cr * .3 - P.y) * rush; }
    const tilt = .06 - kn * .05 + aim * .1 + cow * .75 + cr * .12 + jolt * .3 + rush * .17 + dz * (.3 + Math.sin(this.t * 2.7) * .05) - (real ? D.lean - .025 : 0), tw = aim * .5 + Math.sin(this.phase) * .08 * st + jolt * .25, U = v3(0, Math.cos(tilt), -Math.sin(tilt)), sway_ = real ? st * (1 - aim * .6) : 0, tw_ = real ? aim * .5 + (this.o.armed ? .25 * (1 - aim) * (1 - up) : 0) - Real.curve(7, u) / .42 * sway_ + fl * (this.side || 0) * .5 + (stride ? Math.atan2(stride.shR.z - stride.shL.z, stride.shR.x - stride.shL.x) * rush * .6 : 0) : tw, hy = real ? aim * .25 - Real.curve(6, u) / .18 * st : tw * .5, X = v3(Math.cos(tw_), 0, Math.sin(tw_)), hx = v3(Math.cos(hy), 0, Math.sin(hy));
    if (real) { if (this.push) U.addScaledVector(this.push, fl * .22).normalize(); const roll = Real.curve(5, u) / .18 * st + Math.sin(this.t * .43) * .035 * (1 - st) * (1 - cr); hx.y = roll; hx.normalize(); X.y = -roll * .5; X.addScaledVector(U, -X.dot(U)).normalize(); }
    J.pelvis.copy(P); J.neck.copy(P).addScaledVector(U, D.torso); const sh = J.neck.clone().addScaledVector(U, -.06); if (D.back) sh.addScaledVector(X.clone().cross(U), D.back); J.shR.copy(sh).addScaledVector(X, D.sh); J.shL.copy(sh).addScaledVector(X, -D.sh);
    const hu = v3(0, 1, -.1 - cow * 1.1 - aim * .12 - dz * .5).addScaledVector(U, .4).normalize(); if (real) { hu.x += aim * .16 * (1 - up); hu.z -= aim * .16; hu.normalize(); } J.head.copy(J.neck).addScaledVector(hu, .16).addScaledVector(X, aim * .02); J.face.set(Math.sin(this.t * .7) * .12 * (1 - aim), Math.sin(this.pitch) * aim - cow * .8 + (up + ph) * .05, -1).normalize();
    if (more) { for (const k of ['pelvis', 'neck', 'head', 'shR', 'shL', 'face']) J[k].add(more[k]); J.face.normalize(); P.add(more.pelvis); }
    const dir = speed > .05 ? this.move.clone().divideScalar(speed) : v3(0, 0, -1);
    for (const [q, s] of [['R', 1], ['L', -1]]) {
      J['hip' + q].copy(P).addScaledVector(hx, s * D.hip).add(v3(0, -.02, 0)); const f = this.phase + (s > 0 ? 0 : Math.PI), sw = Math.sin(f) * .3 * st, lift = Math.max(0, Math.cos(f)) * .1 * st;
      const foot = v3(s * (.11 + cr * .06 + aim * .03), D.ankle + lift, s * (.05 + aim * .09 + cr * .16) * (1 - st * .7) + .02).addScaledVector(dir, sw), uq = u + (s > 0 ? 0 : .5);
      if (real) { foot.set(s * (.11 + cr * .06 + aim * .03), D.ankle, s * (.05 + aim * .09 + cr * .16) + .02).lerp(v3(s * Real.curve(8, uq) * (1 + cr * .6), Math.max(D.ankle, Real.curve(1, uq)), s * cr * .05).addScaledVector(dir, Real.curve(0, uq) * Math.min(1, .55 + speed * .45) * (1 - Math.abs(dir.x) * .35)), st); if (stride) { const a = stride['an' + q]; foot.lerp(v3(a.x, Math.max(D.ankle, a.y), 0).addScaledVector(dir, -a.z), rush); } if (more) foot.add(v3().copy(more['an' + q]).multiplyScalar(1 - st)); }
      foot.lerp(v3(s * .1, .07, .4), kn); const k = ik(J['hip' + q], foot, D.th, D.sn, v3(s * (.12 + cr * .25), -1.5 * kn, -1)); J['kn' + q].copy(k.mid); J['an' + q].copy(k.end); J['to' + q].copy(k.end).add(v3(s * .035, -.055 + (sw < 0 ? sw * .1 : 0), -.15).lerp(v3(s * .02, -.04, .13), kn));
      if (real) J['to' + q].copy(k.end).add(v3(s * D.toe.x, D.toe.y, D.toe.z).lerp(v3(s * D.toe.x, Real.curve(2, uq), -Real.curve(3, uq)), st).lerp(stride ? v3(stride['to' + q].x - stride['an' + q].x, stride['to' + q].y - stride['an' + q].y, stride['to' + q].z - stride['an' + q].z) : Z0, rush).lerp(v3(s * .02, -.06, .15), kn));
    }
    // Hands: carrying, aiming, raised, holding out a phone, or wrapped round the head.
    const low = real && this.o.armed ? 1 - aim : 0, p = this.pitch * aim - .62 * (1 - aim), g = v3(-Math.sin(.42 * low) * Math.cos(p), Math.sin(p), -Math.cos(.42 * low) * Math.cos(p)), N = J.neck, sway = Math.sin(this.phase * 2) * .008 * st; let R, L, hold = null;
    if (this.o.armed) { R = N.clone().add(v3(.115 - aim * .03, -.33 + aim * .2 + sway, -.2 - aim * .06)); if (real) R.add(v3(.02, .155, .035).multiplyScalar(aim)); const swing = more ? q => q.applyAxisAngle(v3(0, 1, 0), more.turn * .8) : q => q; if (more) { g.applyAxisAngle(v3(1, 0, 0), -more.bend * .7); swing(g); swing(R.sub(N)).add(N); } this.gunAt = R.clone(); this.gunDir = g; const side = v3(1, 0, 0), top = side.clone().cross(g); L = R.clone().addScaledVector(g, .27).addScaledVector(top, -.012).addScaledVector(side, -.062); R.addScaledVector(g, -.075).addScaledVector(top, .012).addScaledVector(side, .026);
      if (real) { hold = holding(N.clone().add(swing(v3(.13, -.27 + sway, -.17).multiplyScalar((D.ua + D.fa) / .557))).lerp(this.gunAt, aim), g, D.hand, aim); this.gunAt = hold.at; R = hold.R.wrist.clone(); L = hold.L.wrist.clone(); } }
    else { R = P.clone().add(v3(.24, -.02, -.04 + Math.sin(this.phase) * .16 * st)); L = P.clone().add(v3(-.24, -.02, -.04 - Math.sin(this.phase) * .16 * st)); }
    const shake = (k, a) => (Math.sin(this.t * 31 + k) + Math.sin(this.t * 23.3 + k * 2)) * .0022 * a, fear = Math.max(up, ph); R.lerp(N.clone().add(v3(.235 + shake(0, 1), .035 + br * 3 + shake(1, 1), -.27)), up); L.lerp(N.clone().add(v3(-.24 + shake(2, 1), .05 + br * 3 + shake(3, 1), -.25)), up); R.lerp(N.clone().add(v3(.1 + shake(4, 1), -.13 + shake(5, 1), -.4)), ph); L.lerp(N.clone().add(v3(-.25 + shake(6, 1), .03 + shake(7, 1), -.25)), ph); R.lerp(J.head.clone().add(v3(.11, .07, .02)), cow); L.lerp(J.head.clone().add(v3(-.11, .07, .02)), cow); L.lerp(J.head.clone().add(v3(.02 + shake(8, 2), .01, -.15)), dz); // dazzled: his forearm across his eyes
    for (const [q, t, s, i] of [['R', R, 1, 0], ['L', L, -1, 1]]) {
      const k = ik(J['sh' + q], t, D.ua, D.fa, v3(s * ((hold && s < 0 ? .3 : .55) + cow * .6 - fear * .15), -1 + cow * .4, .25)); J['el' + q].copy(k.mid); J['wr' + q].copy(k.end); const fore = k.end.clone().sub(k.mid).normalize(), F = fore.clone(), M = v3(-s, 0, .15), c = GR.loose.slice(), to = (f, n, h, w) => { if (w <= 0) return; F.lerp(f.normalize(), w); M.lerp(n.normalize(), w); for (let e = 0; e < c.length; e++) c[e] += (GR[h][e] - c[e]) * w; };
      if (hold) to(hold[q].f.clone(), hold[q].n.clone(), s > 0 ? 'grip' : 'guard', 1); else if (this.o.armed) { const side = v3(1, 0, 0), top = side.clone().cross(g); s > 0 ? to(g.clone().addScaledVector(top, -.35).addScaledVector(side, -.1), side.clone().negate(), 'trigger', 1) : to(side.clone().addScaledVector(g, .45).addScaledVector(top, .12), top.clone(), 'support', 1); }
      to(v3(s * .12, 1, -.12), v3(-s * .16, .1, -1), 'plead', up); s > 0 ? to(v3(.62, .78, -.12), v3(.05, .1, -1), 'phone', ph) : to(v3(-.16, 1, -.16), v3(.16, .1, -1), 'plead', ph); to(v3(-s * .55, .75, .25), v3(-s, -.45, .1), 'cover', cow); if (s < 0) to(v3(.95, .25, 0), v3(0, .1, 1), 'cover', dz);
      J['ha' + q].copy(k.end).addScaledVector(F.normalize(), .08); (J['palm' + q] ||= v3()).copy(M.normalize()); this.grip[i] = c;
    }
    const c = Math.cos(this.yaw), n = Math.sin(this.yaw), turn = (q, m) => { const x = q.x; q.x = x * c + q.z * n; q.z = q.z * c - x * n; if (m) q.add(this.pos); }; for (const k in J) if (J[k].isVector3) turn(J[k], k !== 'face' && k[0] !== 'p' || k === 'pelvis'); if (this.gunAt) { turn(this.gunAt, true); turn(this.gunDir); }
    this.apply();
  }
  apply() { if (this.real) { if (this.limp) for (const c of this.grip) for (let e = 0; e < c.length; e++) c[e] += (GR.loose[e] - c[e]) * .08; return this.real.set(this.J, this.hinge, this.grip, this.o.armed && !this.limp && this.w.up < .5); }
    const F = frames(this.J, this.hinge); for (let i = 0; i < F.length; i++) this.bones[i].matrixWorld.multiplyMatrices(F[i], this.inv[i]);
    const J = this.J; ['R', 'L'].forEach((q, i) => { const f = J['ha' + q].clone().sub(J['wr' + q]).normalize(), c = this.grip[i]; if (this.limp) for (let e = 0; e < c.length; e++) c[e] += (GR.loose[e] - c[e]) * .08; this.hands[i].set(J['wr' + q], f, J['palm' + q] || v3(0, 0, -1), J['el' + q].clone().sub(J['wr' + q]).normalize(), c); });
  }

  local(dir) { const c = Math.cos(this.yaw), s = Math.sin(this.yaw); return v3(dir.x * c - dir.z * s, 0, dir.x * s + dir.z * c); }
  hitBy(dir, part, side = 0, k = 1) { // which way a bullet knocks him, and how he flinches from it. side: 1 his right arm or leg, -1 his left
    this.push = this.local(dir); this.struck = part; this.side = part === 'arm' || part === 'chest' ? side || (Math.random() < .5 ? -1 : 1) : 0; this.wound = { part, side, t: this.t }; const last = this.reels[this.reels.length - 1]; if (!this.real || last && last.t < .06) return; // the pellets of one shell are one blow
    this.reels.push({ ...Motion.flinch(part, this.push, side), t: 0, k: k * (part === 'leg' ? 1.05 : 1.35) }); }
  holdPhone(o) { // flat against the right palm, screen outward, thumb along one edge and fingers round the other
    const J = this.J, f = J.haR.clone().sub(J.wrR).normalize(), n = J.palmR.clone().addScaledVector(f, -J.palmR.dot(f)).normalize(), up = f.clone().applyAxisAngle(n, -.62); o.position.copy(J.wrR).addScaledVector(f, .072).addScaledVector(n, .0225).addScaledVector(up, .028); o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(up.clone().cross(n), up, n)); }

  drop(flat, point, dir, force) { // go limp: joints become loose weights held together by rods
    const J = this.J, K = Object.keys(REST).filter(k => k !== 'pelvis'); J.limp = true; const pts = {}; for (const k of K) pts[k] = { p: J[k], o: J[k].clone().sub(this.vel(k)), r: k === 'head' ? .1 : /sh|hip|neck/.test(k) ? .11 : .055 };
    let near = null, nd = 9; for (const k of K) { const d = J[k].distanceTo(point); if (d < nd) { nd = d; near = k; } } for (const k of K) pts[k].o.addScaledVector(dir, -force * (k === near ? 1 : .32)); 
    const rods = [], rod = (a, b, min) => rods.push({ a: pts[a], b: pts[b], l: J[a].distanceTo(J[b]), min }), core = ['neck', 'shR', 'shL', 'hipR', 'hipL']; core.forEach((a, i) => core.slice(i + 1).forEach(b => rod(a, b)));
    rod('head', 'neck'); rod('head', 'shR', true); rod('head', 'shL', true); for (const q of ['R', 'L']) { rod('sh' + q, 'el' + q); rod('el' + q, 'wr' + q); rod('wr' + q, 'ha' + q); rod('hip' + q, 'kn' + q); rod('kn' + q, 'an' + q); rod('an' + q, 'to' + q); for (const [a, b, l] of this.real ? [['hip', 'an', .5], ['sh', 'wr', .3], ['kn', 'to', .42], ['kn', 'neck', .68], ['an', 'neck', .8]] : [['hip', 'an', .42], ['sh', 'wr', .22], ['kn', 'to', .4], ['kn', 'neck', .42]]) rods.push({ a: pts[a + q] || pts[a], b: pts[b + q] || pts[b], l, min: true }); }
    rods.push({ a: pts.knR, b: pts.knL, l: .14, min: true }, { a: pts.anR, b: pts.anL, l: .12, min: true }); this.limp = { at: pts, pts: Object.values(pts), rods, flat, t: 0, acc: 0, act: this.act(pts, K, dir) };
  }
  act(pts, K, dir) { // the fall he acts out before he goes slack. Someone crouched, kneeling or on the stairs just crumples
    const D = this.dim, J = this.J, push = this.local(dir), W = this.wound && this.t - this.wound.t < .1 ? this.wound : { part: 'chest', side: 0 }; if (!this.real || J.pelvis.y - this.pos.y < D.stand * .78 || inWell(this.pos)) return null;
    const A = { ...Motion.fall(W.part, push, W.side, this.move.z < -1.6), K, pts, yaw: this.yaw, pos: this.pos.clone(), tall: D.stand, pace: .94 + Math.random() * .2, k: 1, drift: v3(this.move.x, 0, this.move.z).multiplyScalar(.3), off: {}, J: Motion.fresh() }; A.long = Motion.long(A.clip); Motion.at(A.clip, 0, A.tall, A.flip, A.J);
    const c = Math.cos(A.yaw), n = Math.sin(A.yaw); A.world = (q, o) => o.set(q.x * c + q.z * n, q.y, q.z * c - q.x * n).add(A.pos); for (const k of K) A.off[k] = pts[k].p.clone().sub(A.world(A.J[k], v3())); return A;
  }
  steer(A, t) { // pull every joint toward where the fall wants it. Blocked by a wall, he gives up on it and slumps
    t *= A.pace; if (t > A.long || A.k <= 0) return; Motion.at(A.clip, t, A.tall, A.flip, A.J); const u = Math.min(1, t / .32), ease = 1 - u * u * (3 - 2 * u), go = 1 - Math.exp(-t / .3), end = Math.min(1, (A.long - t) / (A.long * .3)), pull = .3 * A.k * end, to = v3(), d = v3(); let miss = 0;
    for (const k of A.K) { const q = A.J[k]; q.x += A.drift.x * go; q.z += A.drift.z * go; A.world(q, to).addScaledVector(A.off[k], /el|wr|ha/.test(k) ? ease * ease : ease); d.copy(to).sub(A.pts[k].p); if (k === 'neck' || k.startsWith('hip')) miss = Math.max(miss, Math.hypot(d.x, d.z)); A.pts[k].p.addScaledVector(d, pull); A.pts[k].o.addScaledVector(d, pull * .12); }
    if (miss > .22) A.k -= .06;
  }
  lower(h) { this.pos.y -= h; for (const k in this.J) if (this.J[k]?.isVector3 && k !== 'face' && !k.startsWith('palm')) this.J[k].y -= h; if (this.gunAt) this.gunAt.y -= h; if (this.limp) for (const q of this.limp.pts) q.o.y -= h; this.apply(); } // everyone on the stairs moves down together when the floors change over
  vel() { return v3(this.move.x, 0, this.move.z).applyAxisAngle(v3(0, 1, 0), this.yaw).multiplyScalar(1 / 90); }
  fall(dt) {
    const L = this.limp; L.t += dt; if (L.t > 6) return; L.acc += Math.min(dt, .05);
    const low = ground(this.J.neck.x, this.J.neck.z, this.J.neck.y), S = (this.J.neck.z > WELL.z0 - .7 ? [...L.flat.solids, ...SHAFT.solids] : L.flat.solids).filter(s => s.kind !== 'glass' && s.kind !== 'floor' && !s.soft && (s.kind !== 'step' || s.ghost) && !('off' in s) && !(s.y0 > low + 2) && s.y1 > low && Math.abs((s.x0 + s.x1) / 2 - this.J.neck.x) < 3 + (s.x1 - s.x0) / 2 && Math.abs((s.z0 + s.z1) / 2 - this.J.neck.z) < 3 + (s.z1 - s.z0) / 2);
    while (L.acc > 1 / 90) {
      L.acc -= 1 / 90; for (const q of L.pts) { const v = q.p.clone().sub(q.o).multiplyScalar(.988); q.o.copy(q.p); q.p.add(v); q.p.y -= 9.8 / 8100; } if (L.act) this.steer(L.act, L.t - L.acc);
      if (this.real) { this.knees(L.at); const A = L.at, n = A.neck.p, mx = (A.hipR.p.x + A.hipL.p.x) / 2, mz = (A.hipR.p.z + A.hipL.p.z) / 2, my = (A.hipR.p.y + A.hipL.p.y) / 2, up = n.y - my; if (L.t > (L.act ? L.act.long + .15 : .7) && up > .16) { if (!L.lean) { const x = A.shR.p.x - A.shL.p.x, z = A.shR.p.z - A.shL.p.z, l = Math.hypot(x, z) || 1, w = x * (n.x - mx) + z * (n.z - mz) < 0 ? -1 : 1; L.lean = [x / l * w, z / l * w]; } for (const k of ['neck', 'head', 'shR', 'shL']) { A[k].p.x += L.lean[0] * 9e-4; A[k].p.z += L.lean[1] * 9e-4; } } } // nobody stays sitting up: they tip over sideways
      for (let i = 0; i < 10; i++) {
        for (const r of L.rods) { const d = r.b.p.clone().sub(r.a.p), l = d.length() || 1e-4; if (r.min && l > r.l) continue; d.multiplyScalar((l - r.l) / l * .5); r.a.p.add(d); r.b.p.sub(d); }
        for (const q of L.pts) { const { p, r } = q, g = ground(p.x, p.z, p.y, true) + r; if (p.y < g) { p.y = g; if (!i) { q.o.x += (p.x - q.o.x) * .35; q.o.z += (p.z - q.o.z) * .35; } } }
        for (const q of L.pts) for (const s of S) {
          const { p, r } = q;
          if (p.x < s.x0 - r || p.x > s.x1 + r || p.y < s.y0 - r || p.y > s.y1 + r || p.z < s.z0 - r || p.z > s.z1 + r) continue;
          const o = [[p.x - s.x0 + r, 'x', -1], [s.x1 + r - p.x, 'x', 1], [p.z - s.z0 + r, 'z', -1], [s.z1 + r - p.z, 'z', 1]]; if (s.y1 < 1.3) o.push([s.y1 + r - p.y, 'y', 1]); o.sort((a, b) => a[0] - b[0]); p[o[0][1]] += o[0][0] * o[0][2]; if (!i) q.o.lerp(p, .2);
        }
      }
    }
    const J = this.J; J.pelvis.copy(J.hipR).add(J.hipL).multiplyScalar(.5).add(J.neck.clone().sub(J.hipR).normalize().multiplyScalar(.02)); const r = J.shR.clone().sub(J.shL); J.face.copy(v3().crossVectors(J.head.clone().sub(J.neck), r)).normalize();
  }
  knees(q) { // a knee bends one way only
    const f = q.neck.p.clone().sub(q.hipR.p).add(q.neck.p).sub(q.hipL.p).cross(q.hipR.p.clone().sub(q.hipL.p)).normalize(); for (const s of ['R', 'L']) { const h = q['hip' + s].p, k = q['kn' + s].p, a = q['an' + s].p, l = a.clone().sub(h).normalize(), g = f.clone().addScaledVector(l, -f.dot(l)); if (g.lengthSq() < .04) continue; g.normalize(); const o = k.clone().sub(h).dot(g); if (o < .01) { k.addScaledVector(g, (.01 - o) * .3); a.addScaledVector(g, (o - .01) * .3); } }
  }
  parts() { const J = this.J, c = J.head.clone().addScaledVector(J.head.clone().sub(J.neck).normalize(), .02), o = [['head', c, c, .115], ['chest', J.neck, J.pelvis, .165]]; for (const q of ['R', 'L']) { const s = q === 'R' ? 1 : -1; o.push(['leg', J['hip' + q], J['kn' + q], .085, s], ['leg', J['kn' + q], J['an' + q], .06, s], ['arm', J['sh' + q], J['el' + q], .06, s], ['arm', J['el' + q], J['wr' + q], .05, s]); } return o; }
  hit(o, d) { // where a bullet meets the body, if it does. behind: what it goes on into after an arm held in front
    let best = null; const all = []; for (const [part, a, b, r, side = 0] of this.parts()) {
      const u = b.clone().sub(a), w = o.clone().sub(a), uu = u.dot(u), ud = u.dot(d), uw = u.dot(w), dw = d.dot(w); let s = 0, t = -dw; if (uu > 1e-6) { const den = uu - ud * ud; s = den > 1e-6 ? (uw - ud * dw) / den : 0; s = Math.max(0, Math.min(1, s)); t = s * ud - dw; } if (t < 0) continue;
      const gap = o.clone().addScaledVector(d, t).distanceTo(a.clone().addScaledVector(u, s)); if (gap < r) { const e = t - Math.sqrt(r * r - gap * gap) * .9; all.push([e, part]); if (!best || e < best.t || (part === 'head' && e < best.t + .15)) best = { t: e, part, side }; }
    } if (best?.part === 'arm') best.behind = all.filter(q => q[1] !== 'arm' && q[0] < best.t + .6).sort((a, b) => a[0] - b[0])[0]?.[1]; return best;
  }
}
function holding(at, g, hand, aim) { // where a modelled man's wrists go so that his palms lie on the rifle. at: its grip, g: where it points, hand: his wrist to his knuckles, aim: 0 lowered, 1 at the shoulder
  const side = g.clone().cross(v3(0, 1, 0)).normalize(), top = side.clone().cross(g), on = (x, y, z) => v3().addScaledVector(side, x).addScaledVector(top, y).addScaledVector(g, z), one = (c, f, n, thick, along) => { f.normalize(); n.addScaledVector(f, -n.dot(f)).normalize(); return { f, n, wrist: c.add(at).addScaledVector(f, -hand * along).addScaledVector(n, -thick) }; };
  return { at, R: one(on(0, -.012, -.012), on(-.3, -.28, 1), on(-1, 0, -.3), .03, .85), L: one(on(0, .053, .25), on(.8 - aim * .25, -.35 + aim * .33, .45 + aim * .2), on(.45 - aim * .2, 1, 0), .037, .8) };
}
function ik(a, t, l1, l2, bend) { // two-part limb reaching from a to t
  const D = t.clone().sub(a), d = Math.max(.12, Math.min((l1 + l2) * .985, D.length())); D.normalize(); const c = Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))), p = bend.clone().addScaledVector(D, -bend.dot(D)).normalize();
  return { mid: a.clone().addScaledVector(D, l1 * c).addScaledVector(p, l1 * Math.sqrt(1 - c * c)), end: a.clone().addScaledVector(D, d) };
}
