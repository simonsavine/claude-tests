// Every surface is painted by code at load: colour, plus one map holding bumps (red) and roughness (green).
const hash = (x, y) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
function noise(x, y, p) { // smooth noise that repeats every p units
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), m = a => ((a % p) + p) % p;
  const a = hash(m(xi), m(yi)), b = hash(m(xi + 1), m(yi)), c = hash(m(xi), m(yi + 1)), d = hash(m(xi + 1), m(yi + 1));
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const fbm = (u, v, p, n = 4) => { let s = 0, a = .5; for (let i = 0; i < n; i++) { s += a * noise(u * p, v * p, p); p *= 2; a *= .5; } return s / (1 - .5 ** n); };
const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
const step01 = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// fn(u, v) gets 0..1 across the tile (v runs up) and returns [colour 0-255, height 0-1, roughness 0-1]
function paint(size, metres, bump, fn, extra = {}) {
  const make = () => { const c = document.createElement('canvas'); c.width = c.height = size; return c; };
  const A = make(), B = make(), ga = A.getContext('2d'), gb = B.getContext('2d'), a = ga.createImageData(size, size), b = gb.createImageData(size, size);
  for (let y = 0, i = 0; y < size; y++) for (let x = 0; x < size; x++, i += 4) {
    const [c, h, r] = fn((x + .5) / size, 1 - (y + .5) / size);
    a.data[i] = c[0]; a.data[i + 1] = c[1]; a.data[i + 2] = c[2]; a.data[i + 3] = 255;
    b.data[i] = h * 255; b.data[i + 1] = r * 255; b.data[i + 2] = 0; b.data[i + 3] = 255;
  }
  ga.putImageData(a, 0, 0); gb.putImageData(b, 0, 0);
  const tex = (cv, srgb) => { const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / metres, 1 / metres); t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  const s = tex(B, false);
  return new THREE.MeshStandardMaterial({ map: tex(A, true), bumpMap: s, bumpScale: bump, roughnessMap: s, roughness: 1, metalness: 0, vertexColors: true, ...extra });
}

const grain = (u, v, p) => { const w = fbm(u, v, 4, 2) * .6; return .5 + .5 * Math.sin((v * p + w * 3 + noise(u * 6, v * p * 2, 1024) * .8) * 6.283); };
const grime = (u, v) => 1 - .3 * step01(.5, .85, fbm(u + .37, v, 5)) - .28 * step01(.12, 0, v * 2.6 - fbm(u, .5, 24, 2) * .1);
const tiles = (u, v, n, gap) => { const x = u * n, y = v * n, fx = x - Math.floor(x), fy = y - Math.floor(y), e = Math.min(fx, 1 - fx, fy, 1 - fy); return [step01(gap, gap * 2.2, e), hash(Math.floor(x) % n, Math.floor(y) % n + 57), Math.floor(x), Math.floor(y)]; };

