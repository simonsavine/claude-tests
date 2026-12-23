// Game rules only: no drawing, no sound. tick() reports what happened through w.events.
// One cell is one unit. y is up; map rows run along z. Yaw 0 looks toward -z.
const LOW = 1.3, HIGH = 2.3, EYE = .66, RES = 4;          // RES = light samples per cell
const LIT = .3;                                            // above this, creatures are slow and exposed
const MAXCHARGE = 40, LAMPCHARGE = 10, LAMPRANGE = 6.5;
const GUNS = [{ name: 'Bolt', cost: 1, wait: .19, damage: 1.5, n: 1, spread: .008 }, { name: 'Burst', cost: 5, wait: .7, damage: 1.5, n: 8, spread: .085 }];
const KINDS = {
  crawler: { hp: 4, speed: 2.7, r: .24, h: .42, hit: 8, reach: .62, light: 2 },
  stalker: { hp: 10, speed: 2.0, r: .25, h: 1.05, hit: 16, reach: .75, light: 5 },
  spitter: { hp: 6, speed: 1.4, r: .26, h: .95, hit: 10, reach: 7, light: 4 },
  boss: { hp: 90, speed: 1.55, r: .42, h: 1.9, hit: 26, reach: 1.05, light: 20 }
};

function makeWorld(index) {
  const L = LEVELS[index], W = L.w, H = L.h, ceil = new Float32Array(W * H), block = new Uint8Array(W * H); // block: 1 wall, 2 crate
  const carve = (list, h) => { for (const [x, y, w, d] of list) for (let j = y; j < y + d; j++) for (let i = x; i < x + w; i++) ceil[j * W + i] = Math.max(h, ceil[j * W + i]); };
  carve(L.rooms, LOW); carve(L.halls, HIGH);
  for (const [x, y] of L.pillars) ceil[y * W + x] = 0;
  for (let i = 0; i < W * H; i++) block[i] = ceil[i] ? 0 : 1;
  for (const [x, y] of L.crates) block[y * W + x] = 2;
  const w = {
    index, L, W, H, ceil, block, t: 0, events: [], won: false, dead: false, kills: 0, foes: [], shots: [], motes: [], flash: 0, bossOut: false,
    p: { x: L.start[0] + .5, z: L.start[1] + .5, y: 0, vx: 0, vz: 0, vy: 0, yaw: L.yaw, pitch: 0, hp: 100, charge: 24, gun: 0, wait: 0, hurt: 9, held: false, bob: 0 },
    lamps: [...L.lamps.map(a => [a, 1]), ...L.dark.map(a => [a, 0])].map(([[x, y], on]) => ({ x: x + .5, z: y + .5, y: ceil[y * W + x] - .42, on, level: on, map: null })),
    fuses: L.fuses.map(([x, y, ambush]) => ({ x: x + .5, z: y + .5, got: false, ambush })),
    exit: { x: L.exit[0] + .5, z: L.exit[1] + .5 }, field: null, fieldAt: -1
  };
  w.light = new Float32Array(W * RES * H * RES); w.relight = true;
  for (const l of w.lamps) l.map = lampMap(w, l);
  for (const [k, x, y] of L.foes) addFoe(w, k, x, y);
  sumLight(w); return w;
}
function addFoe(w, kind, x, y, awake = false) {
  w.foes.push({ kind, ...KINDS[kind], max: KINDS[kind].hp, x: x + .5, z: y + .5, yaw: Math.random() * 6, awake, wait: 1, flinch: 0, dead: 0, age: awake ? 0 : 9, lit: 0, step: Math.random() * 9 });
}

const wallAt = (w, x, z) => x < 0 || z < 0 || x >= w.W || z >= w.H || w.block[(z | 0) * w.W + (x | 0)] === 1;
const solidAt = (w, x, z) => x < 0 || z < 0 || x >= w.W || z >= w.H || w.block[(z | 0) * w.W + (x | 0)] > 0;

function sees(w, ax, az, bx, bz, test = wallAt) { // walk the grid from a to b
  const dx = bx - ax, dz = bz - az, n = Math.ceil(Math.hypot(dx, dz) * 10);
  for (let i = 1; i < n; i++) if (test(w, ax + dx * i / n, az + dz * i / n)) return false;
  return true;
}

