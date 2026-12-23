// People. A body is a handful of rounded limbs melted into one smooth skin, then bent by a skeleton.
// Everything is posed by joint positions, so walking, aiming and falling all share the same path.
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const limb = (a, b, ra, rb, bone, mat, sz = 1) => ({ a, b, ra, rb, bone, mat, sz });

function field(P, x, y, z, k, out) { // distance to the melted shape; out gets the nearest limb
  let d = 1e9, best = 1e9;
  for (let i = 0; i < P.length; i++) {
    const p = P[i], a = p.a, b = p.b, px = x - a[0], py = y - a[1], pz = (z - a[2]) * p.sz, bx = b[0] - a[0], by = b[1] - a[1], bz = (b[2] - a[2]) * p.sz, bb = bx * bx + by * by + bz * bz;
    const h = bb ? Math.max(0, Math.min(1, (px * bx + py * by + pz * bz) / bb)) : 0, q = Math.hypot(px - bx * h, py - by * h, pz - bz * h) - (p.ra + (p.rb - p.ra) * h);
    if (out) out.d[i] = q; if (q < best) { best = q; if (out) out.i = i; }
    const kk = p.k ?? k, e = Math.max(kk - Math.abs(d - q), 0) / kk; d = Math.min(d, q) - e * e * kk * .25;
  }
  return d;
}

function mould(P, h, k, color, bones) { // turn the shape into a mesh (surface nets)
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
    id[at(i, j, l)] = pos.length / 3; pos.push(x, y, z); nor.push(gx, gy, gz); const c = color(P[out.i], x, y, z, gx, gy, gz); col.push(c.r, c.g, c.b);
    uv.push(...(Math.abs(gy) > .75 ? [x, z] : Math.abs(gx) > Math.abs(gz) ? [z, y] : [x, y]));
    if (bones) { const w = {}; const m = out.d[out.i]; P.forEach((p, q) => { const s = Math.exp(-(out.d[q] - m) / .016); w[p.bone] = Math.max(w[p.bone] || 0, s); }); const top = Object.entries(w).sort((a, b) => b[1] - a[1]).slice(0, 4), t = top.reduce((s, a) => s + a[1], 0); for (let q = 0; q < 4; q++) { si.push(top[q] ? bones.indexOf(top[q][0]) : 0); sw.push(top[q] ? top[q][1] / t : 0); } }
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
  L([-.07, .945, .01], [.07, .945, .01], .112, .112, 'hips', 'legs', 1.05); L([0, 1.43, .01], [0, 1.56, 0], .062, .055, 'chest', 'skin');
  if (o.hood) { L([-.06, 1.475, .045], [.06, 1.475, .045], .055, .055, 'chest', 'top'); L([-.075, 1.47, -.02], [-.02, 1.42, -.085], .028, .02, 'chest', 'top'); L([.075, 1.47, -.02], [.02, 1.42, -.085], .028, .02, 'chest', 'top'); }
  for (const q of ['R', 'L']) {
    const s = q === 'R' ? 1 : -1; L([s * .12, 1.455, 0], R['sh' + q], .056, .062 * T, 'chest', 'top'); L(R['sh' + q], R['el' + q], .056 * T, .044 * T, 'ua' + q, 'top'); L(R['el' + q], [s * .496, 1.018, 0], .045 * T, .036 * T, 'fa' + q, 'top'); L([s * .5, 1.01, 0], R['wr' + q], .029, .027, 'fa' + q, 'hand');
    L(R['wr' + q], R['ha' + q], .03, .033, 'hd' + q, 'hand'); L(R['ha' + q], [s * .582, .885, -.028], .029, .02, 'hd' + q, 'hand'); L([s * .53, .965, -.02], [s * .535, .92, -.052], .015, .012, 'hd' + q, 'hand');
    L(R['hip' + q], R['kn' + q], .084, .057, 'th' + q, 'legs'); L(R['kn' + q], [s * .104, .14, 0], .056, .046, 'sn' + q, 'legs'); L([s * .1, .37, .022], [s * .1, .3, .02], .044, .04, 'sn' + q, 'legs');
    L([s * .105, .075, .02], [s * .11, .045, -.13], .046, .038, 'ft' + q, 'shoe'); L([s * .105, .03, .04], [s * .11, .028, -.14], .036, .034, 'ft' + q, 'sole');
  }
  if (o.vest) { L([-.09, 1.35, -.035], [.09, 1.35, -.035], .1, .1, 'chest', 'vest', 1); L([-.085, 1.18, -.03], [.085, 1.18, -.03], .1, .1, 'chest', 'vest', 1); L([-.085, 1.35, .045], [.085, 1.35, .045], .095, .095, 'chest', 'vest', 1); for (const x of [-.08, 0, .08]) L([x, 1.12, -.135], [x, 1.2, -.14], .03, .03, 'chest', 'pouch'); }
  for (const p of P) if (p.mat === 'vest' || p.mat === 'pouch') p.k = .008; return P;
}
function headShape(o) {
  const P = [limb([0, 1.69, .012], [0, 1.7, -.012], .092, .09, 'head', 'skin', .95), limb([0, 1.61, -.03], [0, 1.6, -.045], .06, .045, 'head', 'skin'), limb([-.035, 1.625, -.02], [.035, 1.625, -.02], .048, .048, 'head', 'skin'), limb([0, 1.655, -.098], [0, 1.628, -.112], .011, .016, 'head', 'skin'), limb([-.04, 1.676, -.083], [.04, 1.676, -.083], .017, .017, 'head', 'skin'), limb([-.018, 1.593, -.086], [.018, 1.593, -.086], .012, .012, 'head', 'lip'), limb([0, 1.56, 0], [0, 1.62, .01], .053, .055, 'head', 'skin')];
  for (const s of [-1, 1]) { P.push(limb([s * .088, 1.66, .012], [s * .093, 1.63, .008], .014, .012, 'head', 'skin'), { ...limb([s * .033, 1.655, -.083], [s * .033, 1.655, -.083], .0145, .0145, 'head', 'eye'), k: .003 }); }
  if (o.mask) for (const p of P) if (p.mat !== 'eye') { p.ra += .006; p.rb += .006; if (p.mat === 'lip') p.mat = 'skin'; }
  if (o.hair) { P.push(limb([0, 1.715, .02], [0, 1.72, .0], .096, .092, 'head', 'hair'), limb([0, 1.65, .055], [0, 1.6, .055], .07, .055, 'head', 'hair')); if (o.hair > 1) P.push(limb([-.07, 1.68, .03], [-.075, 1.55, .035], .035, .025, 'head', 'hair'), limb([.07, 1.68, .03], [.075, 1.55, .035], .035, .025, 'head', 'hair'), limb([0, 1.62, .07], [0, 1.5, .07], .06, .045, 'head', 'hair')); }
  return P;
}

