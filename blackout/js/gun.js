// The pistol in your hands: its shape, the hands holding it, and how it moves.
// Gun space: the barrel points along -z with its centre line at y = 0.
function buildPistol(mats) {
  const steel = new THREE.MeshStandardMaterial({ color: '#26282b', roughness: .52, metalness: .6 }), poly = new THREE.MeshStandardMaterial({ color: '#17181a', roughness: .72, metalness: .05 }), bright = new THREE.MeshStandardMaterial({ color: '#8d8f92', roughness: .3, metalness: .9 }), dot = new THREE.MeshBasicMaterial({ color: '#9dffb0' });
  const g = new THREE.Group(), slide = new THREE.Group(), mag = new THREE.Group(), add = (p, geo, m, x = 0, y = 0, z = 0, rx = 0) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); q.rotation.x = rx; p.add(q); return q; };
  const cut = (pts, w, b) => { const s = new THREE.Shape(); pts.forEach((p, i) => p.length > 2 ? s.quadraticCurveTo(p[2], p[3], p[0], p[1]) : i ? s.lineTo(...p) : s.moveTo(...p)); const e = new THREE.ExtrudeGeometry(s, { depth: w - 2 * b, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 3, curveSegments: 8 }); e.translate(0, 0, -(w - 2 * b) / 2); e.rotateY(Math.PI / 2); return e; }; // drawn from the side: x is toward the shooter... flipped below
  // Side profiles use (forward, up); the rotation turns forward into -z.
  add(slide, cut([[-.022, -.011], [.166, -.011], [.171, -.004], [.171, .008], [.165, .015], [-.024, .015], [-.026, .004]], .0265, .0022), steel);
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) add(slide, new THREE.BoxGeometry(.0012, .021, .0018), poly, s * .0133, .002, .016 - i * .0045, .12);
  add(slide, new THREE.BoxGeometry(.0012, .012, .034), bright, .0131, .0065, -.066); // ejection port
  add(slide, new THREE.BoxGeometry(.0045, .0075, .009), poly, 0, .0195, -.158); for (const s of [-1, 1]) add(slide, new THREE.BoxGeometry(.0088, .0085, .009), poly, s * .0078, .0195, .014);
  add(slide, new THREE.SphereGeometry(.0013, 8, 6), dot, 0, .0205, -.1533); for (const s of [-1, 1]) add(slide, new THREE.SphereGeometry(.0013, 8, 6), dot, s * .0075, .0205, .0188);
  const barrel = new THREE.CylinderGeometry(.0068, .0068, .02, 18); barrel.rotateX(Math.PI / 2); add(g, barrel, bright, 0, .001, -.164); const bore = new THREE.CircleGeometry(.0045, 14); add(g, bore, new THREE.MeshBasicMaterial({ color: 0 }), 0, .001, -.1745).rotation.y = Math.PI;
  add(g, cut([[-.02, -.012], [.158, -.012], [.158, -.03], [.075, -.031], [.04, -.034], [.014, -.036], [-.006, -.128, .0, -.09], [-.012, -.136], [-.052, -.136], [-.058, -.13], [-.04, -.06, -.05, -.095], [-.036, -.034, -.034, -.046], [-.046, -.022]], .026, .004), poly);
  const guard = new THREE.TorusGeometry(.0205, .0028, 8, 20, Math.PI * 1.15); guard.rotateY(Math.PI / 2); add(g, guard, poly, 0, -.035, -.045, 0).rotation.x = -Math.PI * .08 + Math.PI; add(g, new THREE.BoxGeometry(.006, .019, .0035), poly, 0, -.041, -.04, .25);
  const lampBody = new THREE.CylinderGeometry(.0115, .0105, .046, 18); lampBody.rotateX(Math.PI / 2); add(g, lampBody, poly, 0, -.045, -.132); add(g, new THREE.BoxGeometry(.018, .012, .05), poly, 0, -.034, -.125); const lens = new THREE.Mesh(new THREE.CircleGeometry(.0092, 16), new THREE.MeshBasicMaterial({ color: '#fff3d8' })); lens.position.set(0, -.045, -.1555); lens.rotation.y = Math.PI; g.add(lens);
  add(mag, cut([[.006, -.05], [-.01, -.138], [-.046, -.138], [-.03, -.05]], .0185, .001), steel); add(mag, new THREE.BoxGeometry(.026, .007, .047), poly, 0, -.139, .029, -.05); g.add(slide, mag);

  // Hands are moulded the same way as the people.
  const F = (a, b, ra, rb, mat = 'glove') => limb(a, b, ra, rb, 'x', mat), wool = srgb('#4b4a40'), gl = srgb('#5a5046'), skin = srgb('#b98a6c');
  const tone = (p, x, y, z) => (p.mat === 'sleeve' ? wool : p.mat === 'skin' ? skin : gl).clone().multiplyScalar(.75 + .4 * noise(x * 160 + 90, y * 160 + z * 90 + 90, 9999)), hm = mats.cloth.clone(); hm.bumpScale = .004;
  const bend = (pts, r, mat) => pts.slice(1).map((p, i) => F(pts[i], p, r * (1 - i * .06), r * (1 - (i + 1) * .06), mat));
  const R = [F([.014, -.048, .042], [.012, -.112, .066], .021, .022), F([.022, -.05, .012], [.022, -.108, .034], .015, .016), F([.018, -.1, .078], [.03, -.128, .13], .025, .025), F([.032, -.132, .135], [.1, -.23, .4], .036, .05, 'sleeve'),
    ...bend([[.026, -.034, .01], [.0245, -.028, -.026], [.01, -.036, -.043]], .0088), ...[[-.056, -.004], [-.076, .003], [-.095, .01]].flatMap(([y, z]) => bend([[.027, y, z + .004], [.02, y, z - .019], [-.002, y, z - .025], [-.019, y, z - .008]], .0094)), ...bend([[-.004, -.04, .046], [-.021, -.028, .02], [-.021, -.021, -.014]], .0098)];
  const right = new THREE.Mesh(mould(R, .0036, .007, tone), hm), left = new Hand(tone, hm); g.add(right, left.root); const old = mag.clone(); old.visible = false; g.add(old); // old: the empty magazine, falling
  const flash = new THREE.Group(), ft = flashTex(); for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(.2, .2), new THREE.MeshBasicMaterial({ map: ft, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); if (i) { m.rotation.y = Math.PI / 2; m.rotation.x = i * 1.57; m.position.z = -.06; m.scale.set(1, .5, 1); } flash.add(m); } flash.position.set(0, .001, -.19); flash.visible = false; g.add(flash);
  const body = new THREE.Group(); body.add(...g.children.filter(o => o !== right && o !== left.root && o !== flash)); g.add(body); const long = buildLong(cut, steel, poly, bright); long.g.visible = false; g.add(long.g); const shot = buildShot(cut, steel, poly); shot.g.visible = false; g.add(shot.g, shot.shell);
  g.traverse(o => o.layers.set(1)); return { g, body, slide, mag, old, left, right, lens, flash, long, shot, kind: 'rifle' };
}

