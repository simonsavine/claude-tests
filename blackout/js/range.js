// The practice range: plywood figures that count your hits, fall when a man would, and stand up again.
class Mark {
  constructor(scene, at) {
    this.at = at; this.x = at.x; this.z = at.z; this.yaw = at.yaw || 0; this.hp = 100; this.tip = 0; this.dead = false; this.dazed = 0; this.t = Math.random() * 6; this.g = new THREE.Group(); this.board = new THREE.Group(); this.g.add(this.board); scene.add(this.g);
    const wood = new THREE.MeshStandardMaterial({ color: '#a98253', roughness: .85 }), dark = new THREE.MeshStandardMaterial({ color: '#2b2d2c', roughness: .8 }), pale = new THREE.MeshStandardMaterial({ color: '#d9d0b8', roughness: .9 }), steel = new THREE.MeshStandardMaterial({ color: '#59605c', roughness: .45, metalness: .6 }), add = (p, geo, m, x, y, z) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); q.castShadow = q.receiveShadow = true; p.add(q); return q; };
    const cut = (pts, z, m, depth = .014) => { const s = new THREE.Shape(); pts.forEach((p, i) => i ? s.lineTo(...p) : s.moveTo(...p)); s.closePath(); return add(this.board, new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }), m, 0, 0, z); }, both = half => [...half, ...[...half].reverse().map(([x, y]) => [-x, y])];
    cut(both([[.15, .12], [.17, .5], [.19, .94], [.23, 1.2], [.23, 1.42], [.16, 1.49], [.055, 1.52], [.1, 1.57], [.115, 1.66], [.08, 1.76], [.03, 1.785]]), -.007, wood); cut(both([[.12, .99], [.17, 1.2], [.17, 1.4], [.12, 1.44]]), .0075, at.plate ? steel : pale, at.plate ? .012 : .002); const face = add(this.board, new THREE.CircleGeometry(.07, 24), pale, 0, 1.66, .0095), bull = add(this.board, new THREE.CircleGeometry(.03, 20), dark, 0, 1.24, at.plate ? .021 : .0105); face.castShadow = bull.castShadow = false;
    for (const x of [-.1, .1]) add(this.board, new THREE.BoxGeometry(.03, .5, .03), wood, x, .27, -.025); add(this.g, new THREE.BoxGeometry(.5, .04, .34), dark, 0, .02, -.02); this.lamp = add(this.board, new THREE.SphereGeometry(.028, 14, 10), new THREE.MeshBasicMaterial({ color: '#141414' }), 0, 1.835, 0); this.lamp.castShadow = false;
    this.p = { J: { neck: v3(), pelvis: v3(), head: v3() }, hit: (o, d) => this.hit(o, d) }; this.place();
  }
  place() { this.g.position.set(this.x, 0, this.z); this.g.rotation.y = this.yaw; this.board.rotation.x = -this.tip * 1.45; const J = this.p.J; J.head.set(this.x, 1.66, this.z); J.neck.set(this.x, 1.45, this.z); J.pelvis.set(this.x, .95, this.z); }
  hit(o, d) { // where a bullet crosses the board, and which part of the figure is there
    if (this.dead) return null; const n = { x: Math.sin(this.yaw), z: Math.cos(this.yaw) }, q = d.x * n.x + d.z * n.z; if (Math.abs(q) < 1e-4) return null; const t = ((this.x - o.x) * n.x + (this.z - o.z) * n.z) / q; if (t < 0) return null;
    const y = o.y + d.y * t, u = Math.abs((o.x + d.x * t - this.x) * n.z - (o.z + d.z * t - this.z) * n.x), part = y > 1.52 && y < 1.79 && Math.hypot(u, y - 1.66) < .125 ? 'head' : y > .94 && y < 1.52 && u < .23 ? 'chest' : y > .1 && y <= .94 && u < .18 ? 'leg' : null; return part ? { t, part } : null;
  }
  step(dt, near) {
    this.t += dt; if (this.at.slide && !this.dead) { const [a, b] = this.at.slide; this.z = (a + b) / 2 + Math.sin(this.t * .75) * (b - a) / 2; }
    if (this.dead && (this.back -= dt) < 0 && !near) { this.dead = false; this.hp = 100; } this.tip += ((this.dead ? 1 : 0) - this.tip) * Math.min(1, dt * (this.dead ? 11 : 6)); this.dazed = Math.max(0, this.dazed - dt); this.shake = Math.max(0, (this.shake || 0) - dt * 4); this.place(); if (this.shake) this.board.rotation.x -= Math.sin(this.shake * 22) * this.shake * .06;
    this.lamp.material.color.setScalar(this.dazed ? 2.6 : .08);
  }
  struck(n) { this.hp -= n; this.shake = 1; if (this.hp <= 0) { this.dead = true; this.back = 2.2; } }
  remove() { this.g.removeFromParent(); }
}