const MOULDS = {}; // each look is moulded once, then reused, so a restart is instant
class Person {
  constructor(scene, o) {
    this.o = o; const c = {}; for (const k of ['top', 'legs', 'skin', 'shoe', 'sole', 'vest', 'pouch', 'hair', 'mask', 'glove', 'stripe']) c[k] = srgb(o[k + 'Color'] || '#222'); c.eye = srgb('#d8d2c8'); c.iris = srgb('#1c1410'); c.lip = srgb(o.skinColor).multiplyScalar(.72); c.brow = srgb(o.hairColor || '#2a201a');
    const shade = (p, x, y, z, nx, ny) => { const n = .86 + .2 * noise(x * 14 + 40, y * 14 + z * 9, 999), m = p.mat === 'hand' ? (o.gloveColor ? 'glove' : 'skin') : p.mat; let k = n; if (p.mat === 'top' && !o.vest && Math.abs(x) < .006 && z < -.06) k *= .45; if (p.mat === 'legs' && y > .985) k *= .6; if (p.mat === 'top') { const arm = p.bone[1] === 'a' && Math.abs(x) > .2, u = arm ? Math.hypot(Math.abs(x) - .18, y - 1.44) : 1.48 - y; if (y < 1.0 && !arm || arm && u > .5) k *= .68; else if (o.stripeColor && (u * 11 + 99) % 1 < .42) return c.stripe.clone().multiplyScalar(k); } return c[m].clone().multiplyScalar(k); };
    const face = (p, x, y, z, nx, ny, nz) => {
      if (p.mat === 'eye') return Math.hypot(Math.abs(x) - .033, y - 1.655) < .0075 ? c.iris : c.eye; if (p.mat === 'hair') return c.hair.clone().multiplyScalar(.7 + .5 * noise(x * 160 + 99, y * 30, 9999));
      const slit = Math.abs(y - 1.657) < .021 && z < -.03; if (o.mask && !slit) return c.mask.clone().multiplyScalar(.8 + .3 * noise(x * 90 + 99, y * 90, 999));
      if (!o.mask && Math.abs(y - 1.683) < .006 && Math.abs(Math.abs(x) - .035) < .021 && z < -.07) return c.brow; const under = Math.abs(Math.abs(x) - .033) < .02 && Math.abs(y - 1.65) < .018 && z < -.06 ? .72 : 1; return (p.mat === 'lip' ? c.lip : c.skin).clone().multiplyScalar(under * (.9 + .14 * noise(x * 40 + 99, y * 40, 999)));
    };
    this.bones = BONES.map(() => { const b = new THREE.Bone(); b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false; return b; }); this.inv = frames(restJ(), {}).map(m => m.invert());
    const sk = this.skel = new THREE.Skeleton(this.bones, this.bones.map(() => new THREE.Matrix4())), mk = (g, mat) => { const m = new THREE.SkinnedMesh(g, mat); m.bind(sk, new THREE.Matrix4()); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; scene.add(m); return m; };
    this.meshes = [mk(...(MOULDS[o.topColor] ||= [mould(bodyShape(o), .0165, .03, shade, BONES), mould(headShape(o), .0072, .02, face, BONES)]).slice(0, 1), o.cloth), mk(MOULDS[o.topColor][1], o.flesh)];
    this.hinge = {}; this.J = restJ(); this.pos = v3(); this.yaw = 0; this.phase = 0; this.move = v3(); this.w = { aim: 0, up: 0, cower: 0, phone: 0, crouch: 0 }; this.want = {}; this.pitch = 0; this.t = Math.random() * 9; this.flinch = 0; this.limp = null;
  }
  remove() { for (const m of this.meshes) { m.parent?.remove(m); } this.skel.dispose(); }

