// Real bodies: modelled people with cloth, skin and fingers (js/men.js for the masked gunman, js/crew.js for the others, js/folk.js for those you rescue), bent by the same joints as everyone else in people.js.
// The game only ever moves the joints. This file turns them into the position of every bone, including the ones that keep a sleeve from wringing like a towel.
const Real = (() => {
  const X = v3(1, 0, 0), Y = v3(0, 1, 0), Z = v3(0, 0, 1), PEOPLE = {}; let ready = null;

  // ---- one modelled person: measurements, shape, and how the bones lie at rest
  function model(DEF) {
  const R = {}, HAND = {}; let geo = null, inv = null;
  for (const k in DEF.rest) R[k] = v3(...DEF.rest[k]);
  const mid = (a, b) => R[a].clone().add(R[b]).multiplyScalar(.5), hip = mid('R Thigh', 'L Thigh'), DIM = { torso: R['R UpperArm'].y + .06 - hip.y - .02, sh: R['R UpperArm'].x, back: .012, hip: R['R Thigh'].x, ankle: R['R Foot'].y, ua: R['R UpperArm'].distanceTo(R['R Forearm']), fa: R['R Forearm'].distanceTo(R['R Hand']), th: R['R Thigh'].distanceTo(R['R Calf']), sn: R['R Calf'].distanceTo(R['R Foot']), hand: R['R Hand'].distanceTo(R['R Finger2']), toe: R['R Toe0'].clone().sub(R['R Foot']), lean: 0 }; DIM.stand = R['R Thigh'].y + .01; DIM.lean = Math.atan2(R['R UpperArm'].z - DIM.back, DIM.torso);
  const rest = () => { const J = { pelvis: hip.clone().add(v3(0, .02, 0)), neck: v3(0, R['R UpperArm'].y + .06, R['R UpperArm'].z - DIM.back), face: v3(0, 0, -1) }; J.head = J.neck.clone().add(v3(0, .16, -.008)); for (const q of ['R', 'L']) { for (const [k, b] of [['sh', 'UpperArm'], ['el', 'Forearm'], ['wr', 'Hand'], ['hip', 'Thigh'], ['kn', 'Calf'], ['an', 'Foot'], ['to', 'Toe0']]) J[k + q] = R[q + ' ' + b].clone(); J['ha' + q] = R[q + ' Finger2'].clone(); } return J; };

  function unpack() {
    const { lo, hi, parts } = DEF; geo = {}; for (const k in parts) {
      const [n, t, s] = parts[k], raw = Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer; let at = 0; const take = (T, len) => { const a = new T(raw, at, len); at += a.byteLength; return a; };
      const p = take(Uint16Array, n * 3), u = take(Uint16Array, n * 2), i = take(Uint16Array, t * 3), m = take(Int8Array, n * 3), b = take(Uint8Array, n * 4), w = take(Uint8Array, n * 4), g = geo[k] = new THREE.BufferGeometry();
      g.setIndex(new THREE.BufferAttribute(i, 1)); g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(p, (v, j) => lo[j % 3] + (hi[j % 3] - lo[j % 3]) * v / 65535), 3)); g.setAttribute('normal', new THREE.BufferAttribute(m, 3, true)); g.setAttribute('uv', new THREE.BufferAttribute(u, 2, true)); g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(b, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(w, 4, true)); delete parts[k][2];
    }
    for (const [q, s] of [['R', -1], ['L', 1]]) { // how each hand lies at rest: thumb side, back of the hand, fingers; then where every finger bone points
      const o = R[q + ' Hand'], f = R[q + ' Finger2'].clone().sub(o).normalize(), T = R[q + ' Finger1'].clone().sub(R[q + ' Finger4']); T.addScaledVector(f, -T.dot(f)).normalize(); const y = T.clone().cross(f).multiplyScalar(s), m = new THREE.Matrix4().makeBasis(y.clone().cross(f).negate(), y, f.clone().negate()).setPosition(o), back = m.clone().invert(), H = HAND[q] = { s, inv: back, f: [] };
      for (let i = 0; i < 5; i++) { const J = [0, 1, 2].map(j => R[`${q} Finger${i}${j || ''}`].clone().applyMatrix4(back)); J.push(R[`${q} End${i}`].clone().applyMatrix4(back)); H.f.push(J); }
    }
    inv = frames(rest(), {}).map(m => m.invert());
  }

  unpack(); return { R, HAND, DIM, geo, inv, ix: Object.fromEntries(DEF.bones.map((k, i) => [k, i])), bones: DEF.bones, pics: DEF.pics, mats: null, paint: {}, lids: mid('REye', 'LEye') };
  }

  // ---- how he is painted: the picture, its bumps, and how shiny each part is
  function paint(mats, tint) {
    const make = ([c, n]) => { const m = new THREE.MeshStandardMaterial({ map: c, normalMap: Rich.on() ? n : null, roughness: .9, metalness: 0 }), t = new THREE.Color(tint); m.userData.bumps = n; m.normalScale.set(1.15, 1.15);
      m.onBeforeCompile = p => { p.uniforms.tint = { value: t }; p.fragmentShader = p.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 tint;')
        .replace('#include <map_fragment>', '#include <map_fragment>\n{float hi=max(diffuseColor.r,.004);float skin=smoothstep(.42,.6,(hi-diffuseColor.b)/hi);diffuseColor.rgb*=mix(tint,vec3(1.),skin);}')
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n#ifdef USE_NORMALMAP\nvec3 rel=texture2D(normalMap,vNormalMapUv).xyz;roughnessFactor=rel.z;\n#endif')
        .replace('#include <normal_fragment_maps>', '#ifdef USE_NORMALMAP\n{vec2 q=(rel.xy*2.-1.)*normalScale;normal=normalize(tbn*vec3(q,sqrt(max(.05,1.-dot(q,q)))));}\n#endif'); }; m.customProgramCacheKey = () => 'real'; return Rich.rim(m); };
    const out = {}; for (const k in mats) if (k === 'hair') { const h = out.hair = new THREE.MeshStandardMaterial({ map: mats.hair[0], roughness: .75, alphaTest: .42, side: THREE.DoubleSide }); out.hair = Rich.rim(h); } else out[k] = make(mats[k]); return out;
  }
  const picture = async (src, colour, half) => { const i = new Image(); i.src = src; await i.decode(); let s = i; if (half) { s = document.createElement('canvas'); s.width = i.width / 2; s.height = i.height / 2; s.getContext('2d').drawImage(i, 0, 0, s.width, s.height); } const t = new THREE.Texture(s); t.flipY = false; if (colour) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true; return t; };
  const load = () => ready ||= Promise.all([['man', MAN], ...CREW.map(f => [f.name, f]), ...FOLK.map((f, i) => ['folk' + i, f])].map(async ([k, def]) => { try { const half = !Rich.on(), P = model(def), m = {}; for (const q in P.pics) m[q] = await Promise.all(P.pics[q].map((s, i) => picture(s, !i, half))); P.mats = m; P.pics = null; PEOPLE[k] = P; } catch (e) { console.warn('A modelled person would not load; using the old one.', k, e); } }));
  function detail() { const on = Rich.on(); for (const P of Object.values(PEOPLE)) for (const k in P.paint) for (const m of Object.values(P.paint[k])) if (m.userData.bumps) { m.normalMap = on ? m.userData.bumps : null; m.needsUpdate = true; } } // lighter detail: no bumps

  // ---- the walk, as recorded
  const W = MAN.walk, curve = (i, u) => { const k = W.k[i], n = k.length, x = (u - Math.floor(u)) * n, a = Math.floor(x) % n; return k[a] + (k[(a + 1) % n] - k[a]) * (x - Math.floor(x)); };

  const q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), a = v3(), b = v3(), one = v3(1, 1, 1), M = new THREE.Matrix4();
  const about = (out, q, from, to) => out.compose(b.copy(from).applyQuaternion(q).negate().add(to), q, one); // turn by q, and carry the point `from` to `to`
  class Body {
    constructor(scene, o) {
      const P = this.P = PEOPLE[o.real], p = P.paint[o.topColor] ||= paint(P.mats, o.tint || '#fff'); this.bones = P.bones.map(() => { const b = new THREE.Bone(); b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false; return b; }); this.skel = new THREE.Skeleton(this.bones, this.bones.map(() => new THREE.Matrix4())); this.reach = new THREE.Sphere(v3(), 1.7); // everything he can touch: out of sight, he isn't drawn
      this.meshes = Object.keys(P.geo).filter(k => k !== 'helmet' || o.plate).map(k => [k, p[k] || p.kit]).map(([k, m]) => { const s = new THREE.SkinnedMesh(P.geo[k], m); s.bind(this.skel, new THREE.Matrix4()); s.boundingSphere = this.reach; s.castShadow = s.receiveShadow = true; scene.add(s); return s; });
      this.blink = 1 + Math.random() * 4; this.gaze = [0, 0, 0]; this.lid = 0; this.fear = 0; this.speech = 0; this.jaw = 0; this.brow = 0; this.t = 0;
    }
    remove() { for (const m of this.meshes) m.parent?.remove(m); this.skel.dispose(); }
    face(dt, limp, calm) { // blinking, a mouth that moves when they speak and hangs open when they are frightened, and eyes that never sit quite still
      this.t += dt; this.speech -= dt; const say = !limp && this.speech > 0 ? Math.max(0, Math.sin(this.t * 17) * .6 + Math.sin(this.t * 27.1) * .5 + .15) : 0, ease = Math.min(1, dt * 14); this.jaw += ((limp ? .3 : Math.max(say, this.fear * (.28 + Math.sin(this.t * 5) * .08))) - this.jaw) * ease; this.brow += ((limp ? 0 : this.fear) - this.brow) * ease * .5;
      if (limp) { this.lid += (.62 - this.lid) * Math.min(1, dt * 3); return; } this.blink -= dt; if (this.blink < -.16) this.blink = 1.4 + Math.random() * 4.5; this.lid = this.blink < 0 ? Math.sin(-this.blink / .16 * Math.PI) : 0;
      const g = this.gaze; if ((g[2] -= dt) < 0) { g[0] = (Math.random() - .5) * .5 * calm; g[1] = (Math.random() - .5) * .2 * calm; g[2] = .3 + Math.random() * 1.8; }
    }
    set(J, hinge, grip, armed) {
      this.reach.center.copy(J.pelvis);
      const { R, HAND, ix, inv, lids } = this.P, F = frames(J, hinge), B = this.bones, at = k => B[ix[k]].matrixWorld, turn = (k, q) => q.setFromRotationMatrix(at(k)); for (let i = 0; i < 15; i++) B[i].matrixWorld.multiplyMatrices(F[i], inv[i]);
      const blend = (k, A, C, p) => { turn(A, q0); turn(C, q1); q0.slerp(q1, .5); a.copy(p).applyMatrix4(at(A)).add(b.copy(p).applyMatrix4(at(C))).multiplyScalar(.5); about(at(k), q0, p, a); }; blend('spine', 'hips', 'chest', R.Spine1); blend('neck', 'chest', 'head', R.Neck);
      ['R', 'L'].forEach((q, i) => {
        const swing = (k, base, from, to, pin, put) => { q0.copy(base); a.copy(R[to]).sub(R[from]).normalize().applyQuaternion(q0); b.copy(put[1]).sub(put[0]).normalize(); q0.premultiply(q1.setFromUnitVectors(a, b)); about(at(k), q0, R[pin], put[2]); }; // point it the right way without rolling it
        swing('us' + q, turn('chest', q2), q + ' UpperArm', q + ' Forearm', q + ' UpperArm', [J['sh' + q], J['el' + q], J['sh' + q]]);
        const H = HAND[q], s = H.s, f = J['ha' + q].clone().sub(J['wr' + q]).normalize(), n = (J['palm' + q] || Z).clone(), y = n.addScaledVector(f, -n.dot(f)); if (y.lengthSq() < 1e-6) y.set(f.y, f.z, f.x); y.normalize().negate(); const z = f.negate(), x = y.clone().cross(z), W = M.makeBasis(x, y, z).setPosition(J['wr' + q]).clone(); at('hd' + q).multiplyMatrices(W, H.inv);
        swing('tw' + q, turn('hd' + q, q2), q + ' Forearm', q + ' Hand', q + ' Hand', [J['el' + q], J['wr' + q], J['wr' + q]]);
        const c = grip[i]; for (let d = 0; d < 5; d++) { // fingers: bend each one to where the grip wants it, whatever way it lay at rest
          const L = H.f[d], g = v3().copy(L[0]), Q = new THREE.Quaternion(), D = new THREE.Quaternion(); for (let j = 0; j < 3; j++) {
            let to; if (d) { q1.setFromEuler(new THREE.Euler((-c[j] - c[3 + j] * (d - 1)) * (armed && !i && d === 1 ? .55 : 1), j ? 0 : (2.5 - d) * -.07 * c[6] * s, 0)); D.multiply(q1); to = v3(0, 0, -1).applyQuaternion(D); } else { q1.setFromEuler(new THREE.Euler(c[7 + j * 3], c[8 + j * 3], c[9 + j * 3])); D.multiply(q1); to = v3(...THUMB[j + 1]).sub(v3(...THUMB[j])).normalize().applyQuaternion(D); to.x *= s; }
            a.copy(L[j + 1]).sub(L[j]).applyQuaternion(Q); const far = a.length(); a.divideScalar(far); Q.premultiply(q1.setFromUnitVectors(a, to)); const m = at(q + d + j); about(m, Q, L[j], g); m.premultiply(W).multiply(H.inv); g.addScaledVector(to, far);
          }
        }
      });
      const h = at('head'), e = (k, p, rx, ry) => { about(at(k), q0.setFromEuler(new THREE.Euler(rx, ry, 0)), p, p); at(k).premultiply(h); }; e('eyR', R.REye, this.gaze[1], this.gaze[0]); e('eyL', R.LEye, this.gaze[1], this.gaze[0]); e('lid', lids, -this.lid * .75 + this.gaze[1] * .5 + this.brow * .12, 0);
      if ('jaw' in ix) { e('jaw', R.MJaw, -this.jaw * .24, 0); at('brow').makeTranslation(0, this.brow * .005, 0).premultiply(h); }
    }
  }
  return { load, Body, dim: k => PEOPLE[k].DIM, curve, stride: W.len, detail, has: k => !!PEOPLE[k] };
})();
