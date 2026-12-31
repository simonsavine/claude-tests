// Every surface is painted by code at load: colour, plus one map holding bumps (red) and roughness (green).
const hash = (x, y) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
function noise(x, y, p) { // smooth noise that repeats every p units
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), X = ((xi % p) + p) % p, Y = ((yi % p) + p) % p, X1 = X + 1 === p ? 0 : X + 1, Y1 = Y + 1 === p ? 0 : Y + 1;
  const a = hash(X, Y), b = hash(X1, Y), c = hash(X, Y1), d = hash(X1, Y1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const octaves = (u, v, p, n) => { let s = 0, a = .5; for (let i = 0; i < n; i++) { s += a * noise(u * p, v * p, p); p *= 2; a *= .5; } return s / (1 - .5 ** n); };
const CLOUD = [], cloudy = (p, n) => { const t = CLOUD[p * 8 + n] = new Float32Array(512 * 512); for (let y = 0, i = 0; y < 512; y++) for (let x = 0; x < 512; x++) t[i++] = octaves(x / 512, y / 512, p, n); return t; }; // broad stains are the same few clouds on every surface, so each cloud is worked out once
function fbm(u, v, p, n = 4) { // clouds of noise, each layer finer and fainter
  if (!Scan.on || p > 14 || n > 4) return octaves(u, v, p, n);
  const t = CLOUD[p * 8 + n] || cloudy(p, n), x = (u - Math.floor(u)) * 512, y = (v - Math.floor(v)) * 512, x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0, r = (y0 & 511) * 512, q = (y0 + 1 & 511) * 512, X = x0 & 511, X1 = x0 + 1 & 511, a = t[r + X], c = t[q + X], d = a + (t[r + X1] - a) * fx;
  return d + (c + (t[q + X1] - c) * fx - d) * fy;
}
const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
const step01 = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// The photographed surfaces in scans.js, opened once at load and let go again when everything is painted.
const Scan = {
  got: {}, q: new Float32Array(7),
  open(name) { // colour and bumps as plain numbers, and the average brightness
    return Promise.all(SCANS[name].map(d => new Promise((ok, no) => { const i = new Image(); i.onload = () => { const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(i, 0, 0); ok({ w: i.width, d: g.getImageData(0, 0, i.width, i.height).data }); }; i.onerror = no; i.src = 'data:image/webp;base64,' + d; })))
      .then(([a, b]) => { let s = 0; for (let i = 0; i < a.d.length; i += 4) s += a.d[i] * .3 + a.d[i + 1] * .59 + a.d[i + 2] * .11; this.got[name] = { w: a.w, a: a.d, b: b.d, mean: s / (a.d.length / 4) }; }).catch(() => {}); // without its photograph a surface is still painted by code
  },
  load() { this.on = true; return Promise.all(typeof SCANS === 'undefined' ? [] : Object.keys(SCANS).map(k => this.open(k))); },
  close() { this.got = {}; this.on = false; CLOUD.length = 0; },
  // At u, v (v runs up): red, green, blue, brightness against the average, slope across, slope up, roughness
  at(name, u, v) {
    const s = this.got[name], q = this.q; if (!s) { if (Paint.away && s !== null) throw Error('not sent: ' + name); q[0] = q[1] = q[2] = 150; q[3] = 1; q[4] = q[5] = 0; q[6] = .5; return q; }
    const w = s.w, x = (u - Math.floor(u)) * w - .5, y = (Math.ceil(v) - v) * w - .5, x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0, X0 = (x0 + w) % w, X1 = (x0 + 1) % w, Y0 = (y0 + w) % w * w, Y1 = (y0 + 1) % w * w;
    const i = (Y0 + X0) * 4, j = (Y0 + X1) * 4, k = (Y1 + X0) * 4, l = (Y1 + X1) * 4, a = (1 - fx) * (1 - fy), b = fx * (1 - fy), c = (1 - fx) * fy, d = fx * fy, A = s.a, B = s.b;
    for (let n = 0; n < 3; n++) { q[n] = A[i + n] * a + A[j + n] * b + A[k + n] * c + A[l + n] * d; q[4 + n] = B[i + n] * a + B[j + n] * b + B[k + n] * c + B[l + n] * d; }
    q[3] = (q[0] * .3 + q[1] * .59 + q[2] * .11) / s.mean; q[4] = q[4] / 127.5 - 1; q[5] = q[5] / 127.5 - 1; q[6] /= 255; return q;
  }
};
// The second map holds the slope of the surface in red and blue, and how rough it is in green, so one look-up does both jobs.
const packed = p => { p.fragmentShader = p.fragmentShader.replace('#include <normal_fragment_maps>', 'vec3 mapN=vec3(texture2D(normalMap,vNormalMapUv).rb*2.-1.,0.);mapN.z=sqrt(max(.05,1.-dot(mapN.xy,mapN.xy)));mapN.xy*=normalScale;normal=normalize(tbn*mapN);'); };

// fn(u, v) gets 0..1 across the tile (v runs up) and returns [colour 0-255, height 0-1, roughness 0-1, slope across, slope up]
function dabs(size, metres, bump, fn, bumps) { // the painting itself, as plain numbers
  const a = new Uint8ClampedArray(size * size * 4), b = new Uint8ClampedArray(size * size * 4), H = new Float32Array(size * size), N = new Float32Array(size * size * 2);
  for (let y = 0, i = 0, n = 0; y < size; y++) for (let x = 0; x < size; x++, i += 4, n++) {
    const [c, h, r, sx = 0, sy = 0] = fn((x + .5) / size, 1 - (y + .5) / size);
    a[i] = c[0]; a[i + 1] = c[1]; a[i + 2] = c[2]; a[i + 3] = 255; H[n] = h; N[n * 2] = sx; N[n * 2 + 1] = sy;
    b[i] = h * 255; b[i + 1] = r * 255; b[i + 2] = 0; b[i + 3] = 255;
  }
  if (!bumps) { const k = bump * size / metres / 2; for (let y = 0, i = 0, n = 0; y < size; y++) for (let x = 0; x < size; x++, i += 4, n++) { // slopes: the photograph's own, plus those of whatever was painted on top
    const l = H[y * size + (x + size - 1) % size], r = H[y * size + (x + 1) % size], u = H[(y + size - 1) % size * size + x], d = H[(y + 1) % size * size + x], sx = N[n * 2] - (r - l) * k, sy = N[n * 2 + 1] - (u - d) * k, q = Math.max(1, Math.hypot(sx, sy) / .9);
    b[i] = (sx / q * .5 + .5) * 255; b[i + 2] = (sy / q * .5 + .5) * 255; } }
  return { a, b };
}
function paint(size, metres, bump, fn, { bumps, ...extra } = {}) {
  const make = () => { const c = document.createElement('canvas'); c.width = c.height = size; return c; };
  let { a, b } = Paint.done || dabs(size, metres, bump, fn, bumps); if (Paint.away) return { a, b }; const A = make(), B = make();
  for (const [cv, d] of [[A, a], [B, b]]) cv.getContext('2d').putImageData(new ImageData(d, size, size), 0, 0); a = b = null;
  const tex = (cv, srgb) => { const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / metres, 1 / metres); t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  const s = tex(B, false), base = { map: tex(A, true), roughnessMap: s, roughness: 1, metalness: 0, vertexColors: true, ...extra };
  if (bumps) return new THREE.MeshStandardMaterial({ ...base, bumpMap: s, bumpScale: bump });
  const m = new THREE.MeshStandardMaterial({ ...base, normalMap: s }); m.onBeforeCompile = packed; m.customProgramCacheKey = () => 'packed'; const copy = m.clone; m.clone = function () { const c = copy.call(this); c.onBeforeCompile = packed; c.customProgramCacheKey = m0; return c; }; const m0 = m.customProgramCacheKey; return m;
}

const grain = (u, v, p) => { const w = fbm(u, v, 4, 2) * .6; return .5 + .5 * Math.sin((v * p + w * 3 + noise(u * 6, v * p * 2, 1024) * .8) * 6.283); };
const grime = (u, v) => 1 - .3 * step01(.5, .85, fbm(u + .37, v, 5)) - .28 * step01(.12, 0, v * 2.6 - fbm(u, .5, 24, 2) * .1);
const tiles = (u, v, n, gap) => { const x = u * n, y = v * n, fx = x - Math.floor(x), fy = y - Math.floor(y), e = Math.min(fx, 1 - fx, fy, 1 - fy); return [step01(gap, gap * 2.2, e), hash(Math.floor(x) % n, Math.floor(y) % n + 57), Math.floor(x), Math.floor(y)]; };

const runs = (u, v, h, top) => step01(.8, .97, noise(u * 90 + noise(u * 40, v * 9, 512) * .5, v * 1, 90)) * step01(.45, .62, fbm(u + .15, .2, 6)) * step01(top, top - .5, h) * step01(top - 1.5, top - .4, h); // where water once ran down a wall
const worn = (c, q, k = 1) => mul(c, 1 + (q[3] - 1) * k); // paint takes its light and dark from the photograph
const PAINTERS = { // walls are one storey tall per tile, so v also means height off the floor
  corridor: () => paint(1024, CEIL, .01, (u, v) => {
    const h = v * CEIL, n = fbm(u, v, 8), low = h < 1.25, P = Scan.at('peel', u, v), was = [P[0], P[1], P[2]], lum = P[3], px = P[4], py = P[5], red = (was[0] - was[1]) / Math.max(1, was[0]), here = step01(.34, .48, fbm(u + .2, v + .6, 4) + (1.1 - h) * .06), gone = low ? step01(.33, .24, red) * here : 0;
    const Q = Scan.at('plaster', u, v), line = Math.abs(h - 1.25) < .016, scuff = step01(.78, .9, noise(u * 46, v * 170, 1024)) * step01(.34, .1, h) * .5, hands = step01(.1, 0, Math.abs(h - 1.08)) * fbm(u, .3, 9) * .16;
    let c = low ? worn([62, 88, 82], [0, 0, 0, 1 + (lum - 1) * .7]) : worn([182, 173, 150], Q, 1.6); if (line) c = [44, 50, 47];
    c = mixc(mul(c, .9 + n * .2), [was[0] * .98 + 14, was[1] + 12, was[2] + 4], gone); c = mixc(c, [104, 88, 62], low ? 0 : runs(u, v, h, 2.55) * .3); c = mul(c, grime(u, v) * (1 - scuff) * (1 - hands));
    return [c, .5 + (low ? .25 : 0) - (line ? -.2 : 0), low ? .3 + n * .2 + gone * .5 + scuff * .2 : .8 + n * .1, low ? px * .3 + px * here * .9 : Q[4] * 1.3, low ? py * .3 + py * here * .9 : Q[5] * 1.3];
  }),
  living: () => paint(1024, CEIL, .0035, (u, v) => {
    const X = u * 10, Y = v * 7, ox = X - Math.floor(X) - .5, off = Math.floor(X) % 2 * .5, oy = Y + off - Math.floor(Y + off) - .5, h = v * CEIL;
    const d = Math.abs(ox) * 1.3 + oy * oy * 2.2, leaf = Math.min(1, step01(.06, .03, Math.abs(d - .42)) + step01(.2, .16, Math.hypot(ox * 1.5, oy)) * .8), n = fbm(u, v, 9), Q = Scan.at('plaster', u, v), rub = step01(.35, .7, fbm(u + .1, v + .4, 30, 3)), s = u * 5 - Math.floor(u * 5), seam = step01(.012, .004, Math.min(s, 1 - s)), damp = step01(.6, .72, fbm(u + .6, v + .2, 3)) * step01(1.4, 2.4, h);
    let c = mixc([156, 108, 82], [190, 148, 110], leaf * (.55 + rub * .45)); c = mixc(c, [120, 92, 58], damp * .45); c = mixc(c, [176, 162, 136], seam * .35);
    return [mul(worn(c, Q, 1.3), (.88 + n * .2) * grime(u, v)), .5 + leaf * .25 - seam * .7 + noise(u * 256, v * 256, 256) * .16, .82 - leaf * rub * .24, Q[4] * 1.1, Q[5] * 1.1];
  }),
  bedroom: () => paint(1024, CEIL, .0035, (u, v) => {
    const X = u * 13, s = X - Math.floor(X), st = step01(.46, .5, s) * step01(1, .96, s), fx = s - .24, fy = v * 13 - Math.floor(v * 13) - .5, fl = step01(.1, .07, Math.hypot(fx, fy) + .03 * Math.sin(Math.atan2(fy, fx) * 5)), n = fbm(u, v, 9), Q = Scan.at('plaster', u, v), e = u * 5 - Math.floor(u * 5), seam = step01(.012, .004, Math.min(e, 1 - e)), rub = step01(.3, .7, fbm(u + .3, v, 34, 3)), damp = step01(.6, .72, fbm(u + .1, v + .7, 3)) * step01(1.2, 2.4, v * CEIL);
    let c = mixc(mixc([134, 146, 154], [154, 165, 168], st), [190, 172, 164], fl * (.5 + rub * .5)); c = mixc(c, [128, 116, 88], damp * .4); c = mixc(c, [186, 182, 170], seam * .35); return [mul(worn(c, Q, 1.3), (.88 + n * .2) * grime(u, v)), .5 + fl * .2 - seam * .7 + noise(u * 256, v * 256, 256) * .14, .84 - st * .08, Q[4] * 1.1, Q[5] * 1.1];
  }),
  hall: () => paint(1024, CEIL, .008, (u, v) => { const n = fbm(u, v, 10), h = v * CEIL, rail = step01(.03, .02, Math.abs(h - .95)), Q = Scan.at('plaster', u + .4, v), sc = step01(.8, .92, noise(u * 40, v * 160, 1000)) * step01(.4, .1, h) * .45; return [mul(mixc(worn(h < .95 ? [126, 111, 92] : [186, 172, 146], Q, 1.6), [94, 72, 52], rail), (.88 + n * .2) * grime(u, v) * (1 - sc)), .4 + rail * .5, .84 - rail * .4 - (h < .95 ? .18 : 0), Q[4] * 1.3, Q[5] * 1.3]; }),
  kitchen: () => paint(1024, CEIL, .003, (u, v) => {
    const h = v * CEIL, n = fbm(u, v, 9), Q = Scan.at('plaster', u, v + .3), px = Q[4], py = Q[5]; if (h < .9 || h > 1.5) return [mul(worn([190, 180, 146], Q, 1.6), (.88 + n * .2) * grime(u, v)), .5, .62 + n * .1, px * 1.2, py * 1.2];
    const [m, r, x, y] = tiles(u, v, 24, .022), t = hash(x % 24, y + 9) - .5, k = hash(x % 24 + 31, y) - .5, fat = step01(.5, .75, fbm(u + .2, v + .1, 6)); return [mul(mixc([134, 124, 104], mixc([208, 201, 182], [196, 178, 138], fat * .5), m), .88 + r * .1 + n * .06), m, m ? .1 + n * .12 + fat * .25 : .92, px * .3 + t * .05 * m, py * .3 + k * .05 * m];
  }),
  bathroom: () => paint(1024, CEIL, .003, (u, v) => {
    const h = v * CEIL, n = fbm(u, v, 9), Q = Scan.at('plaster', u, v), px = Q[4], py = Q[5]; if (h > 1.95) { const mould = step01(.52, .66, fbm(u, v, 14)) * step01(2.25, 2.6, h); return [mul(mixc(worn([170, 176, 168], Q, 1.6), [58, 62, 52], mould * .7), .88 + n * .18), .5, .8, px * 1.2, py * 1.2]; }
    const [m, r, x, y] = tiles(u, v, 18, .02), t = hash(x % 18, y + 9) - .5, k = hash(x % 18 + 31, y) - .5, lime = step01(.5, .72, fbm(u + .4, v + .3, 7)) * step01(1.5, .3, h), dirt = fbm(u + .1, v + .8, 12); return [mul(mixc(mixc([142, 136, 122], [84, 76, 62], step01(.4, .65, dirt)), y === 12 ? [44, 88, 92] : mixc([186, 200, 194], [186, 180, 158], lime * .6), m), (.9 + r * .09 + n * .05) * grime(u, v)), m, m ? .1 + n * .12 + lime * .35 : .92, px * .3 + t * .05 * m, py * .3 + k * .05 * m];
  }),
  study: () => paint(1024, CEIL, .01, (u, v) => { const n = fbm(u, v, 10), Q = Scan.at('plaster', u + .7, v + .2), h = v * CEIL; return [mul(mixc(worn([142, 150, 124], Q, 1.6), [112, 100, 70], runs(u, v, h, 2.6) * .25), (.88 + n * .2) * grime(u, v)), .5, .84, Q[4] * 1.3, Q[5] * 1.3]; }),
  bricks: () => paint(512, 1.3, .012, (u, v) => { const Y = v * 18, row = Math.floor(Y), X = u * 6 + row % 2 * .5, col = Math.floor(X), fx = X - col, fy = Y - row, e = Math.min(Math.min(fx, 1 - fx) * 3, Math.min(fy, 1 - fy)), m = step01(.07, .16, e + noise(u * 60, v * 60, 60) * .05), r = hash(col % 6, row), n = fbm(u, v, 12), Q = Scan.at('ceiling', u, v); return [mixc([150, 142, 128], mul(mixc([150, 78, 56], [112, 58, 46], r), .75 + n * .45), m), m * (.6 + n * .3), .9, Q[4], Q[5]]; }),
  ceiling: () => paint(1024, 2.6, .004, (u, v) => { const n = fbm(u, v, 6), Q = Scan.at('ceiling', u * 2, v * 2), w = fbm(u + .5, v + .1, 3), stain = step01(.6, .7, w), rim = step01(.02, .004, Math.abs(w - .63)); return [mul(mixc(worn([178, 173, 162], Q, 1.2), [138, 112, 74], stain * .35 + rim * .3), .9 + n * .15), .5, .93, Q[4] * .7, Q[5] * .7]; }),
  parquet: () => paint(1024, 1.9, .002, (u, v) => { // herringbone oak, waxed long ago and worn where people walk
    const Q = Scan.at('parquet', u, v), wear = fbm(u, v, 5), dull = step01(.42, .7, wear), dirt = 1 - .22 * step01(.5, .75, fbm(u + .3, v + .6, 9)); return [[Q[0] * .98 * dirt, Q[1] * .84 * dirt, Q[2] * .73 * dirt], .5, .26 + dull * .3 + Q[6] * .2, Q[4] * 1.3, Q[5] * 1.3];
  }),
  lino: () => paint(1024, 1.2, .002, (u, v) => { const [m, r, x, y] = tiles(u, v, 4, .006), n = fbm(u, v, 12), Q = Scan.at('scuffs', u, v), k = 1 + (Q[3] - 1) * 1.2, w = fbm(u + .3, v + .2, 5), marl = noise(u * 60 + r * 9, v * 14, 1024) * .1; return [mul((x + y) % 2 ? [184, 174, 150] : [108, 64, 50], (.84 + n * .2 + r * .08 + marl) * (.55 + m * .45) * k), .5 + m * .4, .2 + w * .4, Q[4] * .8, Q[5] * .8]; }),
  bathfloor: () => paint(1024, .8, .004, (u, v) => { const [m, r, x, y] = tiles(u, v, 14, .05), n = fbm(u, v, 6), d = step01(.4, .65, fbm(u + .2, v + .7, 9)); return [mul(mixc(mixc([104, 98, 88], [58, 53, 45], d), r > .86 ? [48, 74, 78] : [168, 171, 161], m), .84 + r * .12 + n * .12 - d * .08), m, m ? .14 + n * .3 : .92, (hash(x, y + 3) - .5) * .07 * m, (hash(x + 8, y) - .5) * .07 * m]; }),
  terrazzo: () => paint(1024, 1.6, .002, (u, v) => { // real chips in a greyer binder, polished down the middle and dull with dirt elsewhere
    const Q = Scan.at('terrazzo', u, v), g = Q[3] * 118, big = step01(.7, .76, noise(u * 40 + 9, v * 40, 40)), t = hash(Math.floor(u * 40 + 9), Math.floor(v * 40)), n = fbm(u, v, 5), d = step01(.45, .7, fbm(u + .3, v + .1, 8)), c = [g * .62 + Q[0] * .36, g * .62 + Q[1] * .42, g * .6 + Q[2] * .44], R = Q[6]; return [mul(mixc(c, t > .5 ? [84, 74, 68] : [168, 150, 128], big * .7), .82 + n * .28 - d * .2), .5, .16 + n * .28 + d * .3 + R * .08, Q[4] * .8, Q[5] * .8]; }),
  print: () => paint(1024, 1, 0, (u, v) => { // four faded prints to frame: hills under a low sun, a harbour, a wood, and a still abstract
    const X = Math.min(1, Math.floor(u * 2)), Y = Math.min(1, Math.floor(v * 2)), k = X + Y * 2, x = u * 2 - X, y = v * 2 - Y, n = fbm(x + k * .3, y, 4), f = noise(u * 300, v * 300, 300), hill = (b, a, s) => b + a * (fbm(x * .9 + s, .3 + s, 3, 5) - .5); let c;
    if (k === 0) { c = mixc([206, 176, 128], [118, 138, 146], step01(.35, 1, y + n * .2)); c = mixc([238, 206, 150], c, step01(.05, .075, Math.hypot(x - .66, (y - .58) * .9))); for (const [b, a, s, q] of [[.5, .3, .1, [122, 120, 104]], [.38, .3, .4, [84, 88, 70]], [.22, .24, .7, [50, 54, 42]]]) if (y < hill(b, a, s)) c = mul(q, .85 + n * .4); }
    else if (k === 1) { c = mixc([160, 170, 168], [92, 112, 124], step01(.4, 1, y + n * .3)); if (y < .42) c = mixc([66, 86, 94], [150, 160, 154], step01(.6, .75, noise(x * 14, y * 70, 512)) * .6); const m = Math.abs(x - .4) < .004 && y > .34 && y < .82, sail = y > .4 && y < .8 && x > .41 && x < .41 + (.8 - y) * .55, hull = y > .32 && y < .385 && Math.abs(x - .45) < .13 - (.385 - y) * .6; if (sail) c = [214, 204, 178]; if (m || hull) c = [58, 42, 32]; }
    else if (k === 2) { c = mixc([172, 162, 120], [98, 108, 84], n + y * .3); for (let i = 0; i < 9; i++) { const t = hash(i, 5), w = .008 + t * .02; if (Math.abs(x - (i + .2 + t * .6) / 9 - Math.sin(y * 5 + i) * .008) < w * (1.2 - y * .5)) c = mul(mixc([120, 116, 92], [44, 38, 30], t), .8 + n * .4); } if (y > .62 + noise(x * 9, 3, 64) * .16) c = mixc(c, mixc([74, 92, 54], [150, 130, 62], noise(x * 40, y * 40, 256)), .8); if (y < .16 + n * .06) c = mul([92, 84, 52], .7 + f * .5); }
    else { c = [204, 190, 160]; if (y < .4) c = [132, 92, 66]; if (Math.hypot((x - .36) * 1.1, y - .48) < .15) c = mixc([156, 62, 40], [212, 128, 72], step01(.2, -.1, x - .36 - (y - .48))); if (Math.abs(x - .66) < .07 + .035 * Math.sin(y * 11) && y > .3 && y < .78) c = mixc([44, 74, 82], [116, 146, 146], step01(.05, -.06, x - .66)); c = mul(c, .84 + n * .3); }
    return [mixc(mul(c, .9 + f * .14), [176, 160, 126], .16), .5, .5 + n * .1, 0, 0];
  }),
  felt: () => paint(1024, 5.5, .012, (u, v) => { const n = fbm(u, v, 5), k = noise(u * 420, v * 420, 420), row = v * 5.5, s = Math.abs(row - Math.round(row)), seam = step01(.03, .012, s + noise(u * 40, v * 5, 40) * .012), wet = step01(.52, .6, fbm(u + .3, v + .7, 3) - seam * .1); return [mul(mixc([92, 96, 98], [54, 59, 63], wet), .7 + n * .3 + k * .22 * (1 - wet) - seam * .22), .45 + k * .35 * (1 - wet) + seam * .3 - wet * .25, .82 - wet * .7 + k * .06]; }), // roofing felt with rain standing on it
  carpet: () => paint(512, 1.2, .02, (u, v) => { const k = noise(u * 180, v * 180, 180), n = fbm(u, v, 6); return [mul([96, 92, 100], .7 + k * .4 + n * .2), k, .98]; }),
  wood: () => paint(1024, 1.3, .001, (u, v) => { const Q = Scan.at('oak', v, u), n = fbm(u, v, 5), r = step01(.45, .7, fbm(u + .3, v + .3, 6)); return [[Q[0] * 1.2 * (.86 + n * .2), Q[1] * 1.22 * (.86 + n * .2), Q[2] * 1.24 * (.86 + n * .2)], .5, .3 + r * .22 + (1.1 - Q[3]) * .3, Q[5], Q[4]]; }), // the grain runs along the plank
  painted: () => paint(1024, 1.3, .0012, (u, v) => { const n = fbm(u, v, 5), b = noise(u * 260, v * 4, 1040), S = Scan.at('scuffs', u, v), k = 1 + (S[3] - 1) * .5, sx = S[4], sy = S[5], c = noise(u * 34, v * 34, 34), chip = step01(.965, .985, c); return [mul(mixc([204, 198, 184], [132, 104, 74], chip), (.9 + n * .11 + b * .02) * k), .5 + b * .22 - chip * .7, .32 + n * .22 + chip * .4, sx * .5, sy * .5]; }), // brushed gloss paint, streaks running up and down, chipped here and there
  door: () => paint(1024, DOOR, .0014, (u, v) => leafWear(u * DOOR, v * DOOR, u, v, [208, 202, 187], [142, 110, 76], .84)), // a white door, in its own measurements: worn where hands and feet have been
  fire: () => paint(1024, DOOR, .0012, (u, v) => leafWear(u * DOOR, v * DOOR, u, v, [150, 44, 34], [116, 118, 116], .95, true), { metalness: .12 }),
  oak: () => paint(1024, 1.1, .001, (u, v) => { const Q = Scan.at('oak', u, v), n = fbm(u, v, 4), k = .84 + n * .26; return [[Q[0] * .76 * k, Q[1] * .62 * k, Q[2] * .5 * k], .5, .24 + n * .2 + (1.1 - Q[3]) * .35, Q[4] * 1.4, Q[5] * 1.4]; }), // old varnish over oak
  cloth: () => paint(512, .5, .012, (u, v) => { const x = u * 80, y = v * 80, w = (Math.floor(x) + Math.floor(y)) % 2 ? Math.sin((x % 1) * 3.14) : Math.sin((y % 1) * 3.14), n = fbm(u, v, 5); return [mul([200, 196, 190], .62 + w * .22 + n * .24), w, .96]; }, { bumps: true }),
  metal: () => paint(512, 1.2, .0008, (u, v) => { const n = noise(u * 8, v * 220, 880), m = fbm(u, v, 5), Q = Scan.at('steel', u, v), k = 1 + (Q[3] - 1) * .9, x = Q[4], y = Q[5], S = Scan.at('scuffs', u, v); return [mul([200, 202, 204], (.84 + n * .08 + m * .1) * k), n * .3, .24 + n * .1 + m * .28, x * .6 + S[4] * .5, y * .6 + S[5] * .5]; }, { metalness: .5 }),
  ceramic: () => paint(512, 1, .001, (u, v) => { const n = fbm(u, v, 4), S = Scan.at('scuffs', u, v), g = step01(.5, .75, fbm(u + .2, v + .6, 6)); return [mul(mixc([226, 226, 220], [196, 188, 166], g * .35), .92 + n * .1), .5, .1 + n * .12 + g * .2, S[4] * .25, S[5] * .25]; })
};
// Wear on a door leaf, x metres from its hinges and y up from the floor: grubby round the handle, kicked at the foot, chipped along its edges.
function leafWear(x, y, u, v, paint_, under, wide, steel) {
  const n = fbm(u, v, 6), fine = noise(u * 240, v * 240, 240), b = noise(u * 420, v * 6, 1680), S = Scan.at(steel ? 'steel' : 'scuffs', u, v), k = 1 + (S[3] - 1) * (steel ? 1.1 : .45), sx = S[4], sy = S[5], edge = Math.min(x, Math.abs(wide - x)), hand = step01(.34, .04, Math.hypot((x - wide + .08) * .9, (y - 1.02) * .7) - n * .06), foot = step01(.3, .02, y - n * .1), mark = step01(.7, .84, noise(u * 34, v * 120, 1020)) * step01(.42, .12, y);
  const lost = Math.min(1, step01(.03, .004, edge + noise(u * 70, v * 70, 70) * .05) * step01(.35, .6, fbm(u + .2, v + .4, 12)) + step01(.72, .75, fbm(u + .5, v + .2, 44, 3)) * Math.min(1, foot * 1.4 + hand * .7)), dirt = hand * .3 + foot * .24 + mark * .34;
  let c = mul(paint_, (.9 + n * .12 + b * .02) * k); c = mixc(c, steel ? [40, 26, 22] : [96, 80, 56], Math.min(.7, dirt)); c = mixc(c, mul(under, .8 + fine * .3), lost); return [c, .5 + b * .18 - lost * .8, Math.min(1, .3 + n * .2 - hand * .06 + foot * .25 + lost * .35), sx * .5, sy * .5];
}

// Painting every surface is most of the loading time, so a few helpers (js/painter.js) do it side by side. The pictures are the same to the last dot.
// Where a page may not start helpers, such as one opened straight from a file, or if one fails, the rest is painted here.
const Paint = {
  away: false, done: null, // away: this is a helper. done: a surface that came back from one
  needs: name => { const s = PAINTERS[name].toString() + (/leafWear/.test(PAINTERS[name]) ? leafWear : ''); return Object.keys(SCANS).filter(k => s.includes(`'${k}'`)); }, // the photographs a surface is painted from
  all(tick) { // resolves to a material for every name in PAINTERS
    const names = Object.keys(PAINTERS), out = {}, todo = [...names], many = Math.min(4, (navigator.hardwareConcurrency || 2) - 1 || 1), team = []; let left = names.length;
    const finish = (name, got) => { this.done = got; try { out[name] = PAINTERS[name](); } finally { this.done = null; } left--; tick(); };
    return new Promise((ok, no) => {
      let over = false, alone = false; const end = () => { if (over || left) return; over = true; clearTimeout(slow); for (const w of team) w.terminate(); ok(Object.fromEntries(names.map(k => [k, out[k]]))); };
      const here = async () => { if (alone) return; alone = true; try { while (todo.length) { const k = todo.shift(); await new Promise(r => setTimeout(r)); finish(k); } end(); } catch (e) { no(e); } };
      const lose = w => { if (w.lost || over) return; w.lost = true; w.terminate(); if (w.job) todo.push(w.job); w.job = null; if (alone || team.every(q => q.lost)) here(); else for (const q of team) if (!q.lost && !q.job && q.up) give(q); };
      const give = w => { const name = w.job = todo.shift(); if (!name) return; const scans = {}; for (const k of this.needs(name)) if (!w.has.has(k)) { w.has.add(k); scans[k] = Scan.got[k] || null; } w.postMessage({ name, scans }); };
      const slow = setTimeout(() => { for (const w of team) if (!w.up) lose(w); }, 6000); // one that never even started
      try { for (let i = 0; i < many; i++) { const w = new Worker('js/painter.js'); team.push(w); w.has = new Set(); w.onerror = e => { e.preventDefault?.(); lose(w); }; w.onmessage = ({ data }) => { if (w.lost) return; if (data.up) w.up = true; else if (data.bad) { console.warn('A helper could not paint a surface; painting it here.', data); return lose(w); } else { w.job = null; } if (todo.length) give(w); if (data.name) { try { finish(data.name, data); } catch (e) { return no(e); } end(); } }; } }
      catch { for (const w of team) lose(w); if (!team.length) here(); }
    });
  }
};