// A rifle taken from one of them, as you see it when you hold it. Same space as the pistol: the dot of its sight sits where the pistol's sights do.
const LONG = { y: -.045, hand: [0, -.05, .033], flash: [0, -.045, -.62], lamp: [.036, -.043, -.58] };
function buildLong(cut, steel, poly, bright) {
  const g = new THREE.Group(), add = (geo, m, x = 0, y = 0, z = 0) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); g.add(q); return q; }, rod = (r, l, m, x, y, z, r2 = r) => { const c = new THREE.CylinderGeometry(r, r2, l, 20); c.rotateX(Math.PI / 2); return add(c, m, x, y, z); }, black = new THREE.MeshBasicMaterial({ color: 0 });
  add(cut([[-.1, -.016], [.115, -.016], [.115, .018], [.1, .024], [-.1, .024], [-.105, .012]], .034, .003), steel); add(cut([[-.095, -.014], [.066, -.014], [.068, -.046], [.018, -.05], [-.02, -.042], [-.06, -.038], [-.095, -.03]], .028, .003), poly);
  add(cut([[.113, -.02], [.36, -.017], [.366, -.01], [.366, .013], [.356, .02], [.113, .022]], .046, .009), poly); for (const s of [-1, 1]) for (let i = 0; i < 6; i++) add(new THREE.BoxGeometry(.0016, .008, .024), black, s * .0227, .002, -.15 - i * .036); // vents along the hand guard
  const comb = [[-.095, .022]]; for (let z = -.095; z < .35; z += .0105) comb.push([z, .031], [z + .0055, .031], [z + .0062, .0275], [z + .0098, .0275]); comb.push([.356, .022]); add(cut(comb, .021, .0008), steel); // rail
  rod(.0085, .15, steel, 0, .001, -.44); rod(.0122, .058, steel, 0, .001, -.535); for (let i = 0; i < 3; i++) add(new THREE.BoxGeometry(.026, .0045, .007), black, 0, .001, -.522 - i * .0125); add(new THREE.CircleGeometry(.006, 14), black, 0, .001, -.5646).rotation.y = Math.PI;
  const mag = new THREE.Mesh(cut([[.012, -.04], [.06, -.04], [.07, -.115], [.094, -.186], [.046, -.2], [.024, -.125]], .023, .003), poly), old = mag.clone(); old.visible = false; g.add(mag, old); add(cut([[-.05, -.035], [-.014, -.035], [-.03, -.09], [-.048, -.142], [-.088, -.138], [-.07, -.08]], .026, .006), poly);
  const guard = new THREE.TorusGeometry(.019, .0026, 8, 18, Math.PI); guard.rotateY(Math.PI / 2); add(guard, poly, 0, -.045, .002).rotation.x = Math.PI; add(new THREE.BoxGeometry(.006, .018, .0035), poly, 0, -.052, .004);
  const stock = [rod(.0135, .07, poly, 0, .002, .135), add(cut([[-.16, .022], [-.16, -.02], [-.235, -.026], [-.3, -.1], [-.335, -.1], [-.335, .024]], .034, .006), poly)]; add(new THREE.BoxGeometry(.0012, .014, .05), bright, .0172, .006, -.03); add(new THREE.BoxGeometry(.024, .005, .016), steel, 0, .017, .098);
  // The sight: a short open tube on a mount, with a lit dot.
  const sy = .0655, sz = .045, r = .0205, tube = (R, side) => { const c = new THREE.CylinderGeometry(R, R, .056, 32, 1, true); c.rotateX(Math.PI / 2); const m = poly.clone(); m.side = side; return add(c, m, 0, sy, sz); }; tube(r + .0026, THREE.FrontSide); tube(r, THREE.BackSide); for (const e of [-1, 1]) { const c = add(new THREE.RingGeometry(r, r + .0026, 32), poly, 0, sy, sz + e * .028); c.material = poly.clone(); c.material.side = THREE.DoubleSide; }
  add(cut([[-.064, .03], [-.022, .03], [-.03, .046], [-.056, .046]], .024, .002), steel); rod(.0065, .012, steel, .025, sy, sz).rotation.y = Math.PI / 2;
  add(new THREE.CircleGeometry(r, 28), new THREE.MeshBasicMaterial({ color: '#4a6a78', transparent: true, opacity: .07, depthWrite: false }), 0, sy, sz - .02); const dot = add(new THREE.CircleGeometry(.0012, 16), new THREE.MeshBasicMaterial({ color: '#ff2a1c', transparent: true, depthWrite: false }), 0, sy, sz - .019); dot.material.color.multiplyScalar(3); dot.renderOrder = 5;
  rod(.0125, .06, poly, .036, .002, -.325, .0115); add(new THREE.BoxGeometry(.016, .012, .03), poly, .025, .002, -.32); const lens = add(new THREE.CircleGeometry(.0098, 16), new THREE.MeshBasicMaterial({ color: '#fff3d8' }), .036, .002, -.3555); lens.rotation.y = Math.PI;
  g.position.y = LONG.y; 
  add(new THREE.BoxGeometry(.0016, .0055, .076), black, -.0172, .009, -.058); const handle = new THREE.Group(), shaft = new THREE.CylinderGeometry(.003, .003, .016, 14).rotateZ(Math.PI / 2), grip = new THREE.CylinderGeometry(.005, .0044, .02, 18).rotateZ(Math.PI / 2); // the charging handle and the slot it runs in
  for (const [geo, m, x] of [[shaft, steel, -.023], [grip, new THREE.MeshStandardMaterial({ color: '#c4c7ca', roughness: .42, metalness: .35 }), -.038]]) { const q = new THREE.Mesh(geo, m); q.position.set(x, .009, -.088); handle.add(q); } g.add(handle); return { g, lens, stock, mag, old, handle };
}