  pose(dt) { // work out every joint for this moment, standing at pos and facing yaw
    this.t += dt; if (this.limp) { this.fall(dt); return this.apply(); }
    const w = this.w; for (const k in w) { const g = this.want[k] || 0, r = { aim: 7, up: 6, cower: 5, phone: 9, crouch: 6 }[k] * dt; w[k] += Math.max(-r, Math.min(r, g - w[k])); } this.flinch = Math.max(0, this.flinch - dt * 4);
    const S = x => x * x * (3 - 2 * x), aim = S(w.aim), up = S(w.up), cow = S(w.cower), ph = S(w.phone), cr = Math.max(S(w.crouch), cow), speed = this.move.length(); this.phase += speed * dt * 3.6;
    const J = this.J, st = Math.min(1, speed / 1.2), br = Math.sin(this.t * 1.7) * .004, P = v3(Math.sin(this.phase) * .012 * st, .93 - cr * .42 - .02 - Math.abs(Math.cos(this.phase)) * .025 * st + br, cr * .1);
    const tilt = .06 + aim * .1 + cow * .75 + cr * .12 + this.flinch * .3, tw = aim * .5 + Math.sin(this.phase) * .08 * st + this.flinch * .25, U = v3(0, Math.cos(tilt), -Math.sin(tilt)), X = v3(Math.cos(tw), 0, Math.sin(tw)), hx = v3(Math.cos(tw * .5), 0, Math.sin(tw * .5));
    J.pelvis.copy(P); J.neck.copy(P).addScaledVector(U, .55); const sh = J.neck.clone().addScaledVector(U, -.06); J.shR.copy(sh).addScaledVector(X, .18); J.shL.copy(sh).addScaledVector(X, -.18);
    const hu = v3(0, 1, -.1 - cow * 1.1 - aim * .12).addScaledVector(U, .4).normalize(); J.head.copy(J.neck).addScaledVector(hu, .16).addScaledVector(X, aim * .02); J.face.set(Math.sin(this.t * .7) * .12 * (1 - aim), Math.sin(this.pitch) * aim - cow * .8 + (up + ph) * .05, -1).normalize();
    const dir = speed > .05 ? this.move.clone().divideScalar(speed) : v3(0, 0, -1);
    for (const [q, s] of [['R', 1], ['L', -1]]) {
      J['hip' + q].copy(P).addScaledVector(hx, s * .095).add(v3(0, -.02, 0)); const f = this.phase + (s > 0 ? 0 : Math.PI), sw = Math.sin(f) * .3 * st, lift = Math.max(0, Math.cos(f)) * .1 * st;
      const foot = v3(s * (.11 + cr * .06 + aim * .03), .09 + lift, s * (.05 + aim * .09 + cr * .16) * (1 - st * .7) + .02).addScaledVector(dir, sw), k = ik(J['hip' + q], foot, .43, .41, v3(s * (.12 + cr * .25), 0, -1)); J['kn' + q].copy(k.mid); J['an' + q].copy(k.end); J['to' + q].copy(k.end).add(v3(s * .035, -.055 + (sw < 0 ? sw * .1 : 0), -.15));
    }
    // Hands: carrying, aiming, raised, holding out a phone, or wrapped round the head.
    const p = this.pitch * aim - .62 * (1 - aim), g = v3(0, Math.sin(p), -Math.cos(p)), N = J.neck, sway = Math.sin(this.phase * 2) * .008 * st; let R, L;
    if (this.o.armed) { R = N.clone().add(v3(.115 - aim * .03, -.33 + aim * .2 + sway, -.2 - aim * .06)); this.gunAt = R.clone(); this.gunDir = g; L = R.clone().addScaledVector(g, .27).add(v3(-.015, -.012, 0)); }
    else { R = P.clone().add(v3(.24, -.02, -.04 + Math.sin(this.phase) * .16 * st)); L = P.clone().add(v3(-.24, -.02, -.04 - Math.sin(this.phase) * .16 * st)); }
    R.lerp(N.clone().add(v3(.27, .1 + br * 3, -.2)), up); L.lerp(N.clone().add(v3(-.27, .12 + br * 3, -.18)), up); R.lerp(N.clone().add(v3(.06, -.06, -.46)), ph); L.lerp(N.clone().add(v3(-.26, .02, -.24)), ph); R.lerp(J.head.clone().add(v3(.11, .07, .02)), cow); L.lerp(J.head.clone().add(v3(-.11, .07, .02)), cow);
    for (const [q, t, s] of [['R', R, 1], ['L', L, -1]]) { const k = ik(J['sh' + q], t, .29, .27, v3(s * (.55 + cow * .6), -1 + cow * .4, .25)); J['el' + q].copy(k.mid); J['wr' + q].copy(k.end); const fore = k.end.clone().sub(k.mid).normalize(), hand = this.o.armed ? (s > 0 ? g.clone().add(v3(0, -.5, 0)) : g.clone().add(v3(.3, .35, 0))) : fore.clone().lerp(v3(0, 1, -.15), Math.max(up, ph * .8)); J['ha' + q].copy(k.end).addScaledVector(hand.normalize(), .08); }
    const c = Math.cos(this.yaw), n = Math.sin(this.yaw), turn = (q, m) => { const x = q.x; q.x = x * c + q.z * n; q.z = q.z * c - x * n; if (m) q.add(this.pos); }; for (const k in J) if (J[k].isVector3) turn(J[k], k !== 'face'); if (this.gunAt) { turn(this.gunAt, true); turn(this.gunDir); }
    this.apply();
  }
  apply() { const F = frames(this.J, this.hinge); for (let i = 0; i < F.length; i++) this.bones[i].matrixWorld.multiplyMatrices(F[i], this.inv[i]); }

