// Flashbangs: how one flies, who it blinds and for how long, and the hand that throws it. Change the feel here.
// carry: the most you can hold. start: how many you set out with. fuse: seconds from your hand to the bang. speed: how hard you throw (metres a second).
// reach: how far away it still blinds. close: full strength inside this. stun: the longest a gunman is out of it. blind: the longest you are.
const FLASH = { carry: 3, start: 2, fuse: 1.55, speed: 8.2, loft: 1.9, reach: 8.5, close: 3.5, stun: 4.6, blind: 3.4, time: 1.16, let_go: .74, size: .022 };
// How strongly a bang at `at` hits someone whose eyes are at `eye`: 0 for not at all, 1 for the full force. Walls stop it, glass doesn't, and looking away helps.
function dazzle(flat, at, eye, yaw) {
  const d = Math.hypot(at.x - eye.x, at.y - eye.y, at.z - eye.z), from = h => clear(flat, { x: at.x, y: at.y + h, z: at.z }, eye); if (d > FLASH.reach) return 0; const open = from(.1) ? 1 : from(.8) ? .8 : 0; if (!open) return 0; // a coffee table in the way only takes the edge off
  const off = Math.abs(wrap(yawTo(eye, at) - yaw)), near = d < FLASH.close ? 1 : 1 - .6 * (d - FLASH.close) / (FLASH.reach - FLASH.close); return open * near * (off < 1.1 ? 1 : off < 1.9 ? .65 : .3);
}
class Canister {
  constructor(mesh, at, v, turn) { // turn: how it was lying in your hand, so that it leaves without a jump
    this.m = mesh; this.at = at.clone(); this.v = v.clone(); this.t = 0; this.acc = 0; this.still = false; mesh.position.copy(at); if (turn) mesh.quaternion.copy(turn); mesh.visible = true;
    this.w = v3(v.z, 0, -v.x).normalize().multiplyScalar(11).add(v3(0, 1.5, 0)); // it tumbles forward, end over end
  }
  step(flat, dt, knock) { // returns true when it goes off
    this.t += dt; if (!this.still) { this.acc += dt; while (this.acc > 1 / 120 && !this.still) { this.acc -= 1 / 120; this.move(flat, 1 / 120, knock); } this.m.position.copy(this.at); } return this.t > FLASH.fuse;
  }
  move(flat, dt, knock) {
    const { at, v, w } = this, R = FLASH.size, q = this.m.quaternion; v.y -= 9.8 * dt; const l = v.length() * dt, d = v.clone().normalize(), h = ray(flat, at, d, l + R * 5).find(q => !q.s.thin), n = h && v3(h.n.x, h.n.y, h.n.z), slant = h ? -d.dot(n) : 0;
    const s = w.length(); if (s > .01) q.premultiply(new THREE.Quaternion().setFromAxisAngle(w.clone().divideScalar(s), s * dt)).normalize();
    if (!h || h.t * slant > R + l * slant) { at.addScaledVector(v, dt); this.low = (this.low || 0) - dt; } else { // stop with its side, not its middle, against the surface
      at.addScaledVector(d, Math.max(-.05, h.t - R / Math.max(.2, slant))); const into = v.dot(n), soft = h.s.kind === 'cloth' ? .12 : .38; if (into < -.9) knock(at, h.s.kind, Math.min(1, -into / 6)); v.addScaledVector(n, -into * (1 + (into < -.5 ? soft : 0))); v.multiplyScalar(into < -.5 ? n.y > .5 ? .8 : .72 : Math.exp(-2.6 * dt));
      const roll = n.clone().cross(v).divideScalar(R * 1.4); if (roll.length() > 26) roll.setLength(26); w.lerp(roll, into < -.5 ? .6 : .2); if (into < -1.5) w.add(v3(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(-into * 2.2)); if (n.y > .5) this.low = .05;
    }
    if (this.low > 0) { const a = v3(0, 1, 0).applyQuaternion(q), flat_ = a.clone().setY(0); if (flat_.lengthSq() < .01) flat_.set(1, 0, 0); q.premultiply(new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(a, flat_.normalize()), Math.min(1, dt * 16))); if (v.length() < .22) { v.set(0, 0, 0); w.set(0, 0, 0); if (Math.abs(a.y) < .03) this.still = true; } } // on the floor it falls onto its side, and rolls to a stop
  }
}
function buildCanister() { // a steel tube with vent holes, a cap and a lever
  const g = new THREE.Group(), add = (geo, color, y, x = 0, metal = .5) => { const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: .5, metalness: metal })); m.position.set(x, y, 0); g.add(m); return m; };
  add(new THREE.CylinderGeometry(.019, .019, .084, 18), '#77806c', 0); for (const y of [-.044, .044]) add(new THREE.CylinderGeometry(.0215, .0215, .012, 6), '#4a4f47', y); add(new THREE.CylinderGeometry(.0194, .0194, .01, 18), '#e6dfc6', -.012, 0, .05); add(new THREE.CylinderGeometry(.009, .011, .022, 12), '#8f9290', .06); g.lever = add(new THREE.BoxGeometry(.006, .075, .011), '#8f9290', .032, .0235);
  for (const y of [-.028, .008, .024]) for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283, m = add(new THREE.CylinderGeometry(.0036, .0036, .002, 8), '#050505', y, 0, 0); m.position.set(Math.cos(a) * .0192, y, Math.sin(a) * .0192); m.rotation.set(0, -a, Math.PI / 2); } return g;
}
// The throw: your left hand leaves the gun, fetches one from your belt, brings it up, hooks the ring with its thumb and flicks the pin out, drops back, and lobs it.
// Times are seconds since you pressed. Places are in gun space, as in HANDS in gun.js, and as if the gun had not moved: poseToss allows for how far it has.
const PULL = { hook: .5, off: .54, ring: [0, .078, 0] }; // when the thumb starts to lift the ring, when the ring flies off it, and where the ring sits on the canister
const layToss = thumb => {
  const held = { f: [.72, 1.12, .7], g: [.03, .02, 0], t: [0, .1, 0, -.25, .15, 0, -.3, .1, 0], s: 0 }, loose = { f: [.3, .5, .3], g: [.03, .02, 0], t: [0, -.25, 0, 0, 0, 0, 0, 0, 0], s: .6 };
  const belt = { ...held, p: [-.19, -.44, .1], r: [.3, -.15, 1.45], a: [-.35, -.6, .7] }, show = { ...held, p: [-.15, -.075, -.05], r: [.35, -.35, 1.35], a: [-.42, -.7, .55] }, back = { ...held, p: [-.27, -.27, .04], r: [-.1, -.1, 1.9], a: [-.3, -.45, .85] };
  const swing = { ...held, p: [-.215, -.145, -.12], r: [.25, -.12, 2.15], a: [-.32, -.52, .8] }, go = { ...loose, f: [.55, .85, .5], p: [-.165, -.03, -.25], r: [.62, -.12, 2.25], a: [-.3, -.6, .75] }, after = { ...loose, p: [-.14, .012, -.275], r: [.95, -.05, 2.2], a: [-.28, -.68, .68] }, down = { ...loose, p: [-.17, -.25, -.06], r: [.35, -.15, 1.8], a: [-.35, -.62, .7] };
  const over = { ...show, t: thumb.over }, hook = { ...show, t: thumb.hook }, flick = { ...shift(show, -.008, -.012, .004), t: thumb.flick };
  const keys = (home, near, off = home === HANDS.grip ? opened(home, -.03, -.01, 0) : opened(home, -.004, -.022, 0)) => [[0, home], [.035, off], [.075, near], [.2, belt], [.25, shift(belt, .01, .02, -.01)], [.37, over], [.44, hook], [PULL.hook, shift(hook, .003, .005, 0)], [PULL.off, flick], [.64, back], [.695, swing], [FLASH.let_go, go], [.82, after], [.95, down], [1.03, near], [FLASH.time - .055, off], [FLASH.time, home]];
  const lay = K => { const o = {}; K = K.map(([t, h]) => [t, { i: [...h.f, 0], ...h }]); for (const k of ['p', 'r', 'f', 'g', 't', 'a', 'i']) o[k] = K[0][1][k].map((_, i) => K.map(([t, h]) => [t, h[k][i]])); o.s = [K.map(([t, h]) => [t, h.s || 0])]; return o; };
  return home => lay(keys(home, home === HANDS.grip ? HANDS.open : { ...shift(home, -.048, -.062, .035), f: [.3, .5, .3], i: [.3, .5, .3, 0], s: .7 })); // home: where the left hand rests, which differs from gun to gun
};
// What the gun does meanwhile: it sinks and leans out of the way, keeps clear of the grenade, and swings back with the throw.
const SWAY = { x: [[0, 0], [.2, .012], [.4, .018], [.56, .02], [FLASH.let_go, .012], [.9, .004], [1.07, 0]], y: [[0, 0], [.18, -.02], [.4, -.024], [.64, -.034], [.78, -.012], [.92, -.004], [1.07, 0]],
  tip: [[0, 0], [.2, -.05], [.4, -.03], [.64, .05], [.78, -.06], [.92, .01], [1.07, 0]], roll: [[0, 0], [.2, -.05], [.4, -.1], [.64, -.1], [.8, .06], [.94, 0], [1.07, 0]],
  nod: [[0, 0], [.4, -.004], [PULL.hook, -.005], [.55, .004], [.64, .014], [.77, -.016], [.92, .003], [1.07, 0]] };