// A pump shotgun, held the same way as the rifle, so the hands, the muzzle and the torch are in the same places. `pump` is worked by hand after each shot.
const SHOT = { shells: 6, pellets: 8, power: .55, spread: .075, wait: .8, most: 12, /* spare shells you can carry */ travel: .09,
  rack: { grab: .15, back: .23, hold: .3, home: .375, end: .62 }, /* seconds after the shot: the hand yanks the pump back, then slams it home */ load: { in: .36, each: .46, seat: .25, out: .3 }, /* the reload: bring the gun over, then this long for each shell, then back on aim */ theirs: { pellets: 6, power: .3, spread: .06, mag: 5 } };
function buildShot(cut, steel, poly) {
  const g = new THREE.Group(), pump = new THREE.Group(), black = new THREE.MeshBasicMaterial({ color: 0 }), wood = new THREE.MeshStandardMaterial({ color: '#4a2c1a', roughness: .6 }), add = (geo, m, x = 0, y = 0, z = 0, to = g) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); to.add(q); return q; }, rod = (r, l, m, x, y, z, to = g) => { const c = new THREE.CylinderGeometry(r, r, l, 22); c.rotateX(Math.PI / 2); return add(c, m, x, y, z, to); };
  add(cut([[-.1, -.024], [.12, -.024], [.12, .036], [.108, .044], [-.085, .044], [-.105, .026]], .036, .004), steel); add(new THREE.BoxGeometry(.0014, .017, .066), black, .0176, .018, -.045); // receiver and ejection port
  rod(.0112, .47, steel, 0, .03, -.345); rod(.0088, .002, black, 0, .03, -.581); rod(.0118, .36, steel, 0, .001, -.3); rod(.0132, .022, steel, 0, .001, -.485); add(cut([[.44, -.006], [.462, -.006], [.462, .036], [.44, .036]], .014, .002), steel); // barrel, tube, and the clamp that joins them
  rod(.0225, .12, wood, 0, .001, -.255, pump); for (let i = 0; i < 6; i++) rod(.0236, .006, wood, 0, .001, -.211 - i * .0175, pump); for (const x of [-.0135, .0135]) add(new THREE.BoxGeometry(.003, .006, .15), steel, x, .001, -.15, pump); g.add(pump); // the grip you pull, and the two bars that join it to the bolt
  const port = new THREE.Group(), bolt = new THREE.Group(); add(new THREE.BoxGeometry(.021, .0016, .078), black, 0, -.0242, -.068, port); add(new THREE.BoxGeometry(.0165, .0014, .066), new THREE.MeshStandardMaterial({ color: '#b4b7ba', roughness: .35, metalness: .5 }), 0, -.0252, -.066, port).rotation.x = .05; g.add(port); add(new THREE.BoxGeometry(.0012, .0145, .062), new THREE.MeshStandardMaterial({ color: '#9a9da0', roughness: .3, metalness: .85 }), .0181, .018, -.045, bolt); g.add(bolt); // the loading gate underneath, and the bolt you see through the ejection port
  const shell = new THREE.Group(), red = new THREE.MeshStandardMaterial({ color: '#b3231c', roughness: .45 }), brass = new THREE.MeshStandardMaterial({ color: '#c89a4a', metalness: .8, roughness: .3 }); rod(.0098, .046, red, 0, 0, -.007, shell); rod(.0103, .015, brass, 0, 0, .0225, shell); shell.visible = false; // the shell in your fingers
  add(cut([[-.05, -.035], [-.014, -.035], [-.03, -.09], [-.048, -.142], [-.088, -.138], [-.07, -.08]], .028, .007), wood); const guard = new THREE.TorusGeometry(.019, .0028, 8, 18, Math.PI); guard.rotateY(Math.PI / 2); add(guard, steel, 0, -.03, .002).rotation.x = Math.PI; add(new THREE.BoxGeometry(.006, .018, .0035), steel, 0, -.037, .004);
  const stock = [add(cut([[-.1, .03], [-.1, -.02], [-.2, -.045], [-.335, -.1], [-.335, .024], [-.2, .028]], .036, .008), wood)];
  add(cut([[.535, .038], [.572, .038], [.566, .0645], [.559, .0645]], .0036, .0006), steel); add(new THREE.SphereGeometry(.0019, 10, 8), new THREE.MeshBasicMaterial({ color: '#ff9a3c' }), 0, .0655, -.5625); // front sight, with a bead the pistol's sights would sit on
  const ring = new THREE.TorusGeometry(.0098, .0019, 10, 28); add(ring, steel, 0, .0655, .045); add(cut([[-.054, .042], [-.036, .042], [-.041, .056], [-.049, .056]], .015, .002), steel);
  rod(.0125, .06, poly, .034, .002, -.41); add(new THREE.BoxGeometry(.022, .012, .03), poly, .018, .002, -.405); const lens = add(new THREE.CircleGeometry(.0098, 16), new THREE.MeshBasicMaterial({ color: '#fff3d8' }), .034, .002, -.4405); lens.rotation.y = Math.PI;
  g.position.y = LONG.y; return { g, lens, stock, pump, bolt, shell };
}

