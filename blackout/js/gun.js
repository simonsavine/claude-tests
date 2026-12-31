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

  // Both hands are the same model (js/hands.js). The right one never leaves the grip.
  const skin = skinMaterial(), cloth = sleeveMaterial(), left = new Hand(skin, cloth), firing = new Hand(skin, cloth, true), right = firing.root; firing.pose(FIRING); g.add(right, left.root); const old = mag.clone(); old.visible = false; g.add(old); // old: the empty magazine, falling
  const flash = new THREE.Group(), ft = flashTex(); for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(.2, .2), new THREE.MeshBasicMaterial({ map: ft, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); if (i) { m.rotation.y = Math.PI / 2; m.rotation.x = i * 1.57; m.position.z = -.06; m.scale.set(1, .5, 1); } flash.add(m); } flash.position.set(0, .001, -.19); flash.visible = false; g.add(flash);
  const body = new THREE.Group(); body.add(...g.children.filter(o => o !== right && o !== left.root && o !== flash)); g.add(body); const long = buildLong(); long.g.visible = false; g.add(long.g); const shot = buildShot(); shot.g.visible = false; g.add(shot.g, shot.shell);
  g.traverse(o => o.layers.set(1)); return { g, body, slide, mag, old, left, right, firing, lens, flash, long, shot, kind: 'rifle' };
}

// A rifle taken from one of them, as you see it when you hold it. Same space as the pistol: the dot of its sight sits where the pistol's sights do.
const LONG = { y: -.045, hand: [0, -.05, .033], flash: [0, -.045, -.62], lamp: [.036, -.043, -.58] };
function buildLong() {
  const [body, stock, mag, rounds, handle] = ['body', 'stock', 'mag', 'rounds', 'handle'].map(n => gunPart(CARBINE, n)), g = new THREE.Group(), add = (geo, m, x, y, z) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); g.add(q); return q; };
  mag.add(rounds); const old = mag.clone(); old.visible = false; g.add(body, stock, mag, old, handle); // the magazine in the gun, and the one that drops
  const sy = .0655, sz = .045; add(new THREE.CircleGeometry(.0205, 28), new THREE.MeshBasicMaterial({ color: '#4a6a78', transparent: true, opacity: .07, depthWrite: false }), 0, sy, sz - .02); // the sight's glass and its lit dot
  const dot = add(new THREE.CircleGeometry(.0012, 16), new THREE.MeshBasicMaterial({ color: '#ff2a1c', transparent: true, depthWrite: false }), 0, sy, sz - .019); dot.material.color.multiplyScalar(3); dot.renderOrder = 5;
  const lens = add(new THREE.CircleGeometry(.0101, 20), new THREE.MeshBasicMaterial({ color: '#fff3d8' }), .036, .002, -.3553); lens.rotation.y = Math.PI; g.position.y = LONG.y; return { g, lens, stock: [stock], mag, old, handle };
}

// A pump shotgun, held the same way as the rifle, so the hands, the muzzle and the torch are in the same places. `pump` is worked by hand after each shot.
const SHOT = { shells: 6, pellets: 8, power: .55, spread: .075, wait: .8, most: 12, /* spare shells you can carry */ travel: .09,
  rack: { grab: .15, back: .23, hold: .3, home: .375, end: .62 }, /* seconds after the shot: the hand yanks the pump back, then slams it home */ load: { in: .36, each: .46, seat: .25, out: .3 }, /* the reload: bring the gun over, then this long for each shell, then back on aim */ theirs: { pellets: 6, power: .3, spread: .06, mag: 5 } };
