// Draws a world onto the canvas. Everything is vector shapes; there are no image files.
const cv = document.getElementById('c'), g = cv.getContext('2d');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const TAU = Math.PI * 2, noise = n => { const s = Math.sin(n * 127.1) * 43758.5; return s - Math.floor(s); };
let view = { w: 640, h: 400, k: 1 }, cam = { x: 0, y: 0, shake: 0 }, sparks = [], glowSprite;

function resize() {
  const r = Math.min(devicePixelRatio || 1, 2), w = innerWidth, h = innerHeight;
  cv.width = w * r; cv.height = h * r;
  const k = Math.max(.6, Math.min(h / 400, w / 380));
  view = { w: w / k, h: h / k, k: k * r };
}
addEventListener('resize', resize); resize();

const circle = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
const oval = (x, y, a, b, c, turn = 0) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, a, b, turn, 0, TAU); g.fill(); };
const shape = (c, d) => { g.fillStyle = c; g.fill(new Path2D(d)); };
const box = (x, y, w, h, r, c) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };

function glow(x, y, r, a = 1) {
  if (!glowSprite) {
    glowSprite = document.createElement('canvas'); glowSprite.width = glowSprite.height = 128;
    const q = glowSprite.getContext('2d'), s = q.createRadialGradient(64, 64, 0, 64, 64, 64);
    s.addColorStop(0, '#ffdf9acc'); s.addColorStop(.35, '#ffb34755'); s.addColorStop(1, '#ffb34700');
    q.fillStyle = s; q.fillRect(0, 0, 128, 128);
  }
  g.globalAlpha = a; g.drawImage(glowSprite, x - r, y - r, r * 2, r * 2); g.globalAlpha = 1;
}

function flame(x, y, s, t) {
  const f = calm.matches ? 0 : Math.sin(t * 11 + x) * 2;
  g.save(); g.translate(x, y); g.scale(s, s);
  shape('#ff7a3c', `M0 ${-17 - f} C3 -10 9 -7 8 1 A8 8 0 0 1 -8 1 C-8 -5 -3 -7 0 ${-17 - f}z`);
  shape('#ffc65c', `M1 ${-10 - f} C2 -5 6 -3 5 2 A5 5 0 0 1 -5 2 C-5 -2 -1 -4 1 ${-10 - f}z`);
  circle(0, 3, 2.6, '#fff4dc'); g.restore();
}

function backdrop(L, t) {
  const { w, h } = view, s = g.createLinearGradient(0, 0, 0, h);
  L.sky.forEach((c, i) => s.addColorStop([0, .6, 1][i], c)); g.fillStyle = s; g.fillRect(0, 0, w, h);
  const [c, sx, sy] = L.sun, night = L.sky[0] === '#0d2b3e';
  if (night) for (let i = 0; i < 60; i++) circle(noise(i) * w, noise(i + 90) * h * .6, .6 + noise(i + 7), '#f3f7e4aa');
  circle(w * sx, h * sy, 74, c + '28'); circle(w * sx, h * sy, 54, c + '40'); circle(w * sx, h * sy, 38, c);
  if (night) { circle(w * sx - 12, h * sy - 8, 7, '#d3dfcc'); circle(w * sx + 11, h * sy + 10, 5, '#d3dfcc'); circle(w * sx + 9, h * sy - 15, 3, '#d3dfcc'); }
  for (let i = 0; i < 5; i++) { // drifting clouds
    const span = w + 300, x = ((noise(i + 3) * span + (calm.matches ? 0 : t * (4 + i)) - cam.x * .06) % span + span) % span - 150, y = h * (.1 + noise(i + 20) * .32);
    g.globalAlpha = .2; box(x, y, 130, 14, 7, '#fff'); box(x + 26, y - 11, 66, 20, 10, '#fff'); g.globalAlpha = 1;
  }
  L.hills.forEach((col, i) => {
    const sp = .14 + i * .15, off = cam.x * sp, base = h * (.6 + i * .11) - cam.y * sp * .5 + 30;
    const top = x => base - Math.sin(x * .006 + i * 2) * 34 - Math.sin(x * .013 + i) * 16;
    g.fillStyle = col; g.beginPath(); g.moveTo(0, h);
    for (let x = 0; x <= w + 12; x += 12) g.lineTo(x, top(x + off));
    g.lineTo(w + 12, h); g.fill();
    const gap = 58 + i * 22; // trees standing on each ridge
    for (let n = Math.floor(off / gap) - 1; n * gap < off + w + 60; n++) {
      const r = noise(n + i * 50); if (r < .3) continue;
      const wx = n * gap + r * 30, x = wx - off, y = top(wx) + 5, z = (.5 + i * .3) * (.8 + r * .6);
      if (r > .66) { oval(x, y - 34 * z, 15 * z, 24 * z, col); g.fillRect(x - 2 * z, y - 20 * z, 4 * z, 22 * z); }
      else for (let k = 0; k < 3; k++) { const by = y - k * 15 * z, a = (19 - k * 4) * z; g.beginPath(); g.moveTo(x - a, by); g.quadraticCurveTo(x, by - 10 * z, x, by - 30 * z); g.quadraticCurveTo(x, by - 10 * z, x + a, by); g.fill(); }
    }
  });
}