// The light the shader draws and the light the rules use are the same map.
function lampMap(w, l) {
  const out = [], S = RES, R = LAMPRANGE;
  for (let j = Math.max(0, Math.floor((l.z - R) * S)); j < Math.min(w.H * S, (l.z + R) * S); j++)
    for (let i = Math.max(0, Math.floor((l.x - R) * S)); i < Math.min(w.W * S, (l.x + R) * S); i++) {
      const x = (i + .5) / S, z = (j + .5) / S, d = Math.hypot(x - l.x, z - l.z);
      if (d < R && !wallAt(w, x, z) && sees(w, l.x, l.z, x, z)) out.push(j * w.W * S + i, 1.05 * (1 - d / R) ** 1.5);
    }
  return out;
}
function sumLight(w) {
  w.light.fill(0);
  for (const l of w.lamps) if (l.level > 0) for (let i = 0; i < l.map.length; i += 2) w.light[l.map[i]] += l.map[i + 1] * l.level;
  w.relight = true;
}
const lightAt = (w, x, z) => w.light[Math.floor(z * RES) * w.W * RES + Math.floor(x * RES)] || 0;

function slide(w, o, dx, dz, r) { // move a circle, sliding along walls
  const free = (x, z) => !solidAt(w, x - r, z - r) && !solidAt(w, x + r, z - r) && !solidAt(w, x - r, z + r) && !solidAt(w, x + r, z + r);
  if (free(o.x + dx, o.z)) o.x += dx; if (free(o.x, o.z + dz)) o.z += dz;
}

function flow(w) { // distance to the player from every cell, for path finding
  const f = new Int16Array(w.W * w.H).fill(-1), q = [(w.p.z | 0) * w.W + (w.p.x | 0)]; f[q[0]] = 0;
  for (let i = 0; i < q.length; i++) for (const d of [1, -1, w.W, -w.W]) { const n = q[i] + d; if (f[n] < 0 && !w.block[n]) { f[n] = f[q[i]] + 1; q.push(n); } }
  w.field = f; w.fieldAt = w.t;
}
function downhill(w, field, x, z) { // centre of the next cell along the path
  const c = (z | 0) * w.W + (x | 0); let best = c;
  for (const d of [1, -1, w.W, -w.W]) if (field[c + d] >= 0 && field[c + d] < field[best]) best = c + d;
  for (const a of [1, -1]) for (const b of [w.W, -w.W]) if (field[c + a] >= 0 && field[c + b] >= 0 && field[c + a + b] >= 0 && field[c + a + b] < field[best]) best = c + a + b;
  return [best % w.W + .5, Math.floor(best / w.W) + .5];
}

function lampInView(w) { // the lamp the player is looking at, if close enough to work
  const p = w.p; let best = null, score = .955;
  const f = [Math.sin(p.yaw) * Math.cos(p.pitch), Math.sin(p.pitch), -Math.cos(p.yaw) * Math.cos(p.pitch)];
  for (const l of w.lamps) {
    const dx = l.x - p.x, dy = l.y - p.y - EYE, dz = l.z - p.z, d = Math.hypot(dx, dy, dz); if (d > 5) continue;
    const s = (dx * f[0] + dy * f[1] + dz * f[2]) / d; if (s > score && sees(w, p.x, p.z, l.x, l.z)) { score = s; best = l; }
  }
  return best;
}

function hurt(w, n, x, z) {
  const p = w.p; if (w.dead || w.won) return;
  p.hp -= n; p.hurt = 0; w.events.push(['hurt', x, .6, z]);
  if (p.hp <= 0) { p.hp = 0; w.dead = true; w.events.push(['dead', p.x, .6, p.z]); }
}
function damage(w, f, n) {
  f.hp -= n * (f.lit > LIT ? 2 : 1); f.flinch = .12; f.awake = true; w.events.push(['hit', f.x, f.h * .6, f.z]);
  if (f.hp > 0 || f.dead) return;
  f.dead = .001; w.kills++; w.events.push(['kill', f.x, f.h * .5, f.z, f.kind]);
  for (let i = 0; i < f.light; i++) w.motes.push({ x: f.x, z: f.z, y: f.h * .5, vx: (Math.random() - .5) * 3, vz: (Math.random() - .5) * 3, vy: 1 + Math.random() * 2, t: 0 });
}

