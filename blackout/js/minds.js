// How the gunman and the neighbour think. They only know what they could see or hear.
const yawTo = (a, b) => Math.atan2(a.x - b.x, a.z - b.z), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), pick = a => a[Math.floor(Math.random() * a.length)], spotOf = q => ({ x: q.x, y: q.y || 0, z: q.z }), apart = (a, b) => Math.hypot(a.x - b.x, a.z - b.z, ((a.y || 0) - (b.y || 0)) * 1.5); // apart counts the stairs between two people

class Mind {
  constructor(game, person, at) { this.g = game; this.p = person; person.pos.set(at.x, at.y || 0, at.z); person.yaw = at.yaw || 0; this.path = []; }
  turn(to, rate, dt) { const d = wrap(to - this.p.yaw), m = rate * dt; this.p.yaw = wrap(this.p.yaw + Math.max(-m, Math.min(m, d))); return Math.abs(d); }
  walk(speed, dt, face) { // follow the path, opening doors on the way; returns true on arrival
    if (this.plate) speed *= .8; // all that armour is heavy
    const p = this.p, n = this.path[0]; if (!n) { p.move.set(0, 0, 0); return true; }
    const d = dist(p.pos, n); if (d < .16) { this.path.shift(); return !this.path.length; }
    if (Math.abs(p.pos.y) < .6) for (const q of this.g.flat.doors) { const m = q.axis === 'x' ? { x: q.at, z: (q.a + q.b) / 2 } : { x: (q.a + q.b) / 2, z: q.at }; if (!q.target && dist(m, p.pos) < 1.1 && dist(m, n) < d + .3) this.g.openDoor(q, p.pos, 2); if (q.target && q.open < .6 && dist(m, p.pos) < .8) { p.move.set(0, 0, 0); return false; } }
    const k = Math.min(speed * dt, d), vx = (n.x - p.pos.x) / d, vz = (n.z - p.pos.z) / d, old = p.phase; p.pos.x += vx * k; p.pos.z += vz * k; push(this.g.flat, p.pos, .22); p.pos.y = ground(p.pos.x, p.pos.z, p.pos.y);
    if (face === undefined) this.turn(yawTo(p.pos, n), 5, dt); else this.turn(face, 6, dt);
    const c = Math.cos(p.yaw), s = Math.sin(p.yaw); p.move.set((vx * c - vz * s) * speed, 0, (vx * s + vz * c) * speed);
    this.stride = (this.stride || 0) + k; if (this.stride > (p.real ? speed > 2.2 ? 1.07 : Real.stride / 2 : .72)) { this.stride = 0; this.g.sound('step', p.pos); } return false;
  }
  go(to) { this.path = this.g.nav(this.p.pos, to) || []; }
  eye() { return { x: this.p.J.head.x, y: this.p.J.head.y, z: this.p.J.head.z }; }
  sees(t) { return clear(this.g.flat, this.eye(), t); }
}

