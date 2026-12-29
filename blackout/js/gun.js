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
  const body = new THREE.Group(); body.add(...g.children.filter(o => o !== right && o !== left.root && o !== flash)); g.add(body); const long = buildLong(cut, steel, poly, bright); long.g.visible = false; g.add(long.g);
  g.traverse(o => o.layers.set(1)); return { g, body, slide, mag, old, left, right, firing, lens, flash, long };
}

// A rifle taken from one of them, as you see it when you hold it. Same space as the pistol: the dot of its sight sits where the pistol's sights do.
const LONG = { y: -.045, hand: [0, -.05, .033], flash: [0, -.045, -.62], lamp: [.036, -.043, -.58] };
function buildLong(cut, steel, poly, bright) {
  const g = new THREE.Group(), add = (geo, m, x = 0, y = 0, z = 0) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); g.add(q); return q; }, rod = (r, l, m, x, y, z, r2 = r) => { const c = new THREE.CylinderGeometry(r, r2, l, 20); c.rotateX(Math.PI / 2); return add(c, m, x, y, z); }, black = new THREE.MeshBasicMaterial({ color: 0 });
  add(cut([[-.1, -.016], [.115, -.016], [.115, .018], [.1, .024], [-.1, .024], [-.105, .012]], .034, .003), steel); add(cut([[-.095, -.014], [.066, -.014], [.068, -.046], [.018, -.05], [-.02, -.042], [-.06, -.038], [-.095, -.03]], .028, .003), poly);
  add(cut([[.113, -.02], [.36, -.017], [.366, -.01], [.366, .013], [.356, .02], [.113, .022]], .046, .009), poly); for (const s of [-1, 1]) for (let i = 0; i < 6; i++) add(new THREE.BoxGeometry(.0016, .008, .024), black, s * .0227, .002, -.15 - i * .036); // vents along the hand guard
  const comb = [[-.095, .022]]; for (let z = -.095; z < .35; z += .0105) comb.push([z, .031], [z + .0055, .031], [z + .0062, .0275], [z + .0098, .0275]); comb.push([.356, .022]); add(cut(comb, .021, .0008), steel); // rail
  rod(.0085, .15, steel, 0, .001, -.44); rod(.0122, .058, steel, 0, .001, -.535); for (let i = 0; i < 3; i++) add(new THREE.BoxGeometry(.026, .0045, .007), black, 0, .001, -.522 - i * .0125); add(new THREE.CircleGeometry(.006, 14), black, 0, .001, -.5646).rotation.y = Math.PI;
  add(cut([[.012, -.04], [.06, -.04], [.07, -.115], [.094, -.186], [.046, -.2], [.024, -.125]], .023, .003), poly); add(cut([[-.05, -.035], [-.014, -.035], [-.03, -.09], [-.048, -.142], [-.088, -.138], [-.07, -.08]], .026, .006), poly);
  const guard = new THREE.TorusGeometry(.019, .0026, 8, 18, Math.PI); guard.rotateY(Math.PI / 2); add(guard, poly, 0, -.045, .002).rotation.x = Math.PI; add(new THREE.BoxGeometry(.006, .018, .0035), poly, 0, -.052, .004);
  const stock = [rod(.0135, .07, poly, 0, .002, .135), add(cut([[-.16, .022], [-.16, -.02], [-.235, -.026], [-.3, -.1], [-.335, -.1], [-.335, .024]], .034, .006), poly)]; add(new THREE.BoxGeometry(.0012, .014, .05), bright, .0172, .006, -.03); add(new THREE.BoxGeometry(.024, .005, .016), steel, 0, .017, .098);
  // The sight: a short open tube on a mount, with a lit dot.
  const sy = .0655, sz = .045, r = .0205, tube = (R, side) => { const c = new THREE.CylinderGeometry(R, R, .056, 32, 1, true); c.rotateX(Math.PI / 2); const m = poly.clone(); m.side = side; return add(c, m, 0, sy, sz); }; tube(r + .0026, THREE.FrontSide); tube(r, THREE.BackSide); for (const e of [-1, 1]) { const c = add(new THREE.RingGeometry(r, r + .0026, 32), poly, 0, sy, sz + e * .028); c.material = poly.clone(); c.material.side = THREE.DoubleSide; }
  add(cut([[-.064, .03], [-.022, .03], [-.03, .046], [-.056, .046]], .024, .002), steel); rod(.0065, .012, steel, .025, sy, sz).rotation.y = Math.PI / 2;
  add(new THREE.CircleGeometry(r, 28), new THREE.MeshBasicMaterial({ color: '#4a6a78', transparent: true, opacity: .07, depthWrite: false }), 0, sy, sz - .02); const dot = add(new THREE.CircleGeometry(.0012, 16), new THREE.MeshBasicMaterial({ color: '#ff2a1c', transparent: true, depthWrite: false }), 0, sy, sz - .019); dot.material.color.multiplyScalar(3); dot.renderOrder = 5;
  rod(.0125, .06, poly, .036, .002, -.325, .0115); add(new THREE.BoxGeometry(.016, .012, .03), poly, .025, .002, -.32); const lens = add(new THREE.CircleGeometry(.0098, 16), new THREE.MeshBasicMaterial({ color: '#fff3d8' }), .036, .002, -.3555); lens.rotation.y = Math.PI;
  g.position.y = LONG.y; return { g, lens, stock };
}

