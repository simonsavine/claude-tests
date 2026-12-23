// Game rules only: no drawing, no sound. step() reports what happened through w.events.
const T = 32, ROWS = 18, DT = 1 / 120;
const RUN = 225, ACCEL = 1900, FRICTION = 2300, GRAV = 1950, JUMP = 680, AIRJUMP = 610, FALL = 720;
const COYOTE = .1, BUFFER = .12, MAXHP = 3;

function makeWorld(index, hasFeather) {
  const L = LEVELS[index], solid = new Uint8Array(L.width * ROWS);
  for (const [a, b, top] of L.ground) for (let x = a; x <= b; x++) for (let y = top; y < ROWS; y++) solid[y * L.width + x] = 1;
  const embers = L.embers.flatMap(([x, y, n]) => Array.from({ length: n }, (_, i) => ({ x: (x + i + .5) * T, y: (y + .5) * T, got: false })));
  return {
    index, L, solid, t: 0, events: [], won: false, falls: 0,
    p: { x: L.start[0] * T, y: (L.start[1] + 1) * T - 28, w: 20, h: 28, vx: 0, vy: 0, face: 1, ground: false, coyote: 0, buffer: 0, air: 0, hp: MAXHP, safe: 0, feather: hasFeather, held: false, ride: null },
    spawn: [L.start[0] * T, (L.start[1] + 1) * T - 28],
    embers,
    movers: L.movers.map(([x, y, w, dx, dy, s]) => ({ x0: x * T, y0: y * T, x: x * T, y: y * T, w: w * T, dx: dx * T, dy: dy * T, s })),
    crumble: L.crumble.map(([x, y]) => ({ x: x * T, y0: y * T, y: y * T, w: 2 * T, timer: -1, gone: false })),
    checks: L.checks.map(([x, y]) => ({ x: (x + .5) * T, y: (y + 1) * T, lit: false })),
    springs: L.springs.map(([x, y]) => ({ x: x * T, y: (y + 1) * T, hit: 9 })),
    feather: L.feather && !hasFeather ? { x: (L.feather[0] + .5) * T, y: (L.feather[1] + .5) * T } : null,
    foes: L.foes.map(([kind, x, y]) => ({ kind, x: (x + .5) * T, y: (y + 1) * T, x0: (x + .5) * T, y0: (y + .5) * T, dir: -1, dead: 0 })),
    goal: { x: (L.goal[0] + .5) * T, y: L.goal[1] * T }
  };
}

const solidAt = (w, tx, ty) => tx < 0 || tx >= w.L.width || (ty >= 0 && ty < ROWS && w.solid[ty * w.L.width + tx] === 1);

function hitsSolid(w, x, y, bw, bh) {
  for (let ty = Math.floor(y / T); ty <= Math.floor((y + bh - .01) / T); ty++)
    for (let tx = Math.floor(x / T); tx <= Math.floor((x + bw - .01) / T); tx++) if (solidAt(w, tx, ty)) return true;
  return false;
}

function respawn(w) {
  const p = w.p;
  [p.x, p.y] = w.spawn; p.vx = p.vy = 0; p.ride = null; p.safe = 1.5;
}

function hurt(w, fell, fromX) {
  const p = w.p;
  if (!fell && p.safe > 0) return;
  p.hp--; w.falls += fell ? 1 : 0; w.events.push(['hurt', p.x, p.y]);
  if (p.hp <= 0) { p.hp = MAXHP; respawn(w); w.events.push(['out', p.x, p.y]); }
  else if (fell) respawn(w);
  else { p.safe = 1.4; p.vy = -380; p.vx = (p.x + p.w / 2 < fromX ? -1 : 1) * 260; }
}

