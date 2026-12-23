// All sound is synthesised. Shots are layered: a crack, a body, a thump, and the room ringing after.
const Sound = {
  vol: .8, ctx: null, ear: { x: 0, z: 0, yaw: 0 },
  start() {
    if (this.ctx) { this.ctx.resume().catch(() => {}); return; }
    try {
      const a = this.ctx = new (window.AudioContext || window.webkitAudioContext)(), N = a.sampleRate * 2, b = this.white = a.createBuffer(1, N, a.sampleRate), d = b.getChannelData(0); for (let i = 0; i < N; i++) d[i] = Math.random() * 2 - 1;
      this.out = a.createGain(); this.out.gain.value = this.vol; this.muffle = a.createBiquadFilter(); this.muffle.type = 'lowpass'; this.muffle.frequency.value = 20000; const c = a.createDynamicsCompressor(); c.threshold.value = -14; c.ratio.value = 6; c.attack.value = .002; this.muffle.connect(c).connect(this.out).connect(a.destination);
      const L = a.sampleRate * 1.1, ir = a.createBuffer(2, L, a.sampleRate); for (let ch = 0; ch < 2; ch++) { const q = ir.getChannelData(ch); let lp = 0; for (let i = 0; i < L; i++) { const t = i / a.sampleRate; lp += ((Math.random() * 2 - 1) - lp) * (.55 * Math.exp(-t * 3) + .06); q[i] = lp * (Math.exp(-t * 9) + .16 * Math.exp(-t * 3.4)); } }
      this.room = a.createConvolver(); this.room.buffer = ir; const g = a.createGain(); g.gain.value = .9; this.room.connect(g).connect(this.muffle);
      const hum = this.loop('lowpass', 130, .16), wind = this.loop('bandpass', 420, .018), lfo = a.createOscillator(), lg = a.createGain(); lfo.frequency.value = .07; lg.gain.value = .012; lfo.connect(lg).connect(wind.gain); lfo.start(); this.heart = 0;
    } catch { this.ctx = null; }
  },
  loop(type, f, vol) { const a = this.ctx, s = a.createBufferSource(), q = a.createBiquadFilter(), g = a.createGain(); s.buffer = this.white; s.loop = true; q.type = type; q.frequency.value = f; g.gain.value = vol; s.connect(q).connect(g).connect(this.muffle); s.start(); return g; },
  from(at, wet = .3, wall = false) { // a place in the world: quieter with distance, panned, dull through walls
    const a = this.ctx, g = a.createGain(); let end = g; if (at) {
      const dx = at.x - this.ear.x, dz = at.z - this.ear.z, d = Math.hypot(dx, dz), p = a.createStereoPanner(); p.pan.value = d < .3 ? 0 : Math.max(-.85, Math.min(.85, (dx * Math.cos(this.ear.yaw) - dz * Math.sin(this.ear.yaw)) / d)); g.gain.value = 1 / (1 + d * .28);
      if (wall) { const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 700; g.connect(f); end = f; } end.connect(p); end = p;
    }
    end.connect(this.muffle); const w = a.createGain(); w.gain.value = wet; end.connect(w).connect(this.room); return g;
  },
  hiss(to, type, f0, f1, len, vol, at = 0, q = .8) { const a = this.ctx, t = a.currentTime + at, s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); s.buffer = this.white; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .0015); g.gain.exponentialRampToValueAtTime(.0005, t + len); s.connect(f).connect(g).connect(to); s.start(t, Math.random()); s.stop(t + len + .02); },
  tone(to, type, f0, f1, len, vol, at = 0) { const a = this.ctx, t = a.currentTime + at, o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .002); g.gain.exponentialRampToValueAtTime(.0005, t + len); o.connect(g).connect(to); o.start(t); o.stop(t + len + .02); },
  play(name, at, wall) {
    if (!this.ctx || this.ctx.state !== 'running') return; const H = (...a) => this.hiss(...a), T = (...a) => this.tone(...a), r = () => .92 + Math.random() * .16; let o;
    if (name === 'pistol') { o = this.from(null, .75); H(o, 'highpass', 2600, 1800, .03, .9); H(o, 'lowpass', 4200 * r(), 380, .13, 1.5); H(o, 'bandpass', 900 * r(), 300, .2, .8); T(o, 'sine', 170, 46, .15, 1.1); H(o, 'bandpass', 3200, 2400, .03, .25, .055, 3); }
    if (name === 'rifle') { o = this.from(at, .9, wall); H(o, 'highpass', 2200, 1500, .035, 1.6); H(o, 'lowpass', 5200 * r(), 420, .17, 2.6); T(o, 'sine', 150, 40, .19, 1.7); }
    if (name === 'whip') { o = this.from(at, .1); H(o, 'bandpass', 5200, 1500, .07, .7, 0, 2); }
    if (name === 'step') { o = this.from(at, .16, wall); H(o, 'lowpass', 420 * r(), 130, .07, at ? .85 : .3); H(o, 'bandpass', 2300 * r(), 1500, .035, at ? .12 : .04, .02); }
    if (name === 'impact') { o = this.from(at, .3); H(o, 'bandpass', 1700 * r(), 500, .08, .8); H(o, 'highpass', 3500, 2500, .12, .16, .03); }
    if (name === 'metalhit') { o = this.from(at, .4); H(o, 'highpass', 3000, 2000, .05, .5); T(o, 'triangle', 2300 * r(), 2100, .22, .2); T(o, 'sine', 3710 * r(), 3600, .3, .12); }
    if (name === 'glass') { o = this.from(at, .4); for (let i = 0; i < 9; i++) T(o, 'sine', 2600 + Math.random() * 4200, 2400 + Math.random() * 3000, .05 + Math.random() * .1, .12, Math.random() * .25); H(o, 'highpass', 4000, 3500, .18, .5); }
    if (name === 'flesh') { o = this.from(at, .12); H(o, 'lowpass', 900, 200, .07, 1.1); T(o, 'sine', 120, 60, .08, .6); }
    if (name === 'shell') { o = this.from(at, .3); for (let i = 0; i < 3; i++) { const t = i * .11 / (1 + i * .3); T(o, 'sine', 5200 * r(), 4900, .06, .09 / (i + 1), t); T(o, 'sine', 7900 * r(), 7600, .04, .05 / (i + 1), t); } }
    if (name === 'dry') { o = this.from(null, .1); H(o, 'bandpass', 3200, 2600, .025, .4, 0, 3); T(o, 'square', 1500, 900, .015, .05); }
    if (name === 'magout') { o = this.from(null, .15); H(o, 'bandpass', 2600, 1800, .04, .45, 0, 3); H(o, 'bandpass', 1300, 2100, .12, .14, .05, 2); }
    if (name === 'magin') { o = this.from(null, .15); H(o, 'bandpass', 1500, 1900, .07, .16, 0, 2); H(o, 'bandpass', 2100, 1200, .05, .8, .08, 2); T(o, 'sine', 260, 140, .05, .35, .08); }
    if (name === 'slide') { o = this.from(null, .2); H(o, 'bandpass', 2900, 2200, .04, .6, 0, 3); H(o, 'bandpass', 1900, 1300, .05, .7, .05, 2); }
    if (name === 'click') { o = this.from(null, .05); H(o, 'bandpass', 4200, 3600, .012, .3, 0, 4); }
    if (name === 'cloth') { o = this.from(null, .05); H(o, 'bandpass', 900, 1500, .16, .05); }
    if (name === 'latch') { o = this.from(at, .35, wall); H(o, 'bandpass', 1900, 1300, .04, .7, 0, 3); T(o, 'triangle', 420, 260, .06, .2, .01); }
    if (name === 'creak') { o = this.from(at, .35, wall); for (let i = 0; i < 9; i++) T(o, 'sawtooth', 190 + i * 14 + Math.random() * 60, 180 + i * 16, .05, .035, .06 + i * .045 + Math.random() * .02); H(o, 'lowpass', 300, 160, .5, .2); }
    if (name === 'fall') { o = this.from(at, .3); H(o, 'lowpass', 260, 90, .18, 1.6); H(o, 'lowpass', 500, 150, .12, .7, .16); }
    if (name === 'hurt') { o = this.from(null, .1); H(o, 'lowpass', 700, 120, .16, 1.3); T(o, 'sine', 95, 45, .2, .9); }
    if (name === 'gasp') { o = this.from(at, .3, wall); H(o, 'bandpass', 1100, 2300, .22, .35, 0, 3); }
    if (name === 'radio') { o = this.from(null, 0); H(o, 'bandpass', 2400, 2000, .09, .14, 0, 1); }
  },
  tick(dt, hp) { // hurt: the world goes dull and you hear your own heart
    if (!this.ctx) return; const f = hp < 45 ? 500 + hp * 45 : 20000; this.muffle.frequency.setTargetAtTime(f, this.ctx.currentTime, .15);
    if (hp < 45 && hp > 0 && (this.heart -= dt) < 0 && this.ctx.state === 'running') { this.heart = .62 + hp / 120; const o = this.from(null, 0); this.tone(o, 'sine', 62, 38, .13, .9); this.tone(o, 'sine', 54, 34, .13, .6, .19); }
  },
  setVol(v) { this.vol = v; if (this.out) this.out.gain.value = v; }
};