function terrain(w) {
  const L = w.L, bottom = cam.y + view.h + 40, a = Math.floor(cam.x / T) - 1, b = a + Math.ceil(view.w / T) + 3;
  const top = x => { if (x < 0) x = 0; if (x >= L.width) x = L.width - 1; for (let y = 0; y < ROWS; y++) if (w.solid[y * L.width + x]) return y; return 99; };
  for (let x = a; x < b; x++) {
    const y = top(x); if (y === 99) continue;
    const l = top(x - 1) > y, r = top(x + 1) > y, X = x * T, Y = y * T;
    g.fillStyle = L.earth; g.beginPath(); g.roundRect(X, Y, T + (r ? 0 : 1), bottom - Y, [l ? 9 : 0, r ? 9 : 0, 0, 0]); g.fill();
    if (l) { g.fillStyle = '#ffffff12'; g.fillRect(X, Y + 12, 4, bottom - Y); }
    if (noise(x) > .45) oval(X + 9 + noise(x + 5) * 12, Y + 40 + noise(x + 8) * 60, 6, 4, '#ffffff12');
    if (noise(x + 31) > .7) oval(X + 16, Y + 110 + noise(x + 2) * 40, 9, 5, '#0002');
  }
  for (let x = a; x < b; x++) {
    const y = top(x); if (y === 99) continue;
    const l = top(x - 1) > y, r = top(x + 1) > y, X = x * T, Y = y * T;
    g.fillStyle = L.cap; g.beginPath(); g.roundRect(X - (l ? 3 : 0), Y - 2, T + (l ? 3 : 0) + (r ? 3 : 1), 10, [l ? 7 : 0, r ? 7 : 0, r ? 5 : 0, l ? 5 : 0]); g.fill();
    for (let i = 0; i < 3; i++) oval(X + 6 + i * 10, Y + 7, 5, 3 + noise(x * 3 + i) * 5, L.cap);
    g.fillStyle = '#ffffff40'; g.fillRect(X, Y - 2, T + 1, 2);
    const n = noise(x + 60), spiky = L.spikes.some(([sx, , c]) => x >= sx && x < sx + c);
    if (n > .55 && !spiky) shape(L.cap, `M${X + 8} ${Y} q-1 -8 -6 -11 q8 2 9 11z M${X + 11} ${Y} q0 -10 5 -14 q1 8 -1 14z`);
    if (n < .16 && !spiky) { box(X + 14, Y - 9, 4, 9, 1, '#f5e3c8'); shape('#e8573f', `M${X + 6} ${Y - 8} a10 9 0 0 1 20 0z`); circle(X + 13, Y - 12, 1.6, '#fff4dc'); circle(X + 19, Y - 11, 1.3, '#fff4dc'); }
  }
  for (const [x, y, n] of L.plats) ledge(x * T, y * T, n * T, '#8a5a3c', L.cap);
  for (const [x, y, n] of L.spikes) for (let i = 0; i < n * 2; i++) {
    const X = (x + i / 2) * T, Y = (y + 1) * T; shape('#f7d9c4', `M${X} ${Y} Q${X + 6} ${Y - 9} ${X + 8} ${Y - 23} Q${X + 10} ${Y - 9} ${X + 16} ${Y}z`);
    shape('#b9576a', `M${X + 9} ${Y} Q${X + 9} ${Y - 10} ${X + 8} ${Y - 23} Q${X + 10} ${Y - 9} ${X + 16} ${Y}z`);
  }
}

function ledge(x, y, w, wood, cap) {
  box(x, y, w, 13, 6, wood); g.fillStyle = '#0003'; g.fillRect(x + 4, y + 9, w - 8, 3);
  box(x - 2, y - 2, w + 4, 6, 3, cap);
}