// The rifle and the shotgun: their shapes and their paint come from js/rifle-shape.js and js/shotgun-shape.js, made in Blender by tools/guns. One sheet covers every part of a gun.
const gunLooks = new Map();
function gunPart(from, name) { // one part of it, in the gun's own space
  const { lo, hi, parts } = from; let own = gunLooks.get(from); if (!own) {
    const pic = (d, colour) => { const t = new THREE.Texture(), i = new Image(); i.onload = () => { t.image = i; t.needsUpdate = true; }; i.src = 'data:image/webp;base64,' + d; if (colour) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }, map = pic(from.colour, true), p = pic(from.packed);
    gunLooks.set(from, own = { shapes: {}, look: new THREE.MeshStandardMaterial({ map, normalMap: pic(from.normal), aoMap: p, roughnessMap: p, metalnessMap: p, roughness: 1, metalness: 1 }) });
  }
  own.shapes[name] ||= (() => { const [n, c, text] = parts[name], b = Uint8Array.from(atob(text), q => q.charCodeAt(0)).buffer, g = new THREE.BufferGeometry(), q = new Uint16Array(b, 0, n * 3), pos = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) pos[i] = lo[i % 3] + q[i] / 65535 * (hi[i % 3] - lo[i % 3]); for (const [k, a, s] of [['position', pos, 3], ['uv', new Uint16Array(b, n * 6, n * 2), 2], ['normal', new Int16Array(b, n * 10, n * 3), 3]]) g.setAttribute(k, new THREE.BufferAttribute(a, s, k !== 'position')); g.setIndex(new THREE.BufferAttribute(new Uint16Array(b, n * 16, c), 1)); return g; })();
  const m = new THREE.Mesh(own.shapes[name], own.look); m.name = name; return m;
}
const LIFT_AT = [0, 0, .04]; // what the plate under the gun turns about when a shell pushes it up
function buildShot() {
  const [body, stock, pump, bolt, gate, shell] = ['body', 'stock', 'pump', 'bolt', 'gate', 'shell'].map(n => gunPart(SHOTGUN, n)), g = new THREE.Group(), lifter = new THREE.Group(); lifter.position.set(...LIFT_AT); gate.position.set(...LIFT_AT).negate(); lifter.add(gate); g.add(body, stock, pump, bolt, lifter); shell.visible = false;
  const bead = new THREE.Mesh(new THREE.SphereGeometry(.0019, 12, 10), new THREE.MeshBasicMaterial({ color: '#ff9a3c' })); bead.position.set(0, .0652, -.5588); const lens = new THREE.Mesh(new THREE.CircleGeometry(.0102, 20), new THREE.MeshBasicMaterial({ color: '#fff3d8' })); lens.position.set(.034, .002, -.4406); lens.rotation.y = Math.PI; g.add(bead, lens); // the bead sits where the pistol's sights would
  g.position.y = LONG.y; return { g, lens, stock: [stock], pump, bolt, shell, lifter };
}

