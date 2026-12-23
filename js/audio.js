// Every sound is synthesised, so there are no audio files to load.
const Sound = {
  on: true, ctx: null, next: 0, beat: 0,
  start() { // must be called from a click, tap or key press
    try { this.ctx ||= new (window.AudioContext || window.webkitAudioContext)(); this.ctx.resume().catch(() => {}); } catch { this.on = false; }
  },
  tone(from, to, len, type = 'triangle', vol = .12, wait = 0) {
    if (!this.on || !this.ctx) return;
    const a = this.ctx, t = a.currentTime + wait, o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + len);
    o.connect(g).connect(a.destination); o.start(t); o.stop(t + len + .02);
  },
  play(name, n = 0) {
    const t = (...a) => this.tone(...a);
    if (name === 'jump') t(260, 520, .14);
    if (name === 'flap') t(420, 840, .16);
    if (name === 'land') t(130, 70, .07, 'sine', .15);
    if (name === 'ember') { const f = 660 * 2 ** ([0, 2, 4, 7, 9, 12][Math.min(n, 5)] / 12); t(f, f, .1); t(f * 1.5, f * 1.5, .16, 'triangle', .1, .06); }
    if (name === 'stomp') t(320, 90, .16, 'square', .07);
    if (name === 'spring') t(200, 900, .25);
    if (name === 'crack') t(110, 60, .2, 'sawtooth', .06);
    if (name === 'hurt') t(400, 110, .3, 'sawtooth', .08);
    if (name === 'check' || name === 'feather') [523, 659, 784].forEach((f, i) => t(f, f, .22, 'triangle', .1, i * .09));
    if (name === 'win') [523, 659, 784, 1047, 1319].forEach((f, i) => t(f, f, .4, 'triangle', .12, i * .12));
  },
  music(level) { // a quiet plucked loop, scheduled a moment ahead
    if (!this.on || !this.ctx) return;
    const now = this.ctx.currentTime; if (this.next < now) this.next = now + .05;
    while (this.next < now + .15) {
      const chord = [[0, 7, 12, 16], [-3, 4, 9, 12], [-7, 0, 5, 9], [-5, 2, 7, 11]][Math.floor(this.beat / 8) % 4], f = [196, 175, 220][level];
      const n = chord[[0, 2, 1, 3, 2, 1, 3, 2][this.beat % 8]];
      const hz = f * 2 ** (n / 12); this.tone(hz, hz, .5, 'sine', .035, this.next - now);
      if (this.beat % 8 === 0) this.tone(f / 2 * 2 ** (chord[0] / 12), f / 2 * 2 ** (chord[0] / 12), 1.4, 'sine', .06, this.next - now);
      this.next += .24; this.beat++;
    }
  }
};