class Gunman extends Mind {
  constructor(g, p, at) { super(g, p, at); this.hp = 100; this.state = 'patrol'; this.wait = 9 + Math.random() * 14; this.notice = 0; this.mag = 24; this.next = 0; this.burst = 0; this.look = p.yaw; this.calm = 0; this.told = {}; this.nerve = .1 + Math.random() * .8; this.shy = 1 + Math.random() * 3; }
  get fighting() { return this.state === 'fight' || this.state === 'cover'; }
  get down() { return this.dead || !!this.gave; } // out of the fight, one way or the other
  say(k, [t, line]) { if (!this.told[k]) { this.told[k] = 1; this.g.say('Gunman', t, line, this.p.pos); } }
  hear(at, range, kind) { // sound carries further in the open than through walls
    if (this.down || this.dazed > 0) return; const d = apart(at, this.p.pos) * (this.sees({ x: at.x, y: (at.y || 0) + 1.4, z: at.z }) ? 1 : 1.35); if (d > range) return;
    if ((kind === 'shot' || kind === 'shout') && !this.fighting) { if (kind === 'shot' && this.state === 'hunt' && !this.blind && d < 9) this.through(at); this.last = spotOf(at); this.state = 'hunt'; this.wait = 1.2 + Math.random() + this.rank() * 4.5; this.rethink(); }
    else if (['patrol', 'listen', 'fix'].includes(this.state)) { this.last = spotOf(at); if (this.state !== 'listen') { this.wait = 1.6 + Math.random() * 1.6; this.say('hear', pick([['Who\'s there? Show yourself!', 'gun_who'], ['I hear you in there!', 'gun_somebody']])); } this.state = 'listen'; this.rethink(); }
  }
  rank() { const P = this.g.player, d = apart(P, this.p.pos); return this.g.gunmen.filter(m => m !== this && !m.down && !m.away && apart(P, m.p.pos) < d).length; } // the nearest man comes for you; the others hold their ground for a while
  rethink() { this.path = []; this.route = null; this.off = false; } // a new noise means a new route
  hurt(n, dir, plate) { this.hp -= n; this.p.flinch = plate ? .4 : 1; if (!plate) { this.next = Math.max(this.next, .28); this.burst = 0; } if (!this.fighting) { this.state = 'hunt'; this.last = spotOf(this.g.player); this.wait = .5; this.rethink(); } else if (this.state === 'cover' && this.nest.hid && !(this.reload > 0)) this.uncover(); this.notice = 1; if (this.hp <= 0) this.dead = true; else if (!plate && Math.random() < .75) this.shy = Math.min(this.shy, .15); }
  // You shout at him to give up. His nerve is fixed for the whole run, so shouting twice changes nothing unless your position got better.
  odds() { const P = this.g.player, off = Math.abs(wrap(yawTo(this.p.pos, P) - this.p.yaw)); return .15 + (this.fighting ? -.1 : .3) + (off > 1.4 ? .2 : 0) + (apart(P, this.p.pos) < 3.5 ? .15 : 0) + (this.g.dark(this) ? .1 : 0) + (this.reload > 0 || this.mag <= 0 ? .3 : 0) + (100 - this.hp) * .006 - (this.plate ? .2 : 0) + (this.dazed > 0 ? .35 : 0); }
  challenge() {
    if (this.down || this.giving > 0) return; const P = this.g.player; if (!this.sees(this.g.eye())) return this.hear(P, 99, 'shout');
    if (this.odds() > this.nerve) { this.giving = .4; this.path = []; } else if (!this.fighting) { this.state = 'hunt'; this.last = spotOf(P); this.notice = Math.max(this.notice, .6); this.next = Math.max(this.next, .45); this.wait = 1; this.rethink(); }
  }
  yield_() { // hands up, rifle on the floor, down on his knees
    this.gave = this.g.t; this.giving = this.dazed = 0; this.path = []; this.p.move.set(0, 0, 0); Object.assign(this.p.want, { aim: 0, up: 1, kneel: 1, dazzle: 0, crouch: 0, lean: 0 }); this.g.laidDown(this); this.g.say('Gunman', 'Okay! Okay! Don\'t shoot!', 'gun_give', this.p.pos);
  }
  spot(dt) { // how sure is he that he can see you?
    const P = this.g.player, e = this.g.eye(), d = apart(P, this.p.pos), off = Math.abs(wrap(yawTo(this.p.pos, P) - this.p.yaw)), wide = this.state === 'patrol' ? 1.05 : 1.45;
    this.view = off < wide && (this.sees(e) || this.sees({ x: P.x, y: P.y + (e.y - P.y) * .62, z: P.z }));
    const lit = P.torch || off < .3 && d < 8 && this.g.lamp === this ? 1 : this.g.light(), rate = this.g.skill * (d < 2 ? 5 : d < 4.5 ? 2.8 : 1.8) * lit * (this.state === 'patrol' || this.state === 'fix' ? .75 : 1.25) * (this.g.far?.(d) ?? 1);
    this.notice = this.view ? Math.min(1.2, this.notice + rate * dt) : Math.max(0, this.notice - dt * .6);
    const N = this.g.neighbour, h = N?.p.J.head, on = N && N.out && !N.leaving && !N.dead && Math.abs(wrap(yawTo(this.p.pos, N.p.pos) - this.p.yaw)) < wide && this.sees({ x: h.x, y: h.y - .1, z: h.z }); // once they are on the move, your neighbour is a target too
    this.other = on ? Math.min(1.2, (this.other || 0) + dt * 1.6) : Math.max(0, (this.other || 0) - dt);
    // Torchlight on the walls gives you away even before he sees you.
    if (!this.view && P.torch && this.state === 'patrol' && d < 7 && this.g.beamSeenBy(this)) this.hear(P, 99, 'light');
    const you = this.view && this.notice >= 1, them = !you && on && this.other >= 1; if (you || !them) this.target = { x: P.x, y: e.y, z: P.z, feet: P.y, you: true }; else this.target = { x: N.p.pos.x, y: h.y, z: N.p.pos.z, feet: N.p.pos.y };
    return you || them;
  }
  through(at) { // he can't see you, but he knows where you are, and only a thin wall is in the way
    if (this.shot || this.g.bold < Math.random() || dist(at, this.p.pos) > 9 || Math.abs((at.y || 0) - this.p.pos.y) > .5 || !this.g.thin(this.eye(), { x: at.x, y: (at.y || 0) + 1.15, z: at.z })) return; this.blind = 3 + Math.floor(Math.random() * 3); this.wait = Math.max(this.wait, 1.6); this.next = Math.max(this.next, .3); if (!this.g.walled) { this.g.walled = true; this.say('wall', ['I know you\'re behind that wall!', 'gun_wall']); }
  }
  dazzle(t, at) { // a flashbang, or a door in the face. He can't see, hear or shoot until it wears off, and then he comes looking
    if (this.down || t < .4) return; if (!(this.dazed > 0)) { this.g.sound('gasp', this.p.pos); this.fought = this.fighting; } this.dazed = Math.max(this.dazed || 0, t); this.state = 'hunt'; this.last = spotOf(at); this.notice = this.other = this.burst = this.blind = 0; this.path = []; this.p.move.set(0, 0, 0); this.rethink();
  }
  fix() { this.state = 'fix'; this.path = []; this.wait = 1.4 + Math.random(); this.say('dark', ['Who cut the damn lights?', 'gun_dark']); } // the lights went out, and he is the one who has to go and see
  shoot(T, off) { // a burst if he is lined up, a fresh magazine if he is empty
    const p = this.p; if (this.mag <= 0) { this.reload = 2.3; this.say('mag', ['Damn it, reloading!', 'gun_reload']); this.g.sound('magout', p.pos); return; }
      if (this.next <= 0 && off < .12 && p.w.aim > .85) { if (!this.burst && this.g.gunmen.some(m => m !== this && !m.down && m.fired > this.g.t - .85)) { this.next = .12; return; } this.fired = this.g.t; this.burst ||= this.shot ? 1 : (this.plate ? 4 : 2) + Math.floor(Math.random() * 3); this.shots = (this.shots || 0) + 1; this.mag--; this.g.gunmanFires(this, T, (this.shot ? .42 : Math.max(.3, .75 - this.shots * .045)) / this.g.skill + (T.you ? 0 : .2)); this.burst--; this.next = this.burst ? .1 : (this.shot ? 1.25 : .65) + Math.random() * .5; if (this.shot) this.g.later(260, () => this.down || this.g.sound('pump', p.pos)); }
  }

