// The flat: rooms, walls, doors, furniture, bullets and path finding. Plain numbers, no drawing.
// Metres. x runs east, z runs south, y is up. A yaw of 0 looks north (toward -z).
const CEIL = 2.6;
const ROOMS = {
  corridor: { x0: -2, x1: 0, z0: -1.5, z1: 9.5 },
  hall: { x0: 0, x1: 4.6, z0: 3.3, z1: 4.9 },
  living: { x0: 4.6, x1: 10, z0: 0, z1: 4.9 },
  kitchen: { x0: 0, x1: 4.6, z0: 0, z1: 3.3 },
  bedroom: { x0: 4.6, x1: 10, z0: 4.9, z1: 8.6 },
  bathroom: { x0: 0, x1: 2.2, z0: 4.9, z1: 8.6 },
  study: { x0: 2.2, x1: 4.6, z0: 4.9, z1: 8.6 }
};
// Walls: which axis they sit on, where, their extent, thickness, kind, and the holes in them.
// Bullets stop in brick, but pass through plaster, wood, cloth and glass with less force.
const DOOR = 2.04, WALLS = [
  { axis: 'x', at: -2, from: -1.5, to: 9.5, t: .24, kind: 'brick', holes: [] },
  { axis: 'x', at: 0, from: -1.5, to: 9.5, t: .2, kind: 'brick', holes: [{ a: 3.65, b: 4.55, door: 'front' }] },
  { axis: 'x', at: 4.6, from: 0, to: 8.6, t: .12, kind: 'plaster', holes: [{ a: .9, b: 1.8 }, { a: 3.5, b: 4.7 }] },
  { axis: 'x', at: 10, from: 0, to: 8.6, t: .24, kind: 'brick', holes: [{ a: 1, b: 2.1, sill: .85 }, { a: 2.7, b: 3.8, sill: .85 }, { a: 6, b: 7.4, sill: .85 }] },
  { axis: 'x', at: 2.2, from: 4.9, to: 8.6, t: .12, kind: 'plaster', holes: [] },
  { axis: 'z', at: -1.5, from: -2, to: 0, t: .24, kind: 'brick', holes: [{ a: -1.55, b: -.45, metal: true }] },
  { axis: 'z', at: 9.5, from: -2, to: 0, t: .24, kind: 'brick', holes: [{ a: -1.475, b: -.525, metal: true }] },
  { axis: 'z', at: 0, from: 0, to: 10, t: .24, kind: 'brick', holes: [{ a: 1.8, b: 3, sill: 1.05 }, { a: 6.6, b: 8.4, sill: .85 }] },
  { axis: 'z', at: 3.3, from: 0, to: 4.6, t: .12, kind: 'plaster', holes: [{ a: 1.2, b: 2.1, door: 'kitchen' }] },
  { axis: 'z', at: 4.9, from: 0, to: 10, t: .12, kind: 'plaster', holes: [{ a: .7, b: 1.5, door: 'bathroom' }, { a: 3.1, b: 3.95, door: 'study' }, { a: 5.5, b: 6.4, door: 'bedroom' }] },
  { axis: 'z', at: 8.6, from: 0, to: 10, t: .24, kind: 'brick', holes: [{ a: 3.3, b: 4.2, sill: .95 }] }
];
// hinge: which edge; side: which way it swings (+1 or -1 along the wall's axis)
const DOORS = {
  front: { hinge: 'a', side: 1 }, kitchen: { hinge: 'b', side: -1 }, bathroom: { hinge: 'a', side: 1 },
  study: { hinge: 'b', side: 1 }, bedroom: { hinge: 'a', side: 1 }
};
// Furniture: centre x, z, then size along x, z and y. `y` lifts it off the floor, `face` is where its front points.
const FURNITURE = [
  { k: 'rug', x: 7.35, z: 2.3, w: 2.8, d: 2, h: 0 },
  { k: 'tv', x: 7.5, z: .36, w: 1.8, d: .42, h: .48, kind: 'wood' }, { k: 'sofa', x: 7.35, z: 3.35, w: 2.1, d: .9, h: .8, kind: 'cloth' },
  { k: 'coffee', x: 7.35, z: 2.05, w: 1.05, d: .55, h: .42, kind: 'wood' }, { k: 'shelf', x: 4.86, z: 2.65, w: .36, d: 1.3, h: 2, kind: 'wood' },
  { k: 'armchair', x: 9.35, z: 2.4, w: .8, d: .8, h: .8, kind: 'cloth' }, { k: 'lamp', x: 9.6, z: .45, w: .3, d: .3, h: 1.6, kind: 'cloth' },
  { k: 'plant', x: 5.05, z: .42, w: .36, d: .36, h: .5, kind: 'wood' }, { k: 'table', x: 9.45, z: 4.42, w: .8, d: .66, h: .75, kind: 'wood', top: true },
  { k: 'counter', x: 1.85, z: .41, w: 3.5, d: .58, h: .9, kind: 'wood' }, { k: 'cupboard', x: .92, z: .3, w: 1.6, d: .36, h: .72, y: 1.42, kind: 'wood' },
  { k: 'fridge', x: .46, z: 2.88, w: .64, d: .66, h: 1.75, kind: 'metal' }, { k: 'table', x: 3.5, z: 2.45, w: .95, d: .75, h: .75, kind: 'wood', top: true },
  { k: 'chair', x: 2.85, z: 2.4, w: .42, d: .42, h: .46, kind: 'wood', face: 1 }, { k: 'chair', x: 4.2, z: 2.75, w: .42, d: .42, h: .46, kind: 'wood', face: 2.6 },
  { k: 'bed', x: 7.7, z: 7.45, w: 1.65, d: 2.05, h: .56, kind: 'cloth' }, { k: 'stand', x: 6.6, z: 8.27, w: .42, d: .38, h: .5, kind: 'wood' }, { k: 'stand', x: 8.8, z: 8.27, w: .42, d: .38, h: .5, kind: 'wood' },
  { k: 'wardrobe', x: 4.98, z: 7.55, w: .6, d: 1.7, h: 2.1, kind: 'wood' }, { k: 'dresser', x: 8.5, z: 5.2, w: 1.2, d: .44, h: .85, kind: 'wood' },
  { k: 'tub', x: 1.1, z: 8.08, w: 2, d: .76, h: .56, kind: 'metal' }, { k: 'toilet', x: 1.82, z: 6.75, w: .62, d: .4, h: .42, kind: 'metal' },
  { k: 'basin', x: 1.9, z: 5.75, w: .44, d: .56, h: .84, kind: 'metal' }, { k: 'washer', x: .42, z: 7.15, w: .6, d: .6, h: .85, kind: 'metal' },
  { k: 'cot', x: 2.68, z: 7.5, w: .78, d: 1.95, h: .5, kind: 'cloth' }, { k: 'desk', x: 4.2, z: 6.9, w: .6, d: 1.25, h: .75, kind: 'wood', top: true },
  { k: 'chair', x: 3.98, z: 7.0, w: .42, d: .42, h: .46, kind: 'wood', face: 1.7 }, { k: 'boxes', x: 2.58, z: 5.35, w: .52, d: .52, h: .95, kind: 'wood' },
  { k: 'meter', x: -.18, z: 6.4, w: .16, d: .7, h: .9, y: .9, kind: 'metal' }
];
// Where people can be. The gunman walks between his posts; the neighbour hides at one spot.
const POSTS = [{ room: 'living', x: 7, z: 4.3 }, { room: 'living', x: 9.1, z: 1.3 }, { room: 'living', x: 5.9, z: 1.4 }, { room: 'kitchen', x: 3, z: 1.3 }, { room: 'kitchen', x: 1.7, z: 1.6 }, { room: 'bedroom', x: 6.3, z: 6.4 }, { room: 'bedroom', x: 9.4, z: 6.2 }, { room: 'study', x: 3.3, z: 6.1 }, { room: 'study', x: 3.4, z: 8 }, { room: 'bathroom', x: 1.05, z: 6.2 }, { room: 'hall', x: 3.6, z: 4.1 }];
const HIDES = [{ room: 'bathroom', x: 1.1, z: 7.2, yaw: 0 }, { room: 'study', x: 3.75, z: 8.1, yaw: .2 }, { room: 'bedroom', x: 9.35, z: 7.7, yaw: .8 }, { room: 'bedroom', x: 6, z: 8.1, yaw: -.1 }, { room: 'kitchen', x: .5, z: 1.4, yaw: -1.9 }, { room: 'living', x: 9.35, z: 3.25, yaw: 1.2 }];
// Where the neighbour runs when a gunman can see them, on top of the posts above.
const COVERS = [...POSTS, { x: .42, z: 4.62 }, { x: 2.7, z: 4.5 }, { x: 1.1, z: 5.5 }];
const START = { x: -1, z: 8.4, yaw: 0 };
// The lift at the north end of the corridor (its car, and where a man stands in it), and the stairs at the south end.
const LIFT = { x0: -1.6, x1: -.4, z0: -2.95, z1: -1.62, stand: { x: -1, z: -2.3, yaw: Math.PI } }, STAIRS = { x: -1, z: 9.3 };

