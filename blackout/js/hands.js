// Your own two hands: a sculpted hand (js/hand-shape.js) on a set of bones, its skin and nails, and jacket sleeves. The poses live in gun.js.
// The left hand at rest lies palm down: fingers straight along -z, thumb toward +x, wrist at the origin. The right hand is the same hand in a mirror.
const HAND_THUMB = [[.0255, -.015, -.032], [.043, -.012, -.05], [.055, -.014, -.078], [.061, -.015, -.103]], HAND_NAIL = [.62, .78, 0], HAND_SKIN = '#c98d69', HAND_JACKET = '#59604f'; // the thumb with every joint at zero, and which way its nail faces then

// The skin is drawn from where each point sits along its finger (1 and 2 are the joints, 3 is near the tip), so creases and nails stay put however the hand bends.
const SKIN_PARS = `varying vec4 vFin; varying vec3 vRest;
float h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float ln(float s,float at,float w){float d=(s-at)/w;return exp(-d*d);}
float nail(vec4 f){vec2 q=vec2(f.x/.0068,(f.z-2.72)/.26);q.y*=1.-.12*q.x*q.x*sign(q.y);float r=pow(pow(abs(q.x),3.2)+pow(abs(q.y),3.2),1./3.2);return step(.0008,f.y)*f.w*smoothstep(1.03,.95,r);}
float creases(vec4 f,float wob){float s=f.z+wob,b=smoothstep(-.001,.004,f.y),bow=f.x*f.x*2200.,a=0.;
  a+=b*(ln(s,.90-bow,.020)*.7+ln(s,.97-bow*.4,.022)+ln(s,1.045+bow*.4,.022)*.9+ln(s,1.12+bow,.020)*.6);
  a+=b*(ln(s,1.94-bow*.3,.028)*.7+ln(s,2.03+bow*.3,.028)*.7);
  a+=(1.-b)*(ln(s,1.,.03)+ln(s,1.07,.022)*.6+ln(s,2.,.035)+ln(s,.35,.03)*.7); return a*f.w;}
`;
function skinMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, metalness: 0 });
  m.onBeforeCompile = p => {
    p.vertexShader = p.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 fin; varying vec4 vFin; varying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFin=fin; vRest=position;');
    p.fragmentShader = p.fragmentShader.replace('#include <common>', '#include <common>\n' + SKIN_PARS)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float nl=nail(vFin), wob=(n3(vRest*420.)-.5)*.035, cr=creases(vFin,wob)*(1.-nl), blot=n3(vRest*95.), fine=n3(vRest*900.), por=n3(vRest*2300.), px=length(fwidth(vRest)), see=1.-smoothstep(.0003,.0011,px); // pores and fine lines fade out before they turn to grain

        diffuseColor.rgb*=mix(vec3(.90,.84,.82),vec3(1.07,1.05,1.03),blot)*(.94+.12*fine); diffuseColor.rgb*=1.-vec3(.10,.15,.16)*min(cr,1.);
        float t=(vFin.z-2.72); vec3 plate=mix(vec3(.60,.31,.225),vec3(.64,.39,.30),smoothstep(-.12,-.20,t+vFin.x*vFin.x*3500.)); plate=mix(plate,vec3(.66,.50,.39),smoothstep(.215,.235,t+vFin.x*vFin.x*1200.)); diffuseColor.rgb=mix(diffuseColor.rgb,plate,nl);
        float skinH=-cr*.00020*see+(fine-.5)*.00005*see+(n3(vRest*260.)-.5)*.00005; skinH=mix(skinH,.00010,nl);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(.60+(por-.5)*.12*see+cr*.12,.34,nl);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),r1=cross(sy,normal),r2=cross(normal,sx); float dt=dot(sx,r1); vec2 dh=vec2(dFdx(skinH),dFdy(skinH))*smoothstep(.05,.4,abs(dot(normal,normalize(vViewPosition)))); vec3 gr=sign(dt)*(dh.x*r1+dh.y*r2); normal=normalize(abs(dt)*normal-gr); }`)
      // blood under the skin: the edge of the light goes warm instead of grey
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n{ float lit=dot(reflectedLight.directDiffuse,vec3(.33)); reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(.10,.018,.008)*(1.-nl)*lit/(lit+.12); vec3 warm=mix(vec3(1.),vec3(1.13,.99,.89),1.-nl); reflectedLight.directDiffuse*=warm; reflectedLight.indirectDiffuse*=warm*1.25; }');
  };
  m.customProgramCacheKey = () => 'skin'; return m;
}

function sleeveMaterial() { // a plain jacket in a fine twill, which is only visible close up
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#dcdcdc'; x.fillRect(0, 0, 64, 64); x.lineWidth = 4; for (let i = -8; i < 16; i++) { x.strokeStyle = i % 2 ? '#c2c2c2' : '#f6f6f6'; x.beginPath(); x.moveTo(i * 8, 0); x.lineTo(i * 8 + 64, 64); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(200, 200); t.anisotropy = 4; return new THREE.MeshStandardMaterial({ map: t, vertexColors: true, roughness: .92, side: THREE.DoubleSide });
}

let handShape = null; // both hands share one
function shapeHand() {
  const { names, joints, ...raw } = HAND_SHAPE, bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)), at = { palm: [0, 0, 0], arm: [0, 0, 0] }, up = { arm: 'palm' }, len = {}, inv = {}, bind = {};
  // Where each bone lies in the sculpted hand, and where it lies with every joint at zero. The difference carries the skin from one to the other.
  const frame = (p, dir, back) => { const z = dir.clone().normalize().negate(), y = back.clone().addScaledVector(z, -back.dot(z)).normalize(); return new THREE.Matrix4().makeBasis(y.clone().cross(z), y, z).setPosition(p); };
  for (let f = 0; f < 5; f++) for (let j = 0, z = 0; j < 3; j++) {
    const n = f < 4 ? 'f' + f + j : 't' + j, [p, back] = joints[f * 4 + j].map(v => v3(...v)), next = v3(...joints[f * 4 + j + 1][0]), dir = next.sub(p), l = len[n] = dir.length() * (j === 2 ? 1.75 : 1), made = frame(p, dir, back).invert(); up[n] = j ? n.slice(0, -1) + (j - 1) : 'palm';
    if (f < 4) { const k = joints[f * 4][0]; at[n] = [k[0], k[1], k[2] - z]; z += l; bind[n] = made; } else { const d = v3(...HAND_THUMB[j + 1]).sub(v3(...HAND_THUMB[j])).normalize(), o = j ? at['t' + (j - 1)] : null, e = j ? v3(...HAND_THUMB[j]).sub(v3(...HAND_THUMB[j - 1])).normalize().multiplyScalar(len['t' + (j - 1)]) : null; at[n] = j ? [o[0] + e.x, o[1] + e.y, o[2] + e.z] : HAND_THUMB[0]; bind[n] = frame(v3(), d, v3(...HAND_NAIL)).multiply(made); }
    inv[n] = made;
  }
  bind.palm = new THREE.Matrix4(); bind.arm = new THREE.Matrix4(); inv.palm = inv.arm = bind.palm;
  const bones = () => { const B = {}; for (const n of names) { const b = B[n] = new THREE.Bone(); b.position.set(...at[n]); if (up[n]) { b.position.sub(v3(...at[up[n]])); B[up[n]].add(b); } } return B; };
  // Smooth it: every triangle becomes four, and the points settle where a rounded surface would have them (Loop's method).
  let T = [...new Uint16Array(bytes(raw.t).buffer)], V = []; { const p = new Int16Array(bytes(raw.p).buffer), b = bytes(raw.b), w = bytes(raw.w); for (let i = 0; i < p.length / 3; i++) { const o = new Float32Array(3 + names.length); for (let k = 0; k < 3; k++) o[k] = p[i * 3 + k] / 1e5; for (let k = 0; k < 4; k++) o[3 + b[i * 4 + k]] += w[i * 4 + k] / 255; V.push(o); } }
  { const N = V.length, E = new Map(), near = V.map(() => new Set()), rim = V.map(() => []), out = [], id = (a, b) => a < b ? a * N + b : b * N + a, mix = L => { const o = new Float32Array(V[0].length); for (const [i, k] of L) for (let q = 0; q < o.length; q++) o[q] += V[i][q] * k; return o; };
    for (let i = 0; i < T.length; i += 3) for (let k = 0; k < 3; k++) { const a = T[i + k], b = T[i + (k + 1) % 3], c = T[i + (k + 2) % 3], e = id(a, b); near[a].add(b); near[b].add(a); if (E.has(e)) E.get(e).push(c); else E.set(e, [a, b, c]); }
    for (const e of E.values()) if (e.length < 4) { rim[e[0]].push(e[1]); rim[e[1]].push(e[0]); }
    V.forEach((_, i) => { if (rim[i].length) return out.push(mix([[i, .75], ...rim[i].map(j => [j, .125])])); const n = near[i].size, k = (.625 - (.375 + .25 * Math.cos(6.28318 / n)) ** 2) / n; out.push(mix([[i, 1 - n * k], ...[...near[i]].map(j => [j, k])])); });
    for (const [k, e] of E) { E.set(k, out.length); out.push(e.length < 4 ? mix([[e[0], .5], [e[1], .5]]) : mix([[e[0], .375], [e[1], .375], [e[2], .125], [e[3], .125]])); }
    const t = []; for (let i = 0; i < T.length; i += 3) { const [a, b, c] = [T[i], T[i + 1], T[i + 2]], x = E.get(id(a, b)), y = E.get(id(b, c)), z = E.get(id(c, a)); t.push(a, x, z, x, b, y, z, y, c, x, y, z); } T = t; V = out; }
  const n = V.length, geo = new THREE.BufferGeometry(), pos = new Float32Array(n * 3), fin = new Float32Array(n * 4), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), col = new Float32Array(n * 3), thumb = new Uint8Array(n), q = v3(), g = geo.attributes;
  V.forEach((v, i) => { pos.set(v.subarray(0, 3), i * 3); const top = names.map((_, k) => [k, v[3 + k]]).sort((a, b) => b[1] - a[1]).slice(0, 4), s = top.reduce((a, b) => a + b[1], 0);
    let X = 0, Y = 0, S = 0, F = 0; const side = Math.min(...[0, 4, 8, 12].map(k => Math.abs(v[0] - joints[k][0][0])));
    top.forEach(([k, w], j) => { w /= s; si[i * 4 + j] = k; sw[i * 4 + j] = w; if (!w) return; const m = names[k]; q.set(v[0], v[1], v[2]); if (m[0] === 'f' || m[0] === 't') { q.applyMatrix4(inv[m]); X += w * q.x; Y += w * q.y; S += w * (+m[m.length - 1] - q.z / len[m]); F += w * (m === 't0' ? 0 : 1); } else { X += w * side; Y += w * v[1]; S -= w * .3; } }); fin.set([X, Y, S, F], i * 4); thumb[i] = names[top[0][0]][0] === 't' ? 1 : 0; }); // how far along its finger each point is, blended the same way as the skin
  geo.setIndex(T); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.computeVertexNormals();
  // A grown man's hand: fuller fingers than the sculpture, thickest at the joints, and knuckles, cords and veins on the back.
  const bump = (d, w) => Math.exp(-((d / w) ** 2)), nor = g.normal, clampT = v => Math.max(0, Math.min(1, v)), base = srgb(HAND_SKIN), c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], s = fin[i * 4 + 2], F = fin[i * 4 + 3], ny = nor.getY(i), back = F > .5 ? clampT(.5 + fin[i * 4 + 1] * 120) : clampT(ny * 1.3), palm = clampT(-(F > .5 ? fin[i * 4 + 1] * 160 : ny));
    let o = F * ((thumb[i] ? .0025 : .0021) + .0009 * (bump(s - 1, .16) + bump(s - 2, .2)) + .0006 * palm * bump(s % 1 - .5, .25) - .0014 * bump(s - 3.05, .3)), red = F * back * (bump(s - 1, .2) + .7 * bump(s - 2, .24)) + F * .45 * bump(s - 3, .5), vein = 0;
    if (F < .5) { for (const k of [0, 4, 8, 12]) { const j = joints[k][0], u = clampT((z - j[2]) / -j[2]), mid = j[0] * (1 - u * .55); o += back * ((1 - F) * .0010 * bump(x - mid, .0032) * bump(u - .28, .34) + .0016 * bump(x - j[0], .0075) * bump(z - j[2] - .002, .010)); red += .8 * back * bump(x - j[0], .009) * bump(z - j[2], .011); } vein = back * bump(noise(x * 60 + 40, z * 26 + 60, 9999) - .5, .05) * clampT((-z - .008) * 60) * clampT((z + .088) * 60); o += .0006 * vein; }
    pos[i * 3] += nor.getX(i) * o; pos[i * 3 + 1] += ny * o; pos[i * 3 + 2] += nor.getZ(i) * o; red = Math.min(1, red); c.copy(base); c.r *= 1 + .06 * red + .08 * palm; c.g *= (1 - .19 * red) * (1 + .02 * palm) * (1 - .05 * vein); c.b *= (1 - .24 * red) * (1 - .02 * vein); if (vein) c.r *= 1 - .10 * vein; col.set([c.r, c.g, c.b], i * 3);
  }
  geo.computeVertexNormals(); for (const [k, a, s] of [['fin', fin, 4], ['color', col, 3], ['skinIndex', si, 4], ['skinWeight', sw, 4]]) geo.setAttribute(k, new THREE.BufferAttribute(a, s));
  // the sleeve: a jacket with a stitched cuff, open at the wrist, creased where the arm bends it
  const line = [[.026, .078], [.0300, .058], [.0315, .0525], [.0338, .0522], [.0344, .055], [.0338, .066], [.0338, .078], [.0328, .0795], [.0338, .082], [.0365, .10], [.0378, .125], [.0390, .16], [.0405, .21], [.043, .28], [.047, .40]], ring = 40, lines = new THREE.CatmullRomCurve3(line.map(([r, z]) => v3(r, z, 0)), false, 'catmullrom', .35).getPoints(76), sp = [], sc = [], st = [], su = [], jc = srgb(HAND_JACKET);
  lines.forEach((l, i) => { for (let k = 0; k <= ring; k++) { const a = k / ring * 6.28318, w = clampT((l.y - .086) / .03), f = w * (.0045 * (noise(Math.cos(a) * 1.4 + 20 + l.y * 9, l.y * 62 + Math.sin(a) * 1.5 + 20, 9999) - .5) + .0022 * (noise(Math.cos(a) * 3 + 50, l.y * 150 + Math.sin(a) * 3 + 60, 9999) - .5)) * 2, r = l.x + f, seam = Math.min(1, Math.abs(l.y - .0735) / .0012), u = (i < 12 ? .45 : 1) * (.72 + .28 * seam) * (1 + f * 45); sp.push(Math.cos(a) * r * 1.04, Math.sin(a) * r * .96 - .004, l.y - .036); sc.push(jc.r * u, jc.g * u, jc.b * u); su.push(a * .04, l.y); if (i && k) { const q = i * (ring + 1) + k; st.push(q, q - 1, q - ring - 2, q, q - ring - 2, q - ring - 1); } } });
  const sleeve = new THREE.BufferGeometry(); sleeve.setIndex(st); for (const [k, a, z] of [['position', sp, 3], ['color', sc, 3], ['uv', su, 2]]) sleeve.setAttribute(k, new THREE.Float32BufferAttribute(a, z)); sleeve.computeVertexNormals(); { const N = sleeve.attributes.normal; for (let i = 0; i < lines.length; i++) { const a = i * (ring + 1), b = a + ring, m = v3().fromBufferAttribute(N, a).add(v3().fromBufferAttribute(N, b)).normalize(); N.setXYZ(a, m.x, m.y, m.z); N.setXYZ(b, m.x, m.y, m.z); } }
  return { names, bones, bind: names.map(k => bind[k]), geo, sleeve };
}
class Hand {
  constructor(skin, cloth, mirrored) {
    const H = handShape ||= shapeHand(), B = this.b = H.bones(), m = this.mesh = new THREE.SkinnedMesh(H.geo, skin); m.add(B.palm); m.updateMatrixWorld(true); m.bind(new THREE.Skeleton(H.names.map(n => B[n]), H.bind), new THREE.Matrix4()); m.frustumCulled = false; B.arm.add(this.sleeve = new THREE.Mesh(H.sleeve, cloth)); this.sleeve.frustumCulled = false;
    this.root = m; if (mirrored) { m.scale.x = -1; this.root = new THREE.Group(); this.root.add(m); }
  }
  pose(p) { // p: where the wrist is, how the palm turns, how far each joint bends, and which way the forearm runs. p.i, if given, bends the first finger on its own
    const B = this.b, q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...p.r, 'YXZ')); B.palm.position.set(...p.p); B.palm.quaternion.copy(q);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) B['f' + i + j].rotation.set(i || !p.i ? -p.f[j] - (p.g ? p.g[j] * i : 0) : -p.i[j], j ? 0 : (1.4 - i) * -.05 * (p.s ?? 0) + (i || !p.i ? 0 : p.i[3] || 0), 0);
    for (let j = 0; j < 3; j++) B['t' + j].rotation.set(...p.t.slice(j * 3, j * 3 + 3)); B.arm.quaternion.setFromUnitVectors(v3(0, 0, 1), v3(...p.a).normalize().applyQuaternion(q.invert())); // the forearm turns with the palm, as it does in life
  }
}