function fox(p, t) {
  if (p.safe > 0 && Math.floor(t * 14) % 2) return;
  const run = p.ground && Math.abs(p.vx) > 20, c = run ? Math.sin(t * 22) : 0, air = !p.ground;
  const stretch = air ? Math.max(-.1, Math.min(.14, -p.vy / 5000)) : (run ? 0 : Math.sin(t * 3) * .02);
  g.save(); g.translate(p.x + p.w / 2, p.y + p.h); g.scale(p.face * (1 - stretch), 1 + stretch);
  g.lineCap = 'round';
  const sway = Math.sin(t * (run ? 11 : 3)) * 2 + (air ? p.vy / 90 : 0);
  shape('#d9572b', `M-7 -12 C-16 -6 -26 ${-12 - sway} -24 ${-26 - sway} C-19 ${-20 - sway} -12 -20 -6 -17z`);
  flame(-24, -28 - sway, .78, t);
  g.strokeStyle = '#5a2a20'; g.lineWidth = 4;
  const legs = air ? [[-6, -5], [6, 5]] : [[-5, c * 5], [5, -c * 5]];
  for (const [x, d] of legs) { g.beginPath(); g.moveTo(x, -7); g.lineTo(x + d, air ? -3 : -2 - Math.max(0, d) * .5); g.stroke(); }
  oval(0, -12, 11, 8, '#f07a3a'); oval(2, -9, 7, 5, '#ffe9cf');
  g.save(); g.translate(5, -21); g.rotate(air ? -.12 : c * .03);
  shape('#d9572b', 'M-9 -3 L-8 -16 L0 -8z'); shape('#f07a3a', 'M1 -8 L7 -17 L9 -4z'); shape('#5a2a20', 'M4 -9 L7 -14 L8 -7z');
  shape('#f07a3a', 'M-9 0 C-9 -10 8 -11 10 -2 L16 3 C12 8 -8 9 -9 0z'); shape('#ffe9cf', 'M-1 6 C3 2 9 2 16 3 C12 7 4 8 -1 6z');
  circle(15.5, 2.6, 1.9, '#2b1714');
  if (t % 3.7 < .12) { g.fillStyle = '#2b1714'; g.fillRect(3, -2, 5, 1.5); } else { oval(5.5, -2, 1.9, 2.6, '#2b1714'); circle(6.2, -3, .8, '#fff'); }
  g.restore();
  if (p.feather) shape('#bff3e2', `M-3 -15 q-12 ${air && p.vy < 0 ? -14 : -3} -15 -1 q7 7 15 5z`);
  g.restore();
}

function foe(f, t) {
  if (f.dead > .35) return;
  g.save(); g.translate(f.x, f.y); g.scale(f.dir, f.dead ? Math.max(.1, 1 - f.dead * 4) : 1);
  if (f.kind === 'beetle') {
    g.strokeStyle = '#23151f'; g.lineWidth = 3; g.lineCap = 'round';
    for (let i = -1; i < 2; i++) { g.beginPath(); g.moveTo(i * 7, -6); g.lineTo(i * 8 + Math.sin(t * 14 + i * 2) * 3, -1); g.stroke(); }
    circle(12, -9, 6, '#3a2233'); g.beginPath(); g.moveTo(15, -13); g.quadraticCurveTo(20, -18, 21, -21); g.lineWidth = 2; g.stroke();
    shape('#c23a55', 'M-15 -5 C-15 -25 11 -25 11 -5z'); shape('#e8687a', 'M-11 -13 C-8 -20 0 -21 4 -18 C-2 -18 -7 -16 -11 -13z');
    circle(-7, -10, 2.4, '#3a2233'); circle(2, -11, 2.8, '#3a2233'); circle(14, -10, 2, '#fff4dc'); circle(14.7, -10, 1, '#23151f');
  } else {
    g.translate(0, -12); const s = .5 + Math.abs(Math.sin(t * 13)) * .6;
    for (const d of [-1, 1]) { g.save(); g.rotate(d * .25); oval(d * 11, -5, 11 * s, 9, '#e7dcf0'); oval(d * 8, 5, 7 * s, 6, '#b9a3cf'); circle(d * 11 * s, -5, 2.6, '#7a5a96'); g.restore(); }
    oval(0, 0, 4.5, 10, '#5b4470'); circle(2, -6, 1.8, '#fff4dc');
  }
  g.restore();
}

function beacon(w, t) {
  const { x, y } = w.goal, lit = w.won;
  if (lit) glow(x, y - 92, 170);
  shape('#51434d', `M${x - 24} ${y} L${x - 15} ${y - 68} H${x + 15} L${x + 24} ${y}z`); shape('#0003', `M${x + 4} ${y} L${x + 3} ${y - 68} H${x + 15} L${x + 24} ${y}z`);
  for (let i = 0; i < 4; i++) { g.fillStyle = '#ffffff18'; g.fillRect(x - 17 + (i % 2) * 14, y - 16 - i * 15, 13, 5); }
  shape('#8a5a3c', `M${x - 24} ${y - 80} H${x + 24} L${x + 14} ${y - 66} H${x - 14}z`); box(x - 27, y - 84, 54, 6, 3, '#c98a55');
  if (lit) flame(x, y - 92, 2.1, t); else { shape('#3a2a2a', `M${x - 13} ${y - 84} L${x - 4} ${y - 95} L${x + 3} ${y - 91} L${x + 13} ${y - 84}z`); }
}