const roomAt = (x, z) => { for (const id in ROOMS) { const r = ROOMS[id]; if (x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1) return id; } return null; };

function makeFlat() {
  const solids = [], pieces = [], doors = [], windows = [];
  const cuts = a => [...new Set(WALLS.filter(w => w.axis !== a).map(w => w.at))];
  for (const w of WALLS) {
    const put = (a, b, y0, y1) => {
      const s = w.axis === 'x' ? { x0: w.at - w.t / 2, x1: w.at + w.t / 2, z0: a, z1: b } : { x0: a, x1: b, z0: w.at - w.t / 2, z1: w.at + w.t / 2 };
      Object.assign(s, { y0, y1, kind: w.kind, axis: w.axis }); solids.push(s); pieces.push(s);
    };
    const run = (a, b, y0, y1) => { // split where another wall meets this one, so each side can match its room
      let at = a; for (const c of [...cuts(w.axis).filter(c => c > a + .01 && c < b - .01).sort((p, q) => p - q), b]) { put(at, c, y0, y1); at = c; }
    };
    let at = w.from;
    for (const h of w.holes) {
      run(at, h.a, 0, CEIL); at = h.b;
      const head = h.sill ? 2.2 : DOOR; put(h.a, h.b, head, CEIL);
      if (h.sill) { put(h.a, h.b, 0, h.sill); windows.push({ axis: w.axis, at: w.at, a: h.a, b: h.b, y0: h.sill, y1: head }); }
      if (h.door) doors.push({ id: h.door, axis: w.axis, at: w.at, t: w.t, a: h.a, b: h.b, ...DOORS[h.door], open: 0, target: 0, speed: 2.4 });
    }
    run(at, w.to, 0, CEIL);
  }
  for (const w of windows) solids.push(w.axis === 'x' ? { x0: w.at - .01, x1: w.at + .01, z0: w.a, z1: w.b, y0: w.y0, y1: w.y1, kind: 'glass' } : { x0: w.a, x1: w.b, z0: w.at - .01, z1: w.at + .01, y0: w.y0, y1: w.y1, kind: 'glass' });
  for (const [x0, x1, z0, z1] of [[LIFT.x0 - .1, LIFT.x0, LIFT.z0, LIFT.z1], [LIFT.x1, LIFT.x1 + .1, LIFT.z0, LIFT.z1], [LIFT.x0, LIFT.x1, LIFT.z0 - .1, LIFT.z0]]) solids.push({ x0, x1, z0, z1, y0: 0, y1: 2.3, kind: 'metal' });
  const lift = { open: 0, target: 0, leaves: [-1, 1].map(side => ({ side, y0: 0, y1: DOOR, z0: -1.53, z1: -1.47, kind: 'metal', lift: true })) }; solids.push(...lift.leaves); placeLift(lift);
  const exit = { x0: -1.475, x1: -.525, z0: 9.4, z1: 9.46, y0: 0, y1: DOOR, kind: 'metal' }; solids.push(exit, { x0: -1.8, x1: -.2, z0: 10.78, z1: 10.82, y0: 0, y1: CEIL, kind: 'brick' });
  solids.push({ x0: -3, x1: 11, z0: -3.1, z1: 11, y0: -.2, y1: 0, kind: 'floor' }, { x0: -3, x1: 11, z0: -3.1, z1: 11, y0: CEIL, y1: 3, kind: 'brick' });
  for (const f of FURNITURE) if (f.h) { const y = f.y || 0; solids.push({ x0: f.x - f.w / 2, x1: f.x + f.w / 2, z0: f.z - f.d / 2, z1: f.z + f.d / 2, y0: f.top ? f.h - .06 : y, y1: y + f.h, kind: f.kind, low: !!f.top, thin: ['lamp', 'plant', 'chair'].includes(f.k) }); }
  for (const d of doors) { d.solid = { kind: 'wood', door: d, y0: 0, y1: DOOR }; solids.push(d.solid); placeDoor(d); }
  return { solids, pieces, doors, windows, lift, exit };
}
function placeLift(l) { const e = l.open * l.open * (3 - 2 * l.open); for (const s of l.leaves) { s.x0 = -1 + s.side * .55 * e - (s.side < 0 ? .55 : 0); s.x1 = s.x0 + .55; } } // two leaves that slide into the wall
function placeDoor(d) { // the leaf as a box: shut in its frame, or folded back at right angles
  const s = d.solid, len = d.b - d.a, h = d.hinge === 'a' ? d.a : d.b;
  let [u0, u1, v0, v1] = [d.a, d.b, d.at - .022, d.at + .022];
  if (d.open > .55) { [u0, u1] = [h - .022, h + .022]; [v0, v1] = d.side > 0 ? [d.at, d.at + len] : [d.at - len, d.at]; }
  if (d.axis === 'x') { s.x0 = v0; s.x1 = v1; s.z0 = u0; s.z1 = u1; } else { s.x0 = u0; s.x1 = u1; s.z0 = v0; s.z1 = v1; }
}

