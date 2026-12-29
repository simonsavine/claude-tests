// The game itself: loading, input, moving, shooting, and how a run starts and ends.
{
  const $ = id => document.getElementById(id), V = v3, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), ease = x => x * x * (3 - 2 * x), KEY = 'blackout-1';
  const SPEED = { walk: 2.5, aim: 1.35, crouch: 1.25, sprint: 4.3 }, MAG = 15, LONGMAG = 20, DAMAGE = { head: 120, chest: 38, leg: 19, arm: 16 }, PLATE = .38, // PLATE: how much of a chest hit gets through body armour
    THROUGH = { glass: .92, cloth: .7, plaster: .62, wood: .6 };
  const view = new View($('c')), cam = view.cam, floors = PLANS.map((_, i) => { usePlan(i); const flat = makeFlat(); return { flat, nav: makeNav(flat), deck: [] }; }); let flat = floors[0].flat, nav = floors[0].nav, floor = 0, run = null, well, gun, rifles, mats, looks, G = null, mode = 'load', fresh = false, last = 0, locked = false, quiet = 0, sens = 1;
  const keys = new Set(), mouse = { fire: false, aim: false, held: false }, pad = { x: 0, z: 0, run: false, hold: false, sight: 0 }, touch = matchMedia('(pointer:coarse)').matches;
  try { const s = JSON.parse(localStorage.getItem(KEY)) || {}; sens = s.sens || 1; Sound.vol = s.vol ?? .8; Words.lang = s.lang || (/^fr/i.test(navigator.language) ? 'fr' : 'en'); } catch {} $('sens').value = sens * 100; $('vol').value = Sound.vol * 100;
  let level = 'normal'; try { const s = JSON.parse(localStorage.getItem(KEY)); if (LEVELS[s?.level]) level = s.level; } catch {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ sens, vol: Sound.vol, lang: Words.lang, level })); } catch {} };

  // ---- a run
  // A run goes up through three floors. Only the floor you are on exists, always at height 0; the stairwell looks the same on every storey, so
  // the change happens out of sight, on the half landing. Reaching a new floor saves your place.
  const saved = () => { try { const r = JSON.parse(localStorage.getItem(KEY + '-run')); return r && r.floor > 0 && r.floor < MISSION.length ? r : null; } catch { return null; } }, keep = r => { try { r ? localStorage.setItem(KEY + '-run', JSON.stringify(r)) : localStorage.removeItem(KEY + '-run'); } catch {} };
  // Best times, one for each difficulty, and today's daily run. Days are plain numbers, 20261228.
  const dayOf = d => d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(), date = n => new Date(Math.floor(n / 10000), Math.floor(n / 100) % 100 - 1, n % 100), today = () => dayOf(new Date()), ruleOf = day => day ? RULES[date(day).getDay()] : {};
  const bests = () => { try { return JSON.parse(localStorage.getItem(KEY + '-best')) || {}; } catch { return {}; } }, streak = b => { const y = date(today()); y.setDate(y.getDate() - 1); return b.day === today() || b.day === dayOf(y) ? b.streak || 0 : 0; };
  function record(r) { // a finished run. Returns the best time it had to beat, if there was one
    const b = bests(), at = r.day ? 'today' : r.low, old = r.day && b.day !== r.day ? null : b[at] ?? null; if (r.day && b.day !== r.day) { const y = date(r.day); y.setDate(y.getDate() - 1); b.streak = b.day === dayOf(y) ? (b.streak || 0) + 1 : 1; b.day = r.day; }
    b[at] = old === null ? r.time : Math.min(old, r.time); try { localStorage.setItem(KEY + '-best', JSON.stringify(b)); } catch {} return old;
  }
  const seeded = n => () => { n = n + 0x6D2B79F5 | 0; let t = Math.imul(n ^ n >>> 15, 1 | n); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; // the same numbers for everyone who starts from the same one
  const newRun = (day = 0) => ({ rifle: 0, bangs: FLASH.start, day, level: day ? 'normal' : level, low: day ? 'normal' : level, floor: 0, time: 0, shots: 0, hits: 0, met: 0, stopped: 0, killed: 0, loose: 0, falls: 0, mag: MAG, spare: ruleOf(day).spare ?? 45 });
  let flatWas = -1; const holdRun = () => { flatWas = pick([0, 1, 2].filter(i => i !== flatWas)); return { ...newRun(), hold: true, floor: flatWas }; }, rangeRun = () => ({ ...newRun(), range: true, floor: PLANS.findIndex(q => q.targets) }), brief = () => run?.range ? RANGE : run?.hold ? HOLD : MISSION[floor]; // hold out: a different flat each time
  function setFloor(i) {
    floor = i; usePlan(i); ({ flat, nav } = floors[i]); floors.forEach((f, k) => { if (!f.group) return; f.group.visible = k === i; f.door.visible = k === i; });
    for (const d of flat.doors) { d.open = d.target = 0; d.firm = false; placeDoor(d); } swingDoors(flat, 0); flat.lift.open = flat.lift.target = 0; slideLift(flat, 0); flat.lift.show(0); if (flat.key) flat.key.visible = true; well?.show((MISSION[i] || RANGE).storey);
    const L = PLAN.lamps[0]; if (view.bulk) { view.bulk.position.set(...L ? [L.x, 1.94, L.z] : [-1.5, 2.15, 5.6]); view.bulk.distance = L ? 13 : 14; stale(); }
  }
  function begin(i = 0, climbed = null) { // climbed: you, and anyone still on the stairs behind you, as you were on the floor below
    run ||= newRun(); const M = run.range ? RANGE : run.hold ? HOLD : MISSION[i], old = G, men = climbed?.men || [], R = ruleOf(run.day), D = LEVELS[run.level] || LEVELS.normal, rnd = run.day ? seeded(run.day * 10 + i) : Math.random, pick = a => a[Math.floor(rnd() * a.length)], mix = a => a.map(v => [rnd(), v]).sort((a, b) => a[0] - b[0]).map(v => v[1]), count = (M.men || 0) + (R.men || 0);
    if (old) for (const m of [...old.gunmen, old.neighbour, ...old.bodies]) if (m && !men.includes(m)) m.p.remove(); if (old) { for (const c of old.cans) c.m.removeFromParent(); for (const m of old.marks) m.remove(); }
    const move = o => { if (climbed && o.position.z > WELL.z0) { o.position.y -= STOREY; return true; } o.removeFromParent(); return false; }; view.marks = view.marks.filter(move); view.shells = view.shells.filter(q => move(q.m)); view.puffs = view.puffs.filter(q => move(q.s)); view.holes = [];
    if (!climbed) Sound.hush(); setFloor(i);
    const F = floors[i], rooms = [...new Set(POSTS.map(p => p.room))].filter(r => r !== 'hall'); if (!F.deck.length) { F.deck = mix(rooms); if (F.deck[0] === F.last) F.deck.push(F.deck.shift()); } F.last = run.day ? pick(rooms) : F.deck.shift(); // rooms are dealt like cards, so he turns up everywhere before he repeats
    const posts = [pick(POSTS.filter(p => p.room === F.last))]; while (posts.length < count) { const free = POSTS.filter(q => q.room !== 'hall' && posts.every(p => dist(p, q) > 2)), away = free.filter(q => posts.every(p => p.room !== q.room)); posts.push(pick(away.length ? away : free)); }
    const hides = HIDES.filter(h => posts.every(p => p.room !== h.room)), hide = M.hide && pick(hides.length ? hides : HIDES), front = WALLS[1].holes[0], at = run.range ? PLAN.start : run.hold ? { x: 1.1, z: (front.a + front.b) / 2, yaw: Math.PI / 2 } : i ? { x: -.75, z: 10.25, yaw: 0 } : START, p = climbed?.player || { x: at.x, y: 0, z: at.z, yaw: at.yaw + .0007, pitch: 0, hp: 100, torch: true, crouch: 0, lean: 0, vx: 0, vz: 0, hurt: 99, mag: run.mag, spare: run.spare, rifle: run.rifle || 0, bangs: run.bangs ?? FLASH.start, toss: 0, blind: 0, hands: run.rifle ? 'long' : 'short', swap: 0, reload: 0, ads: 0, run: 0, wait: 0, step: 0, bob: 0, bloom: 0, kick: 0, kickV: 0, back: 0, backV: 0, rise: 0, wall: 0, slide: 0, sx: 0, sy: 0, down: 0 }; if (climbed) { p.y -= STOREY; p.toss = 0; }
    G = { flat, nav, floor: i, t: 0, over: false, rule: R, power: !R.blown, glow: 1, skill: M.skill * D.skill, bold: M.bold * D.bold, harm: M.harm * D.harm * (R.hurt || 1), cans: [], marks: [], range: !!run.range, stage: run.hold ? 'hold' : i === 1 ? 'key' : 'in', lift: { t: 0, hum: 0 }, stats: { shots: 0, hits: 0 }, says: climbed ? old.says : [], bodies: [], player: p, sound: (n, at) => Sound.play(n, at, at && !clear(flat, G.eye(), { x: at.x, y: (at.y || 0) + 1.2, z: at.z })), say: (who, text, line, at) => { const s = line ? Sound.speak(who.split(',')[0].replace('Witness', 'Neighbour'), line, at, at && !clear(flat, G.eye(), { x: at.x, y: (at.y || 0) + 1.5, z: at.z }), Words.woman) : 0; G.says = [{ who, text, t: Math.max(3.2, s + .8) }]; }, eye, light, dark, thin, fuse, beamSeenBy, openDoor, gunmanFires, laidDown };
    const cl = mats.fabric, hand = mix(looks.gunman), B = pick(looks.neighbour), free = rifles.filter(r => !men.some(m => m.rifle === r)); for (const r of free) r.g.removeFromParent();
    const man = (at, q = {}) => { const look = q.plate ? looks.plate : hand[G.gunmen.length % hand.length], m = Object.assign(new Gunman(G, new Person(view.scene, { ...look, armed: true, cloth: cl, flesh: mats.flesh }), at), { rifle: free.shift(), spark: 0, ...q }); view.scene.add(m.rifle.g); G.gunmen.push(m); return m; };
    for (const m of men) { m.g = G; m.p.lower(STOREY); m.path = []; if (m.last) m.last.y = (m.last.y || 0) - STOREY; if (m.dropped) m.rifle.g.position.y -= STOREY; m.followed = true; } G.gunmen = []; for (const q of run.hold || run.range ? [] : posts) man({ ...q, yaw: rnd() * 6 }); if (run.hold) { G.man = man; G.free = free; G.hold = { n: 0, held: 0 }; wave(1); } if (run.range) { man(LIFT.stand, { away: true }); G.marks = PLAN.targets.map(t => new Mark(view.scene, { yaw: -Math.PI / 2, ...t })); G.rack = { rifle: free.shift() }; const g = G.rack.rifle.g, b = FURNITURE.find(f => f.k === 'bench'); view.scene.add(g); g.visible = true; g.position.set(b.x, b.h + .03, b.z + .1); g.rotation.set(0, .35, Math.PI / 2); g.updateMatrixWorld(true); } if (M.lift || run.loose > 0 && M.hide === 'Witness') G.lifter = man(LIFT.stand, { away: true, late: !M.lift }); if (M.stairs) G.above = man({ x: -.3, y: STOREY, z: 10.7, yaw: Math.PI }, { away: true });
    G.gunmen.unshift(...men); if (M.hide) { Words.woman = B.hair > 1; G.neighbour = new Neighbour(G, new Person(view.scene, { ...B, cloth: cl, flesh: mats.flesh }), hide); G.neighbour.who = M.hide; } else G.neighbour = null;
    for (const m of [...G.gunmen, G.neighbour]) if (m && !m.p.limp) m.p.pose(.001);
    if (well) for (const [k, open] of [['up', 0], ['down', climbed ? 1 : 0]]) { well.gates[k].open = well.gates[k].target = open; } if (well) well.gates.up.theirs = !!run.hold; well?.step(0); view.foeTorch.intensity = 42; $('goal').textContent = ''; run.floor = i; run.mag = p.mag; run.spare = p.spare; run.rifle = p.rifle; run.bangs = p.bangs; if (gun) inHands(p.hands); if (!climbed) { land(); G.says = [{ who: 'Radio', text: M.radio[0], t: 6.5 }]; } hud();
  }
  function land() { // you have reached the floor itself: this is where you start again if it goes wrong
    const M = brief(); G.landed = true; goal(M.goal); if (G.rule.alert) for (const m of G.gunmen) if (!m.away && !m.down && m.state === 'patrol') { const F = WALLS[1].holes[0]; m.state = 'listen'; m.wait = 1 + Math.random() * 2; m.last = { x: .9, y: 0, z: (F.a + F.b) / 2 }; m.rethink(); } if (floor && !run.hold && !run.range) { run.mag = P().mag; run.spare = P().spare; run.bangs = P().bangs; run.rifle = P().rifle; if (!run.day) keep(run); } if (well) well.gates.down.target = 0;
  }
  function climb_() { // past the half landing: the floor below goes, the next one takes its place
    const old = G, p = P(), here = old.gunmen.filter(m => !m.away && inWell(m.p.pos)); tally(); begin(floor + 1, { player: p, men: here });
  }
  function tally() { // add this floor to the run
    const met = G.gunmen.filter(m => !m.away && !m.counted); for (const m of met) { if (m.down) { run.stopped++; m.counted = true; if (m.dead && !m.slept) run.killed++; } else if (!inWell(m.p.pos)) run.loose++; if (!m.met) { run.met++; m.met = true; } } run.time += G.end ? G.end.at : G.t; run.shots += G.stats.shots; run.hits += G.stats.hits; G.stats = { shots: 0, hits: 0 }; G.t = 0;
  }
  const away = (m, yes) => { m.away = yes; }; // waiting out of sight, in the lift or on the stairs above
  const goal = text => { $('goal').textContent = T(text); $('goal').style.opacity = 1; G.fresh = G.t; }, people = () => { const l = G.gunmen.filter(m => !m.away); if (G.neighbour && !G.neighbour.gone) l.push(G.neighbour); return l; };
  const P = () => G.player, eye = () => { const p = P(), h = 1.62 - ease(p.crouch) * .6 - p.down * 1.25, l = p.lean * .36; return { x: p.x + Math.cos(p.yaw) * l, y: p.y + h - Math.abs(p.lean) * .05, z: p.z - Math.sin(p.yaw) * l }; };
  const stale = () => { view.moon.shadow.needsUpdate = true; view.bulk.shadow.needsUpdate = true; };
  function light() { // how well lit you are, from .3 in the dark to 1 under a lamp
    const e = eye(), p = P(), at = { x: e.x, y: p.y + (e.y - p.y) * .7, z: e.z }; if (inWell(e)) return Math.abs(p.y) < .9 ? .65 : .3; const b = view.bulk.position; if (G.power && Math.hypot(b.x - e.x, b.z - e.z) < 9 && clear(flat, at, b)) return PLAN.lamps[0] ? 1 : .75;
    const d = view.moon.position.clone().sub(view.moon.target.position).normalize(); return ray(flat, at, d, 9).some(h => h.s.kind !== 'glass') ? .3 : .75;
  }
  const spent = () => run.time + (G.end ? G.end.at : G.t), told = s => `${Math.floor(s / 60)}:${String(Math.floor(s) % 60).padStart(2, '0')}`, clock = () => told(G.rule.limit && !G.over ? Math.max(0, G.rule.limit - spent()) : spent()); // stops the moment the run is decided
  const dark = m => !G.power && !inWell(m.p.pos);
  function thin(a, b) { const d = V(b.x - a.x, b.y - a.y, b.z - a.z), l = d.length(); let k = 1, n = 0; for (const h of ray(flat, a, d.divideScalar(l), l)) { if (h.s.thin) continue; k *= THROUGH[h.s.kind] || 0; n++; } return n > 0 && k > .3; } // could a bullet get from one to the other through what is between them?
  function fuse(on) { // the fuse box: on the middle floor it runs their lamps, elsewhere the light in the corridor
    G.power = on; const at = { x: METER.x, z: METER.z }; G.sound('breaker', at); if (on || G.over) return; const men = G.gunmen.filter(m => !m.down && !m.away && ['patrol', 'listen'].includes(m.state)).sort((a, b) => dist(a.p.pos, at) - dist(b.p.pos, at)); men[0]?.fix();
  }
  function beamSeenBy(m) { const b = G.beam; return b && m.sees({ x: b.x, y: b.y, z: b.z }) && Math.abs(wrap(yawTo(m.p.pos, b) - m.p.yaw)) < 1.2 && dist(b, m.p.pos) < 5; }
  function barge(wx, wz) { // run at a closed door that opens away from you and your shoulder takes it. Anyone just behind it gets it in the face
    const p = P(); if (G.over || p.run < .75 || Math.abs(p.y) > .5) return; const l = Math.hypot(wx, wz) || 1;
    const d = flat.doors.find(d => { if (d.target || d.open > .02 || d.metal || d.locked) return false; const X = d.axis === 'x', to = X ? d.at - p.x : d.at - p.z, u = X ? p.z : p.x; return to * d.side > 0 && Math.abs(to) < .42 && u > d.a && u < d.b && (X ? wx : wz) / l * d.side > .6; }); if (!d) return;
    const X = d.axis === 'x', at = X ? { x: d.at, z: (d.a + d.b) / 2 } : { x: (d.a + d.b) / 2, z: d.at }; d.target = 1; d.waits = Math.sign((X ? p.x : p.z) - d.at); d.speed = 7; G.opened = true; p.run = .2; p.kickV += 1.6; p.rise += .02; buzz(45, .8); G.sound('bash', at);
    for (const m of G.gunmen) if (!m.away && !m.down) { const q = m.p.pos, in_ = ((X ? q.x : q.z) - d.at) * d.side, u = X ? q.z : q.x; if (in_ > 0 && in_ < 1.25 && u > d.a - .35 && u < d.b + .35) { m.p.flinch = 1; m.dazzle(1.5, spotOf(p)); } else m.hear(spotOf(p), 14, 'shout'); }
  }
  function openDoor(d, by, range, quiet) { d.target = d.target ? 0 : 1; d.waits = by === P() ? Math.sign((d.axis === 'x' ? by.x : by.z) - d.at) : 0; d.speed = quiet ? 1.1 : 2.6; const at = d.axis === 'x' ? { x: d.at, z: (d.a + d.b) / 2 } : { x: (d.a + d.b) / 2, z: d.at }; if (d.target) G.sound('latch', at); if (!quiet) G.sound('creak', at); if (by === P()) for (const m of people()) m.hear(at, quiet ? 2.6 : 7.5, 'door'); }

  // ---- bullets
  function bullet(o, d, power, from) { // walk the shot through everything in its way
    const hits = ray(flat, o, d, 40); let body = null;
    if (from === 'player') for (const m of people()) { const h = m.p.hit(o, d); if (h && (!body || h.t < body.t)) body = { ...h, m }; } else { const N = G.neighbour, h = hitPlayer(o, d), n = N && N.out && !N.dead && !N.gone ? N.p.hit(o, d) : null; if (h) body = { t: h, me: true }; if (n && (!h || n.t < h)) body = { ...n, m: N }; } if (from === 'player') for (const m of G.marks) { const h = m.hit(o, d); if (h && (!body || h.t < body.t)) body = { ...h, board: m }; }
    for (const h of hits) {
      if (body && body.t < h.t) break; const at = o.clone().addScaledVector(d, h.t), n = V(h.n.x, h.n.y, h.n.z), k = h.s.kind; if (h.s.thin) continue; if (h.t < .02 && k !== 'brick') continue;
      view.mark(k, at, n, { brick: .09, plaster: .085, glass: .2, cloth: .035 }[k] || .05, h.s.door?.mesh); const c = { wood: '#6b5038', metal: '#777', glass: '#9ab', cloth: '#666', floor: '#6a5a48' }[k] || '#a59c8c'; for (let i = 0; i < 3; i++) view.puff(at, n.clone().multiplyScalar(.6 + Math.random()).add(V(Math.random() - .5, Math.random() - .3, Math.random() - .5).multiplyScalar(.5)), new THREE.Color(c).multiplyScalar(.5), .05 + Math.random() * .06, .5 + Math.random() * .5, .5);
      if (from !== 'player' || h.t > .5) Sound.play(k === 'metal' ? 'metalhit' : k === 'glass' ? 'glass' : 'impact', at); if (!THROUGH[k]) { power = 0; break; } power *= THROUGH[k]; const out = o.clone().addScaledVector(d, h.out); if (k !== 'cloth') view.mark(k, out, n.clone().negate(), .07, h.s.door?.mesh); if (k === 'plaster') view.hole(at, out); if (power < .25) { power = 0; break; }
    }
    if (!body || !power) return; const at = o.clone().addScaledVector(d, body.t); if (body.board) return struck(body.board, body.part, power, at, d); if (body.me) return wound(28 * power * G.harm, o);
    const m = body.m, plate = m.plate && body.part === 'chest'; // body armour stops most of it
    if (plate && m.dead && m.p.limp) return; if (plate) { Sound.play('metalhit', at); for (let i = 0; i < 4; i++) view.puff(at, d.clone().multiplyScalar(-.8).add(V(Math.random() - .5, Math.random() - .2, Math.random() - .5)), '#5a5a55', .03 + Math.random() * .04, .4 + Math.random() * .3, .6); if (from === 'player') G.stats.hits++; m.hurt(DAMAGE.chest * PLATE * power * (G.rule.hurt || 1), d, true); landed(m, from, at, 'plate'); if (m.dead && !m.p.limp) fell(m, at, d); if (!run.plate && !m.dead) { run.plate = true; const g = G; setTimeout(() => { if (G === g && !G.over) { Sound.play('radio'); G.say('Radio', 'He\'s wearing body armour. Go for the head or the legs.', 'radio_plate'); } }, 500); } if (!(m.gave && G.t - m.gave > .9 && from === 'player')) return; return finish(false, ...ENDS.gaveUp); }
    Sound.play('flesh', at); for (let i = 0; i < 4; i++) view.puff(at, d.clone().multiplyScalar(-.4).add(V(Math.random() - .5, Math.random() - .3, Math.random() - .5)), '#2c0604', .05 + Math.random() * .05, .35 + Math.random() * .3, .75);
    const behind = ray(flat, at, d, 2.4).find(h => h.s.kind !== 'glass' && !h.s.thin); if (behind) view.mark('blood', at.clone().addScaledVector(d, behind.t), V(behind.n.x, behind.n.y, behind.n.z), .22 + Math.random() * .2, behind.s.door?.mesh);
    if (m !== G.neighbour) { if (!m.dead || !m.p.limp) { const over = m.gave && G.t - m.gave > .9; G.stats.hits++; m.hurt((DAMAGE[body.part] + (DAMAGE[body.behind] || 0) * .6) * power * (G.rule.hurt || 1), d); landed(m, from, at, 'hit'); if (m.dead) fell(m, at, d); if (over && from === 'player') finish(false, ...ENDS.gaveUp); } }
    else if (from !== 'player') { m.hurt(26 * power); if (m.dead) { fell(m, at, d); finish(false, ...ENDS.lost[m.who]); } }
    else if (!m.dead) { m.dead = true; Sound.hush('Neighbour'); fell(m, at, d); finish(false, ENDS.shot[m.who], m.phone ? ENDS.phone : ENDS.empty); }
  }
  const landed = (m, from, at, kind) => { if (from === 'player' && !m.gave && clear(flat, eye(), at)) UI.hit(m.dead ? 'down' : kind); }; // hits are only confirmed on someone you can see, never through a wall
  function fell(m, at, d) {
    m.p.drop(flat, at, d, .034); setTimeout(() => G && Sound.play('fall', m.p.pos), 420); if (m === G.neighbour) return; if (!m.dropped) m.dropped = { v: V(d.x * .8, .6, d.z * .8), t: 0 }; if (G.over) return; Sound.hush('Gunman'); if (!m.gave) stopped(m);
  }
  function stopped(m) { // the radio's answer to one more man down
    const g = G, M = brief(); if (G.hold) return; setTimeout(() => { if (G !== g || G.over) return; const left = G.gunmen.some(q => !q.down && !q.away), say = left ? M.more : M.first && !G.neighbour?.out && !G.first ? M.first[m.dead ? 0 : 1] : M.clear; G.first = true; if (!say || G.stage === 'climb' && floor === 0) return; Sound.play('radio'); G.say('Radio', ...say); }, 1900);
  }
  function laidDown(m) { const f = V(0, 0, -1).applyAxisAngle(V(0, 1, 0), m.p.yaw); m.dropped = { v: V(f.x * .7, .3, f.z * .7), t: 0 }; setTimeout(() => Sound.play('magfall', m.p.pos), 380); stopped(m); }

  // ---- flashbangs. The bang gives away where it went off, not where you are.
  function toss() { const p = P(); if (G.over || p.hp <= 0 || !p.bangs || p.toss || p.hit || p.swap || p.reload) return; p.toss = .0001; p.thrown = false; mouse.fire = false; Sound.play('pin'); }
  function lob() { // it leaves your hand
    const p = P(), e = eye(), f = V(0, 0, -1).applyQuaternion(cam.quaternion), r = V(1, 0, 0).applyQuaternion(cam.quaternion), o = V(e.x, e.y, e.z), at = o.clone().addScaledVector(f, .3).addScaledVector(r, -.14); if (!clear(flat, e, at)) at.copy(o);
    const m = buildCanister(); m.traverse(q => { q.castShadow = true; }); view.scene.add(m); G.cans.push(new Canister(m, at, f.multiplyScalar(FLASH.speed).add(V(p.vx, FLASH.loft, p.vz)))); if (!G.range) p.bangs--; Sound.play('cloth'); hud();
  }
  function bang(at) {
    const e = eye(), p = P(), open = [.1, .8].some(h => clear(flat, { x: at.x, y: at.y + h, z: at.z }, e)), low = { x: at.x, y: at.y + .12, z: at.z }; Sound.play('bang', at, !open); view.flash.position.set(low.x, low.y + .15, low.z); view.flash.intensity = open ? 230 : 40; G.shine = .12;
    for (let i = 0; i < 9; i++) view.puff(V(low.x, low.y, low.z), V(Math.random() - .5, Math.random() * .8, Math.random() - .5).multiplyScalar(2.4), '#8a8c8c', .16 + Math.random() * .14, 1.6 + Math.random() * 1.6, .3); if (at.y < .2 && !inWell(at)) view.mark('cloth', V(at.x, 0, at.z), V(0, 1, 0), .3);
    let caught = 0, longest = 0; for (const m of G.gunmen) if (!m.away && !m.down) { const t = FLASH.stun * dazzle(flat, at, m.eye(), m.p.yaw); if (t) m.dazzle(t, at); else m.hear(at, 99, 'shot'); }
    for (const m of G.marks) if (!m.dead) { const t = FLASH.stun * dazzle(flat, at, { x: m.x, y: 1.6, z: m.z }, m.yaw + Math.PI); if (t) { m.dazed = t; caught++; longest = Math.max(longest, t); } } if (G.range) goal(caught ? T('Dazzled: {n}, for up to {s} seconds.').replace('{n}', caught).replace('{s}', longest.toFixed(1).replace('.', Words.lang === 'fr' ? ',' : '.')) : 'It didn\'t reach anyone.');
    const N = G.neighbour; if (N && !N.gone) { N.hear(at, 99, 'shot'); if (dazzle(flat, at, N.eye(), N.p.yaw)) N.scare = FLASH.stun; }
    const k = dazzle(flat, at, e, p.yaw); if (k && p.hp > 0) { p.blind = Math.max(p.blind, FLASH.blind * k); Sound.deaf = Math.max(Sound.deaf || 0, p.blind); Sound.play('ringing', null, 1 + p.blind); buzz(90, 1); p.kickV += 1.2; }
  }
  function flying(dt) { // your throwing hand, and everything in the air
    const p = P(); p.blind = Math.max(0, p.blind - dt); if (p.toss) { p.toss += dt; if (!p.thrown && p.toss >= FLASH.let_go) { p.thrown = true; if (p.hp > 0 && !G.over) lob(); } if (p.toss > FLASH.time) { p.toss = 0; if (p.hands === 'long') gun.left.pose(HANDS.fore); gun.idle = false; } }
    for (const c of G.cans) if (c.step(flat, dt, (at, kind, k) => { Sound.play('canister', at); if (k > .3) for (const m of G.gunmen) if (!m.away) m.hear(at, 4.5, 'door'); })) { c.gone = true; c.m.removeFromParent(); bang(c.at); } G.cans = G.cans.filter(c => !c.gone);
  }
  // ---- the practice range
  function struck(m, part, power, at, d) {
    const plate = m.at.plate && part === 'chest', p = P(); Sound.play(plate ? 'metalhit' : 'impact', at); for (let i = 0; i < 4; i++) view.puff(at, d.clone().multiplyScalar(-.8).add(V(Math.random() - .5, Math.random() - .2, Math.random() - .5)), plate ? '#5a5a55' : '#7a6040', .03 + Math.random() * .04, .4 + Math.random() * .3, .6); view.mark(plate ? 'metal' : 'wood', at, V(Math.sin(m.yaw), 0, Math.cos(m.yaw)).multiplyScalar(d.x * Math.sin(m.yaw) + d.z * Math.cos(m.yaw) < 0 ? 1 : -1), .045, m.board);
    G.stats.hits++; m.struck(DAMAGE[part] * power * (plate ? PLATE : 1)); if (clear(flat, eye(), at)) UI.hit(m.dead ? 'down' : plate ? 'plate' : 'hit'); goal(T('{part}, {m} m. On target: {h} of {n}.').replace('{part}', T(plate ? 'Armour' : { head: 'Head', chest: 'Chest', leg: 'Legs' }[part])).replace('{m}', Math.max(1, Math.round(dist(p, m)))).replace('{h}', G.stats.hits).replace('{n}', G.stats.shots));
  }
  function drill(dt) { // figures stand up again, and you never run out
    const p = P(); for (const m of G.marks) m.step(dt, dist(p, m) < .5); p.bangs = FLASH.carry; if (p.spare < 45) { p.spare = 45; hud(); } if (G.rack.taken && p.hands !== 'long' && !p.swap && !p.rifle) { G.rack.taken = false; G.rack.rifle.g.visible = true; }
  }

  // ---- shouting. It works best on a man who hasn't seen you, from close or behind, or when he is hurt or reloading.
  function shout() {
    const p = P(); if (G.over || p.hp <= 0 || G.t < (p.voice || 0)) return; p.voice = G.t + 2.2; G.say('You', 'Drop it! Hands up!', 'you_shout'); for (const m of G.gunmen) if (!m.away) m.challenge(); G.neighbour?.called();
  }
  function inSights() { // someone you could shout at. It says nothing about who they are, and it won't find people you can't see in the dark
    const p = P(); if (G.over || G.t < (p.voice || 0)) return false; return people().some(m => { if (m.dead || m.gave || m.giving > 0 || m === G.neighbour && m.state !== 'hide') return false; const n = nearest(m); return n && n.off < .03 + .16 / Math.max(1, n.l) && (p.torch || n.l < 3 || m.state === 'fight') && (m.state !== 'fight' || m.odds() > .28); });
  }
  function hitPlayer(o, d) { const p = P(), e = eye(), dx = p.x - o.x, dz = p.z - o.z, q = Math.hypot(d.x, d.z) || 1e-6, t = (dx * d.x + dz * d.z) / (q * q); if (t < 0) return null; const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t, f = clamp((y - p.y - .9) / .7, 0, 1), cx = p.x + (e.x - p.x) * f, cz = p.z + (e.z - p.z) * f; return y > p.y && y < e.y + .12 && Math.hypot(x - cx, z - cz) < .21 ? t : null; }
  function gunmanFires(m, T, spread) { // T is whoever he is shooting at
    const R = m.rifle, o = R.g.localToWorld(V(0, .06, -.56)), e = eye(), g = () => (Math.random() + Math.random() + Math.random() - 1.5) * 1.15; const d = V(T.x - o.x, T.y - .3 - o.y, T.z - o.z).normalize(), s = (spread + (T.you ? Math.hypot(P().vx, P().vz) * .11 + (P().crouch > .5 ? .07 : 0) : 0)) / Math.max(1, dist(T, m.p.pos)), r = V(-d.z, 0, d.x).normalize(); d.addScaledVector(r, g() * s); d.y += g() * s; d.normalize();
    Sound.play('rifle', m.p.pos, !clear(flat, e, m.eye())); m.p.flinch = Math.max(m.p.flinch, .12); view.flash.position.copy(o).addScaledVector(d, .1); view.flash.intensity = 26; R.flash.visible = true; R.flash.rotation.z = Math.random() * 6; m.spark = .045; view.puff(o, d.clone().multiplyScalar(1.2), '#3a3a3a', .1, .6, .35); view.shell(o.clone().addScaledVector(d, -.45), V(r.x * 1.8, 1.4, r.z * 1.8));
    const near = hitPlayer(o, d); bullet(o, d, 1, 'gunman'); if (near === null && T.you) Sound.play('whip', { x: e.x + r.x * .5, z: e.z + r.z * .5 }); G.neighbour?.hear(m.p.pos, 99, 'shot');
  }
  const buzz = (ms, k) => { try { if (joy) joy.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms * 1.6, strongMagnitude: k, weakMagnitude: k * .6 })?.catch?.(() => {}); else if (touch) navigator.vibrate?.(ms); } catch {} };
  function wound(n, o) { const p = P(); if (G.over) return; p.hp -= n; p.hurt = 0; p.flash = 1; buzz(70, .9); p.kickV += .9; p.pitch += .02 * Math.random(); p.yaw += (Math.random() - .5) * .05; Sound.play('hurt'); G.hitFrom = { x: o.x, z: o.z, t: 1.4 }; if (p.hp <= 0) { p.hp = 0; finish(false, 'You were killed', pick(TIPS[touch ? 'touch' : 'keys'].filter(t => !G.rule.blown || !/fuse/.test(t)))); } }
  function fire() {
    const p = P(); if (p.wait > 0 || p.reload || p.swap || p.hit || p.toss || p.run > .3 || G.over) return; if (p.hands === 'short' && !p.mag) { Sound.play('dry'); p.wait = .25; if (p.spare) reload(); return; }
    const L = p.hands === 'long'; if (L) p.rifle--; else p.mag--; p.wait = L ? .086 : .12; G.stats.shots++; buzz(14, L ? .55 : .35); const e = eye(), a = ease(p.ads), sp = (.03 * (1 - a) + .0022 + p.bloom * .02 + Math.hypot(p.vx, p.vz) * (.006 - a * .003)) * (p.crouch > .5 ? .8 : 1), g = () => Math.random() + Math.random() - 1, d = helped(V(g() * sp, g() * sp, -1).normalize().applyQuaternion(cam.quaternion), sp);
    Sound.play(L ? 'rifle' : 'pistol'); bullet(V(e.x, e.y, e.z), d, L ? 1.5 : 1, 'player'); p.bloom = Math.min(1, p.bloom + (L ? .2 : .3)); p.kickV += L ? 1.1 : 2.5 - a * .5; p.backV += L ? 1.25 : 1.1; p.rise += (L ? .0105 : .0165) + Math.random() * .006; if (L && !p.rifle) { p.swap = .0001; Sound.play('dry'); setTimeout(() => Sound.play('fall'), 420); } p.yaw += (Math.random() - .46) * .011; p.slide = 1; G.flash = .04; gun.flash.rotation.z = Math.random() * 6; gun.flash.scale.setScalar(.7 + Math.random() * .5);
    const mz = gun.g.localToWorld(L ? V(LONG.flash[0], LONG.flash[1], LONG.flash[2]) : V(0, .001, -.2)), ej = gun.g.localToWorld(V(.02, .012, -.06)), r = V(1, 0, 0).applyQuaternion(cam.quaternion); view.flash.position.copy(mz); view.flash.intensity = 20; view.puff(mz, d.clone().multiplyScalar(.9), '#2c2c2c', .06, .7, .3); view.shell(ej, r.multiplyScalar(1.3 + Math.random() * .5).add(V(0, 1.5 + Math.random() * .5, 0)));
    for (const m of people()) m.hear(spotOf(p), 99, 'shot'); hud();
  }
  function inHands(what) { // what: 'long', a rifle you took, or 'short', your pistol
    P().hands = what; const L = what === 'long'; gun.long.g.visible = L; gun.body.visible = !L; gun.right.position.set(...L ? LONG.hand : [0, 0, 0]); gun.flash.position.set(...L ? LONG.flash : [0, .001, -.19]); if (L) gun.left.pose(HANDS.fore); gun.idle = false;
  }
  // ---- help for thumbs. None of it says who is who: slowing down works on both people, and only a shot already fired bends.
  function nearest(m) { // where your aim passes closest to someone's body, if you can see them
    if (m.dead) return null; const e = eye(), o = V(e.x, e.y, e.z), f = V(0, 0, -1).applyQuaternion(cam.quaternion), A = m.p.J.neck, B = m.p.J.pelvis; let best = null;
    for (let i = 0; i <= 6; i++) { const at = A.clone().lerp(B, i / 6), d = at.clone().sub(o), l = d.length(), off = Math.acos(clamp(d.dot(f) / l, -1, 1)); if (!best || off < best.off) best = { off, l, at, dir: d.divideScalar(l) }; }
    return clear(flat, e, best.at) ? best : null;
  }
  function helped(d, sp) {
    if (!touch && !joy) return d; const n = [...G.gunmen.filter(m => !m.away && !m.gave), ...G.marks].map(nearest).filter(Boolean).sort((a, b) => a.off - b.off)[0], e = eye(), o = V(e.x, e.y, e.z); if (!n || n.off > .035 + .16 / Math.max(1, n.l)) return d;
    const g = () => (Math.random() + Math.random() - 1) * sp * .4, bent = n.dir.clone().add(V(g(), g(), g())).normalize(); const N = G.neighbour; return N && !N.gone && (N.p.hit(o, d) || N.p.hit(o, bent)) ? d : bent;
  }
  function handsFree(dt, wx, wz) { // on a phone, doors open when you walk into them: gently if you are crouched
    const p = P(); if (G.over || Math.hypot(wx, wz) < .05) { p.shove = p.heave = 0; return; }
    const d = touch && Math.abs(p.y) < .5 && flat.doors.find(d => { if (d.target || d.open > .02 || d.locked) return false; const q = d.solid, x = clamp(p.x, q.x0, q.x1) - p.x, z = clamp(p.z, q.z0, q.z1) - p.z, l = Math.hypot(x, z) || 1; return l < .32 && (x * wx + z * wz) / l / Math.hypot(wx, wz) > .35; });
    // Walk into an open door from behind and it swings shut, so it can never pen you into a corner.
    const back = !d && Math.abs(p.y) < .5 && flat.doors.find(d => { if (!d.target || d.open < 1 || !d.firm) return false; const q = d.solid, x = clamp(p.x, q.x0, q.x1) - p.x, z = clamp(p.z, q.z0, q.z1) - p.z, l = Math.hypot(x, z) || 1, w = Math.hypot(wx, wz), to = (d.a + d.b) / 2 - (d.axis === 'x' ? (q.z0 + q.z1) / 2 : (q.x0 + q.x1) / 2), push = (d.axis === 'x' ? wz : wx) / w; return l < .32 && (x * wx + z * wz) / l / w > .6 && push * Math.sign(to) > .6; });
    p.heave = back ? (p.heave || 0) + dt : 0; if (p.heave > .3) { p.heave = 0; openDoor(back, p, 0, p.crouch > .5); }
    p.shove = d ? (p.shove || 0) + dt : 0; if (p.shove > .1) { p.shove = 0; G.opened = true; openDoor(d, p, 0, p.crouch > .5); }
  }
  function peek() { // on a phone there is no lean button: raise your sights close to a corner and you lean round it
    const p = P(), y = eye().y, o = { x: p.x, y, z: p.z }, f = { x: -Math.sin(p.yaw), y: 0, z: -Math.cos(p.yaw) }, far = q => ray(flat, q, f, 4).find(h => h.s.kind !== 'glass' && !h.s.thin)?.t ?? 4, here = far(o); if (here > 1.15) return 0;
    let best = 0, most = here + 1.4; for (const s of [1, -1]) { const q = { x: p.x + Math.cos(p.yaw) * s * .4, y, z: p.z - Math.sin(p.yaw) * s * .4 }; if (clear(flat, o, q) && far(q) > most) { most = far(q); best = s; } } return best;
  }
  function reload() { const p = P(); if (p.toss || p.hands === 'long' || p.swap || p.hit || p.reload || p.mag > MAG || !p.spare || (p.mag === MAG + 1)) return; if (p.mag === MAG && p.full) return; p.reload = .0001; p.empty = !p.mag; p.cues = 0; Sound.play('cloth'); }
  function use() {
    const p = P(), u = target(), N = G.neighbour, M = brief(); if (!u || P().hit || P().toss) return; if (u.quiet) { P().hit = { m: u.quiet, t: 0 }; mouse.fire = false; Sound.play('cloth'); return; } if (u.door) openDoor(u.door, p, 0, p.crouch > .5); if (u.shout) return shout();
    if (u.rescue) { N.order('follow'); G.say(N.who, ...M.ask, N.p.pos); goal(M.out); }
    else if (u.order) { N.order(u.order); G.say(N.who, u.order === 'stay' ? 'Okay. Don\'t leave me here.' : 'Coming.', u.order === 'stay' ? 'stay' : 'coming', N.p.pos); }
    else if (u.arm) { const m = u.arm; m.taken = true; m.rifle.g.visible = false; m.dropped = null; p.rifle = LONGMAG; p.reload = 0; p.loaded = false; p.swap = .0001; Sound.play('cloth'); setTimeout(() => Sound.play('magin'), 330); hud(); } else if (u.fuse) fuse(!G.power); else if (u.take) { flat.key.visible = false; G.stage = 'climb'; G.sound('keys', PLAN.key); goal('Take the stairs to the top floor.'); const g = G; setTimeout(() => { if (G !== g || G.over) return; Sound.play('radio'); G.say('Radio', 'That\'s the key. Somebody\'s on the stairs, coming down.', 'radio_key'); }, 900); }
  }
  const together = () => G.neighbour && !G.neighbour.dead && dist(P(), G.neighbour.p.pos) < 2.8;
  function behind() { // a gunman close enough to reach who hasn't noticed you and has his back to you, or who can't see
    const p = P(); if (G.over || p.hit || p.reload || p.swap || p.toss) return null; const f = V(0, 0, -1).applyQuaternion(cam.quaternion), e = eye();
    return G.gunmen.find(m => { if (m.down || m.away || m.giving > 0 || !(m.dazed > 0) && (m.state === 'fight' || m.notice > .7) || Math.abs(m.p.pos.y - p.y) > .4) return false; const d = dist(p, m.p.pos), n = m.p.J.neck; return d < 1.4 && (m.dazed > 0 || Math.abs(wrap(yawTo(m.p.pos, p) - m.p.yaw)) > 1.9) && (f.x * (m.p.pos.x - p.x) + f.z * (m.p.pos.z - p.z)) / d / Math.hypot(f.x, f.z) > .75 && clear(flat, e, { x: n.x, y: n.y, z: n.z }); });
  }
  function strike(dt) { // one blow with the butt of the gun. It makes little noise and he lives
    const p = P(), H = p.hit, was = H.t; H.t += dt; const m = H.m; if (!m.down) { p.yaw += wrap(yawTo(p, m.p.pos) - p.yaw) * Math.min(1, dt * 14); p.pitch += (Math.atan2(m.p.J.neck.y - .16 - eye().y, Math.max(.5, dist(p, m.p.pos))) - p.pitch) * Math.min(1, dt * 12); m.p.move.set(0, 0, 0); }
    if (was < .2 && H.t >= .2 && !m.down && !m.gave) { const n = m.p.J.neck.clone(), d = V(n.x - p.x, 0, n.z - p.z).normalize(); m.dead = m.slept = true; Sound.play('blow', n); buzz(40, .8); p.kickV += 1.4; fell(m, n, d.multiplyScalar(.7)); for (const q of G.gunmen) if (q !== m && !q.away) q.hear(spotOf(m.p.pos), 3.4, 'door'); }
    if (H.t > .52) p.hit = null;
  }
  function target() { // what F would do right now
    const him = behind(); if (him) return { quiet: him, text: 'Take him down' };
    const p = P(), e = eye(), f = V(0, 0, -1).applyQuaternion(cam.quaternion), n = G.neighbour, aimed = (x, y, z, near, k) => { const v = V(x - e.x, y - e.y, z - e.z), l = v.length(); return l < near && v.dot(f) > l * k && clear(flat, e, { x, y, z }); }; if (n && !n.out && !n.dead && (floor ? !G.gunmen.some(m => !m.down && !m.away && m.state === 'fight') : G.gunmen.some(m => m.down)) && dist(p, n.p.pos) < 1.9 && clear(flat, e, n.eye())) return { rescue: true, text: 'Get them out' };
    if (PLAN.key && G.stage === 'key' && aimed(PLAN.key.x, 1.55, PLAN.key.z - .12, 1.5, .86)) return { take: true, text: 'Take the key' };
    if (inWell(p) && p.x < -.9 && Math.abs(p.y) < .5 && f.z > .4 && !well.gates.up.target) return { text: G.stage === 'key' ? 'You need the caretaker\'s key' : n && !n.out ? n.who === 'Witness' ? 'Find the witness first' : 'Find your neighbour first' : n && !together() ? n.who === 'Witness' ? 'The witness isn\'t with you' : 'Your neighbour isn\'t with you' : G.hold ? 'This gate is locked' : '' };
    if (inWell(p) && p.x > -.9 && Math.abs(p.y) < .5 && f.z > .4 && !well.gates.down.target) return { text: 'This gate is locked' };
    if (n && n.out && !n.leaving && !n.dead && dist(p, n.p.pos) < 2.3) { const h = n.eye(), v = V(h.x - e.x, (h.y - e.y) * .4, h.z - e.z).normalize(); if (v.x * f.x + v.z * f.z > .9 * Math.hypot(f.x, f.z) * Math.hypot(v.x, v.z) && clear(flat, e, h)) return n.does === 'stay' ? { order: 'follow', text: 'Follow me' } : { order: 'stay', text: 'Wait here' }; }
    if (Math.abs(p.y) < .5 && aimed(METER.x - .15, 1.35, METER.z, 1.25, .84)) return G.rule.blown ? { text: 'The fuse box is burnt out' } : { fuse: true, text: G.power ? 'Cut the power' : 'Restore the power' };
    const call = inSights() ? { shout: true, text: 'Hands up!' } : null; if (touch && call) return call;
    if (G.range && !G.rack.taken && p.rifle < LONGMAG / 2) { const q = G.rack.rifle.g.position; if (aimed(q.x, q.y + .05, q.z, 2, .6)) return { arm: G.rack, text: 'Take the rifle' }; }
    const lying = p.rifle < LONGMAG / 2 && G.gunmen.find(m => m.down && m.dropped && !m.taken && !m.away && Math.abs(m.rifle.g.position.y - p.y) < .6 && aimed(m.rifle.g.position.x, m.rifle.g.position.y + .12, m.rifle.g.position.z, 2.2, .55)); if (lying) return { arm: lying, text: 'Take the rifle' };
    if (Math.abs(p.y) > .5) return call; let best = null, s = .55; for (const d of flat.doors) { if (d.locked) continue; const mid = d.axis === 'x' ? V(d.at, 1.1, (d.a + d.b) / 2) : V((d.a + d.b) / 2, 1.1, d.at); if (d.target) { const q = d.solid; mid.set((q.x0 + q.x1) / 2, 1.1, (q.z0 + q.z1) / 2); } const v = mid.clone().sub(V(e.x, e.y, e.z)), l = Math.hypot(v.x, v.z); const open = (x, z) => { const r = Math.hypot(x - e.x, 1.1 - e.y, z - e.z) || 1; return !ray(flat, e, { x: (x - e.x) / r, y: (1.1 - e.y) / r, z: (z - e.z) / r }, r - .03).some(h => h.s.kind === 'plaster' || h.s.kind === 'brick'); }; if (l > 1.75 || !open(mid.x, mid.z) && !(d.target && (d.axis === 'x' ? open(d.at, (d.a + d.b) / 2) : open((d.a + d.b) / 2, d.at)))) continue; const c = l < .5 ? .9 : (v.x * f.x + v.z * f.z) / l / Math.hypot(f.x, f.z); if (c > s) { s = c; best = { door: d, text: d.target ? 'Close door' : p.crouch > .5 ? 'Ease door open' : 'Open door' }; } } return best || call;
  }
  function finish(won, title, text) { if (G.over) return; G.over = true; if (G.hold) { const b = bests(), k = 'hold_' + run.level; G.beat = b[k] ?? null; if (G.hold.held > (b[k] || 0)) { b[k] = G.hold.held; try { localStorage.setItem(KEY + '-best', JSON.stringify(b)); } catch {} if (title === 'You were killed') title = 'Your longest stand yet'; } } G.end = { won, title, text, t: won ? .7 : 1.9, at: G.t }; }

  // What happens on the way: the gates, the key, the man on the stairs, and the end.
  function stages(dt) {
    const p = P(), N = G.neighbour, M = brief(), up = well.gates.up, red = flat.doors.find(d => d.id === 'stairs'), radio = (...a) => { Sound.play('radio'); G.say('Radio', ...a); };
    if (!G.landed && p.y > -.04 && p.z < 10.85) { p.bangs = Math.min(FLASH.carry, p.bangs + 1); hud(); land(); radio(...M.radio); }
    if (M.hint && !G.hinted && !G.rule.blown && G.landed && !inWell(p)) { G.hintAt ||= G.t + 1.5; if (G.t > G.hintAt) { G.hinted = true; if (G.stage === 'key' && G.gunmen.every(m => m.state !== 'fight')) radio(...M.hint); } }
    const wait = red.waits && red.waits === Math.sign(p.z - red.at) ? 2.4 : 1.25; // it waits for you while you are still on the side you opened it from: further than you can reach it
    if (red.target && red.open === 1 && !people().some(m => !m.dead && dist(m.p.pos, { x: -1, z: 9.7 }) < 1.25) && Math.hypot(p.x + 1, p.z - 9.7) > wait) { red.target = 0; red.speed = 1.6; G.sound('creak', { x: -1, z: 9.5 }); } // fire doors shut themselves
    for (const m of G.gunmen) if (m.down && !m.looted && !m.away && Math.abs(m.p.pos.y - p.y) < 1 && Math.min(dist(p, m.p.J.neck), dist(p, m.rifle.g.position)) < .9) { m.looted = true; p.spare = G.hold ? Math.max(p.spare, Math.min(HOLD.most, p.spare + MAG)) : p.spare + MAG; Sound.play('magin'); hud(); $('spare').classList.remove('got'); void $('spare').offsetWidth; $('spare').classList.add('got'); } // he had a magazine that fits your pistol
    if (G.hold) return waves(dt); if (G.range) return drill(dt);
    if (N?.out && !N.leaving && !N.dead && inWell(p) && N.p.pos.z > 8.2 && Math.abs(N.p.pos.y) < .1 && together()) {
      if (M.hide === 'Witness') { tally(); if (!run.day) keep(null); G.beat = record(run); G.left = true; finish(true, ENDS.won, !run.killed && run.stopped === run.met ? ENDS.mercy : run.stopped === run.met ? ENDS.all : ENDS.some); return; }
      N.leaving = true; N.hold = 1.1; N.path = []; G.stage = 'climb'; up.target = 1; G.sound('gate', { x: -1.7, z: 11 }); G.say(N.who, 'I can get down from here. Thank you.', 'down', N.p.pos); goal('Climb to the next floor.'); const g = G; setTimeout(() => { if (G !== g || G.over) return; radio('We\'ve got them. The witness is two floors up. Keep climbing.', 'radio_up'); }, 4600);
    }
    if (floor === 1 && G.stage === 'climb') {
      const B = G.above; if (B.away && (inWell(p) || roomAt(p.x, p.z) === 'corridor' || (G.wait = (G.wait || 0) + dt) > 14)) { away(B, false); B.state = 'listen'; B.wait = .3; B.last = { x: -1, y: 0, z: 10.2 }; B.rethink(); }
      if (!up.target && (inWell(p) && p.x < -.8 && p.z > 10.35 && Math.abs(p.y) < .4 || !B.away && !B.down && B.p.pos.y < 1.2 && B.p.pos.x < -1)) { up.target = 1; G.sound('gate', { x: -1.7, z: 11 }); }
    }
    if (N?.gone && !N.left) { N.left = true; for (const q of N.p.meshes) q.visible = false; }
    if (G.stage === 'climb' && floor < MISSION.length - 1 && p.y > HALF - .02 && p.z > 13.3) climb_();
  }
  // The second gunman. Somebody heard the shooting: the lift starts once you have your neighbour, and opens as you head for the corridor.
  function runLift(dt) {
    if (G.range) return;
    const L = G.lift, N = G.neighbour, B = G.lifter, men = L.men || [B], at = { x: -1, z: -1.2 }, l = flat.lift, top = MISSION[floor].storey; if (!(G.hold ? men.length : B && N?.out) || L.done) return; L.t += dt; const room = roomAt(P().x, P().z);
    if (!L.told && L.t > 1.2 && !G.hold) { L.told = true; Sound.play('radio'); G.say('Radio', ...(B.late ? ['The one you left behind is coming up in the lift.', 'radio_loose'] : ['The lift\'s moving, and that isn\'t us. Get to the stairs.', 'radio_lift'])); }
    if (!L.here) { l.show(Math.min(top - 1, 1 + Math.floor(L.t / 1.1))); if ((L.hum -= dt) < 0) { L.hum = .5; G.sound('lift', at); } if (G.hold ? L.t > 7 : L.t > 24 || L.t > 2 && (room === 'hall' || room === 'corridor')) { L.here = L.t; l.show(top); G.sound('ding', at); } return; }
    if (!l.target && L.t > L.here + .55) { l.target = 1; G.sound('liftdoor', at); for (const m of men) away(m, false); }
    if (l.target) { if (slideLift(flat, dt) && (G.tick % 8 === 0 || l.open === 1)) stale(); if (l.open > .75 && !L.out && G.hold) { L.out = true; men.forEach(charge); } if (l.open > .75 && !L.out) { L.out = true; B.state = 'listen'; B.wait = .5; const F = WALLS[1].holes[0]; B.last = { x: 1.1, y: 0, z: (F.a + F.b) / 2 }; B.rethink(); } if (l.open === 1) L.done = true; }
  }

  // ---- hold out. Two at most fit in the lift; the rest come down the stairs a few seconds apart.
  function wave(n) {
    const H = G.hold, l = flat.lift, k = HOLD.crew(n), more = n > 1 && k > HOLD.crew(n - 1), via = n === 1 ? 'lift' : n === 2 ? 'stairs' : pick(['lift', 'stairs', 'both', 'both']), free = P().z > -1.3 && !l.open && !l.target, ride = via === 'stairs' || !free ? 0 : Math.min(2, via === 'both' ? Math.max(1, k >> 1) : k), wait = n === 1 ? 6 : .4, lot = [];
    const D = LEVELS[run.level] || LEVELS.normal; G.skill = HOLD.skill * D.skill * HOLD.sharper(n); G.harm = HOLD.harm * D.harm * HOLD.sharper(n); for (const m of G.gunmen.filter(m => m.down && m.wave < n - 1)) clearAway(m);
    for (let i = 0; i < k; i++) { const m = G.man(i < ride ? { ...LIFT.stand, x: ride > 1 ? -1.28 + i * .56 : -1 } : { x: -.3, y: STOREY, z: 10.7, yaw: Math.PI }, { away: true, wave: n, plate: i >= k - HOLD.plates(n) }); m.p.pose(.001); if (i >= ride) m.due = G.t + wait + 4 + (i - ride) * 2.4; lot.push(m); }
    G.lift = { t: -wait, hum: 0, men: lot.slice(0, ride) }; l.show(0); Object.assign(H, { n, rest: 0, says: [[G.t + wait, more ? HOLD.worse : HOLD.by[!ride ? 'stairs' : ride < k ? 'both' : 'lift']], ...more ? [[G.t + wait + 2.8, HOLD.by[!ride ? 'stairs' : ride < k ? 'both' : 'lift']]] : [], ...HOLD.dark(n) ? [[G.t + wait + 7, HOLD.cut, true]] : []] });
  }
  function clearAway(m) { m.p.remove(); m.rifle.g.removeFromParent(); m.rifle.g.visible = true; G.free.push(m.rifle); G.gunmen.splice(G.gunmen.indexOf(m), 1); }
  function charge(m) { const p = P(), off = () => (Math.random() - .5) * 1.6; m.state = 'hunt'; m.last = inWell(p) ? spotOf(p) : { x: p.x + off(), y: 0, z: p.z + off() }; m.wait = Math.random() * .6; m.rethink(); m.nag = 7 + Math.random() * 6; } // he knows roughly where you are
  function waves(dt) {
    const H = G.hold, p = P(), up = well.gates.up, l = flat.lift, L = G.lift, left = G.gunmen.filter(m => !m.down);
    if (H.says[0] && G.t > H.says[0][0]) { const [, line, cut] = H.says.shift(); if (!cut || G.power) { if (cut) { G.power = false; G.sound('breaker', METER); } Sound.play('radio'); G.say('Radio', ...line); } }
    for (const m of G.gunmen) { if (m.down) { if (!m.counted) { m.counted = true; run.stopped++; if (m.dead && !m.slept) run.killed++; } continue; } if (m.away) { if (m.due && G.t > m.due) { away(m, false); charge(m); } continue; } if (['patrol', 'listen'].includes(m.state) && (m.nag = (m.nag ?? 5) - dt) < 0) charge(m); }
    const pass = left.some(m => !m.away && m.p.pos.z > 10.6 && m.p.pos.y < 1.2) ? 1 : 0; if (pass !== up.target) { up.target = pass; G.sound('gate', { x: -1.7, z: 11 }); } // the gate opens for them and shuts behind them
    if (L.done && l.target && p.z > -1.1 && !left.some(m => !m.away && m.p.pos.z < -1.1)) { l.target = 0; G.sound('liftdoor', { x: -1, z: -1.2 }); } if (l.open > 0 && !l.target && slideLift(flat, dt)) stale();
    for (const m of G.gunmen) if (m.down && m.looted && m.wave < H.n && G.gunmen.length > 5 && !(m.p.J.neck.clone().sub(cam.position).dot(V(0, 0, -1).applyQuaternion(cam.quaternion)) > 0 && clear(flat, G.eye(), m.p.J.neck))) { clearAway(m); break; } // bodies go when you aren't looking
    const n = left.length, text = n ? T('Wave {n}. {k} left.').replace('{n}', H.n).replace('{k}', n) : T('Wave {n} held').replace('{n}', H.n); if (H.text !== text && G.t > 5) { H.text = text; $('goal').textContent = text; $('goal').style.opacity = 1; G.fresh = G.t; }
    if (!n && !H.rest) { H.held = H.n; H.rest = HOLD.rest; p.bangs = Math.min(FLASH.carry, p.bangs + 1); hud(); H.says = [[G.t + 1.4, HOLD.lull]]; } else if (!n && (H.rest -= dt) <= 0) wave(H.n + 1);
  }

  // ---- one step of the world
  function step(dt) {
    const p = P(); G.t += dt; const dead = p.hp <= 0, on = (...k) => k.some(q => keys.has(q)) ? 1 : 0;
    let mx = pad.x + on('KeyD') - on('KeyA'), mz = pad.z + on('KeyW') - on('KeyS'); const ml = Math.hypot(mx, mz); if (ml > 1) { mx /= ml; mz /= ml; } if (G.over || p.hit) mx = mz = 0; if (p.hit) strike(dt);
    if (pad.hold) { pad.sight = .6; if (p.run < .3 && p.wait < (p.hands === 'long' ? 0 : -.09)) mouse.fire = true; } else pad.sight -= dt; const aim = (mouse.aim || pad.sight > 0) && !p.reload && !p.hit && !p.toss && !G.over, going = (on('ShiftLeft', 'ShiftRight') || pad.run) && mz > .5 && !aim && !p.low && !p.reload, low = p.low;
    p.yaw += (on('ArrowLeft') - on('ArrowRight')) * dt * 2 * sens; p.crouch = clamp(p.crouch + (low ? dt : -dt) * 5, 0, 1); p.ads = clamp(p.ads + (aim ? dt : -dt) * 5.5, 0, 1); p.run = clamp(p.run + (going ? dt : -dt) * 6, 0, 1);
    let lean = on('KeyE') - on('KeyQ'); if (touch && aim && !lean) lean = peek(); if (lean) { const e = eye(), q = { x: p.x + Math.cos(p.yaw) * lean * .5, y: e.y, z: p.z - Math.sin(p.yaw) * lean * .5 }; if (!clear(flat, { x: p.x, y: e.y, z: p.z }, q)) lean = 0; } p.lean += (lean - p.lean) * Math.min(1, dt * 9);
    const top = (going ? SPEED.sprint : aim ? SPEED.aim : low ? SPEED.crouch : SPEED.walk) * (p.z > WELL.foot && p.z < WELL.top ? .82 : 1), c = Math.cos(p.yaw), s = Math.sin(p.yaw), k = 1 - Math.exp(-dt * 11); p.vx += ((mx * c - mz * s) * top - p.vx) * k; p.vz += ((-mx * s - mz * c) * top - p.vz) * k;
    for (const d of flat.doors) { const q = d.solid; if (d.open < 1 || d.target < 1) d.firm = false; else if (!d.firm && Math.hypot(p.x - clamp(p.x, q.x0, q.x1), p.z - clamp(p.z, q.z0, q.z1)) > .24) d.firm = true; } // an open door blocks you once you are clear of it
    p.x += p.vx * dt; p.z += p.vz * dt; push(flat, p, .24, 1.7, true); p.y = ground(p.x, p.z, p.y); for (const m of people()) if (Math.abs(m.p.pos.y - p.y) > 1) continue; else if (m.out && !m.dead) { const q = m.p.pos, d = dist(p, q); if (d < .55 && d > 0) { q.x += (q.x - p.x) / d * (.55 - d); q.z += (q.z - p.z) / d * (.55 - d); push(flat, q, .22); } } else if (!m.dead) { const d = dist(p, m.p.pos); if (d < .5 && d > 0) { p.x += (p.x - m.p.pos.x) / d * (.5 - d); p.z += (p.z - m.p.pos.z) / d * (.5 - d); push(flat, p, .24, 1.7, true); } }
    if (touch || joy) G.sticky = [...people(), ...G.marks].some(m => { const n = nearest(m); return n && n.off < .02 + .2 / Math.max(1, n.l); }); barge(mx * c - mz * s, -mx * s - mz * c); flying(dt); handsFree(dt, mx * c - mz * s, -mx * s - mz * c);
    const sp = Math.hypot(p.vx, p.vz); p.bob += sp * dt; p.step += sp * dt; if (p.step > (going ? 1.05 : .78)) { p.step = 0; Sound.play('step'); const r = low ? 1.2 : going ? 8 : aim ? 2.6 : 3.8; for (const m of G.gunmen) if (!m.away) m.hear(spotOf(p), r, 'step'); }
    p.hurt += dt; if (p.hurt > 4.5 && !dead) p.hp = Math.min(100, p.hp + 22 * dt); if (dead) p.down = Math.min(1, p.down + dt * (1 + p.down * 4));
    if (mouse.held && p.hands === 'long' && p.wait <= dt) mouse.fire = true; if (p.swap) { const was = p.swap; p.swap += dt; const next = p.rifle ? 'long' : 'short'; if (was < .3 && p.swap >= .3 && p.hands !== next) inHands(next); if (p.swap > .62) p.swap = 0; hud(); } p.wait -= dt; p.bloom = Math.max(0, p.bloom - dt * 2.6); if (mouse.fire) { mouse.fire = false; fire(); }
    p.dry = !p.mag && p.spare && p.hands === 'short' && !p.swap && !p.reload && !G.over && !dead && p.run < .3 ? (p.dry || 0) + dt : 0; if (p.dry > .22) reload(); // the last round locks the slide back, then he reloads on his own
    if (p.reload) { p.reload += dt; const kind = p.empty ? 'empty' : 'full', T = RELOAD.time[kind], cue = RELOAD.cues[kind]; while (p.cues < cue.length && p.reload > cue[p.cues][0]) Sound.play(cue[p.cues++][1]); if (p.reload > SEAT && !p.loaded) { const n = Math.min(MAG + (p.empty ? 0 : 1) - p.mag, p.spare); p.mag += n; p.spare -= n; p.loaded = true; hud(); } if (p.reload > T) { p.reload = 0; p.loaded = false; } }
    if (!G.over) { for (const m of people()) m.update(dt); runLift(dt); const g = G; stages(dt); if (G !== g) return; } else for (const m of people()) if (!m.p.limp) m.p.move.set(0, 0, 0);
    for (const m of people()) m.p.pose(dt); well.step(dt); if (flat.doors.some(d => d.open !== d.target)) { swingDoors(flat, dt); stale(); }
    G.tick = (G.tick || 0) + 1; for (const m of people()) { const q = m.p; if (q.move.lengthSq() > .001 || q.limp && q.limp.t < 6) m.shade = .5; else m.shade = (m.shade || 0) - dt; if (m.shade > 0 && G.tick % 3 === 0) { view.moon.shadow.needsUpdate = true; if (q.pos.x < 1 || floor === 1) view.bulk.shadow.needsUpdate = true; } } // moonlight shadows follow whoever is walking
    for (const q of G.says) q.t -= dt; G.says = G.says.filter(q => q.t > 0); view.step(dt, at => Sound.play('shell', at));
    if (G.rule.limit && !G.over && spent() > G.rule.limit) { finish(false, ...LATE); G.end.late = true; }
    if (G.end && (G.end.t -= dt) < 0 && mode === 'play') report();
  }

  // ---- camera, gun and lights follow the world
  const key = (t, K) => { if (t <= K[0][0]) return K[0][1]; for (let i = 1; i < K.length; i++) if (t < K[i][0]) return K[i - 1][1] + (K[i][1] - K[i - 1][1]) * ease((t - K[i - 1][0]) / (K[i][0] - K[i - 1][0])); return K[K.length - 1][1]; };
  function look(dt) {
    const p = P(), e = eye(), a = ease(p.ads), sp = Math.hypot(p.vx, p.vz), b = p.bob * 4.1, amp = Math.min(1, sp / 2.5) * (1 - a * .75), steady = 1 - a * .6; const j = Math.min(p.rise, dt * .22 + p.rise * 10 * dt); p.rise -= j; p.pitch = clamp(p.pitch + j - (p.rise < .002 ? 0 : 0), -1.45, 1.45); p.settle = (p.settle || 0) + j; const back = Math.min(p.settle, p.settle * 5 * dt) * .65; if (p.wait < .02) { p.pitch -= back; p.settle -= back / .65; }
    cam.position.set(e.x, e.y + Math.abs(Math.sin(b)) * .022 * amp, e.z); cam.rotation.set(p.pitch - p.down * .25, p.yaw, -p.lean * .16 + Math.cos(b) * .004 * amp + p.down * .9); const wide = touch ? clamp(Math.atan(Math.tan(cam.aspect > 1 ? .8 : .47) / cam.aspect) * 2 * 57.3, 50, 88) : 68, fov = wide - a * wide * .19 + p.run * 5; if (Math.abs(cam.fov - fov) > .01) { cam.fov = fov; cam.updateProjectionMatrix(); } if (p.reload) { const c = gunAt(p.reload, p.empty ? 'empty' : 'full'); cam.rotation.x += c.knock * .006 - c.up * .012; cam.rotation.z += c.roll * .012; } cam.updateMatrixWorld();
    const f = V(0, 0, -1).applyQuaternion(cam.quaternion), ahead = ray(flat, e, f, 12).find(h => h.s.kind !== 'glass'), gap = ahead ? ahead.t : 12; p.wall += ((gap < .62 ? (.62 - gap) / .4 : 0) - p.wall) * Math.min(1, dt * 10);
    const q = p.reload, spr = (x, v, k, d) => { v += (-x * k - v * d) * dt; return [x + v * dt, v]; };[p.kick, p.kickV] = spr(p.kick, p.kickV, 520, 30);[p.back, p.backV] = spr(p.back, p.backV, 900, 42); p.sx += (clamp(G.dx || 0, -.05, .05) - p.sx) * Math.min(1, dt * 12); p.sy += (clamp(G.dy || 0, -.05, .05) - p.sy) * Math.min(1, dt * 12); G.dx = G.dy = 0;
    const kind = p.empty ? 'empty' : 'full', m_ = gunAt(q, kind), lift = m_.up, jolt = m_.knock, br = Math.sin(G.t * 1.5) * .0012 * steady, g = gun.g, run = ease(p.run), w = Math.max(clamp(p.wall * (p.hands === 'long' ? 1.25 : 1), 0, 1), p.swap ? Math.sin(Math.min(1, p.swap / .62) * Math.PI) * 1.5 : 0);
    g.position.set(.062 * (1 - a) + Math.cos(b) * .006 * amp - p.sx * .22 * steady + run * -.03 - lift * .045, -.092 + a * .0713 + br - Math.abs(Math.sin(b)) * .007 * amp + p.sy * .2 * steady - run * .05 + lift * .078 + jolt * .009 - w * .03, -.34 - a * .02 + p.back * .55 + run * .05 - lift * .075 - jolt * .006 + w * .13);
    g.rotation.set(p.kick * (.95 - a * .35) + run * -.55 + m_.tip * .42 + jolt * .07 + w * .5 + p.sy * .7 * steady, .018 * (1 - a) + p.sx * 1.1 * steady + run * .45 + lift * .3, p.sx * .8 * steady + run * .15 - m_.roll * .62 + jolt * .04);
    if (p.hit) { const t = p.hit.t, up = key(t, [[0, 0], [.13, 1], [.2, .1], [.52, 0]]), out = key(t, [[.12, 0], [.2, 1], [.28, .8], [.52, 0]]); g.position.x += -.02 * up - .075 * out; g.position.y += .1 * up + .05 * out; g.position.z += .1 * up - .2 * out; g.rotation.x += .75 * up - .15 * out; g.rotation.y += .5 * out; g.rotation.z += .7 * out + .15 * up; }
    p.slide = Math.max(0, p.slide - dt * 13); const lock = (!p.mag && !q) || (q && p.empty && q < SLAM + .03); gun.slide.position.z = lock ? .026 * (1 - clamp((q - SLAM) / .03, 0, 1) ** 2) : p.slide > 0 ? Math.sin(p.slide * Math.PI) * .028 : 0;
    if (p.toss) poseToss(gun, p.toss, p.hands === 'long'); else if (p.hands === 'short') poseReload(gun, q, kind, q ? V(0, -1, 0).applyQuaternion(g.getWorldQuaternion(new THREE.Quaternion()).invert()) : null); g.updateMatrixWorld(true);
    G.flash = Math.max(0, (G.flash || 0) - dt); gun.flash.visible = G.flash > 0; view.flash.color.set(G.shine > 0 ? '#f4f8ff' : '#ffb468'); view.flash.distance = G.shine > 0 ? 16 : 10; view.flash.intensity = (G.shine = (G.shine || 0) - dt) > 0 ? view.flash.intensity : Math.max(0, Math.min(40, view.flash.intensity) - dt * 480); for (const m of G.gunmen) { m.spark = Math.max(0, m.spark - dt); m.rifle.flash.visible = m.spark > 0; }
    // Torch: it sits on the gun and lags a little behind your aim. Light bouncing off what it hits fills the room.
    const T = view.torch, o = g.localToWorld(p.hands === 'long' ? V(...LONG.lamp) : V(0, -.045, -.16)), dir = V(-p.sx * .5 + run * -.25 + Math.sin(b) * .008 * amp, p.sy * .5 + p.kick * .5 - run * .5 + lift * .3, -1).normalize().applyQuaternion(cam.quaternion), ok = p.torch && !(p.hp <= 0 && p.down > .8); if (!clear(flat, e, o)) o.set(e.x, e.y - .06, e.z).addScaledVector(dir, .02); T.position.copy(o); T.target.position.copy(o).add(dir); T.target.updateMatrixWorld(); T.updateMatrixWorld();
    const hit = ray(flat, o, dir, 14).find(h => h.s.kind !== 'glass'), d = hit ? hit.t : 14, seen = Math.min(d, ...people().map(m => { const v = m.p.J.head.clone().sub(o), l = v.length(); return v.dot(dir) > l * .9 ? l * .62 : 99; })); p.expo = p.expo ? p.expo + (seen - p.expo) * Math.min(1, dt * 9) : seen; const near = clamp(p.expo * p.expo / 12, .008, 1); const cell = G.rule.torch ? G.rule.torch * (Math.sin(G.t * 2.3) + Math.sin(G.t * 7.1) > 1.8 ? .5 : 1) : 1; T.intensity = ok ? 88 * near * cell : 0; // your eyes adjust to whatever the torch lands on
    gun.lens.visible = gun.long.lens.visible = p.torch; for (const q of gun.long.stock) q.visible = a < .35; // your cheek is on it
    const B = view.bounce; if (hit) { B.position.copy(o).addScaledVector(dir, Math.max(.1, d - .35)); G.beam = ok ? B.position.clone() : null; } B.intensity = ok ? cell * 1.5 * clamp(d / 2.5, .15, 1) / (1 + d * .1) : 0;
    const m = view.motes.material.uniforms; m.t.value = G.t; m.eye.value.copy(cam.position); m.o.value.copy(o); m.d.value.copy(dir); m.on.value = ok ? 1 : 0; m.far.value = d; m.px.value = view.rt.height;
    // Each gunman's weapon. There is one torch between them, held by the last one to arrive.
    for (const m of G.gunmen) {
      if (m.away) continue; const N = m.p, c = m.rifle.g, D = m.dropped; if (!D && !N.limp) { c.position.copy(N.gunAt); c.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(V(), N.gunDir, V(0, 1, 0))); } else if (D && D.t < 3) { D.t += dt; D.v.y -= 9.8 * dt; c.position.addScaledVector(D.v, dt); const low = ground(c.position.x, c.position.z, c.position.y, true) + .035; if (c.position.y < low) { c.position.y = low; D.v.set(D.v.x * .4, 0, D.v.z * .4); D.flat = true; } c.rotation.z += ((D.flat ? 1.5 : .8) - c.rotation.z) * Math.min(1, dt * 7); c.rotation.x += -c.rotation.x * Math.min(1, dt * 7); const h = { x: c.position.x, y: low - .035, z: c.position.z }; push(flat, h, .12, .4); c.position.x = h.x; c.position.z = h.z; }
      c.updateMatrixWorld(true);
    }
    const lit = G.lamp = G.gunmen.filter(m => !m.away && !m.down).pop() || G.gunmen.filter(m => !m.away && !m.taken).pop() || G.gunmen[0], F = view.foeTorch, R = lit.rifle, fo = R.g.localToWorld(V(.032, .05, -.4)), fd = V(0, 0, -1).applyQuaternion(R.g.quaternion); F.position.copy(fo); F.target.position.copy(fo).add(fd); F.target.updateMatrixWorld(); const facing = V(e.x, e.y, e.z).sub(fo).normalize().dot(fd); for (const m of G.gunmen) m.rifle.lens.material.color.setScalar(m !== lit ? .12 : facing > .8 ? 6 + 40 * clamp((facing - .8) * 5, 0, 1) : 2);
    const n = G.neighbour; phone.visible = !!n && !!n.phone && !n.dead; if (phone.visible) n.p.holdPhone(phone);
    // One small lamp does three jobs, fading between them: your neighbour's phone, the open lift, and the light on the landing.
    const inside = inWell(e), red = flat.doors.find(d => d.id === 'stairs'), sealed = inside && !red.open, both = inside || red.open > 0, one = view.phone, job = phone.visible ? 'phone' : both ? 'well' : flat.lift.open > 0 ? 'lift' : null; G.glow = G.job === job ? Math.min(1, G.glow + dt * 4) : G.glow - dt * 6; if (G.glow <= 0 || !G.job) { G.job = job; G.glow = Math.max(0, G.glow); }
    if (G.job === 'phone') { one.color.set('#a8c8ff'); one.distance = 2.2; one.position.copy(phone.position).lerp(cam.position, .12); one.intensity = phone.visible ? .5 * G.glow : 0; } else if (G.job === 'well') { one.color.set('#cfe0ff'); one.distance = 8; one.position.set(-1, 2.34, 9.95); one.intensity = 7 * G.glow * (1 - clamp((Math.abs(p.y) - .35) / 1.05, 0, 1)); } else if (G.job === 'lift') { one.color.set('#dfeaff'); one.distance = 6.5; one.position.set(-1, 2.05, -2.1); one.intensity = roomAt(e.x, e.z) === 'kitchen' ? 0 : 15 * flat.lift.open * G.glow; } else one.intensity = 0;
    const fl = Math.sin(G.t * 9) + Math.sin(G.t * 23.7) > 1.62 ? .45 : 1, on = G.on = clamp((G.on ?? 1) + (G.power ? dt : -dt) * 7, 0, 1) * (G.power && G.on < .9 && Math.random() < .3 ? .4 : 1), L = PLAN.lamps[0], base = L ? 15 : 7; view.bulk.color.set(L ? '#ffd9a8' : '#ffa866'); view.bulk.intensity = sealed ? 0 : base * fl * on; view.bulkMat.color.set('#ffb070').multiplyScalar(L ? .05 : 2.4 * fl * on); flat.led?.color.set(G.power ? '#37e07a' : '#ff3b22').multiplyScalar(2.2); if (flat.bulb) flat.bulb.color.set('#ffe2b8').multiplyScalar(.12 + 3 * fl * on); for (const m of well.lamps) m.color.set('#cfe0ff').multiplyScalar(1.7);
    view.moon.intensity = sealed ? 0 : 5.5; view.green.intensity = sealed ? 0 : .9; well.group.visible = both; floors[floor].group.visible = !sealed; for (const m of [...G.gunmen, G.neighbour]) { if (!m) continue; const w = m.p.pos.z > 9.4, v = !m.away && !m.gone && (w ? both : !sealed); if (m.seen !== v) { m.seen = v; for (const x of m.p.meshes) x.visible = v; if (m.rifle) m.rifle.g.visible = v && !m.taken; } } F.intensity = lit.seen === false || lit.taken ? 0 : 42;
    view.shafts(flat, { power: G.power && !sealed, lamp: view.bulk.position, foe: lit.seen && !lit.taken ? { at: fo, dir: fd } : null }, dt);
    p.flash = Math.max(0, (p.flash || 0) - dt * 1.8); const u = view.film.uniforms; u.time.value = G.t % 10; u.hurt.value = p.flash; u.low.value = clamp((70 - p.hp) / 100, 0, 1); u.aim.value = a; u.blind.value = ease(clamp(p.blind / (FLASH.blind * .55), 0, 1)); u.fade.value = p.hp <= 0 ? 1 - p.down * .75 : G.left ? G.dark = Math.max(.12, (G.dark ?? 1) - dt * 1.3) : 1; Sound.ear = { x: e.x, z: e.z, yaw: p.yaw }; Sound.tick(dt, mode === 'end' && p.hp > 0 ? 100 : p.hp);
  }
  const phone = new THREE.Group();
  function paintHud(dt) {
    const p = P(), u = G.over ? null : target(); if (touch) { const go = u && (u.rescue || u.order || u.shout || u.take || u.fuse || u.arm || u.quiet) ? T(u.text) : ''; if ($('bAct').hidden === !!go) $('bAct').hidden = !go; if (go && $('bAct').textContent !== go) $('bAct').textContent = go; const tip = u?.door && !u.door.target && !G.opened ? T('Walk into the door to open it') : u && !u.door && !go ? T(u.text) : ''; if ($('use').textContent !== tip) $('use').textContent = tip; const c = T(p.low ? 'Stand' : 'Crouch'); if ($('bCrouch').textContent !== c) { $('bCrouch').textContent = c; $('bCrouch').classList.toggle('on', !!p.low); } const l = T(p.torch ? 'Torch on' : 'Torch off'); if ($('bTorch').textContent !== l) $('bTorch').textContent = l; if ($('bAim').classList.contains('on') !== mouse.aim) { $('bAim').classList.toggle('on', mouse.aim); $('bAim').setAttribute('aria-pressed', mouse.aim); } $('ammo').classList.toggle('busy', !!p.reload); $('ammo').classList.toggle('idle', !p.reload && (p.hands === 'long' || !p.spare || p.mag >= MAG)); } else $('use').textContent = !u ? '' : u.shout ? `${joy ? 'Y' : keyName('KeyV')}   ${T(u.text)}` : u.door || u.rescue || u.order || u.take || u.fuse || u.arm || u.quiet ? `${joy ? 'A' : keyName('KeyF')}   ${T(u.text)}` : T(u.text); const s = G.says[0], h = $('say'), want = s ? `${T(s.who)}${Words.lang === 'fr' ? '\u00a0' : ''}: ${T(s.text)}` : ''; if (h.dataset.v !== want) { h.dataset.v = want; h.textContent = ''; if (s) { const b = document.createElement('b'); b.textContent = `${T(s.who)}${Words.lang === 'fr' ? '\u00a0' : ''}: `; h.append(b, T(s.text)); } }
    const throws = p.bangs > 0 && !G.over && !p.hit; if (touch) { const f = `Flash ${p.bangs}`; if ($('bFlash').hidden === throws) $('bFlash').hidden = !throws; if ($('bFlash').textContent !== f) $('bFlash').textContent = f; } else { const f = throws ? `${joy ? '\u2193' : keyName('KeyG')}   Flash ${p.bangs}` : ''; if ($('bangs').textContent !== f) $('bangs').textContent = f; }
    const now = G.range ? '' : clock(); if ($('time').textContent !== now) $('time').textContent = now; if (G.t > G.fresh + 9) $('goal').style.opacity = .35;
    const gap = 7 + (Math.hypot(p.vx, p.vz) * 3.4 + p.bloom * 16 + 7) * (p.crouch > .5 ? .8 : 1), c = $('cross'); c.style.opacity = clamp(1 - p.ads * 2.5 - p.run * 3 - (p.reload ? 1 : 0), 0, 1); [...c.children].forEach((e, i) => { const v = i < 2; e.style.cssText = v ? `width:2px;height:9px;left:-1px;top:${i ? gap : -gap - 9}px` : `height:2px;width:9px;top:-1px;left:${i > 2 ? gap : -gap - 9}px`; });
    const H = G.hitFrom; if (H && (H.t -= dt) > 0) { $('from').style.opacity = Math.min(1, H.t); $('from').style.transform = `rotate(${-wrap(yawTo(p, H) - p.yaw)}rad)`; } else $('from').style.opacity = 0; $('torch').textContent = T(p.torch ? 'Torch on' : 'Torch off'); UI.frame(dt, G, cam, floor, !!(run.hold || run.range));
  }
  const hud = () => { const p = P(), L = p.hands === 'long', n = L ? p.rifle : p.mag; $('mag').textContent = n; $('mag').style.color = n < 4 ? 'var(--red)' : ''; $('spare').textContent = L ? '' : p.spare; };

  // ---- menus and input
  function show(title, text, go, stats) { $('title').textContent = T(title); $('text').textContent = T(text); $('play').textContent = T(go); $('lang').hidden = $('daily').hidden = $('hold').hidden = $('range').hidden = mode !== 'title'; $('level').hidden = !(mode === 'title' || mode === 'end' && !G.end.won && !run.day); UI.screen(mode, run, floor, mode === 'end' && G.end.won, mode === 'pause' ? $('goal').textContent : ''); note(); const on = mode === 'title' && saved(); $('fresh').hidden = !on; if (on) $('play').textContent = `${T('Continue from flat')} ${PLANS[on.floor].flat}`; $('stats').hidden = !stats; $('stats').innerHTML = (stats || []).map(([a, b]) => `<div><b>${a}</b><span>${T(b)}</span></div>`).join(''); $('again').hidden = mode !== 'pause'; $('menu').hidden = mode === 'title'; $('panel').hidden = false; $('hud').hidden = true; $('pad').classList.remove('on'); keys.clear(); mouse.aim = mouse.fire = mouse.held = false; lifts.forEach(f => f()); $('play').focus({ preventScroll: true }); }
  function note() { // best scores and today's rule: on the menu they go on the cards, and while you play a daily run its rule goes under the text
    const b = bests(), day = mode === 'title' ? today() : run?.day, R = ruleOf(day), n = streak(b), nb = Words.lang === 'fr' ? '\u00a0' : '', el = $('note'), rule = day ? `${T(R.name)}. ${T(R.text)}` : '', mine = day && b.day === day ? `${T('Your time today')}${nb}: ${told(b.today)}.` : '', row = n > 1 ? `${n} ${T('days in a row')}.` : '';
    el.hidden = mode === 'title' || !day; el.textContent = ''; if (!el.hidden) { const h = document.createElement('b'); h.textContent = `${T('Daily run')}${nb}: `; el.append(h, [rule, ...mode === 'pause' ? [] : [mine, row]].filter(Boolean).join(' ')); }
    if (mode !== 'title') return; const w = b['hold_' + level]; $('dayText').textContent = rule; $('bestDaily').textContent = [mine, row].filter(Boolean).join(' '); $('bestMission').textContent = b[level] ? `${T('Best time')}${nb}: ${told(b[level])}` : ''; $('bestHold').textContent = w ? `${T('Your best')}${nb}: ${w} ${T(w > 1 ? 'waves' : 'wave')}` : '';
  }
  const levels = () => { for (const b of $('level').children) b.setAttribute('aria-pressed', b.dataset.level === level); }; levels(); for (const b of $('level').children) b.onclick = () => { level = b.dataset.level; save(); levels(); note(); };
  function report() { mode = 'end'; document.exitPointerLock?.(); const won = G.end.won, s = { shots: run.shots + G.stats.shots, hits: run.hits + G.stats.hits }, H = G.hold; if (H) return show(G.end.title, G.end.text, 'Try again', [[H.held, H.held === 1 ? 'wave held' : 'waves held'], [run.stopped, 'gunmen stopped'], [told(spent()), 'time'], G.beat ? [G.beat, 'your best before'] : null].filter(Boolean)); show(G.end.title, G.end.text, won ? 'Run it again' : 'Try again', [[told(spent()), 'time'], [s.shots, 'shots fired'], [s.shots ? `${Math.round(s.hits / s.shots * 100)}${Words.lang === 'fr' ? '\u00a0' : ''}%` : T('none'), 'on target'], ...won ? [[`${run.stopped} ${T('of')} ${run.met}`, 'gunmen stopped'], G.beat === null ? null : G.beat > run.time ? [told(G.beat), 'the time you beat'] : [told(G.beat), 'best time']].filter(Boolean) : []]); }
  const ORDER = Object.keys(LEVELS), ease_ = r => { if (r.day) return; r.level = level; if (!(ORDER.indexOf(r.low) < ORDER.indexOf(level))) r.low = level; }; // you can change the difficulty between tries, and the time counts for the easiest one you used
  function retry() { // back to where this floor began; the clock keeps what you have already spent
    if (run.range) { run = rangeRun(); return begin(run.floor); } if (run.hold) { run = holdRun(); return begin(run.floor); }
    if (G.end.late || !floor) { run = newRun(run.day); return begin(); } // nothing to go back to: a fresh run
    run.time += G.end.at; run.shots += G.stats.shots; run.hits += G.stats.hits; run.falls++; ease_(run); if (floor && !run.day) keep(run); begin(run.floor);
  }
  function lock() { if (touch) return; try { const q = $('c').requestPointerLock?.(); q?.catch?.(() => {}); } catch {} }
  function play(from = null) { if (mode === 'load') return; Sound.start(); if (mode !== 'pause') { if (from) { run = from; ease_(run); begin(run.floor || 0); } else if (mode === 'end' && !G.end.won) retry(); else { const day = mode === 'end' && run?.day; run = newRun(day || 0); if (!day) keep(null); begin(); } const g = G; setTimeout(() => { Sound.play('radio'); Sound.ready?.then(() => { if (G === g && !G.over && G.t < 4 && !Sound.said.Gunman) Sound.speak('Radio', brief().radio[1], null, false, Words.woman); }); }, 300); } mode = 'play'; quiet = performance.now() + 250; $('panel').hidden = true; $('hud').hidden = false; $('pad').classList.add('on'); document.activeElement?.blur(); lock(); }
  function pause() { if (mode !== 'play' || G.over) return; mode = 'pause'; Sound.rest(); document.exitPointerLock?.(); show('Paused', 'Take a breath. He will still be there.', 'Resume'); }
  const NAME = $('title').textContent, STORY = $('text').textContent;
  // Language. Fixed words are marked data-t in the page, and everything else goes through T() as it is shown.
  let french = null; function speakIn(lang) {
    Words.lang = lang; document.documentElement.lang = lang; document.title = T('Blackout'); for (const e of document.querySelectorAll('[data-t]')) e.textContent = T(e.dataset.t); for (const b of $('lang').children) b.setAttribute('aria-pressed', b.lang === lang); view.signs?.(lang); if (mode === 'title') show(NAME, STORY, 'Go in');
    if (lang === 'fr' && !french) { french = document.createElement('script'); french.src = 'js/voices-fr.js'; french.onload = () => Sound.voices(Words.lang); document.head.append(french); } else Sound.voices(lang); // the French voices are only fetched if you want them
  }
  Words.changed = () => { if (mode !== 'load') speakIn(Words.lang); }; for (const b of $('lang').children) b.onclick = () => { speakIn(b.lang); save(); b.focus({ preventScroll: true }); };
  $('again').onclick = () => { Sound.hush(); mode = 'end'; G.end = null; retry_(); };
  const retry_ = () => { G.end = { won: false, at: G.t }; play(); };
  $('menu').onclick = () => { Sound.hush(); run = null; begin(); mode = 'title'; show(NAME, STORY, 'Go in'); if (fresh) location.reload(); };
  $('play').onclick = () => play(mode === 'title' ? saved() : null); $('fresh').onclick = () => play(); $('daily').onclick = () => play(newRun(today())); $('hold').onclick = () => play(holdRun()); $('range').onclick = () => play(rangeRun()); $('sens').oninput = e => { sens = e.target.value / 100; save(); }; $('vol').oninput = e => { Sound.setVol(e.target.value / 100); save(); };
  document.addEventListener('pointerlockchange', () => { const now = document.pointerLockElement === $('c'); if (locked && !now && mode === 'play') pause(); locked = now; if (now) asked = noLock = false; quiet = performance.now() + 80; }); addEventListener('blur', pause); document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); Sound.rest(); } else if (mode !== 'pause') Sound.wake(); });
  const turn = (dx, dy, k) => { const p = P(), z = k * sens * (1 - ease(p.ads) * (1 - UI.set.aim / 100)); if (p.hp <= 0) return; p.yaw -= dx * z; p.pitch = clamp(p.pitch - dy * z, -1.45, 1.45); G.dx = (G.dx || 0) + dx * z; G.dy = (G.dy || 0) + dy * z; };
  addEventListener('mousemove', e => { if (performance.now() < quiet) return; if (mode === 'play' && Math.abs(e.movementX) < 400) turn(e.movementX, e.movementY, .0021); });
  // A controller, laid out the usual way. Its sticks write to the same places as the thumbs, and its buttons do what the keys do.
  let joy = null, held = []; addEventListener('gamepadconnected', () => { for (const e of document.querySelectorAll('.joy')) e.hidden = false; });
  function controller(dt) {
    const g = [...navigator.getGamepads?.() || []].find(q => q?.connected && q.mapping === 'standard'); if (!g) { if (joy) { joy = null; held = []; pad.x = pad.z = 0; pad.run = mouse.aim = false; } return; }
    const now = g.buttons.map(b => b.pressed || b.value > .35), hit = i => now[i] && !held[i], let_go = i => !now[i] && held[i], ax = i => { const v = g.axes[i] || 0, k = Math.abs(v); return k < .16 ? 0 : Math.sign(v) * (k - .16) / .84; }; if (now.some(Boolean) || [0, 1, 2, 3].some(ax)) joy = g; if (joy !== g && joy?.index !== g.index) { held = now; return; } joy = g;
    if (hit(9)) { if (mode === 'play') pause(); else if (mode !== 'load') $('play').click(); } else if (mode !== 'play') { if (hit(0) && mode !== 'load') $('play').click(); }
    else { const x = ax(2), y = ax(3), p = P(), k = 2.9 * dt * (G.sticky ? .5 : 1); if (x || y) turn(x * Math.abs(x) * k, y * Math.abs(y) * k * .7, 1); pad.x = ax(0); pad.z = -ax(1); if (hit(10)) { pad.run = !pad.run; p.low = false; } if (pad.z < .5) pad.run = false;
      if (hit(7)) { mouse.fire = mouse.held = true; pad.run = false; } if (let_go(7)) mouse.held = false; if (hit(6)) mouse.aim = true; if (let_go(6)) mouse.aim = false; if (!G.over) { if (hit(0)) use(); if (hit(1)) p.low = !p.low; if (hit(2)) reload(); if (hit(3)) shout(); if (hit(12)) torch(); if (hit(13)) toss(); } for (const [i, c] of [[4, 'KeyQ'], [5, 'KeyE']]) if (hit(i)) keys.add(c); else if (let_go(i)) keys.delete(c); }
    held = now;
  }
  let touched = false, noLock = false, asked = false; document.addEventListener('pointerlockerror', () => { if (asked) noLock = true; asked = false; }); $('c').addEventListener('pointerdown', e => { touched = e.pointerType === 'touch'; });
  $('c').addEventListener('mousedown', e => { if (mode !== 'play' || touched) return; if (!locked) { lock(); if (!noLock && $('c').requestPointerLock) { asked = true; return; } } // the click that takes the mouse back is not a shot
    if (e.button === 0) mouse.fire = mouse.held = true; if (e.button === 2) mouse.aim = true; }); addEventListener('mouseup', e => { if (e.button === 0) mouse.held = false; if (e.button === 2) mouse.aim = false; }); addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('keydown', e => {
    if (e.code === 'KeyP' && !e.repeat) { if (mode === 'play') pause(); else if (mode === 'pause') play(); return; } if (e.code === 'Escape' && !locked && !e.repeat) return pause(); if (mode !== 'play' || e.ctrlKey || e.metaKey) return; if (!['Tab', 'F5', 'F12'].includes(e.code)) e.preventDefault(); keys.add(e.code); if (e.repeat || G.over) return;
    if (e.code === 'KeyR') reload(); if (e.code === 'KeyF') use(); if (e.code === 'KeyT') torch(); if (e.code === 'KeyV') shout(); if (e.code === 'KeyG') toss(); if (e.code === 'KeyC') P().low = !P().low; if (e.code.startsWith('Shift')) P().low = false;
  }); addEventListener('keyup', e => keys.delete(e.code));
  const torch = () => { P().torch = !P().torch; Sound.play('click'); };
  // Touch. Each control follows its own finger, and lets go cleanly if the game pauses.
  const lifts = [], finger = (id, { down, move, up }) => {
    const el = $(id); let on = null, x = 0, y = 0; const end = e => { if (on === null || e && e.pointerId !== on) return; on = null; el.classList.remove('down'); up?.(); };
    el.addEventListener('pointerdown', e => { if (mode !== 'play' || on !== null) return; e.preventDefault(); on = e.pointerId; x = e.clientX; y = e.clientY; try { el.setPointerCapture(on); } catch {} el.classList.add('down'); down?.(e); });
    el.addEventListener('pointermove', e => { if (e.pointerId !== on || mode !== 'play') return; move?.(e.clientX - x, e.clientY - y, e); x = e.clientX; y = e.clientY; });
    for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(k, end); lifts.push(() => end());
  };
  const swipe = (dx, dy) => turn(dx, dy, .0046 * (1 + Math.min(.9, Math.hypot(dx, dy) / 36)) * (G.sticky ? .55 : 1)); // quick flicks turn further, and your aim slows as it crosses someone
  let sx = 0, sy = 0; finger('move', { // the stick starts wherever your thumb lands
    down: e => { sx = e.clientX; sy = e.clientY; $('pad').classList.add('moved'); const k = $('stick'); k.style.left = `${sx}px`; k.style.top = `${sy}px`; k.hidden = false; },
    move: (_, __, e) => { const dx = e.clientX - sx, dy = e.clientY - sy, l = Math.hypot(dx, dy), k = l < 6 ? 0 : Math.min(1, l / 46) / l; pad.x = dx * k; pad.z = -dy * k; const ran = pad.run; pad.run = -dy > 74 && Math.abs(dx) < -dy; if (pad.run && !ran) mouse.aim = false; const c = Math.min(1, 44 / (l || 1)); $('stick').firstElementChild.style.transform = `translate(${dx * c}px,${dy * c}px)`; $('stick').classList.toggle('run', pad.run); },
    up: () => { pad.x = pad.z = 0; pad.run = false; const k = $('stick'); k.hidden = true; k.classList.remove('run'); k.firstElementChild.style.transform = ''; }
  });
  finger('look', { down: () => $('pad').classList.add('looked'), move: swipe });
  finger('bFire', { down: () => { mouse.fire = true; pad.run = false; P().run = Math.min(P().run, .25); pad.hold = true; }, move: swipe, up: () => { pad.hold = false; } });
  let raised = 0; finger('bAim', { // a tap switches the sights on or off; a longer press holds them up until you let go
    down: () => { mouse.aim = !mouse.aim; raised = mouse.aim ? performance.now() : 0; pad.run = false; }, move: swipe, up: () => { if (raised && performance.now() - raised > 300) mouse.aim = false; raised = 0; }
  });
  finger('bCrouch', { down: () => { P().low = !P().low; }, move: swipe });
  finger('ammo', { down: () => { if (touch) reload(); } }); finger('bAct', { down: use }); finger('bFlash', { down: toss, move: swipe }); finger('bTorch', { down: () => torch() }); finger('bPause', { down: pause });
  for (const k of ['touchstart', 'touchmove']) $('pad').addEventListener(k, e => e.preventDefault(), { passive: false }); for (const k of ['gesturestart', 'dblclick']) document.addEventListener(k, e => e.preventDefault()); // no zooming or magnifier mid-fight

  // ---- loading, then the frame loop
  let slow = 0, frames = 0;
  // Turning the phone: refit the picture once the canvas has really changed, let go of every thumb, and don't mistake the hitch for a slow phone.
  let tall = innerHeight > innerWidth; new ResizeObserver(() => {
    const c = $('c'), now = c.clientHeight > c.clientWidth; if (!c.clientWidth || !c.clientHeight) return; view.size(); slow = frames = 0;
    if (now !== tall) { tall = now; if (touch) { for (const f of lifts) f(); scrollTo(0, 0); } } if (G && mode !== 'load') { look(0); view.draw(true); }
  }).observe($('c'));
  function frame_(now) {
    requestAnimationFrame(frame_); const raw = (now - last) / 1000; last = now; const dt = clamp(raw, 0, .05); if (!G) return; controller(dt);
    if (mode === 'play') { step(dt); paintHud(dt); } else if (mode === 'title') { G.t += dt; const p = P(); p.x = -.95; p.y = 0; p.z = 6.9; p.yaw = Math.sin(G.t * .3) * .05 - .12; p.pitch = Math.sin(G.t * .4) * .015 - .03; for (const m of people()) m.p.pose(dt); } else if (mode === 'pause') return;
    look(dt); view.draw(true);
    if (mode === 'play' && raw < .5) { slow = slow * .97 + raw * .03; if (++frames > 90 && slow > .024 && view.scale > .7) { view.scale = Math.max(.7, view.scale * .82); view.size(); frames = 0; } } // drop sharpness before dropping frames
  }
  async function load() {
    mats = {}; const names = Object.keys(PAINTERS), total = names.length + 6; let n = 0; const rest = () => { $('play').textContent = `${T('Loading')} ${Math.min(99, Math.round(n++ / total * 100))}%`; return new Promise(r => setTimeout(r)); }; for (let i = 0; i < names.length; i++) { await rest(); mats[names[i]] = PAINTERS[names[i]](); } await rest(); Sound.prepare();
    mats.fabric = mats.cloth.clone(); for (const k of ['map', 'bumpMap', 'normalMap', 'roughnessMap']) if (mats.fabric[k]) { const t = mats.fabric[k] = mats.fabric[k].clone(); t.repeat.multiplyScalar(2.6); t.needsUpdate = true; } // clothes are woven finer than the sofa
    mats.flesh = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .62 }); for (const [i, f] of floors.entries()) { usePlan(i); f.group = buildScene(f.flat, mats); f.door = f.flat.doors.find(d => d.id === 'stairs').mesh; view.scene.add(f.group, f.door); await rest(); } well = buildWell(mats); view.scene.add(well.group, city()); view.light(); await rest(); gun = buildPistol(mats); cam.add(gun.g); gun.can = buildCanister(); gun.can.position.set(0, -.034, -.085); gun.can.rotation.z = Math.PI / 2; gun.can.visible = false; gun.can.traverse(q => q.layers.set(1)); gun.left.b.palm.add(gun.can); rifles = Array.from({ length: 10 }, buildCarbine);
    const slab = new THREE.Mesh(softBox(.074, .15, .009, .004), new THREE.MeshStandardMaterial({ color: '#111', roughness: .3 })), scr = new THREE.Mesh(new THREE.PlaneGeometry(.066, .138), new THREE.MeshBasicMaterial({ color: '#c4dcff' })); scr.material.color.multiplyScalar(1.6); scr.position.z = .006; phone.add(slab, scr); phone.visible = false; view.scene.add(phone);
    const base = { gloveColor: '#1f1f1e', shoeColor: '#26221f', soleColor: '#0e0e0e' }; looks = {
      gunman: [{ ...base, mask: true, vest: true, bulk: 1.08, topColor: '#3f454b', legsColor: '#4d493e', skinColor: '#b98a6c', vestColor: '#2e3129', pouchColor: '#373a30', maskColor: '#202123' }, { ...base, hood: true, hair: 1, bulk: 1.08, topColor: '#34383c', legsColor: '#2f3a4c', skinColor: '#a87a5c', hairColor: '#1c1512', stubble: .3 }, { ...base, hood: true, mask: true, bulk: 1.05, topColor: '#454a3a', legsColor: '#33373c', skinColor: '#c79a7c', eyeColor: '#55663f', maskColor: '#2a2422' }],
      plate: { ...base, mask: true, vest: true, plate: true, bulk: 1.16, topColor: '#2b2e31', legsColor: '#2a2d30', skinColor: '#b98a6c', vestColor: '#4a4d42', pouchColor: '#3a3d34', maskColor: '#17181a' },
      neighbour: [{ hood: true, hair: 1, bulk: 1.05, topColor: '#7c6a4a', stripeColor: '#3a3430', legsColor: '#33415a', skinColor: '#c49a7a', hairColor: '#2a1e18', stubble: .16, shoeColor: '#8a8a86', soleColor: '#ccc' }, { hair: 2, bulk: .96, topColor: '#8fa3a8', stripeColor: '#8c3a34', legsColor: '#3c3a44', skinColor: '#8a5c42', hairColor: '#15100e', shoeColor: '#6a5a4c', soleColor: '#aaa' }, { hair: 1, bulk: 1.1, topColor: '#3f6a78', stripeColor: '#c9c2ae', legsColor: '#54493c', skinColor: '#d0a88c', hairColor: '#8a857c', eyeColor: '#5a6a70', stubble: .1, shoeColor: '#5a4030', soleColor: '#222' }] };
    begin(); await rest(); floors[0].group.visible = well.group.visible = true; view.draw(true); await rest(); mode = 'title'; $('play').disabled = false; speakIn(Words.lang); view.draw(true); requestAnimationFrame(frame_); warm();
  }
  // Everything the first floor doesn't need yet is made ready behind the menu, a piece at a time, so nothing stutters later.
  async function warm() {
    const jobs = [...looks.gunman, looks.plate, ...looks.neighbour].map(l => () => new Person(view.scene, { ...l, armed: true, cloth: mats.fabric, flesh: mats.flesh }).remove()); for (let i = 1; i < floors.length; i++) jobs.push(() => { const f = floor; setFloor(i); well.group.visible = true; view.draw(true); setFloor(f); look(0); view.draw(true); });
    jobs.push(() => { gun.long.g.visible = true; view.draw(true); gun.long.g.visible = P().hands === 'long'; view.draw(true); }); // the rifle in your hands
    jobs.push(() => { // what a first shot needs: smoke, a bullet hole, light through it, a shell, both muzzle flashes
      const at = V(-1, 1.5, 4), up = V(0, 0, 1), all = [gun.flash, rifles[0].flash], was = all.map(q => q.visible), before = new Set(view.scene.children); view.puff(at, up, '#222', .1, 1); for (const k of Object.keys(view.markMat)) view.mark(k, at, up, .05); view.shell(at, up); view.hole(at, at.clone().add(up)); view.shafts(flat, { power: true, lamp: at.clone().addScaledVector(up, -2), foe: null }, 1); for (const q of all) q.visible = true;
      view.flash.intensity = 20; view.draw(true); view.flash.intensity = 0; all.forEach((q, i) => { q.visible = was[i]; }); view.holes = []; for (const l of ['marks', 'shells', 'puffs']) view[l] = []; for (const q of [...view.scene.children]) if (!before.has(q) && !view.beams?.some(b => b === q || b.dot === q)) view.scene.remove(q); for (const b of view.beams || []) b.visible = b.dot.visible = false; view.draw(true);
    });
    for (const job of jobs) { do await new Promise(r => setTimeout(r, 90)); while (mode !== 'title'); job(); } view.warm = true;
  }
  // On its own web address the game installs to the home screen and then runs offline. Inside another page this does nothing.
  if (self === top && 'serviceWorker' in navigator && /^http/.test(location.protocol)) {
    navigator.serviceWorker.register('sw.js').then(r => document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => {}); })).catch(() => {});
    let had = !!navigator.serviceWorker.controller; navigator.serviceWorker.addEventListener('controllerchange', () => { if (!had) { had = true; return; } if (mode !== 'title' && mode !== 'load') fresh = true; else location.reload(); }); // a new version arrived: take it now, or at the next menu
    const own = matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || navigator.standalone, tip = $('install'); let ask = null;
    if (!own && touch && /iPhone|iPad|Macintosh/.test(navigator.userAgent)) { tip.dataset.t = 'To install it as an app, tap Share, then Add to Home Screen.'; tip.textContent = T(tip.dataset.t); tip.hidden = false; }
    addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; tip.innerHTML = '<button data-t="Install as an app"></button>'; tip.firstElementChild.textContent = T('Install as an app'); tip.hidden = false; tip.firstElementChild.onclick = () => { ask.prompt(); tip.hidden = true; }; });
  }
  load(); window.blackout = { newRun, holdRun, rangeRun, toss, bang, peek, paintHud, record, get G() { return G; }, get mode() { return mode; }, view, get flat() { return flat; }, get nav() { return nav; }, get floor() { return floor; }, get run() { return run; }, set run(r) { run = r; }, get well() { return well; }, fuse, light, thin, begin, step, look, bullet, fire, keys, mouse, use, get gun() { return gun; }, get carbine() { return rifles[0]; }, target, shout, speakIn }; // for tests
}