const PAINTERS = { // walls are one storey tall per tile, so v also means height off the floor
  corridor: () => paint(1024, CEIL, .012, (u, v) => {
    const h = v * CEIL, n = fbm(u, v, 8), low = h < 1.25, chip = step01(.67, .7, fbm(u + .2, v + .6, 14)) * step01(1.6, .6, h);
    let c = low ? [58, 82, 78] : [176, 168, 146]; if (Math.abs(h - 1.25) < .018) c = [40, 46, 44];
    c = mixc(mul(c, .88 + n * .24), [150, 142, 128], chip); return [mul(c, grime(u, v)), .5 + n * .2 - chip * .5, low ? .42 + chip * .4 + n * .15 : .82];
  }),
  living: () => paint(1024, CEIL, .006, (u, v) => {
    const X = u * 10, Y = v * 7, ox = X - Math.floor(X) - .5, off = Math.floor(X) % 2 * .5, oy = Y + off - Math.floor(Y + off) - .5;
    const d = Math.abs(ox) * 1.3 + oy * oy * 2.2, leaf = step01(.06, .03, Math.abs(d - .42)) + step01(.2, .16, Math.hypot(ox * 1.5, oy)) * .8, n = fbm(u, v, 9);
    return [mul(mixc([150, 98, 72], [188, 142, 104], Math.min(1, leaf)), (.86 + n * .22) * grime(u, v)), .5 + leaf * .2 + noise(u * 200, v * 200, 200) * .15, .8 - leaf * .15];
  }),
  bedroom: () => paint(1024, CEIL, .006, (u, v) => {
    const X = u * 13, s = X - Math.floor(X), st = step01(.46, .5, s) * step01(1, .96, s), fx = s - .24, fy = v * 13 - Math.floor(v * 13) - .5, fl = step01(.1, .07, Math.hypot(fx, fy) + .03 * Math.sin(Math.atan2(fy, fx) * 5)), n = fbm(u, v, 9);
    return [mul(mixc(mixc([132, 146, 156], [156, 168, 172], st), [196, 176, 168], fl), (.86 + n * .22) * grime(u, v)), .5 + fl * .15 + noise(u * 200, v * 200, 200) * .12, .82];
  }),
  hall: () => paint(1024, CEIL, .01, (u, v) => { const n = fbm(u, v, 10), k = noise(u * 160, v * 160, 160), h = v * CEIL, rail = step01(.03, .02, Math.abs(h - .95)); return [mul(mixc(h < .95 ? [128, 112, 92] : [186, 172, 146], [94, 72, 52], rail), (.86 + n * .22) * grime(u, v)), .4 + k * .25 + rail * .4, .85 - rail * .35]; }),
  kitchen: () => paint(1024, CEIL, .014, (u, v) => {
    const h = v * CEIL, n = fbm(u, v, 9); if (h < .9 || h > 1.5) return [mul([190, 180, 142], (.86 + n * .22) * grime(u, v)), .5 + n * .1, .7];
    const [m, r] = tiles(u, v, 24, .03); return [mul(mixc([120, 112, 100], [206, 198, 178], m), .84 + r * .14 + n * .1), m, m ? .18 + n * .2 : .9];
  }),
  bathroom: () => paint(1024, CEIL, .014, (u, v) => {
    const h = v * CEIL, n = fbm(u, v, 9); if (h > 1.95) return [mul([170, 176, 168], .86 + n * .2), .5 + n * .1, .8];
    const [m, r, , y] = tiles(u, v, 18, .025); return [mul(mixc([112, 108, 98], y === 12 ? [44, 88, 92] : [184, 200, 194], m), (.86 + r * .12 + n * .08) * grime(u, v)), m, m ? .34 + n * .22 : .9];
  }),
  study: () => paint(1024, CEIL, .01, (u, v) => { const n = fbm(u, v, 10), k = noise(u * 160, v * 160, 160); return [mul([142, 150, 124], (.86 + n * .22) * grime(u, v)), .4 + k * .25, .86]; }),
  bricks: () => paint(512, 1.3, .02, (u, v) => { const Y = v * 18, row = Math.floor(Y), X = u * 6 + row % 2 * .5, col = Math.floor(X), fx = X - col, fy = Y - row, e = Math.min(Math.min(fx, 1 - fx) * 3, Math.min(fy, 1 - fy)), m = step01(.07, .16, e + noise(u * 60, v * 60, 60) * .05), r = hash(col % 6, row), n = fbm(u, v, 12); return [mixc([150, 142, 128], mul(mixc([150, 78, 56], [112, 58, 46], r), .75 + n * .45), m), m * (.6 + n * .3), .9]; }),
  ceiling: () => paint(512, 2.6, .012, (u, v) => { const n = fbm(u, v, 6), k = noise(u * 90, v * 90, 90), stain = step01(.62, .7, fbm(u + .5, v + .1, 3)); return [mul(mixc([176, 172, 162], [138, 118, 88], stain * .5), .9 + n * .15), .4 + k * .4, .95]; }),
  parquet: () => paint(1024, 1.44, .008, (u, v) => {
    const row = Math.floor(v * 12), x = u * 2 + hash(row, 3) * 2, id = hash(Math.floor(x) % 2, row + 11), fy = v * 12 - row, fx = x - Math.floor(x), gap = Math.min(step01(0, .05, fy), step01(1, .95, fy), step01(0, .005, fx), step01(1, .995, fx));
    const g = grain(u * 1.3 + id, v, 60 + Math.floor(id * 4) * 8), wear = fbm(u, v, 7); return [mul(mixc([92, 58, 36], [142, 96, 60], id * .6 + g * .3), (.35 + gap * .65) * (.85 + wear * .25)), gap * .8 + g * .12, .38 + wear * .35 + (1 - gap) * .3];
  }),
  lino: () => paint(512, 1.2, .004, (u, v) => { const [m, r, x, y] = tiles(u, v, 4, .008), n = fbm(u, v, 12); return [mul((x + y) % 2 ? [186, 176, 150] : [112, 64, 48], (.8 + n * .28 + r * .06) * (.6 + m * .4)), .5 + m * .4, .32 + n * .35]; }),
  bathfloor: () => paint(512, .8, .01, (u, v) => { const [m, r] = tiles(u, v, 14, .06), n = fbm(u, v, 6); return [mul(mixc([84, 80, 74], r > .86 ? [48, 74, 78] : [166, 170, 160], m), .82 + r * .14 + n * .12), m, m ? .25 + n * .25 : .9]; }),
  terrazzo: () => paint(1024, 1.6, .003, (u, v) => { const s = Math.max(step01(.66, .74, noise(u * 90, v * 90, 90)), step01(.72, .8, noise(u * 46 + 9, v * 46, 46))), t = hash(Math.floor(u * 45), Math.floor(v * 45)), n = fbm(u, v, 5); return [mul(mixc([122, 116, 106], t > .5 ? [70, 62, 58] : [168, 142, 118], s), .72 + n * .4), .5, .34 + n * .4]; }),
  felt: () => paint(1024, 5.5, .012, (u, v) => { const n = fbm(u, v, 5), k = noise(u * 420, v * 420, 420), row = v * 5.5, s = Math.abs(row - Math.round(row)), seam = step01(.03, .012, s + noise(u * 40, v * 5, 40) * .012), wet = step01(.52, .6, fbm(u + .3, v + .7, 3) - seam * .1); return [mul(mixc([92, 96, 98], [54, 59, 63], wet), .7 + n * .3 + k * .22 * (1 - wet) - seam * .22), .45 + k * .35 * (1 - wet) + seam * .3 - wet * .25, .82 - wet * .7 + k * .06]; }), // roofing felt with rain standing on it
  carpet: () => paint(512, 1.2, .02, (u, v) => { const k = noise(u * 180, v * 180, 180), n = fbm(u, v, 6); return [mul([96, 92, 100], .7 + k * .4 + n * .2), k, .98]; }),
  wood: () => paint(512, 1, .003, (u, v) => { const g = grain(u, v, 17), n = fbm(u, v, 5); return [mul([214, 172, 132], .74 + g * .1 + n * .24), g * .5, .42 + g * .2]; }),
  painted: () => paint(512, 1.3, .006, (u, v) => { const n = fbm(u, v, 5), b = noise(u * 200, v * 5, 1000); return [mul([206, 200, 186], .88 + n * .12 + b * .025), .5 + b * .22 + n * .1, .5 + n * .14]; }), // brushed gloss paint, streaks running up and down
  oak: () => paint(1024, 1.1, .004, (u, v) => { const bend = fbm(u, v, 3, 2) * .5, a = u + bend * .05, ring = noise(a * 34, v * 1, 34), fine = noise(a * 230, v * 4, 920), pore = step01(.7, .86, noise(a * 330, v * 14, 4620)), n = fbm(u, v, 4), t = ring * .55 + fine * .3 + n * .3; return [mul(mixc([92, 58, 36], [150, 104, 66], t), 1 - pore * .16), .6 - pore * .12 + fine * .1, .5 + n * .14 + pore * .08]; }),
  cloth: () => paint(512, .5, .012, (u, v) => { const x = u * 80, y = v * 80, w = (Math.floor(x) + Math.floor(y)) % 2 ? Math.sin((x % 1) * 3.14) : Math.sin((y % 1) * 3.14), n = fbm(u, v, 5); return [mul([200, 196, 190], .62 + w * .22 + n * .24), w, .96]; }),
  metal: () => paint(256, .6, .001, (u, v) => { const n = noise(u * 4, v * 220, 880), m = fbm(u, v, 5); return [mul([200, 202, 204], .82 + n * .1 + m * .1), n * .3, .3 + n * .14 + m * .2]; }, { metalness: .55 }),
  ceramic: () => paint(256, 1, .001, (u, v) => { const n = fbm(u, v, 4); return [mul([226, 226, 220], .9 + n * .12), .5, .14 + n * .16]; })
};