function ray(flat, o, d, max = 40) { // everything a straight line passes through, nearest first
  const hits = [];
  for (const s of flat.solids) {
    let t0 = 0, t1 = max, n = null, miss = false;
    for (const a of ['x', 'y', 'z']) {
      if (Math.abs(d[a]) < 1e-7) { if (o[a] < s[a + '0'] || o[a] > s[a + '1']) { miss = true; break; } continue; }
      let p = (s[a + '0'] - o[a]) / d[a], q = (s[a + '1'] - o[a]) / d[a], sign = -1; if (p > q) { [p, q] = [q, p]; sign = 1; }
      if (p > t0) { t0 = p; n = { x: 0, y: 0, z: 0, [a]: sign }; } if (q < t1) t1 = q; if (t0 > t1) { miss = true; break; }
    }
    if (!miss && n) hits.push({ t: t0, out: t1, n, s });
  }
  return hits.sort((a, b) => a.t - b.t);
}
function clear(flat, a, b) { // can a see b?
  const d = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z }, l = Math.hypot(d.x, d.y, d.z) || 1; d.x /= l; d.y /= l; d.z /= l;
  return !ray(flat, a, d, l).some(h => h.s.kind !== 'glass');
}

function push(flat, p, r, height = 1.7, you = false) { // keep a circle out of walls and furniture
  for (let i = 0; i < 3; i++) for (const s of flat.solids) {
    if (s.kind === 'floor' || (s.y0 > height && !s.low) || s.y1 < .2 || (s.door && s.door.open > .5 && !(you && s.door.firm))) continue;
    const cx = Math.max(s.x0, Math.min(s.x1, p.x)), cz = Math.max(s.z0, Math.min(s.z1, p.z)), dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz);
    if (d >= r) continue;
    if (d > 1e-6) { p.x = cx + dx / d * r; p.z = cz + dz / d * r; }
    else { const o = [[p.x - s.x0, -1, 0], [s.x1 - p.x, 1, 0], [p.z - s.z0, 0, -1], [s.z1 - p.z, 0, 1]].sort((a, b) => a[0] - b[0])[0]; p.x += o[1] * (o[0] + r); p.z += o[2] * (o[0] + r); }
  }
}