function step(w, input) {
  const p = w.p, ev = w.events;
  w.t += DT;
  if (w.won) input = { x: 0, jump: false };

  // Moving and crumbling ledges move first, so a rider is carried along.
  for (const m of w.movers) {
    const k = .5 - .5 * Math.cos(w.t / m.s * Math.PI * 2), nx = m.x0 + m.dx * k, ny = m.y0 + m.dy * k;
    if (p.ride === m) { if (!hitsSolid(w, p.x + nx - m.x, p.y, p.w, p.h)) p.x += nx - m.x; p.y = ny - p.h; }
    m.x = nx; m.y = ny;
  }
  for (const c of w.crumble) {
    if (p.ride === c && c.timer < 0) { c.timer = 0; ev.push(['crack', c.x + T, c.y]); }
    if (c.timer >= 0) {
      c.timer += DT;
      if (c.timer > .55) { c.gone = true; c.y += 420 * DT; }
      if (c.timer > 3) { c.timer = -1; c.gone = false; c.y = c.y0; }
    }
  }

  // Run.
  if (input.x) { p.vx += input.x * ACCEL * DT; p.vx = Math.max(-RUN, Math.min(RUN, p.vx)); p.face = Math.sign(input.x); }
  else p.vx -= Math.sign(p.vx) * Math.min(Math.abs(p.vx), FRICTION * DT);

  // Jump: a short grace period after leaving a ledge, and a remembered early press.
  p.coyote = p.ground ? COYOTE : p.coyote - DT;
  p.buffer = input.jump && !p.held ? BUFFER : p.buffer - DT;
  if (p.ground) p.air = p.feather ? 1 : 0;
  if (p.buffer > 0 && (p.coyote > 0 || p.air > 0)) {
    const first = p.coyote > 0;
    if (!first) p.air--;
    p.vy = first ? -JUMP : -AIRJUMP; p.coyote = p.buffer = 0; p.ride = null; p.cut = true;
    ev.push([first ? 'jump' : 'flap', p.x + p.w / 2, p.y + p.h]);
  }
  if (!input.jump && p.cut && p.vy < -220) p.vy = -220;
  if (p.vy >= 0) p.cut = false;
  p.held = input.jump;
  p.vy = Math.min(FALL, p.vy + GRAV * DT);

  // Move sideways, then vertically.
  const nx = p.x + p.vx * DT;
  if (hitsSolid(w, nx, p.y, p.w, p.h)) p.vx = 0; else p.x = nx;
  const was = p.ground, foot = p.y + p.h, speed = p.vy;
  let ny = p.y + p.vy * DT; p.ground = false;
  let ride = null;
  if (hitsSolid(w, p.x, ny, p.w, p.h)) {
    if (p.vy > 0) { ny = Math.floor((ny + p.h) / T) * T - p.h; p.ground = true; }
    else ny = Math.ceil(ny / T) * T;
    p.vy = 0;
  }
  if (p.vy > 0) {
    const land = (x, y, bw) => p.x + p.w > x && p.x < x + bw && foot <= y + 3 && ny + p.h >= y;
    for (const [x, y, bw] of w.L.plats) if (land(x * T, y * T, bw * T)) { ny = y * T - p.h; p.vy = 0; p.ground = true; }
    for (const m of [...w.movers, ...w.crumble]) if (!m.gone && land(m.x, m.y, m.w)) { ny = m.y - p.h; p.vy = 0; p.ground = true; ride = m; }
  }
  p.y = ny; p.ride = ride;
  if (p.ground && !was && speed > 250) ev.push(['land', p.x + p.w / 2, p.y + p.h]);

  p.safe -= DT;
  const cx = p.x + p.w / 2, cy = p.y + p.h / 2, near = (o, r) => (o.x - cx) ** 2 + (o.y - cy) ** 2 < r * r;

  for (const s of w.springs) {
    s.hit += DT;
    if (p.vy >= 0 && cx > s.x - 4 && cx < s.x + T + 4 && p.y + p.h > s.y - 14 && p.y + p.h <= s.y + 2) {
      p.vy = -930; p.ground = false; p.cut = false; p.air = p.feather ? 1 : 0; s.hit = 0; ev.push(['spring', cx, s.y]);
    }
  }
  for (const e of w.embers) if (!e.got && near(e, 28)) { e.got = true; ev.push(['ember', e.x, e.y]); }
  for (const c of w.checks) if (!c.lit && Math.abs(c.x - cx) < 24 && Math.abs(c.y - p.y - p.h) < 60) {
    c.lit = true; w.spawn = [c.x - p.w / 2, c.y - p.h]; p.hp = MAXHP; ev.push(['check', c.x, c.y - 44]);
  }
  if (w.feather && near(w.feather, 30)) { p.feather = true; ev.push(['feather', w.feather.x, w.feather.y]); w.feather = null; }

  for (const f of w.foes) {
    if (f.dead) { f.dead += DT; continue; }
    if (f.kind === 'beetle') {
      const ahead = Math.floor((f.x + f.dir * 15) / T), row = Math.floor((f.y - 4) / T);
      const spiky = w.L.spikes.some(([x, y, n]) => y === row && ahead >= x && ahead < x + n);
      if (solidAt(w, ahead, row) || !solidAt(w, ahead, row + 1) || spiky || Math.abs(f.x + f.dir - f.x0) > 4 * T) f.dir *= -1;
      f.x += f.dir * 48 * DT;
    } else { f.x = f.x0 + Math.sin(w.t * .9) * 44; f.y = f.y0 + Math.sin(w.t * 1.9) * 26 + 12; f.dir = Math.cos(w.t * .9) > 0 ? 1 : -1; }
    if (Math.abs(f.x - cx) < 22 && p.y + p.h > f.y - 22 && p.y < f.y) {
      if (p.vy > 60 && p.y + p.h < f.y - 4) {
        f.dead = DT; p.vy = input.jump ? -640 : -430; p.cut = false; p.air = p.feather ? 1 : 0; ev.push(['stomp', f.x, f.y]);
      } else if (!w.won) hurt(w, false, f.x);
    }
  }
  for (const [x, y, n] of w.L.spikes) if (p.x + p.w > x * T + 6 && p.x < (x + n) * T - 6 && p.y + p.h > y * T + 14 && p.y < (y + 1) * T) hurt(w, false, (x + n / 2) * T);
  if (p.y > ROWS * T + 60) hurt(w, true);
  if (!w.won && p.ground && Math.abs(w.goal.x - cx) < 30 && Math.abs(w.goal.y - p.y - p.h) < 8) { w.won = true; ev.push(['win', w.goal.x, w.goal.y - 90]); }
}
if (typeof module !== 'undefined') module.exports = { makeWorld, step };