function tick(w, input, dt) { // input: x, z (strafe, forward), fire, use, jump, gun
  const p = w.p, ev = w.events; w.t += dt; w.flash = Math.max(0, w.flash - dt * 9);
  if (w.dead || w.won) input = { x: 0, z: 0 };

  const s = Math.sin(p.yaw), c = Math.cos(p.yaw), len = Math.max(1, Math.hypot(input.x, input.z)), k = 1 - Math.exp(-dt * 12);
  p.vx += ((c * input.x + s * input.z) / len * 3.3 - p.vx) * k; p.vz += ((s * input.x - c * input.z) / len * 3.3 - p.vz) * k;
  slide(w, p, p.vx * dt, p.vz * dt, .2); p.bob += Math.hypot(p.vx, p.vz) * dt * (p.y ? 0 : 1);
  if (input.jump && !p.y) p.vy = 2.9;
  p.vy -= 9 * dt; p.y = Math.max(0, p.y + p.vy * dt); if (!p.y) p.vy = 0;

  // Light heals. A nearly empty gun trickles back, so you are never stuck.
  p.hurt += dt; const bright = lightAt(w, p.x, p.z) > LIT;
  if (bright && p.hurt > 3 && !w.dead) p.hp = Math.min(100, p.hp + 7 * dt);
  if (p.charge < 5) p.charge = Math.min(5, p.charge + dt * 1.1);

  if (input.gun !== undefined) p.gun = input.gun;
  p.wait -= dt; const g = GUNS[p.gun];
  if (input.fire && p.wait <= 0) {
    if (p.charge >= g.cost) {
      p.charge -= g.cost; p.wait = g.wait; w.flash = 1; ev.push(['fire', p.x, .6, p.z, p.gun]);
      for (let i = 0; i < g.n; i++) {
        const a = p.yaw + (Math.random() - .5) * 2 * g.spread, b = p.pitch + (Math.random() - .5) * 2 * g.spread;
        w.shots.push({ x: p.x, y: p.y + EYE - .04, z: p.z, vx: Math.sin(a) * Math.cos(b) * 19, vy: Math.sin(b) * 19, vz: -Math.cos(a) * Math.cos(b) * 19, damage: g.damage, t: 0 });
      }
      for (const f of w.foes) if (!f.awake && Math.hypot(f.x - p.x, f.z - p.z) < 6) f.awake = true;
    } else { p.wait = .35; ev.push(['empty', p.x, .6, p.z]); }
  }
  if (input.use && !p.held) {
    const l = lampInView(w);
    if (l && l.on && p.charge < MAXCHARGE) { l.on = 0; p.charge = Math.min(MAXCHARGE, p.charge + LAMPCHARGE); ev.push(['drain', l.x, l.y, l.z]); }
    else if (l && !l.on && p.charge >= LAMPCHARGE) { l.on = 1; p.charge -= LAMPCHARGE; ev.push(['relight', l.x, l.y, l.z]); }
    else ev.push(['empty', p.x, .6, p.z]);
  }
  p.held = input.use;

  let changed = false;
  for (const l of w.lamps) if (l.level !== l.on) { l.level = l.on ? Math.min(1, l.level + dt * 3) : Math.max(0, l.level - dt * 3); changed = true; }
  if (changed) sumLight(w);

  for (const b of w.shots) {
    b.t += dt;
    for (let i = 0; i < 3 && !b.gone; i++) { // small steps, so fast bolts never skip a target
      b.x += b.vx * dt / 3; b.y += b.vy * dt / 3; b.z += b.vz * dt / 3;
      const cell = (b.z | 0) * w.W + (b.x | 0), crate = w.block[cell] === 2 && b.y < .62;
      if (wallAt(w, b.x, b.z) || crate || b.y < 0 || b.y > w.ceil[cell]) { b.gone = true; ev.push(['spark', b.x - b.vx * .004, b.y, b.z - b.vz * .004, b.foe]); break; }
      if (b.foe) { if (Math.hypot(b.x - p.x, b.z - p.z) < .28 && b.y > p.y && b.y < p.y + .85) { b.gone = true; hurt(w, b.damage, b.x, b.z); } }
      else for (const f of w.foes) if (!f.dead && Math.hypot(b.x - f.x, b.z - f.z) < f.r + .09 && b.y < f.h + .08) { b.gone = true; damage(w, f, b.damage); break; }
    }
    if (b.t > 3) b.gone = true;
  }
  w.shots = w.shots.filter(b => !b.gone);

  if (w.t - w.fieldAt > .2) flow(w);
  for (const f of w.foes) {
    if (f.dead) { f.dead += dt; continue; }
    f.age += dt; f.lit = lightAt(w, f.x, f.z);
    const dx = p.x - f.x, dz = p.z - f.z, d = Math.hypot(dx, dz) || .01, clear = d < 12 && sees(w, f.x, f.z, p.x, p.z);
    if (!f.awake) { if (clear && d < 8) { f.awake = true; ev.push(['wake', f.x, .6, f.z, f.kind]); } else continue; }
    f.wait -= dt; f.flinch -= dt; f.yaw = Math.atan2(dx, -dz);
    if (f.age < .7) continue; // still rising out of the floor
    const far = f.kind === 'spitter', slow = (f.lit > LIT ? .5 : 1) * (f.flinch > 0 ? .3 : 1);
    if (!(far && clear && d < 5) && d > f.reach * (far ? 0 : .7)) {
      const [tx, tz] = clear && sees(w, f.x, f.z, p.x, p.z, solidAt) ? [p.x, p.z] : downhill(w, w.field, f.x, f.z), m = Math.hypot(tx - f.x, tz - f.z) || 1;
      let mx = (tx - f.x) / m, mz = (tz - f.z) / m;
      for (const o of w.foes) if (o !== f && !o.dead) { const ax = f.x - o.x, az = f.z - o.z, a = Math.hypot(ax, az); if (a < .6 && a > 0) { mx += ax / a * .7; mz += az / a * .7; } }
      slide(w, f, mx * f.speed * slow * dt, mz * f.speed * slow * dt, Math.min(.3, f.r)); f.step += f.speed * slow * dt;
    }
    if (f.kind === 'boss') for (const l of w.lamps) if (l.on && Math.hypot(l.x - f.x, l.z - f.z) < 1.7) { l.on = 0; ev.push(['snuff', l.x, l.y, l.z]); }
    if (f.wait <= 0 && clear && !w.dead) {
      if (d < (far ? 0 : f.reach) && p.y < .6) { f.wait = f.kind === 'crawler' ? .8 : 1.1; f.lunge = f.age; hurt(w, f.hit, f.x, f.z); }
      else if ((far && d < f.reach) || (f.kind === 'boss' && d > 2.2)) {
        f.wait = far ? 1.9 : 2.3; f.lunge = f.age; ev.push(['spit', f.x, .7, f.z]);
        for (const a of far ? [0] : [-.22, 0, .22]) { const ang = f.yaw + a, y = f.h * .7; w.shots.push({ foe: true, x: f.x, y, z: f.z, vx: Math.sin(ang) * 4.6, vz: -Math.cos(ang) * 4.6, vy: (p.y + .5 - y) / d * 4.6, damage: far ? 10 : 14, t: 0 }); }
      }
    }
  }
  w.foes = w.foes.filter(f => f.dead < .6);

  for (const m of w.motes) {
    m.t += dt; const dx = p.x - m.x, dy = p.y + .4 - m.y, dz = p.z - m.z, d = Math.hypot(dx, dy, dz);
    if (m.t > .5 && d < 3) { m.vx = dx / d * 6; m.vy = dy / d * 6; m.vz = dz / d * 6; } else { m.vy -= 5 * dt; m.vx *= 1 - 2 * dt; m.vz *= 1 - 2 * dt; }
    if (wallAt(w, m.x + m.vx * dt, m.z + m.vz * dt)) m.vx = m.vz = 0;
    m.x += m.vx * dt; m.z += m.vz * dt; m.y = Math.max(.08, m.y + m.vy * dt);
    if (d < .4 && p.charge < MAXCHARGE) { m.gone = true; p.charge = Math.min(MAXCHARGE, p.charge + 1); ev.push(['mote', m.x, m.y, m.z]); }
  }
  w.motes = w.motes.filter(m => !m.gone);

  for (const f of w.fuses) if (!f.got && Math.hypot(f.x - p.x, f.z - p.z) < .55) {
    f.got = true; ev.push(['fuse', f.x, .5, f.z]);
    for (const [k, x, y] of f.ambush) addFoe(w, k, x, y, true);
    if (w.fuses.every(a => a.got) && w.L.boss) { addFoe(w, 'boss', ...w.L.boss, true); w.bossOut = true; ev.push(['boss', w.L.boss[0], 1, w.L.boss[1]]); }
  }
  w.open = w.fuses.every(f => f.got) && !w.foes.some(f => f.kind === 'boss' && !f.dead);
  if (w.open && !w.won && !w.dead && Math.hypot(w.exit.x - p.x, w.exit.z - p.z) < .7) { w.won = true; ev.push(['win', p.x, .6, p.z]); }
}