// Path finding on a fine grid, then pulled tight into straight walks. Doors count as open: people open them.
const CELL = .12, GX = -2, GZ = -3, GW = 100, GH = 105;
function makeNav(flat, r = .27) {
  const block = new Uint8Array(GW * GH), S = flat.solids.filter(s => s.kind !== 'floor' && !s.door && !s.lift && s.y1 > .2 && (s.y0 < 1.7 || s.low));
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
    const x = GX + (i + .5) * CELL, z = GZ + (j + .5) * CELL;
    if (S.some(s => Math.hypot(x - Math.max(s.x0, Math.min(s.x1, x)), z - Math.max(s.z0, Math.min(s.z1, z))) < r)) block[j * GW + i] = 1;
  }
  const cell = p => { // nearest open cell
    const ci = Math.floor((p.x - GX) / CELL), cj = Math.floor((p.z - GZ) / CELL);
    for (let k = 0; k < 9; k++) for (let j = -k; j <= k; j++) for (let i = -k; i <= k; i++) if (Math.max(Math.abs(i), Math.abs(j)) === k) { const a = ci + i, b = cj + j; if (a >= 0 && b >= 0 && a < GW && b < GH && !block[b * GW + a]) return b * GW + a; }
    return -1;
  };
  const at = c => ({ x: GX + (c % GW + .5) * CELL, z: GZ + (Math.floor(c / GW) + .5) * CELL });
  const straight = (a, b) => { const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / .05); for (let i = 0; i <= n; i++) { const x = a.x + (b.x - a.x) * i / n, z = a.z + (b.z - a.z) * i / n; if (block[Math.floor((z - GZ) / CELL) * GW + Math.floor((x - GX) / CELL)]) return false; } return true; };
  return function path(from, to) {
    const a = cell(from), b = cell(to); if (a < 0 || b < 0) return null;
    const g = new Float32Array(GW * GH).fill(1e9), via = new Int32Array(GW * GH).fill(-1), open = [[0, a]], B = at(b); g[a] = 0;
    while (open.length) {
      let m = 0; for (let i = 1; i < open.length; i++) if (open[i][0] < open[m][0]) m = i;
      const [, c] = open[m]; open[m] = open[open.length - 1]; open.pop(); if (c === b) break;
      for (const [i, j, w] of [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [-1, 1, 1.414], [1, -1, 1.414], [-1, -1, 1.414]]) {
        const n = c + i + j * GW; if (block[n] || (i && j && (block[c + i] || block[c + j * GW]))) continue;
        const v = g[c] + w * CELL; if (v < g[n] - 1e-6) { g[n] = v; via[n] = c; const P = at(n); open.push([v + Math.hypot(P.x - B.x, P.z - B.z), n]); }
      }
    }
    if (a !== b && via[b] < 0) return null;
    const raw = []; for (let c = b; c >= 0; c = via[c]) raw.unshift(at(c));
    const out = [raw[0]]; let i = 0; while (i < raw.length - 1) { let k = raw.length - 1; while (k > i + 1 && !straight(raw[i], raw[k])) k--; out.push(raw[k]); i = k; }
    out.length > 1 && out.shift(); out.length_ = g[b]; return out;
  };
}