  drop(flat, point, dir, force) { // go limp: joints become loose weights held together by rods
    const J = this.J, K = Object.keys(REST).filter(k => k !== 'pelvis'); J.limp = true; const pts = {}; for (const k of K) pts[k] = { p: J[k], o: J[k].clone().sub(this.vel(k)), r: k === 'head' ? .1 : /sh|hip|neck/.test(k) ? .11 : .055 };
    let near = null, nd = 9; for (const k of K) { const d = J[k].distanceTo(point); if (d < nd) { nd = d; near = k; } } for (const k of K) pts[k].o.addScaledVector(dir, -force * (k === near ? 1 : .32)); 
    const rods = [], rod = (a, b, min) => rods.push({ a: pts[a], b: pts[b], l: J[a].distanceTo(J[b]), min }), core = ['neck', 'shR', 'shL', 'hipR', 'hipL']; core.forEach((a, i) => core.slice(i + 1).forEach(b => rod(a, b)));
    rod('head', 'neck'); rod('head', 'shR', true); rod('head', 'shL', true); for (const q of ['R', 'L']) { rod('sh' + q, 'el' + q); rod('el' + q, 'wr' + q); rod('wr' + q, 'ha' + q); rod('hip' + q, 'kn' + q); rod('kn' + q, 'an' + q); rod('an' + q, 'to' + q); for (const [a, b, l] of [['hip', 'an', .42], ['sh', 'wr', .22], ['kn', 'to', .4], ['kn', 'neck', .42]]) rods.push({ a: pts[a + q] || pts[a], b: pts[b + q] || pts[b], l, min: true }); }
    rods.push({ a: pts.knR, b: pts.knL, l: .14, min: true }, { a: pts.anR, b: pts.anL, l: .12, min: true }); this.limp = { pts: Object.values(pts), rods, flat, t: 0, acc: 0 };
  }
  vel() { return v3(this.move.x, 0, this.move.z).applyAxisAngle(v3(0, 1, 0), this.yaw).multiplyScalar(1 / 90); }
  fall(dt) {
    const L = this.limp; L.t += dt; if (L.t > 6) return; L.acc += Math.min(dt, .05);
    const S = L.flat.solids.filter(s => s.kind !== 'glass' && !(s.y0 > 2) && Math.abs((s.x0 + s.x1) / 2 - this.J.neck.x) < 3 + (s.x1 - s.x0) / 2 && Math.abs((s.z0 + s.z1) / 2 - this.J.neck.z) < 3 + (s.z1 - s.z0) / 2);
    while (L.acc > 1 / 90) {
      L.acc -= 1 / 90; for (const q of L.pts) { const v = q.p.clone().sub(q.o).multiplyScalar(.988); q.o.copy(q.p); q.p.add(v); q.p.y -= 9.8 / 8100; }
      for (let i = 0; i < 10; i++) {
        for (const r of L.rods) { const d = r.b.p.clone().sub(r.a.p), l = d.length() || 1e-4; if (r.min && l > r.l) continue; d.multiplyScalar((l - r.l) / l * .5); r.a.p.add(d); r.b.p.sub(d); }
        for (const q of L.pts) for (const s of S) {
          const { p, r } = q; if (s.kind === 'floor') { if (p.y < r) { p.y = r; if (!i) { q.o.x += (p.x - q.o.x) * .35; q.o.z += (p.z - q.o.z) * .35; } } continue; }
          if (p.x < s.x0 - r || p.x > s.x1 + r || p.y < s.y0 - r || p.y > s.y1 + r || p.z < s.z0 - r || p.z > s.z1 + r) continue;
          const o = [[p.x - s.x0 + r, 'x', -1], [s.x1 + r - p.x, 'x', 1], [p.z - s.z0 + r, 'z', -1], [s.z1 + r - p.z, 'z', 1]]; if (s.y1 < 1.3) o.push([s.y1 + r - p.y, 'y', 1]); o.sort((a, b) => a[0] - b[0]); p[o[0][1]] += o[0][0] * o[0][2]; if (!i) q.o.lerp(p, .2);
        }
      }
    }
    const J = this.J; J.pelvis.copy(J.hipR).add(J.hipL).multiplyScalar(.5).add(J.neck.clone().sub(J.hipR).normalize().multiplyScalar(.02)); const r = J.shR.clone().sub(J.shL); J.face.copy(v3().crossVectors(J.head.clone().sub(J.neck), r)).normalize();
  }
  parts() { const J = this.J, c = J.head.clone().addScaledVector(J.head.clone().sub(J.neck).normalize(), .02), o = [['head', c, c, .115], ['chest', J.neck, J.pelvis, .165]]; for (const q of ['R', 'L']) o.push(['leg', J['hip' + q], J['kn' + q], .085], ['leg', J['kn' + q], J['an' + q], .06], ['arm', J['sh' + q], J['el' + q], .06], ['arm', J['el' + q], J['wr' + q], .05]); return o; }
  hit(o, d) { // where a bullet meets the body, if it does
    let best = null; for (const [part, a, b, r] of this.parts()) {
      const u = b.clone().sub(a), w = o.clone().sub(a), uu = u.dot(u), ud = u.dot(d), uw = u.dot(w), dw = d.dot(w); let s = 0, t = -dw; if (uu > 1e-6) { const den = uu - ud * ud; s = den > 1e-6 ? (uw - ud * dw) / den : 0; s = Math.max(0, Math.min(1, s)); t = s * ud - dw; } if (t < 0) continue;
      const gap = o.clone().addScaledVector(d, t).distanceTo(a.clone().addScaledVector(u, s)); if (gap < r) { const e = t - Math.sqrt(r * r - gap * gap) * .9; if (!best || e < best.t || (part === 'head' && e < best.t + .15)) best = { t: e, part }; }
    } return best;
  }
}
function ik(a, t, l1, l2, bend) { // two-part limb reaching from a to t
  const D = t.clone().sub(a), d = Math.max(.12, Math.min((l1 + l2) * .985, D.length())); D.normalize(); const c = Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))), p = bend.clone().addScaledVector(D, -bend.dot(D)).normalize();
  return { mid: a.clone().addScaledVector(D, l1 * c).addScaledVector(p, l1 * Math.sqrt(1 - c * c)), end: a.clone().addScaledVector(D, d) };
}
