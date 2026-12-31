// The sound of the guns: real recordings (js/gunshots.js), laid over each other by tools/gun-sounds/cook.py. Sound.play asks here first.
// Until the recordings are unpacked, or if they can't be, the synthesised sounds in js/audio.js play instead.
const Guns = {
  on: true, bank: {}, heat: 0, was: -9, tail: null, brass: -9,
  // vol: loudness; wet: how much goes to the room's echo; lead: seconds from the call to the moment the parts meet, so the sound lands on the movement
  MIX: {
    pistol: { vol: 1.35, wet: .1, shot: true }, rifle: { vol: 1.6, wet: .1, shot: true }, shotgun: { vol: 2.1, wet: .14, shot: true }, riflefar: { vol: 2.6, wet: .3, shot: true }, shotgunfar: { vol: 3.2, wet: .35, shot: true },
    magout: { vol: .34, lead: .004 }, magin: { vol: .5, lead: .12 }, slide: { vol: .5, lead: .05 }, magfall: { vol: .2, lead: .01 }, dry: { vol: .3, lead: .004 }, reach: { vol: .17, wet: .04, lead: .22 }, grip: { vol: .2, wet: .05, lead: .02 },
    riflemagout: { vol: .38, lead: .004 }, riflemagin: { vol: .46, lead: .13 }, riflepull: { vol: .22, lead: .19 }, riflebolt: { vol: .48, lead: .045 },
    pumpback: { vol: .5, wet: .16, lead: .08 }, pumpfwd: { vol: .62, wet: .2, lead: .08 }, shellin: { vol: .46, lead: .08 }, hull: { vol: .22, wet: .2, lead: .01 }, shell: { vol: .13, wet: .2, lead: .01 }
  },
  // what the synthesised set calls the same thing, and how much later it has to start
  OLD: { magin: ['magin', .07], slide: ['slide', .02], riflemagout: ['magout', 0], riflemagin: ['magin', .08], riflepull: null, reach: null, grip: null, riflebolt: ['slide', 0], pumpback: ['pumpback', .068], pumpfwd: ['pumpfwd', .068], shellin: ['shellin', .045] },
  start(a) {
    if (!Late.has('gunshots')) { this.ready = Late.get('gunshots').then(ok => ok && this.start(a)); return; } const un = s => { const b = atob(s), d = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) d[i] = b.charCodeAt(i); return d.buffer; }, got = {};
    const open = s => new Promise(ok => a.decodeAudioData(un(s), ok, () => ok()));
    return this.ready = Promise.all([open(GUNSHOTS_CLICK), ...Object.entries(GUNSHOTS).flatMap(([k, L]) => L.map(([hit, s], i) => open(s).then(b => { if (b) (got[k] ||= [])[i] = { b, hit }; })))]).then(([click]) => {
      let top = 0; if (click) { const d = click.getChannelData(0); for (let i = 0; i < d.length; i++) if (Math.abs(d[i]) > Math.abs(d[top])) top = i; } const late = click ? top / click.sampleRate - .05 : 0; // some browsers leave the MP3's silent start in: skip as much as they left
      this.skip = late > .004 && late < .08 ? late - .0005 : 0; for (const k in got) this.bank[k] = got[k].filter(Boolean);
    });
  },
  early(name, rate = 1) { return (this.MIX[name]?.lead || 0) * rate; }, // how long before its moment a sound has to start, in the reload's own time (rate: how fast that runs)
  play(name, at, wall) { // true: played, or not needed
    const far = at && (name === 'rifle' || name === 'shotgun') ? name + 'far' : at && name === 'magout' ? 'riflemagout' : name, M = this.MIX[far], B = this.bank[far]; if (!M) return false;
    if (!this.on || !B?.length) { if (!(name in this.OLD)) return false; const o = this.OLD[name]; if (o) setTimeout(() => Sound.play(o[0], at, wall, true), o[1] * 1000); return true; }
    const a = Sound.ctx, t = a.currentTime, own = M.shot && !at; if (name === 'shell') { if (t - this.brass < .13) return true; this.brass = t; } // in automatic fire, not every case rings
    const to = Sound.from(at, M.wet ?? .08, wall, M.shot || name.startsWith('pump') ? Sound.loud : Sound.muffle), s = a.createBufferSource(), g = a.createGain(); let i = Math.floor(Math.random() * B.length); if (B.length > 1 && i === Sound.last[far]) i = (i + 1) % B.length; Sound.last[far] = i; const k = B[i]; let vol = M.vol * (.96 + Math.random() * .08), end = g;
    if (own) { // held fire: the first shot is the loudest and sharpest, then the ear is spared a little, and each shot clears away the last one's tail
      const gap = t - this.was; this.heat = Math.max(0, gap < .16 ? Math.min(1, this.heat + .2) : this.heat - gap * 2.5); this.was = t; vol *= 1 - .28 * this.heat; if (this.tail && gap < .3) this.tail.setTargetAtTime(0, t, .045); this.tail = g.gain;
      if (this.heat > 0) { const f = a.createBiquadFilter(); f.type = 'highshelf'; f.frequency.value = 3200; f.gain.value = -4.5 * this.heat; g.connect(f); end = f; }
    }
    s.buffer = k.b; s.playbackRate.value = M.shot ? .975 + Math.random() * .05 : .985 + Math.random() * .03; g.gain.value = vol; s.connect(g); end.connect(to); s.start(t, (this.skip || 0) + (M.lead == null ? 0 : Math.max(0, k.hit - M.lead))); return true;
  }
};