  // ---- taking cover. He runs to something he can hide behind, reloads there, and comes up or leans out to fire. `shy`: seconds until he thinks of it, sooner if he is hit
  hide(dt) { // look for a place, a few spots a frame so the picture never stutters. True once he is on his way
    const P = this.g.player, p = this.p; if ((this.shy -= dt) > 0 || this.plate && this.hp > 45) return false; if (dist(P, p.pos) < 2.4 || inWell(p.pos) || inWell(P) || Math.abs((P.y || 0) - p.pos.y) > .5) { this.shy = 1; return false; }
    if (!this.scan) { const L = []; for (let x = -4; x <= 4; x += .5) for (let z = -4; z <= 4; z += .5) { const d = Math.hypot(x, z); if (d > .4 && d < 4.2) L.push({ x: p.pos.x + x, z: p.pos.z + z, y: p.pos.y, d }); } this.scan = L.sort((a, b) => a.d - b.d); this.finds = []; }
    for (let i = 0; i < 14 && this.scan.length && this.finds.length < 5; i++) { const q = this.nook(this.scan.shift()); if (q) this.finds.push(q); } if (this.scan.length && this.finds.length < 5) return false; this.scan = []; const q = this.finds.sort((a, b) => b.cost - a.cost).pop(); // one route a frame
    if (q) { const way = this.g.nav(p.pos, q); let l = 0, a = p.pos; for (const b of way || []) { l += dist(a, b); a = b; } if (!way || l > q.d * 1.6 + .8) return this.finds.length < 1 && (this.finds = [], this.scan = null, this.shy = 2.5, false); this.scan = null; this.state = 'cover'; this.path = way; this.nest = { ...q, from: spotOf(P), hid: false, there: false, t: 0, pops: 2 + Math.floor(Math.random() * 3) }; this.burst = 0; return true; }
    this.scan = null; this.shy = 2.5 + Math.random() * 2; return false;
  }
  nook(q) { // is this somewhere to hide from you? low: crouch behind it and stand up to fire. Otherwise an edge to lean round
    const F = this.g.flat, P = this.g.player, e = this.g.eye(), y = q.y, t = { ...q }; push(F, t, .27); if (dist(t, q) > .03 || t.z > WELL.z0 - .3 || dist(q, P) < 2.2 || this.g.gunmen.some(m => m !== this && !m.down && !m.away && (dist(m.p.pos, q) < 1 || m.nest && m.state === 'cover' && dist(m.nest, q) < 1))) return null;
    const see = (s, h) => { const a = yawTo(q, P); return clear(F, e, { x: q.x + Math.cos(a) * s, y: y + h, z: q.z - Math.sin(a) * s }); }; if (see(0, .45) || see(0, 1.02) || see(-.2, .8) || see(.2, .8)) return null;
    const low = see(0, 1.5), side = low ? 0 : see(.42, 1.5) ? 1 : see(-.42, 1.5) ? -1 : 0; if (!low && (!side || see(side * -.2, 1.3))) return null; const a = yawTo(q, P) - (side || 1) * 1.25; if (!clear(F, { x: q.x, y: y + 1.2, z: q.z }, { x: q.x - Math.sin(a) * .75, y: y + 1, z: q.z - Math.cos(a) * .75 })) return null; // room for the rifle
    return { ...q, low, side, cost: q.d + (low ? 0 : .4) + Math.max(0, dist(this.p.pos, P) - dist(q, P)) * 1.2 };
  }
  uncover() { Object.assign(this.p.want, { crouch: 0, lean: 0 }); this.shy = 4 + Math.random() * 5; this.state = this.view ? 'fight' : 'hunt'; this.wait = .3 + Math.random() * .6; this.path = []; this.rethink(); }
  fromCover(dt, seen, aimAt) {
    const p = this.p, w = p.want, n = this.nest, T = seen ? this.target : { ...this.last, y: (this.last.y || 0) + 1.5 }; n.t += dt; if (this.mag < (this.shot ? 2 : 7) && !(this.reload > 0) && (n.hid || !n.there)) { this.reload = 2.3; this.say('mag', ['Damn it, reloading!', 'gun_reload']); this.g.sound('magout', p.pos); }
    if (!n.there) { w.aim = .1; w.crouch = n.low ? .25 : 0; if (n.t > 4) return this.uncover(); if (!this.walk(2.9, dt)) return; n.there = n.hid = true; n.t = 0; n.rest = .7 + Math.random() * .9; p.move.set(0, 0, 0); }
    p.move.set(0, 0, 0); const off = this.turn(yawTo(p.pos, T) - (n.hid ? (n.side || 1) * 1.25 : 0), 7, dt); aimAt(T, T.y - .28); this.gone = seen ? 0 : (this.gone || 0) + dt;
    if (n.hid) { // down behind it
      w.aim = 0; w.crouch = n.low ? 1 : 0; w.lean = 0; if (n.t > .6 && seen) return this.uncover(); if (this.reload > 0 || n.t < n.rest) return; if (n.pops-- <= 0) return this.uncover(); n.hid = false; n.t = 0; n.shots = 0; this.next = Math.max(this.next, .42 + Math.random() * .2); return; }
    w.aim = 1; w.crouch = 0; w.lean = n.side; if (n.t > 2.6 || n.shots >= 2 && !this.burst || this.mag <= 0) { n.hid = true; n.t = 0; n.rest = .8 + Math.random() * 1.1; this.burst = 0; return; }
    if (n.t > 1.3 && this.gone > 1.2) return this.uncover(); if (seen && !(this.reload > 0)) { const was = this.fired; this.shoot(T, off); if (this.fired !== was && !this.burst) n.shots++; }
  }
  update(dt) {
    const p = this.p, P = this.g.player, w = p.want; if (this.gave) { p.pitch = 0; this.turn(yawTo(p.pos, P), .8, dt); return; } if (this.giving > 0) { p.move.set(0, 0, 0); if ((this.giving -= dt) <= 0) this.yield_(); return; }
    if (this.dead || P.hp <= 0) { p.move.set(0, 0, 0); if (P.hp <= 0) w.aim = 0; return; }
    if (this.dazed > 0) { this.dazed -= dt; p.move.set(0, 0, 0); w.aim = 0; w.lean = 0; w.dazzle = 1; w.crouch = .4; p.pitch = 0; this.turn(this.look, .5, dt); if (Math.random() < dt) this.look = p.yaw + (Math.random() - .5) * 2; if (this.dazed <= 0) { w.dazzle = w.crouch = 0; this.state = 'hunt'; this.notice = 0; this.wait = .5 + Math.random() * .8; this.next = .5; this.rethink(); } return; }
    const seen = this.spot(dt), T = this.target; this.wait -= dt; this.next -= dt;
    if (seen) { if (!this.fighting) { this.next = Math.max(this.next, ['patrol', 'listen', 'fix'].includes(this.state) ? .5 + Math.random() * .25 : .22); this.state = 'fight'; this.path = []; this.say('see', pick([['There you are! You\'re dead!', 'gun_contact'], ['He\'s in the apartment! Get him!', 'gun_flat']].slice(0, PLAN.open || ['corridor', 'stairs'].includes(roomAt(P.x, P.z)) ? 1 : 2))); } this.last = { x: T.x, y: T.feet, z: T.z }; this.gone = 0; this.blind = 0; }
    if (this.reload > 0) { this.reload -= dt; w.aim = .35; if (this.reload <= 0) this.mag = this.shot ? SHOT.theirs.mag : 24; }
    const aimAt = (q, y) => { p.pitch += (Math.atan2(y - p.pos.y - (p.real ? 1.53 : 1.38), Math.max(.6, dist(q, p.pos))) - p.pitch) * Math.min(1, dt * 9); };
    if (this.state === 'patrol') {
      w.aim = 0; if (this.path.length) this.walk(1.15, dt); else { p.move.set(0, 0, 0); if (Math.random() < dt * .5) this.look = p.yaw + (Math.random() - .5) * 2.4; this.turn(this.look, 1.6, dt); if (this.wait < 0) { const here = roomAt(p.pos.x, p.pos.z), room = pick([...new Set(POSTS.map(q => q.room))].filter(r => r !== here)); this.go(pick(POSTS.filter(q => q.room === room))); this.wait = 3 + Math.random() * 3.5; } }
    } else if (this.state === 'fix') { // off to the fuse box in the dark, with his torch
      const box = { x: METER.x, z: METER.z }; w.aim = .25; p.pitch = 0; if (this.wait > 0) { p.move.set(0, 0, 0); return; } if (this.g.power) { this.state = 'patrol'; this.wait = 1; return; }
      if (this.off) { p.move.set(0, 0, 0); this.turn(yawTo(p.pos, box), 5, dt); if ((this.busy -= dt) < 0) { this.g.fuse(true); this.state = 'patrol'; this.wait = 1.5; } } else { if (!this.path.length) this.go({ x: -.62, z: METER.z }); if (!this.path.length || this.walk(1.25, dt)) { this.off = true; this.busy = 1.3; } }
    } else if (this.state === 'listen') { // stop, face the noise, then go and check it
      w.aim = 1; aimAt(this.last, (this.last.y || 0) + 1.3); if (!this.route) { this.route = this.g.nav(p.pos, this.last) || []; } const c = this.route[0] || this.last;
      if (this.wait > 0) { p.move.set(0, 0, 0); this.turn(yawTo(p.pos, c), 4.5, dt); } else { if (!this.path.length && !this.off) { this.path = this.route.slice(); this.off = true; } if (this.walk(.85, dt)) { this.state = 'patrol'; this.wait = 2.5; this.look = p.yaw; } }
    } else if (this.state === 'fight') {
      w.aim = this.reload > 0 ? .35 : 1; const off = this.turn(yawTo(p.pos, T), 7, dt); aimAt(T, T.y - .28);
      if (!seen) { this.gone = (this.gone || 0) + dt; p.move.set(0, 0, 0); if (this.gone > .35) { this.state = 'hunt'; this.wait = 1.1 + Math.random() * 1.8; this.rethink(); this.through(this.last); } return; }
      if (!this.path.length && Math.random() < dt * .9) { const a = p.yaw + (Math.random() < .5 ? 1.57 : -1.57), q = { x: p.pos.x - Math.sin(a) * .8, z: p.pos.z - Math.cos(a) * .8 }, t = { ...q }; push(this.g.flat, t, .28); if (dist(q, t) < .1 && t.z < WELL.z0 && clear(this.g.flat, { ...t, y: 1.4 }, T)) this.path = [t]; }
      this.walk(1.3, dt, yawTo(p.pos, T));
      if (this.reload > 0) return; if (this.hide(dt)) return; this.shoot(T, off);
    } else if (this.state === 'cover') { this.fromCover(dt, seen, aimAt);
    } else if (this.state === 'hunt') { // hold the angle for a moment, then push to where he last knew you were
      w.aim = 1; aimAt(this.last, (this.last.y || 0) + 1.3);
      if (this.blind > 0 && this.mag > 0 && !(this.reload > 0)) { p.move.set(0, 0, 0); const off = this.turn(yawTo(p.pos, this.last), 7, dt); if (this.next <= 0 && off < .1 && p.w.aim > .85) { this.fired = this.g.t; this.blind--; this.mag--; this.next = .11; this.g.gunmanFires(this, { x: this.last.x, y: (this.last.y || 0) + 1.35, z: this.last.z }, .8); } return; }
      if (this.mag < (this.shot ? 2 : 9) && !(this.reload > 0)) { this.reload = 2.3; this.g.sound('magout', p.pos); }
      if (this.wait > 0 || this.reload > 0) { p.move.set(0, 0, 0); if (!this.route) this.route = this.g.nav(p.pos, this.last) || []; this.turn(yawTo(p.pos, this.route[0] || this.last), 6, dt); }
      else { if (!this.off) { this.go(this.last); this.off = true; } if (this.walk(1.5, dt)) { this.state = 'listen'; this.wait = 1.5; this.last = inWell(this.last) ? { x: -1, y: 0, z: 9 } : { x: this.last.x + (Math.random() - .5) * 3, y: 0, z: this.last.z + (Math.random() - .5) * 3 }; this.route = null; this.off = false; } }
    }
    if (this.state !== this.was) { if (this.was === 'cover') w.crouch = w.lean = 0; this.was = this.state; this.route = null; this.off = false; if (this.state !== 'hunt') this.blind = 0; }
  }
}