// The left hand has real joints, so it can let go, fetch a magazine, push it home and work the slide.
// At rest it lies palm down: fingers along -z, thumb toward +x, wrist at the origin.
const FINGERS = [[[.028, 0, -.088], [.042, .026, .021], .0094], [[.0092, .002, -.092], [.046, .029, .021], .0096], [[-.0098, .001, -.088], [.042, .027, .02], .0093], [[-.028, -.003, -.08], [.033, .021, .018], .0084]];
class Hand {
  constructor(tone, mat) {
    const P = [], names = ['palm', 'arm'], at = { palm: [0, 0, 0], arm: [0, 0, 0] }, add = (a, b, ra, rb, bone, m = 'glove', k = .006) => P.push({ ...limb(a, b, ra, rb, bone, m), k }), joint = (n, p) => { names.push(n); at[n] = p; };
    add([0, 0, .035], [0, 0, 0], .024, .023, 'arm'); add([0, -.002, .3], [0, -.002, .03], .05, .034, 'arm', 'sleeve');
    FINGERS.forEach(([k, len, r], i) => { add([k[0] * .55, k[1] - .002, -.012], [k[0], k[1] - .001, k[2] + .004], .0165, .0125, 'palm', 'glove', .012); let z = k[2]; len.forEach((l, j) => { joint('f' + i + j, [k[0], k[1], z]); add([k[0], k[1], z], [k[0], k[1], z - l], r * (1 - j * .06), r * (1 - (j + 1) * .06), 'f' + i + j, 'glove', .004); z -= l; }); });
    const T = [[.018, -.006, -.02], [.043, -.012, -.05], [.055, -.014, -.078], [.061, -.015, -.103]]; for (let j = 0; j < 3; j++) { joint('t' + j, T[j]); add(T[j], T[j + 1], .0145 - j * .002, .0118 - j * .0012, 't' + j, 'glove', .008); }
    const geo = mould(P, .0036, .006, tone, names, .0032), B = this.b = {}; names.forEach(n => { const b = B[n] = new THREE.Bone(), up = n[0] === 'f' && +n[2] ? 'f' + n[1] + (n[2] - 1) : n[0] === 't' && +n[1] ? 't' + (n[1] - 1) : n === 'palm' ? null : 'palm'; b.position.set(...at[n]); if (up) { b.position.sub(v3(...at[up])); B[up].add(b); } });
    const m = this.mesh = new THREE.SkinnedMesh(geo, mat); m.add(B.palm); m.updateMatrixWorld(true); m.bind(new THREE.Skeleton(names.map(n => B[n]))); m.frustumCulled = false; this.root = m;
  }
  pose(p) { // p: where the wrist is, how the palm turns, how far each joint bends, and which way the forearm runs
    const B = this.b, q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...p.r, 'YXZ')); B.palm.position.set(...p.p); B.palm.quaternion.copy(q);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) B['f' + i + j].rotation.set(-p.f[j] - (p.g ? p.g[j] * i : 0), j ? 0 : (1.4 - i) * -.05 * (p.s ?? 0), 0);
    for (let j = 0; j < 3; j++) B['t' + j].rotation.set(...p.t.slice(j * 3, j * 3 + 3)); B.arm.quaternion.copy(q.invert()).multiply(new THREE.Quaternion().setFromUnitVectors(v3(0, 0, 1), v3(...p.a).normalize()));
  }
}
// Hand shapes, in gun space. r is (x, y, z) in YXZ order: z = 90 degrees turns the palm to face right, thumb up.
const HANDS = {
  grip: { p: [-.036, -.087, .066], r: [-.1, -.06, 1.5], f: [.5, 1.35, .75], g: [.03, 0, 0], t: [0, 0, 0, 0, .1, 0, 0, .1, 0], a: [-.3, -.33, .8] },
  hold: { p: [-.036, -.158, .078], r: [.45, -.1, 1.45], f: [.7, 1.3, .7], g: [.04, .02, 0], t: [0, .1, 0, -.2, .1, 0, -.2, 0, 0], a: [-.35, -.6, .7] },
  slap: { p: [-.012, -.166, .09], r: [.12, -.1, 2.95], f: [.25, .35, .25], g: [.03, .03, 0], t: [0, -.3, 0, 0, 0, 0, 0, 0, 0], a: [-.35, -.65, .65], s: 1 },
  belt: { p: [-.17, -.46, .12], r: [.45, -.1, 1.45], f: [.7, 1.3, .7], g: [.04, .02, 0], t: [0, .1, 0, -.2, .1, 0, -.2, 0, 0], a: [-.35, -.6, .7] },
  fore: { p: [-.052, -.088, -.165], r: [.12, -.62, 2.55], f: [.62, .95, .6], g: [.02, 0, 0], t: [0, 0, 0, -.1, .15, 0, -.1, .1, 0], a: [-.35, -.42, .75] },
  open: { p: [-.075, -.12, .07], r: [.1, -.1, 1.5], f: [.25, .5, .3], g: [.03, .02, 0], t: [0, -.35, 0, 0, 0, 0, 0, 0, 0], a: [-.35, -.5, .8], s: 1 },
  thumb: { p: [-.036, -.083, .064], r: [-.06, -.06, 1.5], f: [.42, 1.2, .7], g: [.03, 0, 0], t: [.12, .1, .1, .2, .1, 0, .25, 0, 0], a: [-.3, -.33, .8] }
};
const MAG_AXIS = [0, -.984, .179], shift = (h, x, y, z) => ({ ...h, p: [h.p[0] + x, h.p[1] + y, h.p[2] + z] }), along = (h, k, x = 0) => shift(h, x, MAG_AXIS[1] * k, MAG_AXIS[2] * k);
// A smooth curve through keys [time, value, hit]. It keeps moving through each key instead of stopping there; `hit` marks an impact: arrive fast, stop dead.
function curve(t, K) {
  const n = K.length - 1; if (t <= K[0][0]) return K[0][1]; if (t >= K[n][0]) return K[n][1]; let i = 1; while (t > K[i][0]) i++; const [t0, a] = K[i - 1], [t1, b, hit] = K[i], h = t1 - t0, u = (t - t0) / h, sec = (b - a) / h;
  const slope = j => j <= 0 || j >= n || K[j][2] ? 0 : (K[j + 1][1] - K[j - 1][1]) / (K[j + 1][0] - K[j - 1][0]), lim = m => Math.sign(m) === Math.sign(sec) ? Math.sign(m) * Math.min(Math.abs(m), 3 * Math.abs(sec)) : m * .35, m0 = lim(slope(i - 1)), m1 = hit ? sec * 1.8 : lim(slope(i)), u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * a + (u3 - 2 * u2 + u) * h * m0 + (3 * u2 - 2 * u3) * b + (u3 - u2) * h * m1;
}
const SEAT = .84, SLAM = 1.17, RELOAD = { // seconds. The empty magazine drops, a fresh one is pushed home, and if the gun ran dry the thumb lets the slide go
  time: { full: 1.38, empty: 1.55 }, cues: { full: [[.14, 'magout'], [SEAT - .12, 'magin']], empty: [[.14, 'magout'], [.6, 'magfall'], [SEAT - .12, 'magin'], [SLAM - .04, 'slide']] } /* these start early by the `lead` in js/guns.js, so that the click falls on the movement */,
  hand: { start: [[0, HANDS.grip], [.11, HANDS.open], [.3, HANDS.belt], [.38, shift(HANDS.belt, .02, .015, 0)], [.6, along(HANDS.hold, .1, -.018)], [.72, along(HANDS.hold, .052)], [.785, along(HANDS.slap, .064)], [SEAT, HANDS.slap, 1], [.89, along(HANDS.slap, .004)]], full: [[1.0, shift(HANDS.open, .012, 0, 0)], [1.16, HANDS.grip]], empty: [[.99, shift(HANDS.open, .012, 0, 0)], [1.11, HANDS.thumb], [SLAM, shift(HANDS.thumb, 0, -.003, 0), 1], [1.31, HANDS.grip]] },
  // The gun itself: a small dip first, up into view, a flick to shed the magazine, down to meet the new one, knocked up by it, then back on aim and slightly past.
  up: { start: [[0, 0], [.05, -.1], [.21, 1.07], [.36, .96], [.56, 1.02], [.76, .9], [SEAT, .88, 1], [.9, 1.16], [1.0, 1.02]], full: [[1.1, .8], [1.27, -.07], [1.38, 0]], empty: [[1.1, .86], [SLAM, .74], [1.24, .62], [1.44, -.07], [1.55, 0]] },
  roll: { start: [[0, 0], [.07, .06], [.15, .5], [.25, 1.12], [.42, .94], [.62, 1.03], [.8, .97], [.89, 1.06], [1.02, .95]], full: [[1.14, .68], [1.3, -.05], [1.38, 0]], empty: [[1.12, .62], [1.2, .52], [1.46, -.05], [1.55, 0]] },
  tip: { start: [[0, 0], [.06, -.12], [.2, .95], [.34, 1.06], [.6, .96], [.78, 1.04], [SEAT, .98, 1], [.9, 1.2], [1.02, 1]], full: [[1.12, .74], [1.28, -.09], [1.38, 0]], empty: [[1.1, .82], [SLAM, .72], [1.21, .5], [1.45, -.09], [1.55, 0]] },
  knock: { start: [[0, 0], [.13, 0], [.17, -.35], [.26, 0], [SEAT - .01, 0], [SEAT + .035, 1], [.97, -.12], [1.04, 0]], full: [], empty: [[SLAM, 0], [SLAM + .03, -.8], [1.29, .1], [1.36, 0]] }
};
for (const k of ['hand', 'up', 'roll', 'tip', 'knock']) for (const m of ['full', 'empty']) RELOAD[k][m] = [...RELOAD[k].start, ...RELOAD[k][m]];
const handKeys = K => { const o = {}; for (const k of ['p', 'r', 'f', 'g', 't', 'a']) o[k] = HANDS.grip[k].map((_, i) => K.map(([t, h, hit]) => [t, h[k][i], hit])); o.s = [K.map(([t, h, hit]) => [t, h.s || 0, hit])]; return o; }, HAND_KEYS = { full: handKeys(RELOAD.hand.full), empty: handKeys(RELOAD.hand.empty) };
const handAt = (q, mode) => { const o = {}, H = HAND_KEYS[mode]; for (const k in H) o[k] = H[k].map(K => curve(q, K)); o.s = o.s[0]; return o; };
const gunAt = (q, mode) => q ? { up: curve(q, RELOAD.up[mode]), roll: curve(q, RELOAD.roll[mode]), tip: curve(q, RELOAD.tip[mode]), knock: curve(q, RELOAD.knock[mode]) } : { up: 0, roll: 0, tip: 0, knock: 0 };
function poseReload(gun, q, mode, down) { // q: seconds since the reload began (0 when not reloading); down: which way is down, in gun space
  const H = gun.left, mag = gun.mag, old = gun.old; if (!q) { if (gun.idle) return; gun.idle = true; H.pose(HANDS.grip); mag.position.set(0, 0, 0); mag.visible = true; old.visible = false; return; }
  gun.idle = false; const h = handAt(q, mode), f = q - .14; H.pose(h); old.visible = f > 0 && f < .5; mag.visible = q <= .14 || q > .33;
  if (old.visible) { const s = Math.min(.1, 1.1 * f + 4.9 * f * f), g = Math.max(0, f - .07); old.position.set(...MAG_AXIS).multiplyScalar(s).addScaledVector(down, 1.7 * g + 4.9 * g * g); old.position.x -= g * .25; old.rotation.set(g * 2.6, 0, g * 2.2); }
  if (q <= .14 || q >= SEAT) mag.position.set(0, 0, 0); else if (q < .72) mag.position.set(...h.p.map((v, j) => v - HANDS.hold.p[j])); else { const k = q < .785 ? .052 : Math.max(0, Math.min(.052, h.p.reduce((s, v, j) => s + (v - HANDS.slap.p[j]) * MAG_AXIS[j], 0))); mag.position.set(...MAG_AXIS).multiplyScalar(k); }
}
// The rifle's own reload. The left hand comes off the hand guard, strips the magazine, fetches a full one and pushes it home. After the last round it also pulls the charging handle, on the left side, and lets it fly forward.
const RIFLE = { axis: [0, -.985, -.17], seat: 1.12, on: { p: [-.04, -.205, .012], r: [.3, -.12, 1.5], f: [.62, 1.2, .7], g: [.04, .02, 0], t: [0, .1, 0, -.15, .1, 0, -.2, 0, 0], a: [-.4, -.6, .7] },
  grab: 1.46, let_go: 1.66, travel: .06, pull: { p: [-.133, -.134, -.1015], r: [.8, -1.3, 1.5], f: [.3, .85, .55], g: [.04, .02, 0], t: [0, .1, 0, -.2, .15, 0, -.25, .05, 0], a: [-.42, -.72, .55] } };
{
  const { on, axis, seat, grab, let_go, travel, pull } = RIFLE, back = shift(pull, 0, 0, travel), down = (k, x = 0) => shift(on, x, axis[1] * k, axis[2] * k), belt = { ...on, p: [-.19, -.5, .1] }, ends = { longfull: 1.72, longempty: 2.3 };
  const start = { hand: [[0, HANDS.fore], [.2, shift(on, -.035, 0, 0)], [.27, on], [.42, down(.1)], [.58, belt], [.68, shift(belt, .02, .015, 0)], [.92, down(.11, -.012)], [1.02, down(.045)], [seat, on, 1], [1.2, down(.004)]], up: [[0, 0], [.06, -.08], [.26, .8], [.5, .74], [.95, .82], [seat - .02, .74], [seat + .06, .92], [1.25, .82]], roll: [[0, 0], [.08, .04], [.28, .82], [.5, .72], [.95, .8], [seat, .74], [1.25, .76]], tip: [[0, 0], [.07, -.08], [.27, .62], [.55, .7], [.95, .64], [seat, .6, 1], [seat + .06, .78], [1.25, .66]], knock: [[0, 0], [.27, 0], [.32, -.4], [.42, 0], [seat - .01, 0], [seat + .035, 1], [1.24, -.1], [1.3, 0]] };
  const rest = { longfull: { hand: [[1.36, shift(on, -.05, .02, -.03)], [1.6, HANDS.fore]], up: [[1.4, .6], [1.62, -.05], [1.72, 0]], roll: [[1.4, .55], [1.62, -.04], [1.72, 0]], tip: [[1.4, .5], [1.62, -.06], [1.72, 0]], knock: [] }, longempty: { hand: [[1.32, shift(pull, -.035, -.035, -.025)], [grab, pull, 1], [let_go, back, 1], [1.74, shift(back, -.035, -.03, -.02)], [2.14, HANDS.fore]], up: [[grab, .8], [let_go, .74], [1.9, .5], [2.18, -.05], [2.3, 0]], roll: [[grab, .8], [let_go, .84], [1.9, .5], [2.18, -.04], [2.3, 0]], tip: [[grab, .62], [let_go, .7], [1.9, .42], [2.18, -.06], [2.3, 0]], knock: [[grab, 0], [let_go, .3], [let_go + .05, -.7], [1.82, .1], [1.92, 0]] } };
  for (const m in ends) { for (const k in start) RELOAD[k][m] = [...start[k], ...rest[m][k]]; RELOAD.time[m] = ends[m]; HAND_KEYS[m] = handKeys(RELOAD.hand[m]); }
  RELOAD.cues.longfull = [[.27, 'riflemagout'], [seat - .13, 'riflemagin']]; RELOAD.cues.longempty = [[.27, 'riflemagout'], [.8, 'magfall'], [seat - .13, 'riflemagin'], [grab, 'riflepull'], [let_go, 'riflebolt']];
}
const reloadKind = p => (p.hands === 'long' ? 'long' : '') + (p.empty ? 'empty' : 'full'), seatOf = p => p.hands === 'long' ? RIFLE.seat : SEAT; // which reload this is, and when the fresh magazine is home
function poseRifle(gun, q, mode, down) { // the same as poseReload, for a rifle you took
  const { mag, old, handle } = gun.long, A = RIFLE.axis; if (!q) { if (gun.idle) return; gun.idle = true; handle.position.z = 0; gun.left.pose(HANDS.fore); mag.position.set(0, 0, 0); mag.visible = true; old.visible = false; return; }
  gun.idle = false; const h = handAt(q, mode), f = q - .42, held = h.p.map((v, j) => v - RIFLE.on.p[j]); gun.left.pose(h); old.visible = f > 0 && f < .5; mag.visible = f <= 0 || q > .6;
  if (old.visible) { old.position.set(...A).multiplyScalar(.1 + .5 * f).addScaledVector(down, 4.9 * f * f); old.position.x -= f * .3; old.rotation.set(-f * 2.2, 0, f * 2); }
  if (q <= .27 || q >= RIFLE.seat) mag.position.set(0, 0, 0); else mag.position.set(...held);
  handle.position.z = mode !== 'longempty' || q < RIFLE.grab ? 0 : q < RIFLE.let_go ? h.p[2] - RIFLE.pull.p[2] : RIFLE.travel * Math.max(0, 1 - (q - RIFLE.let_go) / .045); // it moves with the hand, then springs forward
}
// The shotgun. rackAt: how the whole gun jerks while the pump is worked. shotAt: how it is held while shells go in, rolled over so the loading gate faces you.
SHOT.fore = shift(HANDS.fore, 0, 0, -.05);
const rackAt = (() => {
  const { grab: g, back: b, hold: h, home: f, end: e } = SHOT.rack, K = {
    z: [[0, 0], [g, -.012], [b, .075, 1], [h, .066], [f, -.05, 1], [f + .09, .012], [e, 0]], y: [[0, 0], [g, 0], [b, -.03, 1], [h, -.024], [f, .014, 1], [f + .1, -.004], [e, 0]], x: [[0, 0], [g, 0], [b, -.022, 1], [h, -.02], [f, .006, 1], [e, 0]],
    tip: [[0, 0], [g, -.03], [b, .3, 1], [h, .25], [f, -.13, 1], [f + .1, .03], [e, 0]], yaw: [[0, 0], [g, 0], [b, .13, 1], [h, .12], [f, -.03, 1], [e, 0]], roll: [[0, 0], [g, -.04], [b, .42, 1], [h, .46], [f, -.1, 1], [f + .1, .03], [e, 0]] };
  return t => { const o = {}; for (const k in K) o[k] = curve(t, K[k]); return o; };
})(), pumpAt = t => { const { grab, back, hold, home } = SHOT.rack; return t <= grab || t >= home ? 0 : t < back ? ((t - grab) / (back - grab)) ** 1.6 : t < hold ? 1 : 1 - ((t - hold) / (home - hold)) ** 1.6; }; // 0 forward, 1 against the back stop
const LOADING = (() => {
  const { in: I, each: E, seat: S, out: O } = SHOT.load, push = { p: [-.002, -.174, .056], r: [.5, .12, 2.9], f: [.3, .62, .4], g: [.02, .02, 0], t: [.2, .15, .2, -.1, .3, 0, -.15, .2, 0], a: [.04, -.55, .85] }, near = shift(push, 0, -.036, .036), belt = { ...push, p: [.06, -.44, .14], r: [.6, .12, 2.85] }, away = shift(push, .02, -.05, .05);
  const hand = { in: [[0, SHOT.fore], [.12, shift(SHOT.fore, -.02, -.06, .04)], [I, belt]], loop: [[0, belt], [S - .1, near], [S, push, 1], [S + .05, shift(push, 0, .004, -.012)], [S + .11, away], [E, belt]], out: [[0, away], [.12, shift(SHOT.fore, 0, -.07, .05)], [O, SHOT.fore, 1]] }, keys = {}; for (const k in hand) keys[k] = handKeys(hand[k]);
  const held = { up: .8, roll: 2.2, tip: .5, knock: 0, yaw: .66, x: .07, z: -.06 }, move = { in: {}, out: {} }; for (const k in held) { move.in[k] = [[0, 0], [.06, -.06 * held[k]], [I - .08, held[k] * 1.06], [I, held[k]]]; move.out[k] = [[0, held[k]], [O - .06, -.05 * held[k]], [O, 0]]; }
  return { push, keys, held, move, jolt: [[0, 0], [S - .02, 0], [S + .02, 1], [S + .1, -.15], [E, 0]] };
})();
function shotAt(L) { const { held, move, jolt } = LOADING; if (L.at === 'loop') { const j = curve(L.t, jolt); return { ...held, up: held.up + j * .1, tip: held.tip + j * .06, knock: j * .8 }; } const o = {}; for (const k in held) o[k] = curve(L.t, move[L.at][k]); return o; }
function poseShot(gun, p) {
  const { pump, bolt, shell } = gun.shot, k = p.rack ? pumpAt(p.rack) : 0, L = p.load; pump.position.z = k * SHOT.travel; bolt.position.z = k * .055; shell.visible = false; if (p.hands !== 'long' || p.kind !== 'shot' || p.toss) return;
  if (!L) { gun.left.pose(k ? shift(gun.fore, 0, 0, k * SHOT.travel) : gun.fore); return; }
  const H = LOADING.keys[L.at], h = {}; for (const q in H) h[q] = H[q].map(K => curve(L.t, K)); h.s = h.s[0]; gun.left.pose(h); const S = SHOT.load.seat; if (L.at === 'out' || L.at === 'in' && L.t < SHOT.load.in - .1 || L.at === 'loop' && L.t > S) return;
  const w = L.at === 'loop' ? Math.max(0, Math.min(1, (L.t - S + .1) / .1)) : 0; shell.visible = true; shell.position.set(0, -.069, -.075).add(v3(...h.p.map((v, i) => v - LOADING.push.p[i]))); shell.position.y += .02 * w * w; shell.rotation.x = .28 * (1 - w); // it goes in nose first, up through the gate
}
function flashTex() { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.translate(64, 64); for (let i = 0; i < 26; i++) { const a = Math.random() * 6.28, l = 20 + Math.random() * 42; x.fillStyle = `rgba(255,${150 + Math.random() * 80 | 0},90,.16)`; x.beginPath(); x.moveTo(Math.cos(a + .25) * 7, Math.sin(a + .25) * 7); x.lineTo(Math.cos(a) * l, Math.sin(a) * l); x.lineTo(Math.cos(a - .25) * 7, Math.sin(a - .25) * 7); x.fill(); } const g = x.createRadialGradient(0, 0, 0, 0, 0, 46); g.addColorStop(0, '#fff6dcff'); g.addColorStop(.25, '#ffc873aa'); g.addColorStop(1, '#ff8a3000'); x.fillStyle = g; x.fillRect(-64, -64, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }

function buildCarbine() { // the gunman's weapon: grip at the origin, barrel along -z
  const steel = new THREE.MeshStandardMaterial({ color: '#25272a', roughness: .45, metalness: .6 }), poly = new THREE.MeshStandardMaterial({ color: '#1a1b1c', roughness: .75 }), wood = new THREE.MeshStandardMaterial({ color: '#4a2c1a', roughness: .65 }), all = new THREE.Group(), rifle = new THREE.Group(), pump = new THREE.Group(); let g = rifle; const box = (m, x, y, z, w, h, d, rx = 0, r = .005) => { const q = new THREE.Mesh(softBox(w, h, d, r), m); q.position.set(x, y, z); q.rotation.x = rx; q.castShadow = true; g.add(q); };
  box(steel, 0, .055, -.06, .038, .055, .24); box(poly, 0, -.02, .012, .03, .1, .042, -.3); box(poly, 0, .055, -.27, .042, .048, .2, 0, .012); box(steel, 0, .088, -.14, .02, .012, .34); box(poly, 0, -.035, -.1, .024, .15, .055, .22); box(steel, 0, .06, .12, .02, .02, .14); box(poly, 0, .035, .22, .034, .11, .09, 0, .012); box(poly, 0, .115, -.05, .032, .034, .06, 0, .008); box(poly, .032, .05, -.32, .026, .026, .08, 0, .012);
  const b = new THREE.Mesh(new THREE.CylinderGeometry(.009, .009, .17, 12), steel); b.rotation.x = Math.PI / 2; b.position.set(0, .06, -.44); g.add(b); const m = new THREE.Mesh(new THREE.CylinderGeometry(.013, .013, .05, 12), steel); m.rotation.x = Math.PI / 2; m.position.set(0, .06, -.54); g.add(m);
  g = pump; const pipe = (r, l, y, z) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, l, 12), steel); c.rotation.x = Math.PI / 2; c.position.set(0, y, z); c.castShadow = true; g.add(c); }; // the same man may carry a pump shotgun instead
  box(steel, 0, .055, -.06, .036, .062, .22); box(wood, 0, -.02, .012, .03, .1, .042, -.3); box(wood, 0, .045, -.28, .046, .046, .15, 0, .014); pipe(.0125, .42, .072, -.36); pipe(.0125, .34, .044, -.32); box(wood, 0, .03, .15, .034, .07, .2, .16, .012); box(poly, .032, .05, -.32, .026, .026, .08, 0, .012);
  pump.visible = false; g = all; g.add(rifle, pump);
  const f = new THREE.Mesh(new THREE.PlaneGeometry(.42, .42), new THREE.MeshBasicMaterial({ map: flashTex(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); f.position.set(0, .06, -.6); f.visible = false; g.add(f); const lens = new THREE.Mesh(new THREE.CircleGeometry(.0125, 14), new THREE.MeshBasicMaterial({ color: '#fff' })); lens.position.set(.032, .05, -.361); lens.rotation.y = Math.PI; lens.material.color.setRGB(9, 9, 8); g.add(lens); return { g, flash: f, lens, as(shot) { rifle.visible = !shot; pump.visible = !!shot; } };
}
