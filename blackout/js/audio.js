// Gunshots and gun handling are worked out sample by sample before play, in several takes each.
// A real pistol blast lasts under a millisecond (Glock 19: 0.70 to 0.85 ms, Routh and Maher, AES 2016). What you feel
// as the bang is that spike, its echoes off the walls, a burst of hot gas, a low thump, the slide, then the room.
const RATE = 48000, SHOTS = {
  pistol: { len: .75, blast: .00078, echo: [[2.6, .55], [4.3, .42], [6.9, .4], [9.8, .28], [13.7, .24], [18.5, .17], [24.1, .13]], gas: [.021, 8200, 700, .9], thump: [152, 50, .042, .62], punch: [[415, .02, .34], [880, .012, .22]], clack: [[.021, .13], [.058, .17]], tail: [.085, 1900, .11], drive: 1.5 },
  rifle: { len: 1.05, blast: .0007, echo: [[2.1, .62], [3.8, .55], [6.2, .5], [9.1, .4], [12.9, .34], [17.6, .26], [23.5, .2], [31, .14]], gas: [.031, 9200, 520, 1], thump: [118, 38, .066, .8], punch: [[330, .03, .36], [720, .016, .26]], clack: [[.03, .07], [.071, .08]], tail: [.15, 1500, .15], drive: 1.9 },
  shotgun: { len: 1.15, blast: .0011, echo: [[2.4, .6], [4.4, .55], [7.1, .48], [10.6, .4], [15, .32], [21, .24], [28, .18]], gas: [.044, 6200, 380, 1.1], thump: [96, 32, .095, 1], punch: [[240, .038, .42], [560, .018, .24]], clack: [], tail: [.17, 1200, .16], drive: 2.1 }
};
const METAL = [2150, 3380, 4720, 6550, 8300];
function clack(d, at, gain, pitch, long = 1) { // a piece of steel hitting another: a tick and a few short rings
  const o = Math.round(at * RATE); METAL.forEach((f, k) => { const w = 2 * Math.PI * f * pitch * (.97 + Math.random() * .06) / RATE, q = Math.exp(-1 / ((.0075 - k * .001) * long * RATE)); let a = gain * (1 - k * .15) * (.7 + Math.random() * .5); for (let i = o; i < d.length && a > 1e-4; i++, a *= q) d[i] += Math.sin((i - o) * w) * a; });
  let lp = 0; for (let i = o, a = gain * 1.6; i < d.length && a > 1e-4; i++, a *= .9925) { const n = Math.random() * 2 - 1; lp += (n - lp) * .5; d[i] += (n - lp * .6) * a; }
}
function renderShot(c) { // two channels, so the echoes have width
  const N = Math.round(c.len * RATE), v = () => .94 + Math.random() * .12, td = c.blast * (.97 + Math.random() * .06), dry = new Float32Array(N), out = [];
  const blast = (d, at, g, dull) => { let lp = 0; const o = Math.round(at * RATE), n = Math.round(td * 7 * RATE); for (let i = 0; i < n && o + i < N; i++) { const t = i / RATE / td, p = (1 - t) * Math.exp(-t * 1.1); lp += (p - lp) * dull; d[o + i] += lp * g; } };
  blast(dry, 0, 1.5, 1);
  const [gt, f0, f1, gg] = c.gas; let a1 = 0, a2 = 0; for (let i = 0; i < N; i++) { const t = i / RATE, e = Math.exp(-t / gt); if (e < 1e-4) break; const k = 1 - Math.exp(-6.283 * (f1 + (f0 - f1) * Math.exp(-t / (gt * .55))) / RATE), n = Math.random() * 2 - 1; a1 += (n - a1) * k; a2 += (a1 - a2) * k; dry[i] += (a2 * 1.5 + a1 * .35) * e * gg * Math.min(1, i / 10); }
  const [h0, h1, ht, hg] = c.thump; let ph = 0; const hv = v(); for (let i = 0; i < N; i++) { const t = i / RATE; ph += 6.283 * (h1 + (h0 * hv - h1) * Math.exp(-t / .028)) / RATE; dry[i] += Math.sin(ph) * Math.exp(-t / ht) * hg * Math.min(1, t / .0008); }
  for (const [f, l, g] of c.punch) { const w = 6.283 * f * v() / RATE; for (let i = 0; i < l * 9 * RATE && i < N; i++) dry[i] += Math.sin(i * w) * Math.exp(-i / RATE / l) * g; }
  for (let ch = 0; ch < 2; ch++) { const d = Float32Array.from(dry); for (const [ms, g] of c.echo) blast(d, ms / 1000 * v(), g * v(), .55 - ms * .012);
    const [tt, tf, tg] = c.tail; let l = 0, l2 = 0; for (let i = 0; i < N; i++) { const t = i / RATE, k = 1 - Math.exp(-6.283 * (260 + tf * Math.exp(-t / tt)) / RATE); l += (Math.random() * 2 - 1 - l) * k; l2 += (l - l2) * k; d[i] += l2 * tg * 5 * Math.exp(-t / tt) * Math.min(1, t / .012); }
    out.push(d); }
  const steel = new Float32Array(N); for (const [at, g] of c.clack) clack(steel, at * v(), g, v()); let peak = 0; // the drive squashes it the way an ear or a microphone would
  for (const d of out) for (let i = 0; i < N; i++) { d[i] = (Math.tanh(d[i] * c.drive) + steel[i]) * Math.min(1, (N - i) / 2400); peak = Math.max(peak, Math.abs(d[i])); } for (const d of out) for (let i = 0; i < N; i++) d[i] *= .97 / peak; return out;
}
function renderHandling(kind) { // magazine and slide, built from the same steel
  const N = Math.round(.32 * RATE), d = new Float32Array(N), scrape = (from, to, f, g) => { let l = 0, b = 0; const k = 6.283 * f / RATE; for (let i = Math.round(from * RATE); i < to * RATE; i++) { const u = (i / RATE - from) / (to - from); l += k * b; const h = (Math.random() * 2 - 1) - l - .7 * b; b += k * h; d[i] += b * g * Math.sin(u * Math.PI); } };
  if (kind === 'magout') { clack(d, 0, .12, 1.15, .7); scrape(.012, .1, 2600, .1); } if (kind === 'magin') { scrape(0, .05, 2100, .12); clack(d, .05, .3, .72, .9); let p = 0; for (let i = Math.round(.05 * RATE); i < N; i++) { const t = i / RATE - .05; p += 6.283 * (95 + 120 * Math.exp(-t / .012)) / RATE; d[i] += Math.sin(p) * Math.exp(-t / .022) * .5; } }
  if (kind === 'slide') { scrape(0, .022, 3000, .14); clack(d, .022, .42, .9, 1.3); clack(d, .028, .2, 1.2, .8); } if (kind === 'magfall') { clack(d, 0, .1, .8, 1.4); clack(d, .085, .06, .9, 1.2); clack(d, .15, .03, 1, 1); }
  const thud = (at, f, len, g) => { let p = 0; for (let i = Math.round(at * RATE); i < N; i++) { const t = i / RATE - at; p += 6.283 * f * (1 + 1.4 * Math.exp(-t / .009)) / RATE; d[i] += Math.sin(p) * Math.exp(-t / len) * g; } };
  if (kind === 'pumpback') { scrape(0, .014, 1700, .4); clack(d, .012, .62, .52, 1.5); clack(d, .021, .34, .8, 1); thud(.012, 210, .03, .75); } if (kind === 'pumpfwd') { scrape(0, .013, 2300, .4); clack(d, .012, .8, .62, 1.7); clack(d, .019, .5, .98, 1.2); thud(.012, 260, .034, .95); } // the pump: yanked back, then slammed home
  if (kind === 'shellin') { scrape(0, .035, 1500, .2); clack(d, .035, .3, 1.05, .7); thud(.035, 320, .014, .4); }
  for (let i = 0; i < N; i++) d[i] = Math.tanh(d[i] * 1.4) * Math.min(1, (N - i) / 1200); return [d];
}
// All sound is synthesised. Shots are layered: a crack, a body, a thump, and the room ringing after.
// Recordings that can arrive after the game has started. get resolves to true once they are all here, or false if one can't be had; asking again then tries again.
const Late = {
  got: {}, here: new Set(), has: (...f) => f.every(k => Late.here.has(k)),
  get: (...f) => Promise.all(f.map(k => Late.got[k] ||= new Promise(ok => { const s = document.createElement('script'); s.src = `js/${k}.js`; s.onload = () => { Late.here.add(k); ok(true); }; s.onerror = () => { delete Late.got[k]; s.remove(); ok(false); }; document.head.append(s); }))).then(a => a.every(Boolean))
};
const Sound = {
  vol: .8, ctx: null, takes: {}, last: {},
  prepare() { for (const k in SHOTS) this.takes[k] = Array.from({ length: 5 }, () => renderShot(SHOTS[k])); for (const k of ['magout', 'magin', 'slide', 'magfall', 'pumpback', 'pumpfwd', 'shellin']) this.takes[k] = [0, 1].map(() => renderHandling(k)); },
  ear: { x: 0, z: 0, yaw: 0 },
  start() {
    if (this.ctx) { this.ctx.resume().catch(() => {}); return; }
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {} // an iPhone in silent mode mutes a web page's sound unless the page says it is there to play some
    for (const e of ['touchend', 'click', 'keydown']) addEventListener(e, () => { if (this.ctx && this.ctx.state !== 'running' && !document.hidden) this.ctx.resume().catch(() => {}); }, { capture: true, passive: true }); // a call or another app can stop the sound: the next touch brings it back
    try {
      const a = this.ctx = new (window.AudioContext || window.webkitAudioContext)(), N = a.sampleRate * 2, b = this.white = a.createBuffer(1, N, a.sampleRate), d = b.getChannelData(0); for (let i = 0; i < N; i++) d[i] = Math.random() * 2 - 1;
      this.out = a.createGain(); this.out.gain.value = this.vol; this.muffle = a.createBiquadFilter(); this.muffle.type = 'lowpass'; this.muffle.frequency.value = 20000; const c = a.createDynamicsCompressor(); c.threshold.value = -14; c.ratio.value = 6; c.attack.value = .002; const lid = a.createWaveShaper(), pre = a.createGain(), curve = new Float32Array(4097); for (let i = 0; i < 4097; i++) { const x = (i / 2048 - 1) * 3, y = Math.abs(x); curve[i] = Math.sign(x) * (y < .8 ? y : .8 + .19 * Math.tanh((y - .8) / .19)); } lid.curve = curve; pre.gain.value = 1 / 3; // a soft lid stops clipping without flattening the crack
      this.muffle.connect(c).connect(pre); this.loud = a.createBiquadFilter(); this.loud.type = 'lowpass'; this.loud.frequency.value = 20000; this.loud.Q.value = 0; this.loud.connect(pre); pre.connect(lid).connect(this.out).connect(a.destination); // shots skip the compressor
      this.bank = {}; for (const k in this.takes) this.bank[k] = this.takes[k].map(t => { const q = a.createBuffer(t.length, t[0].length, RATE); t.forEach((d, i) => q.copyToChannel(d, i)); return q; });
      this.said = {}; this.voices(this.tongue || 'en'); Guns.start(a);
      const L = a.sampleRate * 1.1, ir = a.createBuffer(2, L, a.sampleRate); for (let ch = 0; ch < 2; ch++) { const q = ir.getChannelData(ch); let lp = 0; for (let i = 0; i < L; i++) { const t = i / a.sampleRate; lp += ((Math.random() * 2 - 1) - lp) * (.55 * Math.exp(-t * 3) + .06); q[i] = lp * (Math.exp(-t * 9) + .16 * Math.exp(-t * 3.4)); } }
      const big = a.createBuffer(2, a.sampleRate * 2, a.sampleRate); for (let ch = 0; ch < 2; ch++) { const q = big.getChannelData(ch); let lp = 0; for (let i = 0; i < q.length; i++) { const t = i / a.sampleRate; lp += ((Math.random() * 2 - 1) - lp) * (.5 * Math.exp(-t * 1.6) + .05); q[i] = lp * (.55 * Math.exp(-t * 7) + .3 * Math.exp(-t * 2.6)) * Math.min(1, t / .006); } for (const [ms, k] of [[7.1, .5], [11.9, .42], [18.3, .34], [29, .26], [41, .2], [58, .15]]) q[Math.round((ms + ch * 1.3) / 1000 * a.sampleRate)] += k * (ch ? -1 : 1); }
      this.room = a.createGain(); const g = a.createGain(); g.gain.value = .9; this.echo = g; g.connect(this.muffle); const wing = [ir, big].map((b, i) => { const c = a.createConvolver(), w = a.createGain(); c.buffer = b; w.gain.value = i ? 0 : 1; this.room.connect(w).connect(c).connect(g); return w.gain; }); // two places to ring in: a furnished room, and bare tiles and concrete
      this.space = k => { if (this.bare === k) return; this.bare = k; wing[0].setTargetAtTime(Math.sqrt(1 - k), a.currentTime, .12); wing[1].setTargetAtTime(Math.sqrt(k), a.currentTime, .12); };
      const hum = this.loop('lowpass', 130, .1), wind = this.loop('bandpass', 420, .018), lfo = a.createOscillator(), lg = a.createGain(); lfo.frequency.value = .07; lg.gain.value = .012; lfo.connect(lg).connect(wind.gain); lfo.start(); this.heart = 0; Air.start(a);
    } catch { this.ctx = null; }
  },
  voices(lang) { // one set of spoken lines per language, fetched and unpacked the first time it is wanted
    this.tongue = lang; const file = lang === 'fr' ? 'voices-fr' : 'voices', a = this.ctx; if (!Late.has(file, 'voices-roof')) { this.lines = {}; return this.ready = Late.get(file, 'voices-roof').then(ok => ok && this.tongue === lang ? this.voices(lang) : null); }
    const V = lang === 'fr' ? VOICES_FR : VOICES; if (!a) return; this.sets ||= {};
    if (!this.sets[lang]) { const L = this.sets[lang] = {}, un = s => { const b = atob(s), d = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) d[i] = b.charCodeAt(i); return d.buffer; }; const todo = Object.entries({ ...V, ...VOICES_ROOF[lang] }).flatMap(([k, T]) => T.map((t, i) => [i, k, t])).sort((p, q) => p[0] - q[0]); // one take of every line first, then the spares: a slow phone has something to say right away
      const next = () => { const j = todo.shift(); return j && new Promise(ok => { setTimeout(ok, 3000); a.decodeAudioData(un(j[2]), q => { (L[j[1]] ||= [])[j[0]] = q; ok(); }, () => ok()); }).then(next); }; L.ready = Promise.all(Array.from({ length: 16 }, next)); }
    this.lines = this.sets[lang]; return this.ready = this.lines.ready;
  },
  loop(type, f, vol) { const a = this.ctx, s = a.createBufferSource(), q = a.createBiquadFilter(), g = a.createGain(); s.buffer = this.white; s.loop = true; q.type = type; q.frequency.value = f; g.gain.value = vol; s.connect(q).connect(g).connect(this.muffle); s.start(); return g; },
  from(at, wet = .3, wall = false, bus = this.muffle) { // a place in the world: quieter with distance, panned, dull through walls
    const a = this.ctx, g = a.createGain(); let end = g; if (at) {
      const dx = at.x - this.ear.x, dz = at.z - this.ear.z, d = Math.hypot(dx, dz), p = a.createStereoPanner(); p.pan.value = d < .3 ? 0 : Math.max(-.85, Math.min(.85, (dx * Math.cos(this.ear.yaw) - dz * Math.sin(this.ear.yaw)) / d)); g.gain.value = 1 / (1 + d * .28);
      if (wall) { const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 700; g.connect(f); end = f; } end.connect(p); end = p;
    }
    end.connect(bus); const w = a.createGain(); w.gain.value = wet; end.connect(w).connect(this.room); return g;
  },
  take(to, name, vol) { const a = this.ctx, B = this.bank[name], s = a.createBufferSource(), g = a.createGain(); let i = Math.floor(Math.random() * B.length); if (i === this.last[name]) i = (i + 1) % B.length; this.last[name] = i; s.buffer = B[i]; s.playbackRate.value = .97 + Math.random() * .06; g.gain.value = vol * (.95 + Math.random() * .1); s.connect(g).connect(to); s.start(); }, // never the same take twice running
  speak(who, line, at, wall, woman, second) { // one voice per person: a new line cuts off the old one. Returns how long it lasts. second: the other of the two men who voice the gunmen
    if (second && this.lines?.['gunb_' + line.slice(4)]) line = 'gunb_' + line.slice(4); if (who === 'Neighbour') line = (woman ? 'nbf_' : 'nbm_') + line; else if (woman && this.lines?.[line + '_f']) line += '_f'; const T = (this.lines?.[line] || []).filter(Boolean); if (!T.length || !this.ctx) return 0; this.hush(who); const a = this.ctx, s = a.createBufferSource(), g = a.createGain(); let i = Math.floor(Math.random() * T.length); if (T.length > 1 && i === this.last[line]) i = (i + 1) % T.length; this.last[line] = i;
    s.buffer = T[i]; g.gain.value = at ? (wall ? 2.6 : 1.9) : .75; s.connect(g).connect(this.from(at, at ? .28 : 0, wall)); s.start(); this.said[who] = { s, g }; s.onended = () => { if (this.said[who]?.s === s) delete this.said[who]; }; return T[i].duration;
  },
  hush(who) { for (const k of who ? [who] : Object.keys(this.said || {})) { const v = this.said?.[k]; if (v) { v.g.gain.setTargetAtTime(0, this.ctx.currentTime, .02); v.s.stop(this.ctx.currentTime + .12); delete this.said[k]; } } },
  rest() { this.ctx?.suspend?.(); }, wake() { this.ctx?.resume?.(); },
  hiss(to, type, f0, f1, len, vol, at = 0, q = .8) { const a = this.ctx, t = a.currentTime + at, s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); s.buffer = this.white; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .0015); g.gain.exponentialRampToValueAtTime(.0005, t + len); s.connect(f).connect(g).connect(to); s.start(t, Math.random()); s.stop(t + len + .02); },
  tone(to, type, f0, f1, len, vol, at = 0) { const a = this.ctx, t = a.currentTime + at, o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .002); g.gain.exponentialRampToValueAtTime(.0005, t + len); o.connect(g).connect(to); o.start(t); o.stop(t + len + .02); },
  play(name, at, wall, old) { // old: the synthesised one, whatever Guns has
    if (!this.ctx || this.ctx.state !== 'running' || !old && Guns.play(name, at, wall)) return; if (Guns.on && !old && name.startsWith('mark')) { setTimeout(() => this.play(name, at, wall, true), 45); return; } /* a hit is heard just after the bang, not under it */ const H = (...a) => this.hiss(...a), T = (...a) => this.tone(...a), r = () => .92 + Math.random() * .16; let o;
    if (name === 'pistol') this.take(this.from(null, .22, false, this.loud), 'pistol', .95);
    if (name === 'rifle') this.take(this.from(at, .5, wall, this.loud), 'rifle', 1.5);
    if (name === 'shotgun') this.take(this.from(at, .5, wall, this.loud), 'shotgun', at ? 1.6 : 1.25);
    if (name === 'pumpback' || name === 'pumpfwd') this.take(this.from(at, .3, wall), name, 1.15); if (name === 'shellin') this.take(this.from(at, .12), name, .7);
    if (name === 'whip') { o = this.from(at, .1); H(o, 'bandpass', 5200, 1500, .07, .7, 0, 2); }
    if (name === 'step') { o = this.from(at, .16, wall); H(o, 'lowpass', 420 * r(), 130, .07, at ? .85 : .3); H(o, 'bandpass', 2300 * r(), 1500, .035, at ? .12 : .04, .02); Air.one(o, Air.under(at || this.ear), at ? .5 : .13); }
    if (name === 'impact') { o = this.from(at, .3); H(o, 'bandpass', 1700 * r(), 500, .08, .8); H(o, 'highpass', 3500, 2500, .12, .16, .03); }
    if (name === 'metalhit') { o = this.from(at, .4); H(o, 'highpass', 3000, 2000, .05, .5); T(o, 'triangle', 2300 * r(), 2100, .22, .2); T(o, 'sine', 3710 * r(), 3600, .3, .12); }
    if (name === 'glass') { o = this.from(at, .4); for (let i = 0; i < 9; i++) T(o, 'sine', 2600 + Math.random() * 4200, 2400 + Math.random() * 3000, .05 + Math.random() * .1, .12, Math.random() * .25); H(o, 'highpass', 4000, 3500, .18, .5); }
    if (name === 'flesh') { o = this.from(at, .12); H(o, 'lowpass', 900, 200, .07, 1.1); T(o, 'sine', 120, 60, .08, .6); }
    if (name === 'shell') { o = this.from(at, .3); for (let i = 0; i < 3; i++) { const t = i * .11 / (1 + i * .3); T(o, 'sine', 5200 * r(), 4900, .06, .09 / (i + 1), t); T(o, 'sine', 7900 * r(), 7600, .04, .05 / (i + 1), t); } }
    if (name === 'hull') { o = this.from(at, .25); for (let i = 0; i < 3; i++) { const t = i * .12 / (1 + i * .3); T(o, 'triangle', 1150 * r(), 820, .03, .12 / (i + 1), t); H(o, 'bandpass', 2300 * r(), 1500, .02, .16 / (i + 1), t, 3); } }
    if (name === 'dry') { o = this.from(null, .1); H(o, 'bandpass', 3200, 2600, .025, .4, 0, 3); T(o, 'square', 1500, 900, .015, .05); }
    if (name === 'magout') this.take(this.from(at, .15, wall), 'magout', at ? .9 : .55);
    if (name === 'magin' || name === 'slide' || name === 'magfall') this.take(this.from(at, .15), name, name === 'magfall' ? .35 : .6);
    if (name === 'click') { o = this.from(null, .05); H(o, 'bandpass', 4200, 3600, .012, .3, 0, 4); }
    if (name === 'cloth') { o = this.from(null, .05); H(o, 'bandpass', 900, 1500, .16, .05); }
    if (name === 'latch') { o = this.from(at, .35, wall); H(o, 'bandpass', 1900, 1300, .04, .7, 0, 3); T(o, 'triangle', 420, 260, .06, .2, .01); }
    if (name === 'breaker') { o = this.from(at, .5, wall); H(o, 'bandpass', 1300, 700, .05, .9, 0, 2); T(o, 'square', 150, 70, .07, .16, .005); T(o, 'sine', 58, 40, .5, .2, .03); }
    if (name === 'starter') { o = this.from(at, .4, wall); for (let i = 0; i < 6; i++) { H(o, 'lowpass', 420, 160, .13, 1.1, i * .17); T(o, 'sawtooth', 74, 58, .13, .16, i * .17); } T(o, 'sawtooth', 38, 98, .7, .3, 1.02); H(o, 'lowpass', 240, 700, .7, .9, 1.02); }
    if (name === 'gate') { o = this.from(at, .5, wall); for (let i = 0; i < 16; i++) H(o, 'bandpass', 2400 + Math.random() * 2200, 1500, .03, .3 * (1 - i / 22), i * .05 + Math.random() * .02, 9); T(o, 'triangle', 310, 190, .18, .22, .84); H(o, 'bandpass', 900, 500, .12, .8, .84, 3); }
    if (name === 'keys') { o = this.from(at, .3, wall); for (let i = 0; i < 7; i++) T(o, 'triangle', 3100 + Math.random() * 2600, 2800, .06, .05, i * .045 + Math.random() * .02); }
    if (name === 'creak') { o = this.from(at, .35, wall); const red = Math.abs(at.z - 9.5) < .1; if (red || !Air.one(o, 'hinge', .2)) for (let i = 0; i < 9; i++) T(o, 'sawtooth', 190 + i * 14 + Math.random() * 60, 180 + i * 16, .05, .035, .06 + i * .045 + Math.random() * .02); H(o, 'lowpass', 300, 160, .5, .2); if (red) Air.one(o, 'hinge', .13, .55); }
    if (name === 'shut' || name === 'slam') { const iron = name === 'slam'; o = this.from(at, iron ? .8 : .4, wall); Air.one(o, 'shut', iron ? .9 : .55, iron ? .72 : 1); H(o, 'bandpass', 1900, 1300, .03, iron ? .8 : .45, .012, 3); if (iron) { T(o, 'triangle', 212, 190, .35, .3); T(o, 'sine', 388, 380, .5, .1); } }
    if (name === 'blow') { o = this.from(at, .12); H(o, 'lowpass', 900, 160, .08, 1.1); T(o, 'sine', 150, 60, .09, .5); H(o, 'bandpass', 2100, 1200, .03, .3); }
    if (name === 'fall') { o = this.from(at, .3); H(o, 'lowpass', 260, 90, .18, 1.6); H(o, 'lowpass', 500, 150, .12, .7, .16); }
    if (name === 'hurt') { o = this.from(null, .1); H(o, 'lowpass', 700, 120, .16, 1.3); T(o, 'sine', 95, 45, .2, .9); }
    if (name === 'gasp') { o = this.from(at, .3, wall); H(o, 'bandpass', 1100, 2300, .22, .35, 0, 3); }
    if (name === 'lift') { o = this.from(at, .3, wall); H(o, 'lowpass', 150, 140, .75, .5); T(o, 'sawtooth', 52, 51, .75, .035); T(o, 'sine', 104, 103, .75, .12); }
    if (name === 'ding') { o = this.from(at, .45, wall); T(o, 'sine', 1319, 1317, 1.1, .3); T(o, 'sine', 2640, 2636, .5, .07); T(o, 'sine', 1047, 1045, 1.5, .28, .34); }
    if (name === 'liftdoor') { o = this.from(at, .35, wall); H(o, 'lowpass', 500, 900, 1.1, .35); H(o, 'bandpass', 1500, 900, .06, .5, 1.15, 2); T(o, 'triangle', 150, 90, .12, .4, 1.15); }
    if (name === 'pin') { o = this.from(null, .1); H(o, 'bandpass', 5200, 4200, .02, .3, 0, 5); T(o, 'triangle', 4100, 3900, .09, .07, .02); H(o, 'bandpass', 2600, 2200, .03, .2, .2, 4); }
    if (name === 'canister') { o = this.from(at, .4, wall); T(o, 'triangle', 1850 * r(), 1750, .09, .22); T(o, 'sine', 3300 * r(), 3200, .12, .12); H(o, 'bandpass', 2400, 1600, .03, .3, 0, 2); }
    if (name === 'bang') { o = this.from(at, .9, wall, this.loud); this.take(o, 'rifle', wall ? 1.6 : 2.4); H(o, 'lowpass', 2600, 120, .5, wall ? .9 : 1.5); T(o, 'sine', 90, 34, .4, 1.2); }
    if (name === 'ringing') { o = this.from(null, 0, false, this.out); T(o, 'sine', 4180, 4170, wall, .05); T(o, 'sine', 6230, 6220, wall * .7, .02); } // here `wall` is how long it lasts
    if (name === 'bash') { o = this.from(at, .5, wall); H(o, 'lowpass', 700, 110, .16, 1.8); T(o, 'sine', 130, 48, .2, 1); H(o, 'bandpass', 1900, 800, .09, .9, .01, 1.5); }
    // Hit marks are sounds in your own ear, not in the room: a dry tick, a bright one for the head, a dull one for armour, and two notes for a man down.
    if (name === 'markhit') { o = this.from(null, 0); H(o, 'bandpass', 3400, 2300, .028, .5, 0, 2); T(o, 'square', 1250, 820, .03, .07); }
    if (name === 'markhead') { o = this.from(null, 0); H(o, 'bandpass', 5200, 3600, .03, .5, 0, 2); T(o, 'triangle', 2350, 2300, .13, .24); T(o, 'sine', 3520, 3480, .1, .1); }
    if (name === 'markplate') { o = this.from(null, 0); H(o, 'bandpass', 1500, 900, .04, .5, 0, 3); T(o, 'triangle', 640, 520, .08, .22); }
    if (name === 'markdown' || name === 'markdownhead') { o = this.from(null, 0); H(o, 'lowpass', 1500, 300, .07, .6); T(o, 'triangle', 740, 720, .09, .26); T(o, 'triangle', 495, 480, .2, .3, .075); if (name === 'markdownhead') T(o, 'sine', 2960, 2920, .3, .13, .02); }
    if (name === 'radio') { o = this.from(null, 0); H(o, 'bandpass', 2400, 2000, .09, .14, 0, 1); }
  },
  tick(dt, hp) { // hurt: the world goes dull and you hear your own heart
    if (!this.ctx) return; this.deaf = Math.max(0, (this.deaf || 0) - dt); const f = Math.min(hp < 45 ? 500 + hp * 45 : 20000, this.deaf ? 380 + 9000 * Math.max(0, 1 - this.deaf) ** 2 : 20000); for (const m of [this.muffle, this.loud]) m.frequency.setTargetAtTime(f, this.ctx.currentTime, .15);
    if (hp < 45 && hp > 0 && (this.heart -= dt) < 0 && this.ctx.state === 'running') { this.heart = .62 + hp / 120; const o = this.from(null, 0); this.tone(o, 'sine', 62, 38, .13, .9); this.tone(o, 'sine', 54, 34, .13, .6, .19); }
  },
  setVol(v) { this.vol = v; if (this.out) this.out.gain.value = v; }
};
