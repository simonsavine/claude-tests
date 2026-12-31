// The weather outside, the failing emergency lamp, and what a place sounds like. Nothing here changes the rules: gunmen neither see by the lightning nor hear the thunder.
const LAP = .12, SOFT = matchMedia('(prefers-reduced-motion: reduce)').matches; // LAP: the spare at each end of a recorded loop
const Air = {
  bolt: 0, room: 0, glass: { t: { value: 0 }, bolt: { value: 0 }, o: { value: new THREE.Vector3() }, d: { value: new THREE.Vector3() }, on: { value: 0 } },

  // ---- light
  // An old emergency lamp: a slow sag as its battery works, and now and then a bad contact that drops it out and lets it catch again. Never more than three drops in a second.
  lamp(t) {
    let k = 1 - .05 * (.5 + .5 * Math.sin(t * .9)) - .03 * noise(t * 3 + 50, 7, 4096); const n = Math.floor(t / 6), u = t - n * 6 - 1 - hash(n, 5) * 2.6; if (hash(n, 71) > .42 || u < 0 || u > 1.3) return this.lit = k;
    const beat = Math.floor(u / .36), v = u - beat * .36, deep = SOFT ? .12 : .35 + hash(n * 7 + beat, 3) * .55, held = .04 + hash(n + beat, 9) * .09; if (hash(n * 3 + beat, 13) > .25) k *= v < held ? 1 - deep : 1 + .16 * Math.exp(-(v - held) * 26) - deep * .3 * Math.exp(-(v - held) * 9); return this.lit = k;
  },
  // The torch's light comes back off a wall in that wall's own colour
  tint(c, hit, at, dt, who) { // who: a person in the beam, who gives back plain warm light
    if (!hit) return; const r = roomAt(at.x, at.z), s = hit.s; let to = r === 'stairs' || r === 'corridor' ? (at.y % STOREY + STOREY) % STOREY < 1.2 ? '#cfe6cf' : '#fff0d2' : { living: '#ffc796', bedroom: '#dbe2ec', bathroom: '#e6f4ea', kitchen: '#fff0c4', study: '#e4e6be', hall: '#ffe6bc' }[PLAN.skin?.[r] || r] || '#ffdcb4';
    if (who) to = '#ffdcb4'; else if (s.door) to = s.door.metal ? '#ff8f74' : s.door.id === 'front' ? '#ffb27a' : '#fff0d8'; else if (hit.n.y > .5 && r !== 'stairs' && r !== 'corridor' && r !== 'bathroom') to = '#ffc48c'; else if (s.kind === 'cloth') to = '#e0dccb'; c.lerp(this.to.set(to), Math.min(1, dt * 9));
  },
  to: new THREE.Color(),

  // Rain on a window: beads that sit still, and runs that crawl down between them, bright where they catch the sky, the lightning or your torch
  pane() {
    return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: this.glass, vertexShader: 'varying vec3 w;varying vec3 n;void main(){w=(modelMatrix*vec4(position,1.)).xyz;n=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
      fragmentShader: `uniform float t,bolt,on;uniform vec3 o,d;varying vec3 w,n;float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
        vec3 bead(vec2 p,float s){vec2 q=p*s,c=floor(q);float k=h(c),l=h(c+9.7);vec2 f=fract(q)-.5-vec2(k-.5,l-.5)*.55;float r=.06+.2*k*k;return vec3(f/r,smoothstep(r,r*.72,length(f)))*vec3(1.,1.,step(.45,l));}
        vec3 run(vec2 p){float s=26.,c=floor(p.x*s),k=h(vec2(c,3.)),x=fract(p.x*s)-.5-(k-.5)*.4-sin(p.y*19.+k*40.)*.09,v=p.y*.62+t*(.035+k*.075)*(.6+.4*sin(t*.7+k*30.)),f=fract(v+k*7.),r=.13;float live=step(.38,h(vec2(c,floor(v+k*7.)+4.)));
          vec2 q=vec2(x,(f-.06)*1.6*s*.62);float head=smoothstep(r,r*.6,length(q*vec2(1.,.55))),tail=smoothstep(r*.55,r*.2,abs(x))*step(.06,f)*smoothstep(.62,.06,f)*.38;return vec3(q/r,max(head,tail)*live);}
        void main(){vec2 p=vec2(abs(n.x)>.5?w.z:w.x,w.y);float thick=smoothstep(.25,.75,h(floor(p*5.))*.35+.5+.3*sin(p.x*7.+p.y*3.)*sin(p.y*5.-p.x*2.));vec3 a=bead(p,38.),b=bead(p+3.3,92.),c=run(p);a.z*=thick;b.z*=thick;vec3 g=c.z>.05?c:a.z>b.z?a:b;
          float fade=smoothstep(4.5,.8,length(w-cameraPosition));float m=g.z*mix(.4,1.,fade),up=clamp(.5-g.y*.5,0.,1.),rim=smoothstep(.45,1.,length(g.xy));vec3 v=w-o;float l=length(v);float beam=on*smoothstep(.86,.97,dot(v/l,d))/(.6+l*l*.3);
          vec3 sky=mix(vec3(.03,.045,.06),vec3(.24,.33,.41),up*up)*(1.+7.*bolt);vec3 col=sky+vec3(1.,.93,.82)*beam*(.25+2.2*pow(max(0.,1.-length(g.xy-vec2(-.3,.35))),5.));
          float haze=.05+.05*smoothstep(.9,.0,fract(p.y*.4));gl_FragColor=vec4(mix(vec3(.1,.13,.16)*(1.+7.*bolt)+beam*.25,col*(1.-rim*.45),m),mix(haze,.72,m));}` });
  },

  // ---- each frame
  next: 14, since: 99, near: 1, far: 2, late: 0,
  frame(dt, G, e, flat, sealed, mode) {
    const g = this.glass, open = !!PLAN.open, live = mode === 'play'; g.t.value += dt; this.since += dt; if (live && !open && (this.next -= dt) < 0) { this.next = 26 + Math.random() * 46; this.since = 0; this.near = .45 + Math.random() * .55; this.late = .9 + (1 - this.near) * 4.5; }
    const s = this.since, k = this.near, shape = SOFT ? .22 * Math.exp(-s / .5) : (s < .11 ? Math.exp(-s / .045) : .75 * Math.exp(-(s - .11) / .16)); this.bolt = open || s > 2 ? 0 : shape * k; if (this.late && s > this.late) { this.late = 0; if (live) this.thunder(k); }
    const r = roomAt(e.x, e.z), lit = r && r !== 'corridor' && r !== 'stairs' && r !== 'hall' ? 1 : .12; this.room += (lit - this.room) * Math.min(1, dt * 3); g.bolt.value = this.bolt;
    for (const d of flat.doors) { if (d.was > 0 && d.was < .4 && d.open === 0 && live) Sound.play(d.metal ? 'slam' : 'shut', d.axis === 'x' ? { x: d.at, z: (d.a + d.b) / 2 } : { x: (d.a + d.b) / 2, z: d.at }, Math.abs(e.y) > 1.2); d.was = d.open; }
    this.hear(dt, G, e, flat, r, open, mode);
  },
  shine(o, d, on) { const g = this.glass; g.o.value.copy(o); g.d.value.copy(d); g.on.value = on ? 1 : 0; },

  // ---- sound
  start(a) { // called once the browser lets sound begin
    const un = s => { const b = atob(s), d = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) d[i] = b.charCodeAt(i); return d.buffer; }; this.rec = {}; this.loops = null; if (!Late.has('recorded')) { this.ready = Late.get('recorded').then(ok => ok ? this.start(a) : this.wire(a)); return; }
    return this.ready = Promise.all(Object.entries(RECORDED).flatMap(([k, L]) => L.map((t, i) => new Promise(ok => a.decodeAudioData(un(t), q => { (this.rec[k] ||= [])[i] = q; ok(); }, () => ok()))))).then(() => this.wire(a));
  },
  wire(a) {
    const bus = a.createGain(); bus.gain.value = 0; bus.connect(Sound.muffle); this.bus = bus; const L = {}; for (const k of ['rainin', 'rainout', 'wind']) { const b = this.rec[k]?.[0]; if (!b) continue; const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(), p = a.createStereoPanner(); s.buffer = b; s.loop = true; s.loopStart = LAP; s.loopEnd = b.duration - LAP; f.type = 'lowpass'; f.frequency.value = 900; g.gain.value = 0; s.connect(f).connect(g).connect(p).connect(bus); s.start(0, LAP); L[k] = { g: g.gain, f: f.frequency, p: p.pan }; }
    const g = a.createGain(), p = a.createStereoPanner(); g.gain.value = 0; for (const [f, v] of [[100, .5], [200, .3], [400, .12], [1100, .05], [2300, .035]]) { const o = a.createOscillator(), w = a.createGain(); o.type = f > 900 ? 'sawtooth' : 'sine'; o.frequency.value = f; w.gain.value = v; o.connect(w).connect(g); o.start(); } g.connect(p).connect(bus); L.buzz = { g: g.gain, p: p.pan }; this.loops = L; // the hum of a lamp on its transformer
  },
  one(to, name, vol, rate = 1) { // a recording, never the same take twice running
    const B = (this.rec?.[name] || []).filter(Boolean), a = Sound.ctx; if (!B.length) return false; let i = Math.floor(Math.random() * B.length); if (B.length > 1 && i === Sound.last[name]) i = (i + 1) % B.length; Sound.last[name] = i; const s = a.createBufferSource(), g = a.createGain(); s.buffer = B[i]; s.playbackRate.value = rate * (.95 + Math.random() * .1); g.gain.value = vol * (.9 + Math.random() * .2); s.connect(g).connect(to); s.start(); return true;
  },
  under(at) { // what a foot lands on
    const r = roomAt(at.x, at.z); if (r === 'stairs' || r === 'corridor' || !r) return 'hard'; if (FURNITURE.some(f => f.k === 'rug' && Math.abs(at.x - f.x) < f.w / 2 && Math.abs(at.z - f.z) < f.d / 2)) return 'pile';
    return { terrazzo: 'hard', lino: 'hard', bathfloor: 'hard', felt: 'hard', carpet: 'pile', parquet: 'boards' }[PLAN.floors?.[r] || { kitchen: 'lino', bathroom: 'bathfloor', bedroom: 'carpet' }[r]] || 'boards';
  },
  thunder(k) { const a = Sound.ctx; if (!a || a.state !== 'running' || !this.bus) return; const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = (260 + 1500 * k * k) * (this.room > .5 ? 1 : .55); f.connect(this.bus); this.one(f, 'thunder', .4 + .5 * k, .8 + .2 * k); },
  drop: 2, bark: 38,
  hear(dt, G, e, flat, r, open, mode) {
    const a = Sound.ctx, L = this.loops; if (!a || !L || a.state !== 'running') return; const now = a.currentTime, set = (q, v, k = .35) => q.setTargetAtTime(v, now, k), well = r === 'stairs', bare = well || r === 'corridor'; set(this.bus.gain, mode === 'play' && !open ? 1 : 0, .5);
    Sound.space?.(well ? 1 : bare ? .75 : r === 'bathroom' ? .6 : r === 'kitchen' ? .3 : 0); let w = null, best = 1e9; for (const q of flat.windows) { const x = q.axis === 'x' ? q.at : (q.a + q.b) / 2, z = q.axis === 'x' ? (q.a + q.b) / 2 : q.at, here = roomAt(x + Math.sign(5 - x) * (q.axis === 'x' ? .4 : 0), z + Math.sign(4 - z) * (q.axis === 'z' ? .4 : 0)) === r, d = Math.hypot(x - e.x, z - e.z) + (here ? 0 : 3.5); if (d < best) { best = d; w = { x, z, here }; } }
    const k = w && !well ? 1 / (1 + best * best * .07) : .05, dx = w ? w.x - e.x : 0, dz = w ? w.z - e.z : 0, pan = w ? (dx * Math.cos(Sound.ear.yaw) - dz * Math.sin(Sound.ear.yaw)) / Math.max(1.2, Math.hypot(dx, dz)) * .7 : 0, gust = .5 + .5 * noise(G.t * .16 + 9, 3, 4096) + .3 * noise(G.t * .5, 8, 4096); // louder and clearer by a window, a murmur in the corridor
    if (L.rainin) { set(L.rainin.g, .62 * k * k * (w?.here ? 1 : .3)); set(L.rainin.f, w?.here ? 7000 : 1300); set(L.rainin.p, pan); } if (L.rainout) { set(L.rainout.g, .1 + .3 * k); set(L.rainout.f, 380 + 2600 * k * (w?.here ? 1 : .4)); set(L.rainout.p, pan * .5); } if (L.wind) { set(L.wind.g, (.1 + .22 * k + (well ? .12 : 0)) * gust); set(L.wind.f, 420 + 700 * gust * (.3 + k)); set(L.wind.p, pan * .4); }
    const lamp = PLAN.lamps[0] || { x: -1.84, z: 5.6 }, lx = lamp.x - e.x, lz = lamp.z - e.z, ld = Math.hypot(lx, lz), same = PLAN.lamps[0] ? r === roomAt(lamp.x, lamp.z) : r === 'corridor'; set(L.buzz.g, G.power ? .03 * Math.max(.05, this.lit) / (1 + ld * ld * .5) * (same ? 1 : .12) : 0, .015); set(L.buzz.p, (lx * Math.cos(Sound.ear.yaw) - lz * Math.sin(Sound.ear.yaw)) / Math.max(1, ld) * .8, .05);
    if (mode !== 'play' || open) return; if ((this.drop -= dt) < 0) { this.drop = .9 + Math.random() * 3.4; const red = flat.doors.find(d => d.id === 'stairs'); if (well || red.open > .3 && r === 'corridor') this.one(Sound.from({ x: -1.7 + Math.random() * 1.4, z: 13.6 }, .9, !well), 'drip', .3, .8 + Math.random() * .3); }
    if ((this.bark -= dt) < 0) { this.bark = 60 + Math.random() * 90; const far = Sound.from({ x: 26, z: e.z + (Math.random() - .5) * 30 }, .7, !w?.here); this.one(far, 'dog', w?.here ? .5 : .35, .9); }
  }
};