// Where the thumb must be to reach the ring, worked out from the hand's own joints: a little search that prefers the smallest bend.
function thumbs(hand) {
  const J = ['t0', 't1', 't2'].map(n => hand.b[n]), tip = J[2].position.clone().multiplyScalar(.84), e = new THREE.Euler(), low = [-.7, -.8, -.4, -.8, -.5, 0, -1, -.6, 0], high = [.5, .7, .4, .1, .5, 0, .1, .4, 0];
  const at = t => { const v = tip.clone(); for (let j = 2; j >= 0; j--) v.applyEuler(e.set(t[j * 3], t[j * 3 + 1], t[j * 3 + 2])).add(J[j].position); return v; };
  const reach = (goal, from) => { const cost = t => at(t).distanceToSquared(goal) * 4e4 + t.reduce((s, v, i) => s + (v - from[i]) ** 2 * .2, 0); let best = from.slice(), c = cost(best); for (let step = .2; step > .002; step *= .6) for (let k = 0; k < 6; k++) for (let i = 0; i < 9; i++) for (const d of [-step, step]) { const t = best.slice(); t[i] = Math.max(low[i], Math.min(high[i], t[i] + d)); const q = cost(t); if (q < c) { c = q; best = t; } } return best; };
  return { tip, over: reach(v3(.092, -.022, -.08), [0, -.1, 0, -.1, 0, 0, -.2, 0, 0]), hook: reach(v3(.078, -.03, -.087), [0, .1, 0, -.25, .15, 0, -.3, .1, 0]), flick: reach(v3(.102, -.004, -.066), [0, -.4, 0, 0, -.2, 0, 0, -.1, 0]) };
}
function buildRing() { return new THREE.Mesh(new THREE.TorusGeometry(.0135, .0017, 8, 24), new THREE.MeshStandardMaterial({ color: '#d8d2bd', roughness: .4, metalness: .6 })); }
function poseRing(gun, t) { // on the canister, then on the thumb, then spinning away
  const { ring, can } = gun, b = ring.userData, eye = ring.parent; ring.visible = t > .18 && t < PULL.off + .34; if (!ring.visible) { b.lift = b.free = null; return; } gun.g.updateMatrixWorld(true);
  const tip = eye.worldToLocal(gun.left.b.t2.localToWorld(gun.thumbs.tip.clone())), look = eye.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(can.getWorldQuaternion(new THREE.Quaternion()));
  if (t < PULL.hook) { ring.position.copy(eye.worldToLocal(can.localToWorld(v3(...PULL.ring)))); ring.quaternion.copy(look); b.lift = ring.position.clone().sub(tip); b.free = null; return; }
  if (!b.lift) b.lift = v3(); if (t < PULL.off) { ring.position.copy(tip).add(b.lift); return; }
  if (!b.free) b.free = { p: ring.position.clone(), q: ring.quaternion.clone() }; const s = t - PULL.off; ring.position.copy(b.free.p).add(v3(-.5 * s, .8 * s - 4.9 * s * s, -.35 * s)); ring.quaternion.copy(b.free.q).premultiply(new THREE.Quaternion().setFromAxisAngle(v3(.8, .6, 0), s * 24));
}
const tossAt = t => ({ x: curve(t, SWAY.x), y: curve(t, SWAY.y), tip: curve(t, SWAY.tip), roll: curve(t, SWAY.roll), nod: curve(t, SWAY.nod) });
function poseToss(gun, t, long, rest) { // rest: where the gun would be if it were not helping
  if (!gun.thumbs) { gun.layToss = layToss(gun.thumbs = thumbs(gun.left)); gun.toss = new Map(); } const home = long ? gun.fore || HANDS.fore : HANDS.grip; if (!gun.toss.has(home)) gun.toss.set(home, gun.layToss(home)); const K = gun.toss.get(home), o = {}; for (const k of ['p', 'r', 'f', 'g', 't', 'a', 'i']) o[k] = K[k].map(c => curve(t, c)); o.s = curve(t, K.s[0]);
  const q = gun.g.quaternion.clone().invert(), p = v3(...o.p).applyQuaternion(rest.q).add(rest.p).sub(gun.g.position).applyQuaternion(q); q.multiply(rest.q); o.p = p.toArray(); o.a = v3(...o.a).applyQuaternion(q).toArray(); const e = new THREE.Euler().setFromQuaternion(q.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...o.r, 'YXZ'))), 'YXZ'); o.r = [e.x, e.y, e.z];
  gun.left.pose(o); gun.idle = false; gun.can.visible = t > .18 && t < FLASH.let_go; poseRing(gun, t);
}
