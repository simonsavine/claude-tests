// Everything about how the game looks: lights, the camera lens, bullet marks, dust and smoke.
class View {
  constructor(canvas) {
    const R = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.autoClear = false; R.info.autoReset = false;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(68, 1, .02, 90); this.cam.rotation.order = 'YXZ'; this.scene.add(this.cam); this.scale = Math.min(devicePixelRatio || 1, 1.5); this.lens();
    addEventListener('resize', () => this.size()); this.size();
  }
  size() {
    const w = innerWidth, h = innerHeight, k = this.scale; this.r.setPixelRatio(1); this.r.setSize(Math.max(2, w * k | 0), Math.max(2, h * k | 0), false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); const W = this.r.domElement.width, H = this.r.domElement.height;
    for (const t of [this.rt, this.b1, this.b2]) t?.dispose(); const o = { type: THREE.HalfFloatType }; this.rt = new THREE.WebGLRenderTarget(W, H, { ...o, samples: 4 }); this.b1 = new THREE.WebGLRenderTarget(W >> 2, H >> 2, o); this.b2 = new THREE.WebGLRenderTarget(W >> 2, H >> 2, o);
  }
  lens() { // bloom, film tone, grain, vignette, and what being hurt does to your sight
    const vs = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', mk = (fs, un) => new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: 'varying vec2 u;' + fs, uniforms: un, depthTest: false, depthWrite: false });
    this.bright = mk('uniform sampler2D t;uniform vec2 p;void main(){vec3 s=vec3(0);for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1.:1.,i==0||i==2?-1.:1.);vec3 q=texture2D(t,u+o*p).rgb;if(q.r+q.g+q.b>=0.)s+=min(q,vec3(12.));}s*=.25;float l=max(s.r,max(s.g,s.b));gl_FragColor=vec4(s*smoothstep(.7,2.2,l),1.);}', { t: { value: null }, p: { value: new THREE.Vector2() } });
    this.blur = mk('uniform sampler2D t;uniform vec2 p;void main(){vec3 s=texture2D(t,u).rgb*.227;s+=(texture2D(t,u+p*1.385).rgb+texture2D(t,u-p*1.385).rgb)*.316;s+=(texture2D(t,u+p*3.231).rgb+texture2D(t,u-p*3.231).rgb)*.07;gl_FragColor=vec4(s,1.);}', { t: { value: null }, p: { value: new THREE.Vector2() } });
    this.film = mk(`uniform sampler2D t,b;uniform float time,hurt,low,fade,aim;uniform float asp;
      vec3 tx(vec2 p){vec3 q=texture2D(t,p).rgb;return q.r+q.g+q.b>=0.?min(q,vec3(40.)):vec3(0.);}float h(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}
      vec3 aces(vec3 x){x*=.72;return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
      void main(){vec2 c=u-.5;float r=dot(c*vec2(asp*.75,1.),c*vec2(asp*.75,1.));vec2 ca=c*r*.006;
        vec3 s=vec3(tx(u-ca).r,tx(u).g,tx(u+ca).b)+texture2D(b,u).rgb*.55;
        s*=1.-smoothstep(.12,.62+aim*-.12,r)*.6;float l=dot(s,vec3(.3,.59,.11));s=mix(s,vec3(l)*vec3(1.02,1.,.97),.12+low*.6);
        s=aces(s);s=pow(s,vec3(1./2.2));s=mix(s,s*s*(3.-2.*s),.1);
        s=mix(s,vec3(.36,.02,.01),clamp(hurt*smoothstep(.02,.42,r)+low*.75*smoothstep(.1,.45,r),0.,.9));
        s+=(h(u*vec2(913.,517.)+fract(time)*7.)-.5)*.035;gl_FragColor=vec4(s*fade,1.);}`, { t: { value: null }, b: { value: null }, time: { value: 0 }, hurt: { value: 0 }, low: { value: 0 }, fade: { value: 1 }, aim: { value: 0 }, asp: { value: 1 } });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.film); this.quad.frustumCulled = false; this.qs = new THREE.Scene(); this.qs.add(this.quad); this.qc = new THREE.Camera();
  }
  pass(m, to) { this.quad.material = m; this.r.setRenderTarget(to); this.r.render(this.qs, this.qc); }
  light() {
    const S = this.scene, add = l => { S.add(l); if (l.target) S.add(l.target); return l; }; S.background = new THREE.Color('#05080a');
    this.sky = add(new THREE.HemisphereLight('#7f9db4', '#4a4038', .85)); const m = this.moon = add(new THREE.DirectionalLight('#a9c6de', 5.5)); m.position.set(20, 13, -9); m.target.position.set(6, 0, 4); m.castShadow = true; m.shadow.mapSize.set(2048, 2048); Object.assign(m.shadow.camera, { left: -9, right: 9, top: 8, bottom: -8, near: 2, far: 40 }); m.shadow.bias = -.0004; m.shadow.normalBias = .02; m.shadow.radius = 2.5; m.shadow.autoUpdate = false; m.shadow.needsUpdate = true;
    const b = this.bulk = add(new THREE.PointLight('#ffa866', 7, 14)); b.position.set(-1.5, 2.15, 5.6); b.castShadow = true; b.shadow.mapSize.set(512, 512); b.shadow.bias = -.004; b.shadow.normalBias = .03; b.shadow.autoUpdate = false; b.shadow.needsUpdate = true;
    const lampMat = this.bulkMat = new THREE.MeshBasicMaterial({ color: '#ffb070' }), dome = new THREE.Mesh(new THREE.SphereGeometry(.085, 20, 12), lampMat); dome.scale.set(.6, .75, 1.3); dome.position.set(-1.84, 2.2, 5.6); S.add(dome); const ex = this.exit = label('EXIT', '#e8fff0', 256, 96, 74, '#0d7a4a'); ex.material = new THREE.MeshBasicMaterial({ map: ex.material.map }); ex.material.color.setScalar(1.5); ex.scale.set(.42, .16, 1); ex.position.set(-1, 2.38, .3); S.add(ex); const eb = new THREE.Mesh(new THREE.BoxGeometry(.45, .19, .05), new THREE.MeshStandardMaterial({ color: '#222' })); eb.position.set(-1, 2.38, .27); S.add(eb); this.green = add(new THREE.PointLight('#2fd98a', .9, 4.5)); this.green.position.set(-1, 2.25, .75);
    const T = this.torch = add(new THREE.SpotLight('#ffeed2', 60, 26, .47, .6, 2)); T.castShadow = true; T.shadow.mapSize.set(1024, 1024); T.shadow.camera.near = .08; T.shadow.bias = -.0006; T.shadow.normalBias = .015; T.shadow.radius = 2; T.map = this.cookie();
    const E = this.foeTorch = add(new THREE.SpotLight('#e4ecff', 42, 18, .34, .7, 2)); E.castShadow = true; E.shadow.mapSize.set(512, 512); E.shadow.camera.near = .12; E.shadow.bias = -.001; E.shadow.normalBias = .02;
    this.bounce = add(new THREE.PointLight('#ffdcb4', 0, 7)); this.flash = add(new THREE.PointLight('#ffb468', 0, 10)); this.phone = add(new THREE.PointLight('#a8c8ff', 0, 2.2));
    for (const l of [this.sky, this.moon, this.bulk, this.bounce, this.flash, this.green]) l.layers.enable(1); this.dust(); this.marks = []; this.puffs = []; this.shells = [];
    const soft = document.createElement('canvas'); soft.width = soft.height = 64; const x = soft.getContext('2d'); for (let i = 0; i < 14; i++) { const a = Math.random() * 6.3, d = Math.random() * 13, g = x.createRadialGradient(32 + Math.cos(a) * d, 32 + Math.sin(a) * d, 0, 32 + Math.cos(a) * d, 32 + Math.sin(a) * d, 17); g.addColorStop(0, '#ffffff30'); g.addColorStop(1, '#ffffff00'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); } this.softTex = new THREE.CanvasTexture(soft);
    const hole = (f) => { const c = document.createElement('canvas'); c.width = c.height = 64; f(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
    const chip = (rim, r) => hole(g => { g.translate(32, 32); g.fillStyle = rim; g.beginPath(); for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283, d = r * (.7 + Math.random() * .6); g.lineTo(Math.cos(a) * d, Math.sin(a) * d); } g.fill(); g.fillStyle = '#0b0908'; g.beginPath(); g.arc(0, 0, 7.5, 0, 7); g.fill(); });
    const mat = (t, o = {}) => new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, roughness: .95, ...o });
    this.markMat = { plaster: mat(chip('#cfc8b8', 24)), brick: mat(chip('#a89a88', 26)), wood: mat(chip('#c09468', 14)), cloth: mat(chip('#2a2622', 9)), metal: mat(chip('#9a9c9c', 13)), floor: mat(chip('#8a6a4c', 14)), glass: mat(hole(g => { g.translate(32, 32); g.strokeStyle = '#e8f4f8'; for (let i = 0; i < 15; i++) { const a = Math.random() * 6.3, l = 12 + Math.random() * 19; g.globalAlpha = .7; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * l, Math.sin(a) * l + (Math.random() - .5) * 5); g.stroke(); } g.globalAlpha = 1; g.fillStyle = '#05070a'; g.beginPath(); g.arc(0, 0, 4, 0, 7); g.fill(); }), { roughness: .3 }),
      blood: mat(hole(g => { g.translate(32, 32); g.fillStyle = '#4a0906'; for (let i = 0; i < 46; i++) { const a = Math.random() * 6.3, d = Math.random() ** 1.7 * 29; g.globalAlpha = .8; g.beginPath(); g.arc(Math.cos(a) * d, Math.sin(a) * d, (1 - d / 33) * 7 * Math.random() + .8, 0, 7); g.fill(); } }), { roughness: .35 }) };
    const cg = new THREE.CylinderGeometry(.0048, .0048, .019, 10); this.shellGeo = cg; this.shellMat = new THREE.MeshStandardMaterial({ color: '#c89a4a', metalness: .8, roughness: .3 });
  }
  cookie() { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256); const q = g.createRadialGradient(128, 128, 0, 128, 128, 126); for (const [a, b] of [[0, '#fff'], [.3, '#f6f2ea'], [.46, '#b4b0a8'], [.7, '#8a8780'], [.86, '#6c6a66'], [.93, '#74726c'], [1, '#000']]) q.addColorStop(a, b); g.fillStyle = q; g.fillRect(0, 0, 256, 256); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
  dust() {
    const n = 420, p = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) p[i] = Math.random(); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    this.motes = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, eye: { value: new THREE.Vector3() }, o: { value: new THREE.Vector3() }, d: { value: new THREE.Vector3() }, on: { value: 1 }, px: { value: 900 }, far: { value: 5 } },
      vertexShader: 'uniform float t,on,px,far;uniform vec3 eye,o,d;varying float a;void main(){vec3 s=vec3(5.,2.6,5.);vec3 w=position*s+vec3(sin(t*.21+position.y*40.),sin(t*.17+position.x*30.),cos(t*.19+position.z*35.))*.12+vec3(t*.02,-t*.012,0.);w=mod(w-eye+s*.5,s)-s*.5+eye;vec3 q=w-o;float l=length(q);a=on*smoothstep(.93,.985,dot(q/l,d))*smoothstep(.25,.7,l)*smoothstep(min(far,2.6),min(far,2.6)*.6,l)*.5/(1.+l*l*.5);vec4 v=viewMatrix*vec4(w,1.);gl_Position=projectionMatrix*v;gl_PointSize=min(px*.0035/-v.z,px*.006);}',
      fragmentShader: 'varying float a;void main(){float r=length(gl_PointCoord-.5);gl_FragColor=vec4(vec3(1.,.93,.8)*a*smoothstep(.5,.1,r),1.);}' })); this.motes.frustumCulled = false; this.scene.add(this.motes);
  }
  mark(kind, at, n, size, parent) { const m = new THREE.Mesh(this.mg ||= new THREE.PlaneGeometry(1, 1), this.markMat[kind] || this.markMat.plaster); m.scale.setScalar(size); m.position.copy(at).addScaledVector(n, .002); m.lookAt(at.clone().add(n)); m.rotateZ(Math.random() * 6.3); m.receiveShadow = true; this.scene.add(m); parent?.attach(m); this.marks.push(m); if (this.marks.length > 90) this.marks.shift().removeFromParent(); }
  puff(at, vel, color, size, life, a = .5) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.softTex, color, transparent: true, depthWrite: false, opacity: a, rotation: Math.random() * 6.3 })); s.position.copy(at); s.scale.setScalar(size); this.scene.add(s); this.puffs.push({ s, v: vel, life, t: 0, a, size }); }
  shell(at, vel) { const m = new THREE.Mesh(this.shellGeo, this.shellMat); m.position.copy(at); this.scene.add(m); this.shells.push({ m, v: vel, t: 0, spin: new THREE.Vector3(Math.random() * 30, Math.random() * 30, Math.random() * 30) }); if (this.shells.length > 40) this.shells.shift().m.removeFromParent(); }
  step(dt, land) {
    for (const p of this.puffs) { p.t += dt; const k = p.t / p.life; p.s.position.addScaledVector(p.v, dt); p.v.multiplyScalar(1 - 3 * dt); p.s.scale.setScalar(p.size * (1 + k * 2.4)); p.s.material.opacity = p.a * (1 - k) ** 1.5; if (k >= 1) { p.s.removeFromParent(); p.s.material.dispose(); } } this.puffs = this.puffs.filter(p => p.t < p.life);
    for (const s of this.shells) { if (s.done) continue; s.t += dt; s.v.y -= 9.8 * dt; s.m.position.addScaledVector(s.v, dt); s.m.rotation.x += s.spin.x * dt; s.m.rotation.y += s.spin.y * dt; if (s.m.position.y < .006) { s.m.position.y = .006; if (!s.rang) { s.rang = true; land(s.m.position); } s.v.set(s.v.x * .5, -s.v.y * .32, s.v.z * .5); s.spin.multiplyScalar(.5); if (Math.abs(s.v.y) < .25) { s.done = true; s.m.rotation.set(Math.PI / 2, 0, s.m.rotation.z); } } }
  }
  draw(gunOn) {
    const R = this.r, f = this.film.uniforms; R.info.reset(); R.setRenderTarget(this.rt); R.clear(); this.cam.layers.set(0); R.shadowMap.autoUpdate = true; R.render(this.scene, this.cam);
    if (gunOn) { R.clearDepth(); this.cam.layers.set(1); R.shadowMap.autoUpdate = false; const bg = this.scene.background; this.scene.background = null; R.render(this.scene, this.cam); this.scene.background = bg; this.cam.layers.set(0); }
    this.bright.uniforms.t.value = this.rt.texture; this.bright.uniforms.p.value.set(1 / this.rt.width, 1 / this.rt.height); this.pass(this.bright, this.b1);
    for (const s of [1, 2.2]) { this.blur.uniforms.t.value = this.b1.texture; this.blur.uniforms.p.value.set(s / this.b1.width, 0); this.pass(this.blur, this.b2); this.blur.uniforms.t.value = this.b2.texture; this.blur.uniforms.p.value.set(0, s / this.b1.height); this.pass(this.blur, this.b1); }
    f.t.value = this.rt.texture; f.b.value = this.b1.texture; f.asp.value = this.cam.aspect; this.pass(this.film, null);
  }
}
