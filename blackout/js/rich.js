// The richer picture: soft shading in corners and under furniture, moonlight in the air, reflections on metal, light round people's edges, sparks and chips.
// Everything here can be switched off in Settings (UI.set.rich). On a slow phone the costliest parts go first, before the picture loses any sharpness.
const Rich = (() => {
  const U = { rOn: { value: 1 }, rMap: { value: null }, rBox: { value: new THREE.Vector4(-2.3, -1.8, 12.6, 11.6) }, rTop: { value: 1 }, rDet: { value: null }, rNear: { value: 1 } }, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rnd = k => (Math.random() - .5) * k;
  let scene = null, look = null, eased = false, shiny = [], sparks, chips, cone, blobs = [], beams = [], open = false, was = null;
  const on = () => UI.set.rich, full = () => UI.set.rich && !eased;

  // ---- soft shading. One small map per floor, seen from above: red is how close the walls are, green how close the furniture is
  function bake(plan) {
    const W = 224, H = 208, { x: ox, y: oz, z: w, w: h } = U.rBox.value, d = new Uint8Array(W * H * 4).fill(255), rects = [];
    for (const q of plan.walls) { let a = q.from; const add = (u, v) => { if (v - u > .02) rects.push(q.axis === 'x' ? [q.at - q.t / 2, q.at + q.t / 2, u, v, 0] : [u, v, q.at - q.t / 2, q.at + q.t / 2, 0]); }; for (const o of [...q.holes].filter(o => !o.sill).sort((m, n) => m.a - n.a)) { add(a, o.a); a = o.b; } add(a, q.to); }
    for (const f of plan.furniture) if (f.h && !f.y) rects.push([f.x - f.w / 2, f.x + f.w / 2, f.z - f.d / 2, f.z + f.d / 2, 1]);
    const F = new Float32Array(W * H * 2).fill(1);
    for (const [x0, x1, z0, z1, c] of rects) { // each one only darkens what is within reach of it
      const R = .7, i0 = Math.max(0, Math.floor((x0 - R - ox) / w * W)), i1 = Math.min(W - 1, Math.ceil((x1 + R - ox) / w * W)), j0 = Math.max(0, Math.floor((z0 - R - oz) / h * H)), j1 = Math.min(H - 1, Math.ceil((z1 + R - oz) / h * H));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = ox + (i + .5) / W * w, z = oz + (j + .5) / H * h, l = Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1)); F[(j * W + i) * 2 + c] *= c ? 1 - .72 * Math.exp(-l / .12) : 1 - .6 * Math.exp(-l / .16); }
    }
    for (let i = 0; i < W * H; i++) { d[i * 4] = F[i * 2] * 255; d[i * 4 + 1] = F[i * 2 + 1] * 255; } const t = new THREE.DataTexture(d, W, H); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
  }
  const SHADE = `{ vec3 w=vRw,n=normalize(vRn); float inn=step(-2.05,w.x)*step(w.x,10.05)*step(-1.55,w.z)*step(w.z,9.45)*step(-.05,w.y)*step(w.y,2.65)*rOn;
    if(inn>.5){ float side=1.-abs(n.y); vec2 m=texture2D(rMap,(w.xz+n.xz*.1-rBox.xy)/rBox.zw).rg; float y=max(w.y,0.),flr=step(.5,n.y),cl=step(n.y,-.5);
      float a=mix(mix(m.r,1.,flr*smoothstep(.05,.5,y)),min(1.,m.r/.68),side); a*=mix(1.,m.g,exp(-y*2.6)); a*=1.-side*(.42*exp(-y/.15)+.36*rTop*exp(-max(0.,2.6-y)/.2)); a=mix(a,1.,cl*(1.-rTop));
      reflectedLight.indirectDiffuse*=a*(1.+.7*rTop); reflectedLight.indirectSpecular*=a; reflectedLight.directDiffuse*=mix(1.,a,.55); } }`;
  // Up close, a finer layer of the photographed plaster keeps a wall from going smooth. From further off, a much larger one stops the pattern repeating.
  const CLOSE = `
    #ifdef USE_MAP
    if(rNear>.5){ float q=length(vViewPosition),k=smoothstep(3.2,.3,q); diffuseColor.rgb*=(1.+(texture2D(rDet,vMapUv*.29).r-.5)*.55)*(1.+(texture2D(rDet,vMapUv*7.3).g-.5)*1.1*k); }
    #endif`;
  function detail() { // one small picture: the plaster's light and dark, blurred for far off and sharp for close up
    const n = 256, d = new Uint8Array(n * n * 4); for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i += 4) { const u = x / n, v = y / n; d[i] = 255 * Math.max(0, Math.min(1, .5 + (fbm(u, v, 4, 4) - .5) * 1.1)); d[i + 1] = 255 * Math.max(0, Math.min(1, .5 + (Scan.at('ceiling', u, v)[5]) * .5 + (hash(x, y) - .5) * .22)); d[i + 3] = 255; }
    const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; U.rDet.value = t;
  }
  const chain = (m, name, f) => { const old = m.onBeforeCompile, key = m.customProgramCacheKey; m.onBeforeCompile = (p, r) => { old?.call(m, p, r); f(p); }; m.customProgramCacheKey = () => key.call(m) + name; return m; };
  const shade = m => chain(m, 'shade', p => { Object.assign(p.uniforms, U);
    p.vertexShader = p.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRw,vRn;').replace('#include <project_vertex>', '#include <project_vertex>\nvRw=(modelMatrix*vec4(transformed,1.)).xyz;vRn=mat3(modelMatrix)*objectNormal;');
    p.fragmentShader = p.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRw,vRn;uniform sampler2D rMap;uniform vec4 rBox;uniform float rOn,rTop,rNear;uniform sampler2D rDet;').replace('#include <color_fragment>', '#include <color_fragment>\n' + CLOSE).replace('#include <aomap_fragment>', '#include <aomap_fragment>\n' + SHADE); });
  // People catch a little of the night sky along their edges, so a figure reads as a figure in the dark. The same for everyone: it never tells you who is who.
  const rim = m => chain(m, 'rim', p => { p.uniforms.rOn = U.rOn; p.fragmentShader = p.fragmentShader.replace('#include <common>', '#include <common>\nuniform float rOn;').replace('#include <opaque_fragment>', 'outgoingLight+=vec3(.5,.68,.85)*(.06+diffuseColor.rgb)*pow(1.-saturate(dot(normal,normalize(vViewPosition))),2.6)*.5*rOn;\n#include <opaque_fragment>'); });

  // ---- moonlight you can see in the air, from each window the moon shines through
  const AIR = { t: { value: 0 }, k: { value: 1 } };
  function shafts(flat, group, moon) {
    const L = moon.target.position.clone().sub(moon.position).normalize(), P = [], N = [], T = [], I = [], hits = (o, far) => { const h = ray(flat, o, L, far).find(q => q.s.kind !== 'glass' && q.t > .05); return h ? h.t : far; };
    for (const w of flat.windows) {
      const x = w.axis === 'x', into = x ? (w.at > 5 ? -1 : 1) : (w.at > 4 ? -1 : 1), go = (x ? L.x : L.z) * into; if (go < .2) continue; const mid = (w.a + w.b) / 2, wide = (w.b - w.a) * .5, n = 18, nrm = V();
      for (let i = 0; i < n; i++) { const u = mid + wide * (i / (n - 1) - .5), at = y => x ? V(w.at + into * .14, y, u) : V(u, y, w.at + into * .14), a = at(w.y0 + .04), b = at(w.y1 - .06), ta = hits(a, 4.2), tb = hits(b, 4.2), c = b.clone().addScaledVector(L, tb), e = a.clone().addScaledVector(L, ta), o = P.length / 3; nrm.copy(b).sub(a).cross(L).normalize(); const rim_ = 1 - Math.abs(i / (n - 1) - .5) * 1.3; for (const [q, v, s] of [[a, 0, 0], [b, 1, 0], [c, 1, tb], [e, 0, ta]]) { P.push(q.x, q.y, q.z); N.push(nrm.x, nrm.y, nrm.z); T.push(v, s, rim_); } I.push(o, o + 1, o + 2, o, o + 2, o + 3); }
    }
    if (!I.length) return; const g = new THREE.BufferGeometry(); g.setIndex(I); for (const [k, a] of [['position', P], ['normal', N], ['info', T]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, 3));
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: AIR,
      vertexShader: 'attribute vec3 info;varying vec3 i,w;varying float e;void main(){i=info;w=position;e=abs(dot(normal,normalize(cameraPosition-position)));gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
      fragmentShader: 'uniform float t,k;varying vec3 i,w;varying float e;void main(){float d=.72+.28*sin(w.x*3.1+t*.23+sin(w.y*4.3-t*.17)*1.4)*sin(w.z*3.7-t*.19+w.y*2.1);float a=smoothstep(0.,.22,i.x)*smoothstep(1.,.78,i.x)*exp(-i.y*.5)*smoothstep(0.,.25,e)*i.z*d;gl_FragColor=vec4(vec3(.50,.66,.82)*a*k*.025,1.);}' })); m.renderOrder = 3; group.add(m); beams.push(m);
  }

  // ---- streaks: sparks, burning powder, and a gunman's bullets passing. One draw call for all of them
  class Streaks {
    constructor(n) { this.n = n; this.i = 0; this.q = Array.from({ length: n }, () => ({ life: 0 })); const g = this.g = new THREE.BufferGeometry(); this.p = new Float32Array(n * 6); this.c = new Float32Array(n * 6); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.c, 3)); this.m = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); this.m.frustumCulled = false; this.m.visible = false; }
    add(at, v, life, col, len = .018, fall = 9.8) { const s = this.q[this.i = (this.i + 1) % this.n]; s.at = at.clone(); s.v = v; s.life = s.all = life; s.col = col; s.len = len; s.fall = fall; }
    step(dt) { let any = false; for (let i = 0; i < this.n; i++) { const s = this.q[i], o = i * 6; if (s.life <= 0) { if (this.c[o] || this.c[o + 3]) this.c.fill(0, o, o + 6); continue; } any = true; s.life -= dt; s.v.y -= s.fall * dt; s.at.addScaledVector(s.v, dt); if (s.fall) { const low = ground(s.at.x, s.at.z, s.at.y, true) + .006; if (s.at.y < low) { s.at.y = low; s.v.set(s.v.x * .6, Math.abs(s.v.y) * .35, s.v.z * .6); } } const k = Math.max(0, s.life / s.all), P = this.p, C = this.c; P[o] = s.at.x; P[o + 1] = s.at.y; P[o + 2] = s.at.z; P[o + 3] = s.at.x - s.v.x * s.len; P[o + 4] = s.at.y - s.v.y * s.len; P[o + 5] = s.at.z - s.v.z * s.len; for (let j = 0; j < 3; j++) { C[o + j] = s.col[j] * k; C[o + 3 + j] = 0; } }
      this.m.visible = any; if (any) this.g.attributes.position.needsUpdate = this.g.attributes.color.needsUpdate = true; }
  }
  class Chips { // crumbs of plaster and splinters of wood, which fall and lie there for a while
    constructor(n) { this.n = n; this.i = 0; this.q = Array.from({ length: n }, () => ({ t: 99 })); const m = this.m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: .95 }), n); m.frustumCulled = false; m.receiveShadow = true; m.visible = false; m.setColorAt(0, new THREE.Color()); this.o = new THREE.Object3D(); this.o.scale.setScalar(0); this.o.updateMatrix(); for (let i = 0; i < n; i++) m.setMatrixAt(i, this.o.matrix); }
    add(at, v, size, col) { const i = this.i = (this.i + 1) % this.n, s = this.q[i]; s.at = at.clone(); s.v = v; s.t = 0; s.rest = false; s.size = size; s.r = V(rnd(6), rnd(6), rnd(6)); s.w = V(rnd(30), rnd(30), rnd(30)); s.long = 1 + Math.random() * 1.4; this.m.setColorAt(i, col); this.m.instanceColor.needsUpdate = true; }
    step(dt) { let any = false, moved = false; this.q.forEach((s, i) => { if (s.t > 14) return; any = true; const was = s.t; s.t += dt; if (s.rest && was < 13) return; moved = true; if (!s.rest) { s.v.y -= 9.8 * dt; s.at.addScaledVector(s.v, dt); s.r.addScaledVector(s.w, dt); const low = ground(s.at.x, s.at.z, s.at.y, true) + s.size * .4; if (s.at.y < low) { s.at.y = low; s.v.set(s.v.x * .4, -s.v.y * .25, s.v.z * .4); s.w.multiplyScalar(.4); if (Math.abs(s.v.y) < .3) s.rest = true; } } const k = s.t > 13 ? Math.max(0, 14 - s.t) : 1; this.o.position.copy(s.at); this.o.rotation.set(s.r.x, s.r.y, s.r.z); this.o.scale.set(s.size * s.long * k, s.size * .5 * k, s.size * k); this.o.updateMatrix(); this.m.setMatrixAt(i, this.o.matrix); }); this.m.visible = any; if (moved) this.m.instanceMatrix.needsUpdate = true; }
    clear() { for (const s of this.q) s.t = 99; this.m.visible = false; }
  }
  const HOTS = [[9, 5, 1.6], [8, 3.6, .9], [10, 7, 3]], CRUMB = { plaster: '#b9b2a2', brick: '#8a5a48', wood: '#8a6240', floor: '#6a5a48', glass: '#a8c4cc', cloth: '#5a5650' }, tone = k => new THREE.Color(CRUMB[k] || '#888').multiplyScalar(.7 + Math.random() * .5);
  const spray = (n, d, out, side) => n.clone().multiplyScalar(out * (.4 + Math.random())).add(V(rnd(side), rnd(side), rnd(side))).addScaledVector(d, -.3);
  function impact(kind, at, n, d, view) { // a bullet meeting something hard
    if (!on() || !sparks) return; const hard = kind === 'metal' || kind === 'brick'; for (let i = 0; i < (kind === 'metal' ? 14 : hard ? 6 : kind === 'floor' ? 3 : 0); i++) sparks.add(at, spray(n, d, 2.6, 4), .16 + Math.random() * .34, HOTS[i % 3]);
    if (kind !== 'metal') for (let i = 0; i < (kind === 'cloth' ? 2 : 6); i++) chips.add(at, spray(n, d, 1.5, 1.8), .006 + Math.random() * .011, tone(kind)); if (kind === 'plaster' || kind === 'brick') view.puff(at, n.clone().multiplyScalar(.7), kind === 'brick' ? '#4a3a32' : '#5e5a52', .13, 1.5, .34);
  }
  const RED = new THREE.Color('#3a0705'); function struck(at, d) { if (on() && chips) for (let i = 0; i < 6; i++) chips.add(at, d.clone().multiplyScalar(i % 2 ? 1.6 : -.7).add(V(rnd(1.4), Math.random() * 1.2, rnd(1.4))), .004 + Math.random() * .006, RED); }
  function muzzle(at, d) { if (full() && sparks) for (let i = 0; i < 5; i++) sparks.add(at, d.clone().multiplyScalar(3 + Math.random() * 5).add(V(rnd(2.4), rnd(2.4), rnd(2.4))), .05 + Math.random() * .09, HOTS[i % 3], .012); }
  function tracer(at, d, far) { if (on() && sparks) sparks.add(at, d.clone().multiplyScalar(110), Math.min(.12, Math.max(.02, far / 110)), [7, 4.6, 2], .014, 0); }

  // ---- setting up, once the building exists
  function setup(view, mats, floors, guns) {
    scene = view.scene; look = view; sparks = new Streaks(160); chips = new Chips(72); scene.add(sparks.m, chips.m);
    const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d'), s = g.createLinearGradient(0, 0, 0, 128); for (const [a, b] of [[0, '#2a3138'], [.45, '#1a2026'], [.55, '#17130f'], [1, '#0a0806']]) s.addColorStop(a, b); g.fillStyle = s; g.fillRect(0, 0, 256, 128); for (const [x, y, w, h, q] of [[30, 34, 26, 34, '#b8d4ec'], [150, 38, 18, 30, '#8fb0cc'], [96, 14, 14, 9, '#ffc27a'], [214, 26, 22, 8, '#ffd9a8']]) { g.fillStyle = q; g.fillRect(x, y, w, h); }
    const t = new THREE.CanvasTexture(c); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace; const pm = new THREE.PMREMGenerator(view.r), env = pm.fromEquirectangular(t).texture; pm.dispose(); t.dispose(); // two windows and two lamps, for metal to reflect
    const seen = new Set([mats.metal, mats.ceramic]); for (const q of guns) q.traverse(o => { if (o.isMesh && o.material.isMeshStandardMaterial && (o.material.metalness > .3 || o.material.roughness < .78)) seen.add(o.material); }); shiny = [...seen]; for (const m of shiny) { m.envMap = env; m.needsUpdate = true; }
    floors.forEach(air);
    cone = new THREE.Mesh(new THREE.CylinderGeometry(1, .02, 1, 28, 1, true).translate(0, .5, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 } }, vertexShader: 'varying float h;varying vec3 n,w;void main(){h=position.y;n=normalMatrix*normal;vec4 q=modelViewMatrix*vec4(position,1.);w=-q.xyz;gl_Position=projectionMatrix*q;}', fragmentShader: 'uniform float k;varying float h;varying vec3 n,w;void main(){float e=abs(dot(normalize(n),normalize(w)));gl_FragColor=vec4(vec3(.8,.88,1.)*k*e*e*(1.-h)*(1.-h)/(1.+h*5.)*smoothstep(.1,.9,length(w)),1.);}' })); cone.frustumCulled = false; cone.visible = false; cone.renderOrder = 3; scene.add(cone);
    const flatG = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), dark = new THREE.MeshBasicMaterial({ map: view.softTex, color: '#000', transparent: true, opacity: .85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); blobs = Array.from({ length: 12 }, () => { const m = new THREE.Mesh(flatG, dark); m.visible = false; scene.add(m); return m; });
  }
  const air = f => { if (f.group && !f.flat.plan.open) shafts(f.flat, f.group, look.moon); };
  function floor(f) { open = !!f.flat.plan.open; U.rMap.value = f.shade ||= bake(f.flat.plan); U.rTop.value = open ? 0 : 1; chips?.clear(); }

  function frame(dt, G, people, sealed, lit) { // once a frame, after the lights have moved
    if (!scene) return; if (was !== on()) { was = on(); U.rOn.value = was ? 1 : 0; for (const m of shiny) m.envMapIntensity = was ? .42 : 0; eased = false; look.scale = Math.min(devicePixelRatio || 1, was ? 2 : 1.5); look.size(); Real.detail(); } if (was && !open) look.bounce.intensity *= 1.7; AIR.t.value = G.t; AIR.k.value = 1 + 3 * Air.bolt; U.rNear.value = full() ? 1 : 0; for (const b of beams) b.visible = full(); sparks.step(dt); chips.step(dt);
    cone.visible = false; if (full() && lit && !sealed && !open) { const { at, dir } = lit, h = ray(G.flat, at, dir, 5.5).find(q => q.s.kind !== 'glass'), l = h ? h.t : 5.5; cone.visible = true; cone.position.copy(at); cone.quaternion.setFromUnitVectors(UP, dir); const r = Math.tan(.27) * l; cone.scale.set(r, l, r); cone.material.uniforms.k.value = .26; }
    let i = 0; const put = (q, w) => { const b = blobs[i]; if (!b) return; i++; b.visible = true; b.position.set(q.x, ground(q.x, q.z, q.y, true) + .004, q.z); b.scale.setScalar(w); }; if (on() && !open) for (const m of people) { if (m.seen === false || inWell(m.p.pos)) continue; const J = m.p.J; if (m.p.limp) { put(J.neck, .8); put(J.pelvis, .8); } else { put(J.anL, .42); put(J.anR, .42); } } for (; i < blobs.length; i++) blobs[i].visible = false;
  }
  const UP = V(0, 1, 0);
  return { setup, air, detail, floor, frame, impact, struck, muzzle, tracer, shade, rim, on, full, ease: () => { if (!full()) return false; eased = true; return true; }, get outside() { return open; }, get eased() { return eased; } };
})();
