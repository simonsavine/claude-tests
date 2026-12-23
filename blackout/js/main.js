// The game itself: loading, input, moving, shooting, and how a run starts and ends.
{
  const $ = id => document.getElementById(id), V = v3, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), ease = x => x * x * (3 - 2 * x), KEY = 'blackout-1';
  const SPEED = { walk: 2.5, aim: 1.35, crouch: 1.25, sprint: 4.3 }, MAG = 15, DAMAGE = { head: 120, chest: 38, leg: 19, arm: 16 }, THROUGH = { glass: .92, cloth: .7, plaster: .62, wood: .6 };
  const view = new View($('c')), cam = view.cam, flat = makeFlat(), nav = makeNav(flat); let gun, carbine, mats, looks, G = null, mode = 'load', last = 0, locked = false, quiet = 0, sens = 1;
  const keys = new Set(), mouse = { fire: false, aim: false }, pad = { x: 0, z: 0, crouch: false };
  try { const s = JSON.parse(localStorage.getItem(KEY)) || {}; sens = s.sens || 1; Sound.vol = s.vol ?? .8; } catch {} $('sens').value = sens * 100; $('vol').value = Sound.vol * 100;
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ sens, vol: Sound.vol })); } catch {} };

  // ---- a run
  function begin() {
    if (G) { G.gunman.p.remove(); G.neighbour.p.remove(); G.dropped?.removeFromParent(); for (const m of [...view.marks, ...view.shells.map(s => s.m), ...view.puffs.map(p => p.s)]) m.removeFromParent(); view.marks = []; view.shells = []; view.puffs = []; }
    for (const d of flat.doors) { d.open = d.target = 0; placeDoor(d); } swingDoors(flat, 0); stale();
    const post = pick(POSTS.filter(p => p.room !== 'hall')), hide = pick(HIDES.filter(h => h.room !== post.room));
    G = { flat, nav, t: 0, over: false, stats: { shots: 0, hits: 0 }, says: [], player: { x: START.x, z: START.z, yaw: START.yaw, pitch: 0, hp: 100, torch: true, crouch: 0, lean: 0, vx: 0, vz: 0, hurt: 99, mag: MAG, spare: 45, reload: 0, ads: 0, run: 0, wait: 0, step: 0, bob: 0, bloom: 0, kick: 0, kickV: 0, back: 0, backV: 0, rise: 0, wall: 0, slide: 0, sx: 0, sy: 0, down: 0 }, sound: (n, at) => Sound.play(n, at, at && !clear(flat, G.eye(), { x: at.x, y: 1.2, z: at.z })), say: (who, text) => { G.says = [{ who, text, t: 3.2 }]; }, eye, moonlit, beamSeenBy, openDoor, gunmanFires };
    const cl = mats.fabric, A = pick(looks.gunman), B = pick(looks.neighbour); G.gunman = new Gunman(G, new Person(view.scene, { ...A, armed: true, cloth: cl, flesh: mats.flesh }), { ...post, yaw: Math.random() * 6 }); G.neighbour = new Neighbour(G, new Person(view.scene, { ...B, cloth: cl, flesh: mats.flesh }), hide);
    view.scene.add(carbine.g); carbine.g.visible = true; carbine.lens.visible = true; view.foeTorch.intensity = 42; $('goal').textContent = 'Flat 12 is on the right. Stop the gunman. Find your neighbour.'; $('goal').style.opacity = 1; setTimeout(() => { if (G?.t > 6) $('goal').style.opacity = .35; }, 9000); G.says = [{ who: 'Radio', text: 'He went into twelve. Your neighbour never came out. Door\'s on your right.', t: 5 }]; hud();
  }
  const P = () => G.player, eye = () => { const p = P(), h = 1.62 - ease(p.crouch) * .6 - p.down * 1.25, l = p.lean * .36; return { x: p.x + Math.cos(p.yaw) * l, y: h - Math.abs(p.lean) * .05, z: p.z - Math.sin(p.yaw) * l }; };
  const stale = () => { view.moon.shadow.needsUpdate = true; view.bulk.shadow.needsUpdate = true; };
  function moonlit() { const e = eye(), d = view.moon.position.clone().sub(view.moon.target.position).normalize(); if (roomAt(e.x, e.z) === 'corridor') return true; return !ray(flat, { x: e.x, y: e.y * .7, z: e.z }, d, 9).some(h => h.s.kind !== 'glass'); }
  function beamSeenBy(m) { const b = G.beam; return b && m.sees({ x: b.x, y: b.y, z: b.z }) && Math.abs(wrap(yawTo(m.p.pos, b) - m.p.yaw)) < 1.2 && dist(b, m.p.pos) < 5; }
  function openDoor(d, by, range, quiet) { d.target = d.target ? 0 : 1; d.speed = quiet ? 1.1 : 2.6; const at = d.axis === 'x' ? { x: d.at, z: (d.a + d.b) / 2 } : { x: (d.a + d.b) / 2, z: d.at }; if (d.target) G.sound('latch', at); if (!quiet) G.sound('creak', at); if (by === P()) for (const m of [G.gunman, G.neighbour]) m.hear(at, quiet ? 2.6 : 7.5, 'door'); }

  // ---- bullets
  function bullet(o, d, power, from) { // walk the shot through everything in its way
    const hits = ray(flat, o, d, 40); let body = null;
    if (from === 'player') for (const m of [G.gunman, G.neighbour]) { const h = m.p.hit(o, d); if (h && (!body || h.t < body.t)) body = { ...h, m }; } else { const h = hitPlayer(o, d); if (h) body = { t: h, me: true }; }
    for (const h of hits) {
      if (body && body.t < h.t) break; const at = o.clone().addScaledVector(d, h.t), n = V(h.n.x, h.n.y, h.n.z), k = h.s.kind; if (h.t < .02 && k !== 'brick') continue;
      view.mark(k, at, n, { brick: .09, plaster: .085, glass: .2, cloth: .035 }[k] || .05, h.s.door?.mesh); const c = { wood: '#6b5038', metal: '#777', glass: '#9ab', cloth: '#666', floor: '#6a5a48' }[k] || '#a59c8c'; for (let i = 0; i < 3; i++) view.puff(at, n.clone().multiplyScalar(.6 + Math.random()).add(V(Math.random() - .5, Math.random() - .3, Math.random() - .5).multiplyScalar(.5)), new THREE.Color(c).multiplyScalar(.5), .05 + Math.random() * .06, .5 + Math.random() * .5, .5);
      if (from !== 'player' || h.t > .5) Sound.play(k === 'metal' ? 'metalhit' : k === 'glass' ? 'glass' : 'impact', at); if (!THROUGH[k]) { power = 0; break; } power *= THROUGH[k]; const out = o.clone().addScaledVector(d, h.out); if (k !== 'cloth') view.mark(k, out, n.clone().negate(), .07, h.s.door?.mesh); if (power < .25) { power = 0; break; }
    }
    if (!body || !power) return; const at = o.clone().addScaledVector(d, body.t); if (body.me) return wound(28 * power, o);
    const m = body.m; Sound.play('flesh', at); for (let i = 0; i < 4; i++) view.puff(at, d.clone().multiplyScalar(-.4).add(V(Math.random() - .5, Math.random() - .3, Math.random() - .5)), '#2c0604', .05 + Math.random() * .05, .35 + Math.random() * .3, .75);
    const behind = ray(flat, at, d, 2.4).find(h => h.s.kind !== 'glass'); if (behind) view.mark('blood', at.clone().addScaledVector(d, behind.t), V(behind.n.x, behind.n.y, behind.n.z), .22 + Math.random() * .2);
    if (m === G.gunman) { if (!m.dead || !m.p.limp) { G.stats.hits++; m.hurt(DAMAGE[body.part] * power, d); if (m.dead) fell(m, at, d); } }
    else if (!m.dead) { m.dead = true; fell(m, at, d); finish(false, 'You shot your neighbour', m.phone ? 'It was a phone in that hand. Take the extra half second to look.' : 'They were unarmed. Take the extra half second to look.'); }
  }
  function fell(m, at, d) { m.p.drop(flat, at, d, .034); setTimeout(() => G && Sound.play('fall', m.p.pos), 420); if (m === G.gunman) { G.gunDrop = { v: V(d.x * .8, .6, d.z * .8), t: 0 }; if (!G.over) setTimeout(() => { if (G && !G.over) { G.says = [{ who: 'Radio', text: 'He\'s down. Now find your neighbour.', t: 3.5 }]; Sound.play('radio'); } }, 1600); } }
  function hitPlayer(o, d) { const p = P(), e = eye(), dx = p.x - o.x, dz = p.z - o.z, q = Math.hypot(d.x, d.z) || 1e-6, t = (dx * d.x + dz * d.z) / (q * q); if (t < 0) return null; const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t, f = clamp((y - .9) / .7, 0, 1), cx = p.x + (e.x - p.x) * f, cz = p.z + (e.z - p.z) * f; return y > 0 && y < e.y + .12 && Math.hypot(x - cx, z - cz) < .21 ? t : null; }
  function gunmanFires(spread) {
    const m = G.gunman, o = carbine.g.localToWorld(V(0, .06, -.56)), e = eye(), g = () => (Math.random() + Math.random() + Math.random() - 1.5) * 1.15; const d = V(e.x - o.x, e.y - .3 - o.y, e.z - o.z).normalize(), s = (spread + Math.hypot(P().vx, P().vz) * .11 + (P().crouch > .5 ? .07 : 0)) / Math.max(1, dist(P(), m.p.pos)), r = V(-d.z, 0, d.x).normalize(); d.addScaledVector(r, g() * s); d.y += g() * s; d.normalize();
    Sound.play('rifle', m.p.pos, !clear(flat, e, m.eye())); m.p.flinch = Math.max(m.p.flinch, .12); view.flash.position.copy(o).addScaledVector(d, .1); view.flash.intensity = 26; carbine.flash.visible = true; carbine.flash.rotation.z = Math.random() * 6; G.foeFlash = .045; view.puff(o, d.clone().multiplyScalar(1.2), '#3a3a3a', .1, .6, .35); view.shell(o.clone().addScaledVector(d, -.45), V(r.x * 1.8, 1.4, r.z * 1.8));
    const near = hitPlayer(o, d); bullet(o, d, 1, 'gunman'); if (near === null) Sound.play('whip', { x: e.x + r.x * .5, z: e.z + r.z * .5 }); G.neighbour.hear(m.p.pos, 99, 'shot');
  }
  function wound(n, o) { const p = P(); if (G.over) return; p.hp -= n; p.hurt = 0; p.flash = 1; p.kickV += .9; p.pitch += .02 * Math.random(); p.yaw += (Math.random() - .5) * .05; Sound.play('hurt'); G.hitFrom = { x: o.x, z: o.z, t: 1.4 }; if (p.hp <= 0) { p.hp = 0; finish(false, 'You were killed', pick(['He saw your torch first. You can switch it off with T.', 'Lean round the frame with Q and E instead of stepping through it.', 'He stops to reload after a few bursts. That is your chance.'])); } }
  function fire() {
    const p = P(); if (p.wait > 0 || p.reload || p.run > .3 || G.over) return; if (!p.mag) { Sound.play('dry'); p.wait = .25; if (p.spare) reload(); return; }
    p.mag--; p.wait = .12; G.stats.shots++; const e = eye(), a = ease(p.ads), sp = (.03 * (1 - a) + .0022 + p.bloom * .02 + Math.hypot(p.vx, p.vz) * (.006 - a * .003)) * (p.crouch > .5 ? .8 : 1), g = () => Math.random() + Math.random() - 1, d = V(g() * sp, g() * sp, -1).normalize().applyQuaternion(cam.quaternion);
    Sound.play('pistol'); bullet(V(e.x, e.y, e.z), d, 1, 'player'); p.bloom = Math.min(1, p.bloom + .3); p.kickV += 2.5 - a * .5; p.backV += 1.1; p.rise += .0165 + Math.random() * .006; p.yaw += (Math.random() - .46) * .011; p.slide = 1; G.flash = .04; gun.flash.rotation.z = Math.random() * 6; gun.flash.scale.setScalar(.7 + Math.random() * .5);
    const mz = gun.g.localToWorld(V(0, .001, -.2)), ej = gun.g.localToWorld(V(.02, .012, -.06)), r = V(1, 0, 0).applyQuaternion(cam.quaternion); view.flash.position.copy(mz); view.flash.intensity = 20; view.puff(mz, d.clone().multiplyScalar(.9), '#2c2c2c', .06, .7, .3); view.shell(ej, r.multiplyScalar(1.3 + Math.random() * .5).add(V(0, 1.5 + Math.random() * .5, 0)));
    for (const m of [G.gunman, G.neighbour]) m.hear({ x: p.x, z: p.z }, 99, 'shot'); hud();
  }
  function reload() { const p = P(); if (p.reload || p.mag > MAG || !p.spare || (p.mag === MAG + 1)) return; if (p.mag === MAG && p.full) return; p.reload = .0001; p.empty = !p.mag; p.cues = 0; Sound.play('cloth'); }
  function use() {
    const p = P(), u = target(); if (!u) return; if (u.door) openDoor(u.door, p, 0, p.crouch > .5); if (u.rescue) finish(true, 'Flat 12 is clear', 'You found your neighbour, and you both walk out.');
  }
  function target() { // what F would do right now
    const p = P(), e = eye(), f = V(0, 0, -1).applyQuaternion(cam.quaternion), n = G.neighbour; if (G.gunman.dead && !n.dead && dist(p, n.p.pos) < 1.9 && clear(flat, e, n.eye())) return { rescue: true, text: 'Get them out' };
    let best = null, s = .55; for (const d of flat.doors) { const mid = d.axis === 'x' ? V(d.at, 1.1, (d.a + d.b) / 2) : V((d.a + d.b) / 2, 1.1, d.at); if (d.target) { const q = d.solid; mid.set((q.x0 + q.x1) / 2, 1.1, (q.z0 + q.z1) / 2); } const v = mid.clone().sub(V(e.x, e.y, e.z)), l = Math.hypot(v.x, v.z); if (l > 1.75) continue; const c = l < .5 ? .9 : (v.x * f.x + v.z * f.z) / l / Math.hypot(f.x, f.z); if (c > s) { s = c; best = { door: d, text: d.target ? 'Close door' : p.crouch > .5 ? 'Ease door open' : 'Open door' }; } } return best;
  }
  function finish(won, title, text) { if (G.over) return; G.over = true; G.end = { won, title, text, t: won ? .7 : 1.9 }; }

  // ---- one step of the world
  function step(dt) {
    const p = P(); G.t += dt; const dead = p.hp <= 0, on = (...k) => k.some(q => keys.has(q)) ? 1 : 0;
    let mx = pad.x + on('KeyD') - on('KeyA'), mz = pad.z + on('KeyW') - on('KeyS'); const ml = Math.hypot(mx, mz); if (ml > 1) { mx /= ml; mz /= ml; } if (G.over) mx = mz = 0;
    const aim = mouse.aim && !p.reload && !G.over, run = on('ShiftLeft', 'ShiftRight') && mz > .5 && !aim && !p.low && !p.reload || (pad.z > .97 && !aim && !p.low), low = p.low || pad.crouch;
    p.yaw += (on('ArrowLeft') - on('ArrowRight')) * dt * 2 * sens; p.crouch = clamp(p.crouch + (low ? dt : -dt) * 5, 0, 1); p.ads = clamp(p.ads + (aim ? dt : -dt) * 5.5, 0, 1); p.run = clamp(p.run + (run ? dt : -dt) * 6, 0, 1);
    let lean = on('KeyE') - on('KeyQ'); if (lean) { const e = eye(), q = { x: p.x + Math.cos(p.yaw) * lean * .5, y: e.y, z: p.z - Math.sin(p.yaw) * lean * .5 }; if (!clear(flat, { x: p.x, y: e.y, z: p.z }, q)) lean = 0; } p.lean += (lean - p.lean) * Math.min(1, dt * 9);
    const top = run ? SPEED.sprint : aim ? SPEED.aim : low ? SPEED.crouch : SPEED.walk, c = Math.cos(p.yaw), s = Math.sin(p.yaw), k = 1 - Math.exp(-dt * 11); p.vx += ((mx * c - mz * s) * top - p.vx) * k; p.vz += ((-mx * s - mz * c) * top - p.vz) * k;
    p.x += p.vx * dt; p.z += p.vz * dt; push(flat, p, .24); for (const m of [G.gunman, G.neighbour]) if (!m.dead) { const d = dist(p, m.p.pos); if (d < .5 && d > 0) { p.x += (p.x - m.p.pos.x) / d * (.5 - d); p.z += (p.z - m.p.pos.z) / d * (.5 - d); push(flat, p, .24); } }
    const sp = Math.hypot(p.vx, p.vz); p.bob += sp * dt; p.step += sp * dt; if (p.step > (run ? 1.05 : .78)) { p.step = 0; Sound.play('step'); const r = low ? 1.2 : run ? 8 : aim ? 2.6 : 3.8; G.gunman.hear({ x: p.x, z: p.z }, r, 'step'); }
    p.hurt += dt; if (p.hurt > 4.5 && !dead) p.hp = Math.min(100, p.hp + 22 * dt); if (dead) p.down = Math.min(1, p.down + dt * (1 + p.down * 4));
    p.wait -= dt; p.bloom = Math.max(0, p.bloom - dt * 2.6); if (mouse.fire) { mouse.fire = false; fire(); }
    if (p.reload) { p.reload += dt; const T = p.empty ? 2.2 : 1.75, cue = [[.32, 'magout'], [.98, 'magin'], [p.empty ? 1.62 : 9, 'slide']]; while (p.cues < 3 && p.reload > cue[p.cues][0]) Sound.play(cue[p.cues++][1]); if (p.reload > 1.2 && !p.loaded) { const n = Math.min(MAG + (p.empty ? 0 : 1) - p.mag, p.spare); p.mag += n; p.spare -= n; p.loaded = true; hud(); } if (p.reload > T) { p.reload = 0; p.loaded = false; } }
    if (!G.over) { G.gunman.update(dt); G.neighbour.update(dt); } else for (const m of [G.gunman, G.neighbour]) if (!m.p.limp) m.p.move.set(0, 0, 0);
    G.gunman.p.pose(dt); G.neighbour.p.pose(dt); if (flat.doors.some(d => d.open !== d.target)) { swingDoors(flat, dt); stale(); }
    for (const q of G.says) q.t -= dt; G.says = G.says.filter(q => q.t > 0); view.step(dt, at => Sound.play('shell', at));
    if (G.end && (G.end.t -= dt) < 0 && mode === 'play') report();
  }

  // ---- camera, gun and lights follow the world
  const key = (t, K) => { if (t <= K[0][0]) return K[0][1]; for (let i = 1; i < K.length; i++) if (t < K[i][0]) return K[i - 1][1] + (K[i][1] - K[i - 1][1]) * ease((t - K[i - 1][0]) / (K[i][0] - K[i - 1][0])); return K[K.length - 1][1]; };
  function look(dt) {
    const p = P(), e = eye(), a = ease(p.ads), sp = Math.hypot(p.vx, p.vz), b = p.bob * 4.1, amp = Math.min(1, sp / 2.5) * (1 - a * .75), steady = 1 - a * .6; const j = Math.min(p.rise, dt * .22 + p.rise * 10 * dt); p.rise -= j; p.pitch = clamp(p.pitch + j - (p.rise < .002 ? 0 : 0), -1.45, 1.45); p.settle = (p.settle || 0) + j; const back = Math.min(p.settle, p.settle * 5 * dt) * .65; if (p.wait < .02) { p.pitch -= back; p.settle -= back / .65; }
    cam.position.set(e.x, e.y + Math.abs(Math.sin(b)) * .022 * amp, e.z); cam.rotation.set(p.pitch - p.down * .25, p.yaw, -p.lean * .16 + Math.cos(b) * .004 * amp + p.down * .9); const fov = 68 - a * 13 + p.run * 5; if (Math.abs(cam.fov - fov) > .01) { cam.fov = fov; cam.updateProjectionMatrix(); } cam.updateMatrixWorld();
    const f = V(0, 0, -1).applyQuaternion(cam.quaternion), ahead = ray(flat, e, f, 12).find(h => h.s.kind !== 'glass'), gap = ahead ? ahead.t : 12; p.wall += ((gap < .62 ? (.62 - gap) / .4 : 0) - p.wall) * Math.min(1, dt * 10);
    const q = p.reload, spr = (x, v, k, d) => { v += (-x * k - v * d) * dt; return [x + v * dt, v]; };[p.kick, p.kickV] = spr(p.kick, p.kickV, 520, 30);[p.back, p.backV] = spr(p.back, p.backV, 900, 42); p.sx += (clamp(G.dx || 0, -.05, .05) - p.sx) * Math.min(1, dt * 12); p.sy += (clamp(G.dy || 0, -.05, .05) - p.sy) * Math.min(1, dt * 12); G.dx = G.dy = 0;
    const lift = q ? key(q, [[0, 0], [.25, 1], [1.25, 1], [p.empty ? 2.1 : 1.7, 0]]) : 0, br = Math.sin(G.t * 1.5) * .0012 * steady, g = gun.g, run = ease(p.run), w = clamp(p.wall, 0, 1);
    g.position.set(.062 * (1 - a) + Math.cos(b) * .006 * amp - p.sx * .22 * steady + run * -.03 - lift * .02, -.092 + a * .0713 + br - Math.abs(Math.sin(b)) * .007 * amp + p.sy * .2 * steady - run * .05 + lift * .035 - w * .03, -.34 - a * .02 + p.back * .55 + run * .05 + lift * .05 + w * .13);
    g.rotation.set(p.kick * (.95 - a * .35) + run * -.55 + lift * .42 + w * .5 + p.sy * .7 * steady, .018 * (1 - a) + p.sx * 1.1 * steady + run * .45 + lift * .22, p.sx * .8 * steady + run * .15 - lift * .5);
    p.slide = Math.max(0, p.slide - dt * 13); const lock = (!p.mag && !q) || (q && p.empty && q < 1.62); gun.slide.position.z = lock ? .026 : p.slide > 0 ? Math.sin(p.slide * Math.PI) * .028 : 0;
    const out = q ? key(q, [[.28, 0], [.52, 1], [.72, 1], [1.02, 0]]) : 0; gun.mag.position.set(-out * .02, -out * .24, out * .05); gun.left.position.set(q ? key(q, [[.05, 0], [.28, .012], [.52, -.03], [.72, -.03], [1.02, .012], [1.3, 0]]) : 0, q ? key(q, [[.05, 0], [.28, -.055], [.52, -.29], [.72, -.29], [1.02, -.055], [1.3, 0]]) : 0, q ? key(q, [[.05, 0], [.28, .02], [.52, .08], [.72, .08], [1.02, .02], [1.3, 0]]) : 0); g.updateMatrixWorld(true);
    G.flash = Math.max(0, (G.flash || 0) - dt); gun.flash.visible = G.flash > 0; view.flash.intensity = Math.max(0, view.flash.intensity - dt * 480); G.foeFlash = Math.max(0, (G.foeFlash || 0) - dt); carbine.flash.visible = G.foeFlash > 0;
    // Torch: it sits on the gun and lags a little behind your aim. Light bouncing off what it hits fills the room.
    const T = view.torch, o = g.localToWorld(V(0, -.045, -.16)), dir = V(-p.sx * .5 + run * -.25 + Math.sin(b) * .008 * amp, p.sy * .5 + p.kick * .5 - run * .5 + lift * .3, -1).normalize().applyQuaternion(cam.quaternion), ok = p.torch && !(p.hp <= 0 && p.down > .8); if (!clear(flat, e, o)) o.set(e.x, e.y - .06, e.z).addScaledVector(dir, .02); T.position.copy(o); T.target.position.copy(o).add(dir); T.target.updateMatrixWorld(); T.updateMatrixWorld();
    const hit = ray(flat, o, dir, 14).find(h => h.s.kind !== 'glass'), d = hit ? hit.t : 14, near = clamp(d * d / 12, .008, 1); T.intensity = ok ? 88 * near : 0; gun.lens.visible = p.torch; const B = view.bounce; if (hit) { B.position.copy(o).addScaledVector(dir, Math.max(.1, d - .35)); G.beam = ok ? B.position.clone() : null; } B.intensity = ok ? 1.5 * clamp(d / 2.5, .15, 1) / (1 + d * .1) : 0;
    const m = view.motes.material.uniforms; m.t.value = G.t; m.eye.value.copy(cam.position); m.o.value.copy(o); m.d.value.copy(dir); m.on.value = ok ? 1 : 0; m.far.value = d; m.px.value = view.rt.height;
    // The gunman's weapon and torch.
    const N = G.gunman.p; if (!N.limp) { carbine.g.position.copy(N.gunAt); carbine.g.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(V(), N.gunDir, V(0, 1, 0))); } else if (G.gunDrop && G.gunDrop.t < 3) { const D = G.gunDrop, c = carbine.g; D.t += dt; D.v.y -= 9.8 * dt; c.position.addScaledVector(D.v, dt); if (c.position.y < .035) { c.position.y = .035; D.v.set(D.v.x * .4, 0, D.v.z * .4); D.flat = true; } c.rotation.z += ((D.flat ? 1.5 : .8) - c.rotation.z) * Math.min(1, dt * 7); c.rotation.x += -c.rotation.x * Math.min(1, dt * 7); const h = { x: c.position.x, z: c.position.z }; push(flat, h, .12, .4); c.position.x = h.x; c.position.z = h.z; }
    carbine.g.updateMatrixWorld(true); const F = view.foeTorch, fo = carbine.g.localToWorld(V(.032, .05, -.4)), fd = V(0, 0, -1).applyQuaternion(carbine.g.quaternion); F.position.copy(fo); F.target.position.copy(fo).add(fd); F.target.updateMatrixWorld(); const facing = V(e.x, e.y, e.z).sub(fo).normalize().dot(fd); carbine.lens.material.color.setScalar(facing > .8 ? 6 + 40 * clamp((facing - .8) * 5, 0, 1) : 2);
    const n = G.neighbour; phone.visible = !!n.phone && !n.dead; if (phone.visible) { phone.position.copy(n.p.J.haR).add(V(0, .03, 0)); phone.lookAt(cam.position); view.phone.position.copy(phone.position).lerp(cam.position, .12); } view.phone.intensity = phone.visible ? .5 : 0;
    const fl = Math.sin(G.t * 9) + Math.sin(G.t * 23.7) > 1.62 ? .45 : 1; view.bulk.intensity = 7 * fl; view.bulkMat.color.set('#ffb070').multiplyScalar(2.4 * fl);
    p.flash = Math.max(0, (p.flash || 0) - dt * 1.8); const u = view.film.uniforms; u.time.value = G.t % 10; u.hurt.value = p.flash; u.low.value = clamp((70 - p.hp) / 100, 0, 1); u.aim.value = a; u.fade.value = p.hp <= 0 ? 1 - p.down * .75 : 1; Sound.ear = { x: e.x, z: e.z, yaw: p.yaw }; Sound.tick(dt, p.hp);
  }
  const phone = new THREE.Group();
  function paintHud(dt) {
    const p = P(), u = G.over ? null : target(); $('use').textContent = u ? `${matchMedia('(pointer:coarse)').matches ? 'Use' : 'F'}   ${u.text}` : ''; const s = G.says[0], h = $('say'), want = s ? `${s.who}: ${s.text}` : ''; if (h.dataset.v !== want) { h.dataset.v = want; h.textContent = ''; if (s) { const b = document.createElement('b'); b.textContent = `${s.who}: `; h.append(b, s.text); } }
    const gap = 7 + (Math.hypot(p.vx, p.vz) * 3.4 + p.bloom * 16 + 7) * (p.crouch > .5 ? .8 : 1), c = $('cross'); c.style.opacity = clamp(1 - p.ads * 2.5 - p.run * 3 - (p.reload ? 1 : 0), 0, 1); [...c.children].forEach((e, i) => { const v = i < 2; e.style.cssText = v ? `width:2px;height:9px;left:-1px;top:${i ? gap : -gap - 9}px` : `height:2px;width:9px;top:-1px;left:${i > 2 ? gap : -gap - 9}px`; });
    const H = G.hitFrom; if (H && (H.t -= dt) > 0) { $('from').style.opacity = Math.min(1, H.t); $('from').style.transform = `rotate(${-wrap(yawTo(p, H) - p.yaw)}rad)`; } else $('from').style.opacity = 0; $('torch').textContent = p.torch ? 'Torch on' : 'Torch off';
  }
  const hud = () => { $('mag').textContent = P().mag; $('mag').style.color = P().mag < 4 ? 'var(--red)' : ''; $('spare').textContent = P().spare; };

  // ---- menus and input
  function show(title, text, go, stats) { $('title').textContent = title; $('text').textContent = text; $('play').textContent = go; $('stats').hidden = !stats; $('stats').innerHTML = (stats || []).map(([a, b]) => `<div><b>${a}</b><span>${b}</span></div>`).join(''); $('panel').hidden = false; $('hud').hidden = true; $('pad').classList.remove('on'); keys.clear(); mouse.aim = mouse.fire = false; pad.x = pad.z = 0; $('play').focus({ preventScroll: true }); }
  function report() { mode = 'end'; document.exitPointerLock?.(); const s = G.stats, t = Math.round(G.t); show(G.end.title, G.end.text, 'Run it again', [[`${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`, 'time'], [s.shots, 'shots fired'], [s.shots ? `${Math.round(s.hits / s.shots * 100)}%` : 'none', 'on target']]); }
  function lock() { if (matchMedia('(pointer:coarse)').matches) return; try { const q = $('c').requestPointerLock?.(); q?.catch?.(() => {}); } catch {} }
  function play() { if (mode === 'load') return; Sound.start(); if (mode !== 'pause') { begin(); setTimeout(() => Sound.play('radio'), 300); } mode = 'play'; quiet = performance.now() + 250; $('panel').hidden = true; $('hud').hidden = false; $('pad').classList.add('on'); document.activeElement?.blur(); lock(); }
  function pause() { if (mode !== 'play' || G.over) return; mode = 'pause'; document.exitPointerLock?.(); show('Paused', 'Take a breath. He will still be there.', 'Resume'); }
  $('play').onclick = play; $('sens').oninput = e => { sens = e.target.value / 100; save(); }; $('vol').oninput = e => { Sound.setVol(e.target.value / 100); save(); };
  document.addEventListener('pointerlockchange', () => { const now = document.pointerLockElement === $('c'); if (locked && !now && mode === 'play') pause(); locked = now; quiet = performance.now() + 80; }); addEventListener('blur', pause); document.addEventListener('visibilitychange', () => document.hidden && pause());
  const turn = (dx, dy, k) => { const p = P(), z = k * sens * (1 - ease(p.ads) * .35); if (p.hp <= 0) return; p.yaw -= dx * z; p.pitch = clamp(p.pitch - dy * z, -1.45, 1.45); G.dx = (G.dx || 0) + dx * z; G.dy = (G.dy || 0) + dy * z; };
  addEventListener('mousemove', e => { if (performance.now() < quiet) return; if (mode === 'play' && Math.abs(e.movementX) < 400) turn(e.movementX, e.movementY, .0021); });
  $('c').addEventListener('mousedown', e => { if (mode !== 'play') return; if (!locked) lock(); if (e.button === 0) mouse.fire = true; if (e.button === 2) mouse.aim = true; }); addEventListener('mouseup', e => { if (e.button === 2) mouse.aim = false; }); addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('keydown', e => {
    if (e.code === 'KeyP' && !e.repeat) { if (mode === 'play') pause(); else if (mode === 'pause') play(); return; } if (e.code === 'Escape' && !locked && !e.repeat) return pause(); if (mode !== 'play' || e.ctrlKey || e.metaKey) return; if (!['Tab', 'F5', 'F12'].includes(e.code)) e.preventDefault(); keys.add(e.code); if (e.repeat || G.over) return;
    if (e.code === 'KeyR') reload(); if (e.code === 'KeyF') use(); if (e.code === 'KeyT') torch(); if (e.code === 'KeyC') P().low = !P().low; if (e.code.startsWith('Shift')) P().low = false;
  }); addEventListener('keyup', e => keys.delete(e.code));
  const torch = () => { P().torch = !P().torch; Sound.play('click'); };
  const tap = (id, f) => $(id).addEventListener('pointerdown', e => { e.preventDefault(); if (mode === 'play') f(e); }); let ox = 0, oy = 0; const stick = e => { const r = $('stick').getBoundingClientRect(), x = clamp((e.clientX - r.left - 62) / 46, -1, 1), y = clamp((e.clientY - r.top - 62) / 46, -1, 1); pad.x = x; pad.z = -y; $('stick').firstElementChild.style.transform = `translate(${x * 36}px,${y * 36}px)`; };
  tap('stick', e => { $('stick').setPointerCapture(e.pointerId); stick(e); }); $('stick').onpointermove = e => e.buttons && stick(e); $('stick').onpointerup = $('stick').onpointercancel = () => { pad.x = pad.z = 0; $('stick').firstElementChild.style.transform = ''; };
  const drag = id => { let on = null; tap(id, e => { on = e.pointerId; ox = e.clientX; oy = e.clientY; $(id).setPointerCapture(on); if (id === 'bFire') mouse.fire = true; }); $(id).addEventListener('pointermove', e => { if (e.pointerId !== on || mode !== 'play') return; turn(e.clientX - ox, e.clientY - oy, .0056); ox = e.clientX; oy = e.clientY; }); }; drag('look'); drag('bFire');
  tap('bAim', () => { mouse.aim = !mouse.aim; }); tap('bReload', reload); tap('bUse', use); tap('bCrouch', () => { P().low = !P().low; }); tap('bTorch', torch); tap('bPause', pause);

  // ---- loading, then the frame loop
  let slow = 0, frames = 0;
  function frame_(now) {
    requestAnimationFrame(frame_); const raw = (now - last) / 1000; last = now; const dt = clamp(raw, 0, .05); if (!G) return;
    if (mode === 'play') { step(dt); paintHud(dt); } else if (mode === 'title') { G.t += dt; const p = P(); p.x = -.95; p.z = 6.9; p.yaw = Math.sin(G.t * .3) * .05 - .12; p.pitch = Math.sin(G.t * .4) * .015 - .03; G.gunman.p.pose(dt); G.neighbour.p.pose(dt); } else if (mode === 'pause') return;
    look(dt); view.draw(true);
    if (mode === 'play' && raw < .5) { slow = slow * .97 + raw * .03; if (++frames > 90 && slow > .024 && view.scale > .7) { view.scale = Math.max(.7, view.scale * .82); view.size(); frames = 0; } } // drop sharpness before dropping frames
  }
  async function load() {
    mats = {}; const names = Object.keys(PAINTERS), rest = () => new Promise(r => setTimeout(r)); for (let i = 0; i < names.length; i++) { $('play').textContent = `Loading ${Math.round(i / (names.length + 3) * 100)}%`; await rest(); mats[names[i]] = PAINTERS[names[i]](); } $('play').textContent = 'Loading 90%'; await rest();
    mats.fabric = mats.cloth.clone(); mats.flesh = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .62 }); view.scene.add(buildScene(flat, mats)); view.light(); await rest(); gun = buildPistol(mats); cam.add(gun.g); carbine = buildCarbine();
    const slab = new THREE.Mesh(softBox(.074, .15, .009, .004), new THREE.MeshStandardMaterial({ color: '#111', roughness: .3 })), scr = new THREE.Mesh(new THREE.PlaneGeometry(.066, .138), new THREE.MeshBasicMaterial({ color: '#c4dcff' })); scr.material.color.multiplyScalar(1.6); scr.position.z = .006; phone.add(slab, scr); phone.visible = false; view.scene.add(phone);
    const base = { gloveColor: '#1f1f1e', shoeColor: '#26221f', soleColor: '#0e0e0e' }; looks = {
      gunman: [{ ...base, mask: true, vest: true, bulk: 1.08, topColor: '#3f454b', legsColor: '#4d493e', skinColor: '#b98a6c', vestColor: '#2e3129', pouchColor: '#373a30', maskColor: '#202123' }, { ...base, hood: true, hair: 1, bulk: 1.08, topColor: '#34383c', legsColor: '#2f3a4c', skinColor: '#a87a5c', hairColor: '#1c1512' }, { ...base, hood: true, mask: true, bulk: 1.05, topColor: '#454a3a', legsColor: '#33373c', skinColor: '#c79a7c', maskColor: '#2a2422' }],
      neighbour: [{ hood: true, hair: 1, bulk: 1.05, topColor: '#7c6a4a', stripeColor: '#3a3430', legsColor: '#33415a', skinColor: '#c49a7a', hairColor: '#2a1e18', shoeColor: '#8a8a86', soleColor: '#ccc' }, { hair: 2, bulk: .96, topColor: '#8fa3a8', stripeColor: '#8c3a34', legsColor: '#3c3a44', skinColor: '#8a5c42', hairColor: '#15100e', shoeColor: '#6a5a4c', soleColor: '#aaa' }, { hair: 1, bulk: 1.1, topColor: '#3f6a78', stripeColor: '#c9c2ae', legsColor: '#54493c', skinColor: '#d0a88c', hairColor: '#8a857c', shoeColor: '#5a4030', soleColor: '#222' }] };
    begin(); mode = 'title'; view.draw(true); $('play').disabled = false; $('play').textContent = 'Go in'; requestAnimationFrame(frame_); if (matchMedia('(pointer:coarse)').matches) $('text').textContent += ' Drag to look. Push the stick all the way up to sprint.';
  }
  load(); window.blackout = { get G() { return G; }, get mode() { return mode; }, view, flat, begin, step, look, fire, keys, mouse, use, get gun() { return gun; }, get carbine() { return carbine; } }; // for tests
}