class Neighbour extends Mind { // or the witness upstairs, who behaves the same way
  constructor(g, p, at) { super(g, p, at); this.hp = 100; this.state = 'hide'; p.want = { cower: 1 }; p.w.cower = 1; this.t = 0; this.scare = 0; this.trick = Math.random() < .55; this.home = p.yaw; this.who = 'Neighbour'; }
  hear(at, range, kind) { if (kind === 'shot' && !this.dead) { if (this.state === 'hide' && !(this.scare > 0)) this.g.sound('gasp', this.p.pos); this.scare = this.out ? 1.6 : 2.6; } }
  update(dt) {
    const p = this.p, P = this.g.player, w = p.want, d = dist(P, p.pos); if (this.dead) return; this.t += dt; this.scare -= dt;
    if (this.reply > 0 && (this.reply -= dt) <= 0 && this.state === 'hide') { const a = wrap(yawTo(P, p.pos) - P.yaw), side = Math.abs(a) < .8 ? 'ahead of you' : Math.abs(a) > 2.35 ? 'behind you' : a > 0 ? 'to your left' : 'to your right'; this.g.say(this.who + ', ' + side, 'Don\'t shoot! I live here!', 'live', p.pos); this.spoke = true; }
    if (this.out) return this.escort(dt); const sees = d < 6 && this.sees(this.g.eye());
    if (this.state === 'hide' && sees && (P.torch || d < 2.6)) { this.near = (this.near || 0) + dt; if (this.near > .22) { this.state = 'found'; this.t = 0; this.g.sound('gasp', p.pos); } }
    if (this.state === 'found') { // a sudden move: hands up, or a lit phone thrust toward you
      this.turn(yawTo(p.pos, P), 6, dt); w.cower = 0; const phone = this.trick && this.t < 1.7; w.phone = phone ? 1 : 0; w.up = phone ? 0 : 1; this.phone = phone;
      if (this.t > .75 && !this.spoke) { this.spoke = true; const [t, line] = pick([['Don\'t shoot! I live here!', 'live'], ['Please! It\'s only a phone!', 'phone']].slice(0, this.trick ? 2 : 1)); this.g.say(this.who, t, line, p.pos); }
      if (this.scare > 0) { w.cower = 1; w.phone = w.up = 0; this.phone = false; }
    }
  }
  // Out of hiding: they keep a step behind you, wait where you tell them to, and run for cover when a gunman can see them.
  order(o) { this.out = true; this.phone = false; this.state = 'out'; this.does = o; this.path = []; this.tick = 0; }
  hurt(n) { this.hp -= n; this.p.flinch = 1; this.scare = 1.6; this.g.sound('gasp', this.p.pos); if (this.hp <= 0) this.dead = true; }
  called() { // you shouted. In plain view they put their hands up and leave the phone alone; hidden away, they call back, which tells you roughly where they are
    if (this.dead || this.out || this.state !== 'hide') return; const P = this.g.player; this.trick = false; if (dist(P, this.p.pos) < 9 && this.sees(this.g.eye())) { this.state = 'found'; this.t = .35; } else if (!this.answered) { this.answered = true; this.reply = this.g.gunmen.some(m => m.giving > 0) ? 6 : 1.5; }
  }
  escort(dt) {
    if (this.leaving) { Object.assign(this.p.want, { cower: 0, up: 0, phone: 0, crouch: 0 }); if ((this.hold -= dt) > 0) { this.p.move.set(0, 0, 0); this.turn(yawTo(this.p.pos, this.g.player), 4, dt); return; } if (!this.path.length && !this.off) { this.off = true; this.go({ x: -1.55, y: -HALF, z: 13.85 }); } if (this.walk(1.9, dt) || this.p.pos.y < -1.25) this.gone = true; return; }
    const p = this.p, P = this.g.player, w = p.want, d = dist(P, p.pos), foes = this.g.gunmen.filter(m => !m.down && !m.away), seen = foes.find(m => m.sees(this.eye())); w.up = w.phone = 0; this.rest = (this.rest || 0) - dt;
    if (seen && this.rest < 0 && !this.g.dash) { // the nearest place he can't see from where he stands
      this.rest = 1.4; const e = seen.eye(), to = COVERS.filter(c => dist(c, p.pos) < 9 && !clear(this.g.flat, e, { x: c.x, y: 1.1, z: c.z })).sort((a, b) => dist(a, p.pos) - dist(b, p.pos))[0]; if (to) { this.go(to); this.fled = true; }
      if (!this.warned) { this.warned = true; this.g.say(this.who, 'There\'s another one!', 'other', p.pos); }
    }
    if (this.fled && this.path.length) { w.cower = 0; w.crouch = .5; this.walk(3.1, dt); return; }
    if (!this.g.dash && (seen || this.scare > 0 || foes.some(m => m.fighting))) { w.cower = 1; this.path = []; p.move.set(0, 0, 0); return; }
    this.fled = false; w.cower = 0; w.crouch = this.does === 'stay' || P.low ? 1 : 0;
    if (this.does === 'stay') { p.move.set(0, 0, 0); if (d < 6) this.turn(yawTo(p.pos, P), 3, dt); return; }
    const near = d < 1.45 && this.sees(this.g.eye()); if (near) this.path = []; else if ((this.tick -= dt) < 0) { this.tick = .3; this.go(spotOf(P)); }
    if (this.path.length) this.walk(Math.max(1.1, Math.min(3.4, 1.2 + (d - 1.2) * 1.5)), dt); else { p.move.set(0, 0, 0); this.turn(yawTo(p.pos, P), 5, dt); }
  }
}
