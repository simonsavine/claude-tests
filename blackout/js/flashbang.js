// Flashbangs: how one flies, who it blinds and for how long, and the hand that throws it. Change the feel here.
// carry: the most you can hold. start: how many you set out with. fuse: seconds from your hand to the bang. speed: how hard you throw (metres a second).
// reach: how far away it still blinds. close: full strength inside this. stun: the longest a gunman is out of it. blind: the longest you are.
const FLASH = { carry: 3, start: 2, fuse: 1.55, speed: 8.2, loft: 1.9, reach: 8.5, close: 3.5, stun: 4.6, blind: 3.4, time: 1.08, let_go: .66, size: .022 };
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
  add(new THREE.CylinderGeometry(.019, .019, .084, 18), '#77806c', 0); for (const y of [-.044, .044]) add(new THREE.CylinderGeometry(.0215, .0215, .012, 6), '#4a4f47', y); add(new THREE.CylinderGeometry(.0194, .0194, .01, 18), '#e6dfc6', -.012, 0, .05); add(new THREE.CylinderGeometry(.009, .011, .022, 12), '#8f9290', .06); g.lever = add(new THREE.BoxGeometry(.006, .075, .011), '#8f9290', .032, .0235); g.pin = add(new THREE.TorusGeometry(.012, .0016, 8, 22), '#d8d2bd', .064, .024, .6);
  for (const y of [-.028, .008, .024]) for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283, m = add(new THREE.CylinderGeometry(.0036, .0036, .002, 8), '#050505', y, 0, 0); m.position.set(Math.cos(a) * .0192, y, Math.sin(a) * .0192); m.rotation.set(0, -a, Math.PI / 2); } return g;
}
// The throw: your left hand leaves the gun, fetches one from your belt, brings it up for the other hand to pull the pin, drops back, and lobs it.
// Times are seconds since you pressed. Places are in gun space, as in HANDS in gun.js, and as if the gun had not moved: poseToss allows for how far it has.
const TOSS = (() => {
  const held = { f: [.72, 1.12, .7], g: [.03, .02, 0], t: [0, .1, 0, -.25, .15, 0, -.3, .1, 0], s: 0 }, loose = { f: [.3, .5, .3], g: [.03, .02, 0], t: [0, -.25, 0, 0, 0, 0, 0, 0, 0], s: .6 };
  const belt = { ...held, p: [-.19, -.44, .1], r: [.3, -.15, 1.45], a: [-.35, -.6, .7] }, show = { ...held, p: [-.135, -.1, -.03], r: [.35, -.35, 1.35], a: [-.42, -.7, .55] }, back = { ...held, p: [-.27, -.27, .04], r: [-.1, -.1, 1.9], a: [-.3, -.45, .85] };
  const swing = { ...held, p: [-.215, -.145, -.12], r: [.25, -.12, 2.15], a: [-.32, -.52, .8] }, go = { ...loose, f: [.55, .85, .5], p: [-.165, -.03, -.25], r: [.62, -.12, 2.25], a: [-.3, -.6, .75] }, after = { ...loose, p: [-.14, .012, -.275], r: [.95, -.05, 2.2], a: [-.28, -.68, .68] }, down = { ...loose, p: [-.17, -.25, -.06], r: [.35, -.15, 1.8], a: [-.35, -.62, .7] };
  const keys = (home, near) => [[0, home], [.07, near], [.2, belt], [.25, shift(belt, .01, .02, -.01)], [.38, show], [.425, shift(show, .012, .004, 0)], [.465, shift(show, -.022, -.012, .008)], [.56, back], [.615, swing], [FLASH.let_go, go], [.74, after], [.87, down], [.97, near], [FLASH.time, home]];
  const lay = K => { const o = {}; for (const k of ['p', 'r', 'f', 'g', 't', 'a']) o[k] = K[0][1][k].map((_, i) => K.map(([t, h]) => [t, h[k][i]])); o.s = [K.map(([t, h]) => [t, h.s || 0])]; return o; };
  return { short: lay(keys(HANDS.grip, HANDS.open)), long: lay(keys(HANDS.fore, { ...HANDS.fore, p: [-.1, -.15, -.13], f: [.3, .5, .3], s: .7 })),
    // What the gun does meanwhile: it sinks as the hand leaves, comes across to meet the pin, jerks as the pin gives, and swings back with the throw.
    x: [[0, 0], [.2, .012], [.4, -.03], [.465, .006], [.56, .022], [FLASH.let_go, .012], [.82, .004], [.99, 0]], y: [[0, 0], [.18, -.02], [.4, -.012], [.47, -.024], [.56, -.034], [.7, -.012], [.84, -.004], [.99, 0]],
    tip: [[0, 0], [.2, -.05], [.4, .16], [.47, .04], [.57, .07], [.7, -.06], [.84, .01], [.99, 0]], roll: [[0, 0], [.2, -.05], [.4, .42], [.465, .2], [.56, -.1], [.72, .06], [.86, 0], [.99, 0]],
    nod: [[0, 0], [.38, -.006], [.45, .004], [.56, .014], [.69, -.016], [.84, .003], [.99, 0]] };
})();
const tossAt = t => ({ x: curve(t, TOSS.x), y: curve(t, TOSS.y), tip: curve(t, TOSS.tip), roll: curve(t, TOSS.roll), nod: curve(t, TOSS.nod) });
function poseToss(gun, t, long, rest) { // rest: where the gun would be if it were not helping
  const K = TOSS[long ? 'long' : 'short'], o = {}; for (const k of ['p', 'r', 'f', 'g', 't', 'a']) o[k] = K[k].map(c => curve(t, c)); o.s = curve(t, K.s[0]);
  const q = gun.g.quaternion.clone().invert(), p = v3(...o.p).applyQuaternion(rest.q).add(rest.p).sub(gun.g.position).applyQuaternion(q); q.multiply(rest.q); o.p = p.toArray(); o.a = v3(...o.a).applyQuaternion(q).toArray(); const e = new THREE.Euler().setFromQuaternion(q.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...o.r, 'YXZ'))), 'YXZ'); o.r = [e.x, e.y, e.z];
  gun.left.pose(o); gun.idle = false; gun.can.visible = t > .18 && t < FLASH.let_go; const pin = gun.can.pin; pin.visible = t < .475; pin.position.x = .024 + Math.max(0, t - .435) * 2.6; // the ring comes away toward your other hand
}