function burst(x, y, n, colors, speed = 150) {
  if (calm.matches) n = Math.ceil(n / 4);
  for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = speed * (.3 + Math.random()); sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 50, life: 1, r: 1.5 + Math.random() * 2.5, c: colors[i % colors.length] }); }
}

function follow(w, dt, snap) {
  const p = w.p, x = p.x + p.w / 2 + p.face * 40 - view.w * .45, y = p.y - view.h * .55;
  const k = snap ? 1 : 1 - Math.exp(-dt * 5);
  cam.x += (x - cam.x) * k; cam.y += (y - cam.y) * k;
  cam.x = Math.max(0, Math.min(w.L.width * T - view.w, cam.x));
  cam.y = Math.min(cam.y, 17.4 * T - view.h * (view.h > 520 ? .72 : 1));
  cam.shake = calm.matches ? 0 : Math.max(0, cam.shake - dt * 22);
}

function draw(w, dt) {
  const t = w.t, seen = (x, pad = 90) => x > cam.x - pad && x < cam.x + view.w + pad;
  g.setTransform(view.k, 0, 0, view.k, 0, 0); backdrop(w.L, t);
  g.translate(-cam.x + Math.sin(t * 90) * cam.shake, -cam.y + Math.cos(t * 70) * cam.shake);
  if (seen(w.goal.x, 200)) beacon(w, t);
  for (const s of w.springs) { const q = s.hit < .2 ? 1.5 : 1; box(s.x + 12, s.y - 9 * q, 8, 9 * q, 2, '#f5e3c8'); shape('#ff9c42', `M${s.x - 2} ${s.y - 8 * q} a18 ${13 * q} 0 0 1 36 0z`); circle(s.x + 10, s.y - 13 * q, 2.6, '#fff4dc'); circle(s.x + 22, s.y - 13 * q, 2.2, '#fff4dc'); }
  terrain(w);
  for (const m of w.movers) { ledge(m.x, m.y, m.w, '#b98a4e', '#f1cf87'); circle(m.x + m.w / 2, m.y + 16, 5, '#6b4a2c'); }
  for (const c of w.crumble) { const j = c.timer >= 0 && !c.gone ? Math.sin(t * 80) * 2 : 0; if (c.y > c.y0 + 500) continue; ledge(c.x + j, c.y, c.w, '#7a6a72', '#b5a3a8'); g.strokeStyle = '#3a2a33'; g.lineWidth = 2; g.beginPath(); g.moveTo(c.x + 20 + j, c.y - 1); g.lineTo(c.x + 26 + j, c.y + 6); g.lineTo(c.x + 22 + j, c.y + 12); g.moveTo(c.x + 44 + j, c.y - 1); g.lineTo(c.x + 40 + j, c.y + 9); g.stroke(); }
  for (const c of w.checks) {
    if (c.lit) glow(c.x, c.y - 44, 60);
    g.strokeStyle = '#5a3d2c'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(c.x - 10, c.y); g.lineTo(c.x - 10, c.y - 62); g.quadraticCurveTo(c.x - 4, c.y - 68, c.x, c.y - 62); g.stroke();
    box(c.x - 8, c.y - 59, 16, 23, 5, c.lit ? '#ffe2a0' : '#4a5a62'); box(c.x - 10, c.y - 61, 20, 5, 2, '#3a2a2a'); box(c.x - 10, c.y - 39, 20, 5, 2, '#3a2a2a'); if (c.lit) flame(c.x, c.y - 47, .55, t);
  }
  for (const e of w.embers) if (!e.got && seen(e.x)) { const y = e.y + (calm.matches ? 0 : Math.sin(t * 3 + e.x) * 3); glow(e.x, y, 24, .7); flame(e.x, y + 3, .72, t); }
  if (w.feather) { const f = w.feather, y = f.y + Math.sin(t * 3) * 4; glow(f.x, y, 46); g.save(); g.translate(f.x, y); g.rotate(.5); oval(0, 0, 7, 17, '#bff3e2'); g.strokeStyle = '#2f8a7c'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -12); g.lineTo(0, 22); g.stroke(); g.restore(); }
  for (const f of w.foes) if (seen(f.x)) foe(f, t);
  glow(w.p.x + 10 - w.p.face * 22, w.p.y, 80, .55); fox(w.p, t);
  sparks = sparks.filter(s => (s.life -= dt * 1.7) > 0);
  for (const s of sparks) { s.vy += 260 * dt; s.x += s.vx * dt; s.y += s.vy * dt; circle(s.x, s.y, s.r * s.life, s.c); }
  g.setTransform(view.k, 0, 0, view.k, 0, 0);
}