// Hand shapes, in gun space. r is (x, y, z) in YXZ order: z = 90 degrees turns the palm to face right, thumb up.
const HANDS = {
  grip: { p: [-.051, -.071, .06], r: [-.42, -.088, 1.869], f: [1.39, .806, -.034], g: [-.079, -.01, -.008], t: [-.327, -.118, -.443, .16, -.116, .085, .133, -.102, .043], a: [-.408, -.144, .875], s: .357 }, // both thumbs forward along the frame, the fingers over those of the right hand. Fitted so that nothing passes through the gun or the other hand
  hold: { p: [-.047, -.184, .101], r: [.421, -.068, 1.495], f: [.593, 1.448, .766], g: [.029, .046, -.028], t: [-.25, -.441, -1.119, -.351, .317, -.125, .028, -.022, .008], a: [-.484, -.492, .893], s: .112, i: [.434, 1.113, .99, -.039] },
  slap: { p: [-.037, -.174, .077], r: [.057, -.541, 2.973], f: [.023, .302, .222], g: [.043, -.029, -.114], t: [.042, -.076, -.881, -.075, .062, -.035, -.191, .158, -.038], a: [-.351, -.571, .633], s: -.176, i: [.126, .339, .196, .05] },
  fore: { p: [-.071, -.087, -.162], r: [-.153, -.651, 2.745], f: [.2, .632, 1.207], g: [.2, .17, -.225], t: [.427, .017, -1.043, .051, -.039, .025, -.588, .48, -.017], a: [-.346, -.495, .709], s: .667, i: [.062, .429, .75, .117] },
  open: { p: [-.075, -.12, .07], r: [.1, -.1, 1.5], f: [.25, .5, .3], g: [.03, .02, 0], t: [0, -.35, 0, 0, 0, 0, 0, 0, 0], a: [-.35, -.5, .8], s: 1 },
  thumb: { p: [-.053, -.067, .06], r: [-.42, -.088, 1.869], f: [1.39, .806, -.034], g: [-.079, -.01, -.008], t: [-.207, -.118, -.443, .16, -.116, .085, .133, -.102, .043], a: [-.408, -.144, .875], s: .357 }
};
HANDS.belt = { ...HANDS.hold, p: [-.17, -.46, .12] }; // fetching the magazine, with the hand already shaped to it
const MAG_AXIS = [0, -.984, .179], PART = .056, /* how far out the fresh magazine is when the fingers let go of it and the palm takes over: any further in and they would be inside the grip */ opened = (h, x, y, z, k = .4) => ({ ...shift(h, x, y, z), f: h.f.map(v => v * k), i: [...(h.i || h.f).slice(0, 3).map(v => v * k), h.i ? h.i[3] : 0] }), /* the same hold with the fingers opened, on its way there or back, so that they go round things and not through them */ shift = (h, x, y, z) => ({ ...h, p: [h.p[0] + x, h.p[1] + y, h.p[2] + z] }), along = (h, k, x = 0) => shift(h, x, MAG_AXIS[1] * k, MAG_AXIS[2] * k);
// The right hand round the grip, first finger along the trigger. It is posed as a left hand and shown in a mirror, so x runs the other way.
const FIRING = { p: [.002, -.078, .108], r: [.23, .566, 1.247], f: [1.067, 1.122, 1.007], g: [-.013, -.157, -.123], t: [-.11, -.481, -1.489, -.02, .016, -.01, -.045, .036, -.011], a: [-.05, -.379, .882], i: [.821, .102, -.06, -.064] };
const FIRING_LONG = { p: [-.006, -.056, .122], r: [-.12, .23, 1.5], f: [.24, 1.45, 1.05], g: [.02, 0, 0], i: [.35, .8, .7, 0], t: [-.5, .3, 0, -.05, .25, 0, -.05, .25, 0], a: [-.27, -.56, .8] }; // on the rifle the thumb wraps round the grip
// A smooth curve through keys [time, value, hit]. It keeps moving through each key instead of stopping there; `hit` marks an impact: arrive fast, stop dead.
function curve(t, K) {
  const n = K.length - 1; if (t <= K[0][0]) return K[0][1]; if (t >= K[n][0]) return K[n][1]; let i = 1; while (t > K[i][0]) i++; const [t0, a] = K[i - 1], [t1, b, hit] = K[i], h = t1 - t0, u = (t - t0) / h, sec = (b - a) / h;
  const slope = j => j <= 0 || j >= n || K[j][2] ? 0 : (K[j + 1][1] - K[j - 1][1]) / (K[j + 1][0] - K[j - 1][0]), lim = m => Math.sign(m) === Math.sign(sec) ? Math.sign(m) * Math.min(Math.abs(m), 3 * Math.abs(sec)) : m * .35, m0 = lim(slope(i - 1)), m1 = hit ? sec * 1.8 : lim(slope(i)), u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * a + (u3 - 2 * u2 + u) * h * m0 + (3 * u2 - 2 * u3) * b + (u3 - u2) * h * m1;
}
const SEAT = .84, SLAM = 1.17, RELOAD = { // seconds. The empty magazine drops, a fresh one is pushed home, and if the gun ran dry the thumb lets the slide go
  time: { full: 1.38, empty: 1.55 }, cues: { full: [[.144, 'magout'], [.34, 'reach'], [SEAT, 'magin'], [1.16, 'grip']], empty: [[.144, 'magout'], [.34, 'reach'], [.61, 'magfall'], [SEAT, 'magin'], [SLAM + .01, 'slide'], [1.31, 'grip']] } /* the moment each sound should land; js/guns.js starts it early enough */,
  hand: { start: [[0, HANDS.grip], [.06, opened(HANDS.grip, -.035, -.012, 0)], [.13, HANDS.open], [.3, HANDS.belt], [.38, shift(HANDS.belt, .02, .015, 0)], [.56, along(HANDS.hold, .14, -.03)], [.64, along(HANDS.hold, .1)], [.72, along(HANDS.hold, PART)], [.745, { ...along(opened(HANDS.hold, -.016, 0, .012, .5), PART + .006), t: HANDS.slap.t }], [.785, along(HANDS.slap, PART + .008)], [SEAT, HANDS.slap, 1], [.9, along(HANDS.slap, .016, -.012)]], full: [[.98, HANDS.open], [1.07, opened(HANDS.grip, -.035, -.012, 0)], [1.16, HANDS.grip]], empty: [[.97, HANDS.open], [1.04, opened(HANDS.thumb, -.035, -.012, 0)], [1.11, HANDS.thumb], [SLAM, shift(HANDS.thumb, 0, -.003, 0), 1], [1.31, HANDS.grip]] },
  // The gun itself: a small dip first, up into view, a flick to shed the magazine, down to meet the new one, knocked up by it, then back on aim and slightly past.
  up: { start: [[0, 0], [.05, -.1], [.21, 1.07], [.36, .96], [.56, 1.02], [.76, .9], [SEAT, .88, 1], [.9, 1.16], [1.0, 1.02]], full: [[1.1, .8], [1.27, -.07], [1.38, 0]], empty: [[1.1, .86], [SLAM, .74], [1.24, .62], [1.44, -.07], [1.55, 0]] },
  roll: { start: [[0, 0], [.07, .06], [.15, .5], [.25, 1.12], [.42, .94], [.62, 1.03], [.8, .97], [.89, 1.06], [1.02, .95]], full: [[1.14, .68], [1.3, -.05], [1.38, 0]], empty: [[1.12, .62], [1.2, .52], [1.46, -.05], [1.55, 0]] },
  tip: { start: [[0, 0], [.06, -.12], [.2, .95], [.34, 1.06], [.6, .96], [.78, 1.04], [SEAT, .98, 1], [.9, 1.2], [1.02, 1]], full: [[1.12, .74], [1.28, -.09], [1.38, 0]], empty: [[1.1, .82], [SLAM, .72], [1.21, .5], [1.45, -.09], [1.55, 0]] },
  knock: { start: [[0, 0], [.13, 0], [.17, -.35], [.26, 0], [SEAT - .01, 0], [SEAT + .035, 1], [.97, -.12], [1.04, 0]], full: [], empty: [[SLAM, 0], [SLAM + .03, -.8], [1.29, .1], [1.36, 0]] }
};
for (const k of ['hand', 'up', 'roll', 'tip', 'knock']) for (const m of ['full', 'empty']) RELOAD[k][m] = [...RELOAD[k].start, ...RELOAD[k][m]];
const handKeys = K => { const o = {}; K = K.map(([t, h, hit]) => [t, { i: [...h.f, 0], ...h }, hit]); for (const k of ['p', 'r', 'f', 'g', 't', 'a', 'i']) o[k] = K[0][1][k].map((_, i) => K.map(([t, h, hit]) => [t, h[k][i], hit])); o.s = [K.map(([t, h, hit]) => [t, h.s || 0, hit])]; return o; }, HAND_KEYS = { full: handKeys(RELOAD.hand.full), empty: handKeys(RELOAD.hand.empty) };
const handAt = (q, mode) => { const o = {}, H = HAND_KEYS[mode]; for (const k in H) o[k] = H[k].map(K => curve(q, K)); o.s = o.s[0]; return o; };
const gunAt = (q, mode) => q ? { up: curve(q, RELOAD.up[mode]), roll: curve(q, RELOAD.roll[mode]), tip: curve(q, RELOAD.tip[mode]), knock: curve(q, RELOAD.knock[mode]) } : { up: 0, roll: 0, tip: 0, knock: 0 };
function poseReload(gun, q, mode, down) { // q: seconds since the reload began (0 when not reloading); down: which way is down, in gun space
  const H = gun.left, mag = gun.mag, old = gun.old; if (!q) { if (gun.idle) return; gun.idle = true; H.pose(HANDS.grip); mag.position.set(0, 0, 0); mag.visible = true; old.visible = false; return; }
  gun.idle = false; const h = handAt(q, mode), f = q - .14; H.pose(h); old.visible = f > 0 && f < .5; mag.visible = q <= .14 || q > .33;
  if (old.visible) { const s = Math.min(.1, 1.1 * f + 4.9 * f * f), g = Math.max(0, f - .07); old.position.set(...MAG_AXIS).multiplyScalar(s).addScaledVector(down, 1.7 * g + 4.9 * g * g); old.position.x -= g * .25; old.rotation.set(g * 2.6, 0, g * 2.2); }
  if (q <= .14 || q >= SEAT) mag.position.set(0, 0, 0); else if (q < .64) mag.position.set(...h.p.map((v, j) => v - HANDS.hold.p[j])); else if (q < .72) mag.position.set(...MAG_AXIS).multiplyScalar(h.p.reduce((s, v, j) => s + (v - HANDS.hold.p[j]) * MAG_AXIS[j], 0)); /* from the mouth of the grip it can only slide along it */ else { const k = q < .785 ? PART : Math.max(0, Math.min(PART, h.p.reduce((s, v, j) => s + (v - HANDS.slap.p[j]) * MAG_AXIS[j], 0))); mag.position.set(...MAG_AXIS).multiplyScalar(k); }
}
// The rifle's own reload. The left hand comes off the hand guard, strips the magazine, fetches a full one and pushes it home. After the last round it also pulls the charging handle, on the left side, and lets it fly forward.
const RIFLE = { axis: [0, -.985, -.17], seat: 1.12, on: { p: [-.047, -.256, .021], r: [.088, -.178, 2.091], f: [.128, 1.426, .242], g: [.001, .043, -.019], t: [.043, -.385, -1.038, -.147, .125, -.064, -.063, .051, -.016], a: [-.421, -.708, .693], s: -.443, i: [.391, 1.049, .74, .057] },
  grab: 1.46, let_go: 1.66, travel: .06, pull: { p: [-.14, -.117, -.074], r: [.484, -1.198, 2.306], f: [.484, 1.428, .876], g: [-.111, .152, -.099], t: [-.261, -.068, -1.156, -.313, .281, -.117, -.317, .264, -.046], a: [-.534, -.852, .857], s: .041, i: [.632, 1.407, .925, .066] } };
{
  const { on, axis, seat, grab, let_go, travel, pull } = RIFLE, back = shift(pull, 0, 0, travel), down = (k, x = 0) => shift(on, x, axis[1] * k, axis[2] * k), belt = { ...on, p: [-.19, -.5, .1] }, ends = { longfull: 1.72, longempty: 2.3 };
  const start = { hand: [[0, HANDS.fore], [.05, opened(HANDS.fore, -.004, -.022, 0)], [.1, opened(HANDS.fore, -.045, -.05, 0)], [.2, opened(on, -.035, 0, 0)], [.27, on], [.42, down(.1)], [.47, opened(on, -.04, -.12, 0)], [.58, belt], [.68, shift(belt, .02, .015, 0)], [.92, down(.11, -.012)], [1.02, down(.045)], [seat, on, 1], [1.17, down(.004)], [1.25, opened(on, -.035, 0, 0)]], up: [[0, 0], [.06, -.08], [.26, .8], [.5, .74], [.95, .82], [seat - .02, .74], [seat + .06, .92], [1.25, .82]], roll: [[0, 0], [.08, .04], [.28, .82], [.5, .72], [.95, .8], [seat, .74], [1.25, .76]], tip: [[0, 0], [.07, -.08], [.27, .62], [.55, .7], [.95, .64], [seat, .6, 1], [seat + .06, .78], [1.25, .66]], knock: [[0, 0], [.27, 0], [.32, -.4], [.42, 0], [seat - .01, 0], [seat + .035, 1], [1.24, -.1], [1.3, 0]] };
  const rest = { longfull: { hand: [[1.36, opened(on, -.06, .02, -.03)], [1.48, opened(HANDS.fore, -.045, -.05, 0)], [1.54, opened(HANDS.fore, -.004, -.022, 0)], [1.6, HANDS.fore]], up: [[1.4, .6], [1.62, -.05], [1.72, 0]], roll: [[1.4, .55], [1.62, -.04], [1.72, 0]], tip: [[1.4, .5], [1.62, -.06], [1.72, 0]], knock: [] }, longempty: { hand: [[1.32, shift(pull, -.035, -.035, -.025)], [grab, pull, 1], [let_go, back, 1], [1.74, shift(back, -.035, -.03, -.02)], [1.9, opened(HANDS.fore, -.06, -.07, .03)], [2.0, opened(HANDS.fore, -.03, -.045, 0)], [2.07, opened(HANDS.fore, -.004, -.022, 0)], [2.14, HANDS.fore]], up: [[grab, .8], [let_go, .74], [1.9, .5], [2.18, -.05], [2.3, 0]], roll: [[grab, .8], [let_go, .84], [1.9, .5], [2.18, -.04], [2.3, 0]], tip: [[grab, .62], [let_go, .7], [1.9, .42], [2.18, -.06], [2.3, 0]], knock: [[grab, 0], [let_go, .3], [let_go + .05, -.7], [1.82, .1], [1.92, 0]] } };
  for (const m in ends) { for (const k in start) RELOAD[k][m] = [...start[k], ...rest[m][k]]; RELOAD.time[m] = ends[m]; HAND_KEYS[m] = handKeys(RELOAD.hand[m]); }
  const first = [[.274, 'riflemagout'], [.62, 'reach']]; RELOAD.cues.longfull = [...first, [seat, 'riflemagin'], [1.6, 'grip']]; RELOAD.cues.longempty = [...first, [.81, 'magfall'], [seat, 'riflemagin'], [let_go - .01, 'riflepull'], [let_go + .045, 'riflebolt'], [2.14, 'grip']];
}
const reloadKind = p => (p.hands === 'long' ? 'long' : '') + (p.empty ? 'empty' : 'full'), seatOf = p => p.hands === 'long' ? RIFLE.seat : SEAT; // which reload this is, and when the fresh magazine is home
function poseRifle(gun, q, mode, down) { // the same as poseReload, for a rifle you took
  const { mag, old, handle } = gun.long, A = RIFLE.axis; if (!q) { if (gun.idle) return; gun.idle = true; handle.position.z = 0; mag.children[0].visible = true; gun.left.pose(HANDS.fore); mag.position.set(0, 0, 0); mag.visible = true; old.visible = false; return; }
  gun.idle = false; const h = handAt(q, mode), f = q - .42, held = h.p.map((v, j) => v - RIFLE.on.p[j]); gun.left.pose(h); old.visible = f > 0 && f < .5; mag.visible = f <= 0 || q > .6; old.children[0].visible = mode === 'longfull'; mag.children[0].visible = mode === 'longfull' || q > .6; // an empty magazine shows no rounds
  if (old.visible) { old.position.set(...A).multiplyScalar(.1 + .5 * f).addScaledVector(down, 4.9 * f * f); old.position.x -= f * .3; old.rotation.set(-f * 2.2, 0, f * 2); }
  if (q <= .27 || q >= RIFLE.seat) mag.position.set(0, 0, 0); else mag.position.set(...held);
  handle.position.z = mode !== 'longempty' || q < RIFLE.grab ? 0 : q < RIFLE.let_go ? h.p[2] - RIFLE.pull.p[2] : RIFLE.travel * Math.max(0, 1 - (q - RIFLE.let_go) / .045); // it moves with the hand, then springs forward
}
// The shotgun. rackAt: how the whole gun jerks while the pump is worked. shotAt: how it is held while shells go in, rolled over so the loading gate faces you.
SHOT.fore = { p: [-.045, -.1, -.22], r: [.031, -.923, 3.25], f: [1.104, .75, -.001], g: [.04, .109, -.005], t: [-.253, -.169, -.867, .233, -.162, .127, -.381, .318, -.045], a: [-.292, -.286, .851], s: .386, i: [.828, .6, .652, -.001] };
const rackAt = (() => {
  const { grab: g, back: b, hold: h, home: f, end: e } = SHOT.rack, K = {
    z: [[0, 0], [g, -.012], [b, .075, 1], [h, .066], [f, -.05, 1], [f + .09, .012], [e, 0]], y: [[0, 0], [g, 0], [b, -.03, 1], [h, -.024], [f, .014, 1], [f + .1, -.004], [e, 0]], x: [[0, 0], [g, 0], [b, -.022, 1], [h, -.02], [f, .006, 1], [e, 0]],
    tip: [[0, 0], [g, -.03], [b, .3, 1], [h, .25], [f, -.13, 1], [f + .1, .03], [e, 0]], yaw: [[0, 0], [g, 0], [b, .13, 1], [h, .12], [f, -.03, 1], [e, 0]], roll: [[0, 0], [g, -.04], [b, .42, 1], [h, .46], [f, -.1, 1], [f + .1, .03], [e, 0]] };
  return t => { const o = {}; for (const k in K) o[k] = curve(t, K[k]); return o; };
})(), pumpAt = t => { const { grab, back, hold, home } = SHOT.rack; return t <= grab || t >= home ? 0 : t < back ? ((t - grab) / (back - grab)) ** 1.6 : t < hold ? 1 : 1 - ((t - hold) / (home - hold)) ** 1.6; }; // 0 forward, 1 against the back stop
const LOADING = (() => {
  const { in: I, each: E, seat: S, out: O } = SHOT.load, push = { p: [.025, -.19, -.107], r: [.995, .746, 2.319], f: [.789, 1.593, .184], g: [-.18, -.164, .124], t: [.306, -.327, -.501, .124, -.092, .064, .119, -.091, .037], a: [.699, -.992, .265], s: .027, i: [.7, .75, .4, 0] }, carry = { p: [.019, -.231, -.045], r: [.706, .971, 2.597], f: [.709, 1.065, .522], g: [.118, -.111, .039], t: [-.201, -.58, -.641, -.274, .243, -.106, -.36, .301, -.046], a: [1.146, -1.508, .381], s: 1.01, i: [.676, .8, .737, -.063] }, held_at = [0, -.112, -.06], /* where the shell is in the fingers of `carry` */
    belt = shift(carry, .1, -.3, .1), away = shift(push, .02, -.06, .03);
  const hand = { in: [[0, SHOT.fore], [.08, opened(SHOT.fore, -.03, -.03, 0)], [.16, opened(SHOT.fore, -.02, -.1, .04)], [I, belt]], loop: [[0, belt], [S - .1, carry], [S - .06, { ...carry, p: carry.p.map((v, i) => v + (push.p[i] - v) * .45 + [.004, -.006, 0][i]), t: carry.t.map((v, i) => v + (push.t[i] - v) * .4), i: [.45, .55, .4, .06] }], [S, push, 1], [S + .03, shift(push, 0, -.002, 0)], [S + .11, away], [E, belt]], out: [[0, away], [.13, opened(SHOT.fore, -.02, -.08, .04)], [O - .08, opened(SHOT.fore, -.03, -.03, 0)], [O, SHOT.fore, 1]] }, keys = {}; for (const k in hand) keys[k] = handKeys(hand[k]);
  const held = { up: .8, roll: 2.2, tip: .5, knock: 0, yaw: .66, x: .07, z: -.06 }, move = { in: {}, out: {} }; for (const k in held) { move.in[k] = [[0, 0], [.06, -.06 * held[k]], [I - .08, held[k] * 1.06], [I, held[k]]]; move.out[k] = [[0, held[k]], [O - .06, -.05 * held[k]], [O, 0]]; }
  return { carry, held_at, keys, held, move, jolt: [[0, 0], [S - .02, 0], [S + .02, 1], [S + .1, -.15], [E, 0]] };
})();
function shotAt(L) { const { held, move, jolt } = LOADING; if (L.at === 'loop') { const j = curve(L.t, jolt); return { ...held, up: held.up + j * .1, tip: held.tip + j * .06, knock: j * .8 }; } const o = {}; for (const k in held) o[k] = curve(L.t, move[L.at][k]); return o; }
const clampLift = v => Math.max(0, Math.min(1, v));
function poseShot(gun, p) {
  const { pump, bolt, shell, lifter } = gun.shot, k = p.rack ? pumpAt(p.rack) : 0, L = p.load; pump.position.z = k * SHOT.travel; bolt.position.z = k * .055; lifter.rotation.x = 0; shell.visible = false; if (p.hands !== 'long' || p.kind !== 'shot' || p.toss) return;
  if (!L) { gun.left.pose(k ? shift(gun.fore, 0, 0, k * SHOT.travel) : gun.fore); return; }
  const H = LOADING.keys[L.at], h = {}; for (const q in H) h[q] = H[q].map(K => curve(L.t, K)); h.s = h.s[0]; gun.left.pose(h); const S = SHOT.load.seat; lifter.rotation.x = L.at === 'loop' ? .3 * (L.t < S ? clampLift((L.t - S + .07) / .07) : clampLift(1 - (L.t - S - .03) / .06)) : 0; // the shell pushes the plate up, and it springs back
  if (L.at === 'out' || L.at === 'in' && L.t < SHOT.load.in - .1 || L.at === 'loop' && L.t > S) return;
  const w = L.at === 'loop' ? Math.max(0, Math.min(1, (L.t - S + .1) / .1)) : 0; shell.visible = true; const { held_at: at, carry } = LOADING; if (w) shell.position.set(0, at[1] + .063 * w, at[2] - .025 * w); else shell.position.set(...h.p.map((v, i) => at[i] + v - carry.p[i])); shell.rotation.x = .28 * (1 - w); // it goes in nose first, up through the gate
}
function flashTex() { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.translate(64, 64); for (let i = 0; i < 26; i++) { const a = Math.random() * 6.28, l = 20 + Math.random() * 42; x.fillStyle = `rgba(255,${150 + Math.random() * 80 | 0},90,.16)`; x.beginPath(); x.moveTo(Math.cos(a + .25) * 7, Math.sin(a + .25) * 7); x.lineTo(Math.cos(a) * l, Math.sin(a) * l); x.lineTo(Math.cos(a - .25) * 7, Math.sin(a - .25) * 7); x.fill(); } const g = x.createRadialGradient(0, 0, 0, 0, 0, 46); g.addColorStop(0, '#fff6dcff'); g.addColorStop(.25, '#ffc873aa'); g.addColorStop(1, '#ff8a3000'); x.fillStyle = g; x.fillRect(-64, -64, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }

function buildCarbine() { // the gunman's weapon: grip at the origin, barrel along -z
  const all = new THREE.Group(), [rifle, pump] = [CARBINE, SHOTGUN].map(from => { const far = gunPart(from, 'far'); far.position.set(0, .052, -.04); far.castShadow = true; return far; }); // the same guns you hold, thinned out: the rifle, or for some the pump shotgun
  pump.visible = false; const g = all; g.add(rifle, pump);
  const f = new THREE.Mesh(new THREE.PlaneGeometry(.42, .42), new THREE.MeshBasicMaterial({ map: flashTex(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); f.position.set(0, .053, -.64); f.visible = false; g.add(f); const lens = new THREE.Mesh(new THREE.CircleGeometry(.0125, 14), new THREE.MeshBasicMaterial({ color: '#fff' })); lens.position.set(.036, .054, -.3962); lens.rotation.y = Math.PI; lens.material.color.setRGB(9, 9, 8); g.add(lens); return { g, flash: f, lens, as(shot) { rifle.visible = !shot; pump.visible = !!shot; f.position.set(0, shot ? .082 : .053, -.64); lens.position.set(shot ? .034 : .036, .054, shot ? -.4815 : -.3962); } };
}
