// Flashbangs: how one flies, who it blinds and for how long, and the hand that throws it. Change the feel here.
// carry: the most you can hold. start: how many you set out with. fuse: seconds from your hand to the bang. speed: how hard you throw (metres a second).
// reach: how far away it still blinds. close: full strength inside this. stun: the longest a gunman is out of it. blind: the longest you are.
const FLASH = { carry: 3, start: 2, fuse: 1.55, speed: 8.2, loft: 1.9, reach: 8.5, close: 3.5, stun: 4.6, blind: 3.4, time: .72, let_go: .4, size: .03 };
// How strongly a bang at `at` hits someone whose eyes are at `eye`: 0 for not at all, 1 for the full force. Walls stop it, glass doesn't, and looking away helps.
function dazzle(flat, at, eye, yaw) {
  const d = Math.hypot(at.x - eye.x, at.y - eye.y, at.z - eye.z), from = h => clear(flat, { x: at.x, y: at.y + h, z: at.z }, eye); if (d > FLASH.reach) return 0; const open = from(.1) ? 1 : from(.8) ? .8 : 0; if (!open) return 0; // a coffee table in the way only takes the edge off
  const off = Math.abs(wrap(yawTo(eye, at) - yaw)), near = d < FLASH.close ? 1 : 1 - .6 * (d - FLASH.close) / (FLASH.reach - FLASH.close); return open * near * (off < 1.1 ? 1 : off < 1.9 ? .65 : .3);
}
class Canister {
  constructor(mesh, at, v) { this.m = mesh; this.at = at.clone(); this.v = v.clone(); this.t = 0; this.acc = 0; this.still = false; mesh.position.copy(at); mesh.visible = true; }
  step(flat, dt, knock) { // returns true when it goes off
    this.t += dt; if (!this.still) { this.acc += dt; while (this.acc > 1 / 120 && !this.still) { this.acc -= 1 / 120; this.move(flat, 1 / 120, knock); } this.m.position.copy(this.at); const s = this.v.length(); this.m.rotation.x += s * dt * 2.6; this.m.rotation.z += s * dt * 1.7; if (this.still) this.m.rotation.set(Math.PI / 2, 0, this.m.rotation.z); } return this.t > FLASH.fuse;
  }
  move(flat, dt, knock) {
    const { at, v } = this, R = FLASH.size; v.y -= 9.8 * dt; const l = v.length() * dt, d = v.clone().normalize(), h = ray(flat, at, d, l + R).find(q => !q.s.thin);
    if (!h) { at.addScaledVector(v, dt); return; } at.addScaledVector(d, Math.max(0, h.t - R)); const n = v3(h.n.x, h.n.y, h.n.z), into = v.dot(n), soft = h.s.kind === 'cloth' ? .12 : .38; if (into < -.9) knock(at, h.s.kind, Math.min(1, -into / 6)); v.addScaledVector(n, -into * (1 + soft)); v.multiplyScalar(n.y > .5 ? .8 : .72);
    if (n.y > .5 && v.length() < .35) { v.set(0, 0, 0); this.still = true; }
  }
}
function buildCanister() { // a steel tube with vent holes, a cap and a lever
  const g = new THREE.Group(), add = (geo, color, y, x = 0, metal = .5) => { const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: .5, metalness: metal })); m.position.set(x, y, 0); g.add(m); return m; };
  add(new THREE.CylinderGeometry(.019, .019, .084, 18), '#4b5148', 0); for (const y of [-.044, .044]) add(new THREE.CylinderGeometry(.0215, .0215, .012, 6), '#2c2f2b', y); add(new THREE.CylinderGeometry(.0194, .0194, .01, 18), '#c9c3ae', -.012, 0, .1); add(new THREE.CylinderGeometry(.009, .011, .022, 12), '#8f9290', .06); add(new THREE.BoxGeometry(.006, .075, .011), '#8f9290', .032, .0235);
  for (const y of [-.028, .008, .024]) for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283, m = add(new THREE.CylinderGeometry(.0036, .0036, .002, 8), '#050505', y, 0, 0); m.position.set(Math.cos(a) * .0192, y, Math.sin(a) * .0192); m.rotation.set(0, -a, Math.PI / 2); } return g;
}
// The throw: your left hand leaves the gun, fetches one from your belt, and lobs it over the top.
const TOSS = { belt: HANDS.belt, up: { p: [-.17, -.05, .06], r: [.75, -.15, 1.1], f: [.75, 1.15, .7], g: [.03, .02, 0], t: [0, .1, 0, -.2, .1, 0, -.2, 0, 0], a: [-.3, -.75, .5] }, flung: { p: [-.09, .03, -.24], r: [-.35, -.1, .7], f: [.1, .2, .12], g: [.03, .02, 0], t: [0, -.35, 0, 0, 0, 0, 0, 0, 0], a: [-.25, -.4, .85], s: 1 } };
function poseToss(gun, t, long) {
  const home = long ? gun.fore || HANDS.fore : HANDS.grip, K = [[0, home], [.14, TOSS.belt], [.3, TOSS.up], [FLASH.let_go, TOSS.flung], [.5, TOSS.flung], [FLASH.time, home]]; let i = 1; while (i < K.length - 1 && t > K[i][0]) i++;
  const [a, A] = K[i - 1], [b, B] = K[i], u = Math.max(0, Math.min(1, (t - a) / (b - a))), k = u * u * (3 - 2 * u), o = { s: (A.s || 0) + ((B.s || 0) - (A.s || 0)) * k }; for (const q of ['p', 'r', 'f', 'g', 't', 'a']) o[q] = A[q].map((v, j) => v + ((B[q] || A[q])[j] - v) * k);
  gun.left.pose(o); gun.idle = false; gun.can.visible = t > .12 && t < FLASH.let_go;
}