// Hand shapes, in gun space. r is (x, y, z) in YXZ order: z = 90 degrees turns the palm to face right, thumb up.
const HANDS = {
  grip: { p: [-.051, -.071, .06], r: [-.42, -.088, 1.869], f: [1.39, .806, -.034], g: [-.079, -.01, -.008], t: [-.327, -.118, -.443, .16, -.116, .085, .133, -.102, .043], a: [-.408, -.144, .875], s: .357 }, // both thumbs forward along the frame, the fingers over those of the right hand. Fitted so that nothing passes through the gun or the other hand
  hold: { p: [-.036, -.158, .078], r: [.45, -.1, 1.45], f: [.7, 1.3, .7], g: [.04, .02, 0], t: [0, .1, 0, -.2, .1, 0, -.2, 0, 0], a: [-.35, -.6, .7] },
  slap: { p: [-.012, -.166, .09], r: [.12, -.1, 2.95], f: [.25, .35, .25], g: [.03, .03, 0], t: [0, -.3, 0, 0, 0, 0, 0, 0, 0], a: [-.35, -.65, .65], s: 1 },
  belt: { p: [-.17, -.46, .12], r: [.45, -.1, 1.45], f: [.7, 1.3, .7], g: [.04, .02, 0], t: [0, .1, 0, -.2, .1, 0, -.2, 0, 0], a: [-.35, -.6, .7] },
  fore: { p: [-.052, -.088, -.165], r: [.12, -.62, 2.55], f: [.62, .95, .6], g: [.02, 0, 0], t: [0, 0, 0, -.1, .15, 0, -.1, .1, 0], a: [-.35, -.42, .75] },
  open: { p: [-.075, -.12, .07], r: [.1, -.1, 1.5], f: [.25, .5, .3], g: [.03, .02, 0], t: [0, -.35, 0, 0, 0, 0, 0, 0, 0], a: [-.35, -.5, .8], s: 1 },
  thumb: { p: [-.053, -.067, .06], r: [-.42, -.088, 1.869], f: [1.39, .806, -.034], g: [-.079, -.01, -.008], t: [-.207, -.118, -.443, .16, -.116, .085, .133, -.102, .043], a: [-.408, -.144, .875], s: .357 }
};
const MAG_AXIS = [0, -.984, .179], shift = (h, x, y, z) => ({ ...h, p: [h.p[0] + x, h.p[1] + y, h.p[2] + z] }), along = (h, k, x = 0) => shift(h, x, MAG_AXIS[1] * k, MAG_AXIS[2] * k);
// The right hand round the grip, first finger along the trigger. It is posed as a left hand and shown in a mirror, so x runs the other way.
const FIRING = { p: [.002, -.078, .108], r: [.23, .566, 1.247], f: [1.067, 1.122, 1.007], g: [-.013, -.157, -.123], t: [-.11, -.481, -1.489, -.02, .016, -.01, -.045, .036, -.011], a: [-.05, -.379, .882], i: [.821, .102, -.06, -.064] };
const FIRING_LONG = { p: [-.006, -.056, .122], r: [-.12, .23, 1.5], f: [.24, 1.45, 1.05], g: [.02, 0, 0], i: [.2, .4, .6, 0], t: [-.5, .3, 0, -.05, .25, 0, -.05, .25, 0], a: [-.27, -.56, .8] }; // on the rifle the thumb wraps round the grip
// A smooth curve through keys [time, value, hit]. It keeps moving through each key instead of stopping there; `hit` marks an impact: arrive fast, stop dead.
function curve(t, K) {
  const n = K.length - 1; if (t <= K[0][0]) return K[0][1]; if (t >= K[n][0]) return K[n][1]; let i = 1; while (t > K[i][0]) i++; const [t0, a] = K[i - 1], [t1, b, hit] = K[i], h = t1 - t0, u = (t - t0) / h, sec = (b - a) / h;
  const slope = j => j <= 0 || j >= n || K[j][2] ? 0 : (K[j + 1][1] - K[j - 1][1]) / (K[j + 1][0] - K[j - 1][0]), lim = m => Math.sign(m) === Math.sign(sec) ? Math.sign(m) * Math.min(Math.abs(m), 3 * Math.abs(sec)) : m * .35, m0 = lim(slope(i - 1)), m1 = hit ? sec * 1.8 : lim(slope(i)), u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * a + (u3 - 2 * u2 + u) * h * m0 + (3 * u2 - 2 * u3) * b + (u3 - u2) * h * m1;
}
const SEAT = .84, SLAM = 1.17, RELOAD = { // seconds. The empty magazine drops, a fresh one is pushed home, and if the gun ran dry the thumb lets the slide go
  time: { full: 1.38, empty: 1.55 }, cues: { full: [[.14, 'magout'], [SEAT - .05, 'magin']], empty: [[.14, 'magout'], [.6, 'magfall'], [SEAT - .05, 'magin'], [SLAM - .02, 'slide']] },
  hand: { start: [[0, HANDS.grip], [.11, HANDS.open], [.3, HANDS.belt], [.38, shift(HANDS.belt, .02, .015, 0)], [.6, along(HANDS.hold, .1, -.018)], [.72, along(HANDS.hold, .052)], [.785, along(HANDS.slap, .064)], [SEAT, HANDS.slap, 1], [.89, along(HANDS.slap, .004)]], full: [[1.0, shift(HANDS.open, .012, 0, 0)], [1.16, HANDS.grip]], empty: [[.99, shift(HANDS.open, .012, 0, 0)], [1.11, HANDS.thumb], [SLAM, shift(HANDS.thumb, 0, -.003, 0), 1], [1.31, HANDS.grip]] },
  // The gun itself: a small dip first, up into view, a flick to shed the magazine, down to meet the new one, knocked up by it, then back on aim and slightly past.
  up: { start: [[0, 0], [.05, -.1], [.21, 1.07], [.36, .96], [.56, 1.02], [.76, .9], [SEAT, .88, 1], [.9, 1.16], [1.0, 1.02]], full: [[1.1, .8], [1.27, -.07], [1.38, 0]], empty: [[1.1, .86], [SLAM, .74], [1.24, .62], [1.44, -.07], [1.55, 0]] },
  roll: { start: [[0, 0], [.07, .06], [.15, .5], [.25, 1.12], [.42, .94], [.62, 1.03], [.8, .97], [.89, 1.06], [1.02, .95]], full: [[1.14, .68], [1.3, -.05], [1.38, 0]], empty: [[1.12, .62], [1.2, .52], [1.46, -.05], [1.55, 0]] },
  tip: { start: [[0, 0], [.06, -.12], [.2, .95], [.34, 1.06], [.6, .96], [.78, 1.04], [SEAT, .98, 1], [.9, 1.2], [1.02, 1]], full: [[1.12, .74], [1.28, -.09], [1.38, 0]], empty: [[1.1, .82], [SLAM, .72], [1.21, .5], [1.45, -.09], [1.55, 0]] },
  knock: { start: [[0, 0], [.13, 0], [.17, -.35], [.26, 0], [SEAT - .01, 0], [SEAT + .035, 1], [.97, -.12], [1.04, 0]], full: [], empty: [[SLAM, 0], [SLAM + .03, -.8], [1.29, .1], [1.36, 0]] }
};
for (const k of ['hand', 'up', 'roll', 'tip', 'knock']) for (const m of ['full', 'empty']) RELOAD[k][m] = [...RELOAD[k].start, ...RELOAD[k][m]];
const HAND_KEYS = {}; for (const m of ['full', 'empty']) { const K = RELOAD.hand[m], o = HAND_KEYS[m] = {}; for (const k of ['p', 'r', 'f', 'g', 't', 'a']) o[k] = HANDS.grip[k].map((_, i) => K.map(([t, h, hit]) => [t, h[k][i], hit])); o.s = [K.map(([t, h, hit]) => [t, h.s || 0, hit])]; }
const handAt = (q, mode) => { const o = {}, H = HAND_KEYS[mode]; for (const k in H) o[k] = H[k].map(K => curve(q, K)); o.s = o.s[0]; return o; };
const gunAt = (q, mode) => q ? { up: curve(q, RELOAD.up[mode]), roll: curve(q, RELOAD.roll[mode]), tip: curve(q, RELOAD.tip[mode]), knock: curve(q, RELOAD.knock[mode]) } : { up: 0, roll: 0, tip: 0, knock: 0 };
function poseReload(gun, q, mode, down) { // q: seconds since the reload began (0 when not reloading); down: which way is down, in gun space
  const H = gun.left, mag = gun.mag, old = gun.old; if (!q) { if (gun.idle) return; gun.idle = true; H.pose(HANDS.grip); mag.position.set(0, 0, 0); mag.visible = true; old.visible = false; return; }
  gun.idle = false; const h = handAt(q, mode), f = q - .14; H.pose(h); old.visible = f > 0 && f < .5; mag.visible = q <= .14 || q > .33;
  if (old.visible) { const s = Math.min(.1, 1.1 * f + 4.9 * f * f), g = Math.max(0, f - .07); old.position.set(...MAG_AXIS).multiplyScalar(s).addScaledVector(down, 1.7 * g + 4.9 * g * g); old.position.x -= g * .25; old.rotation.set(g * 2.6, 0, g * 2.2); }
  if (q <= .14 || q >= SEAT) mag.position.set(0, 0, 0); else if (q < .72) mag.position.set(...h.p.map((v, j) => v - HANDS.hold.p[j])); else { const k = q < .785 ? .052 : Math.max(0, Math.min(.052, h.p.reduce((s, v, j) => s + (v - HANDS.slap.p[j]) * MAG_AXIS[j], 0))); mag.position.set(...MAG_AXIS).multiplyScalar(k); }
}
function flashTex() { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.translate(64, 64); for (let i = 0; i < 26; i++) { const a = Math.random() * 6.28, l = 20 + Math.random() * 42; x.fillStyle = `rgba(255,${150 + Math.random() * 80 | 0},90,.16)`; x.beginPath(); x.moveTo(Math.cos(a + .25) * 7, Math.sin(a + .25) * 7); x.lineTo(Math.cos(a) * l, Math.sin(a) * l); x.lineTo(Math.cos(a - .25) * 7, Math.sin(a - .25) * 7); x.fill(); } const g = x.createRadialGradient(0, 0, 0, 0, 0, 46); g.addColorStop(0, '#fff6dcff'); g.addColorStop(.25, '#ffc873aa'); g.addColorStop(1, '#ff8a3000'); x.fillStyle = g; x.fillRect(-64, -64, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }

function buildCarbine() { // the gunman's weapon: grip at the origin, barrel along -z
  const steel = new THREE.MeshStandardMaterial({ color: '#25272a', roughness: .45, metalness: .6 }), poly = new THREE.MeshStandardMaterial({ color: '#1a1b1c', roughness: .75 }), g = new THREE.Group(), box = (m, x, y, z, w, h, d, rx = 0, r = .005) => { const q = new THREE.Mesh(softBox(w, h, d, r), m); q.position.set(x, y, z); q.rotation.x = rx; q.castShadow = true; g.add(q); };
  box(steel, 0, .055, -.06, .038, .055, .24); box(poly, 0, -.02, .012, .03, .1, .042, -.3); box(poly, 0, .055, -.27, .042, .048, .2, 0, .012); box(steel, 0, .088, -.14, .02, .012, .34); box(poly, 0, -.035, -.1, .024, .15, .055, .22); box(steel, 0, .06, .12, .02, .02, .14); box(poly, 0, .035, .22, .034, .11, .09, 0, .012); box(poly, 0, .115, -.05, .032, .034, .06, 0, .008); box(poly, .032, .05, -.32, .026, .026, .08, 0, .012);
  const b = new THREE.Mesh(new THREE.CylinderGeometry(.009, .009, .17, 12), steel); b.rotation.x = Math.PI / 2; b.position.set(0, .06, -.44); g.add(b); const m = new THREE.Mesh(new THREE.CylinderGeometry(.013, .013, .05, 12), steel); m.rotation.x = Math.PI / 2; m.position.set(0, .06, -.54); g.add(m);
  const f = new THREE.Mesh(new THREE.PlaneGeometry(.42, .42), new THREE.MeshBasicMaterial({ map: flashTex(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); f.position.set(0, .06, -.6); f.visible = false; g.add(f); const lens = new THREE.Mesh(new THREE.CircleGeometry(.0125, 14), new THREE.MeshBasicMaterial({ color: '#fff' })); lens.position.set(.032, .05, -.361); lens.rotation.y = Math.PI; lens.material.color.setRGB(9, 9, 8); g.add(lens); return { g, flash: f, lens };
}
