// The movements posed in Blender (js/moves.js): reading them, and choosing the right one for a hit or a fall.
// people.js adds a flinch, the run and the lean onto whatever a man is doing, and steers a falling body along a fall while walls and furniture still stop it.
const Motion = (() => {
  const N = MOVES.joints.length, C = {}, out = {}, HIPS = .905; for (const k in MOVES.clips) { const [n, s] = MOVES.clips[k]; C[k] = { n, d: new Int16Array(Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer), long: (n - 1) / MOVES.fps }; }
  const other = MOVES.joints.map(k => MOVES.joints.indexOf(/R$/.test(k) ? k.slice(0, -1) + 'L' : /L$/.test(k) ? k.slice(0, -1) + 'R' : k));
  for (const k of MOVES.joints) out[k] = new THREE.Vector3();
  function at(name, t, tall = HIPS, flip = false, into = out) { // where every joint is, t seconds in, for a man this tall; flip swaps his right and left
    const { n, d } = C[name], x = Math.max(0, Math.min(n - 1, t * MOVES.fps)), a = Math.min(n - 2, Math.floor(x)), u = x - a, k = tall / HIPS / 1000, i = a * N * 3; for (let j = 0; j < N; j++) { const p = i + (flip ? other[j] : j) * 3, q = p + N * 3; into[MOVES.joints[j]].set((flip ? -k : k) * (d[p] + (d[q] - d[p]) * u), k * (d[p + 1] + (d[q + 1] - d[p + 1]) * u), k * (d[p + 2] + (d[q + 2] - d[p + 2]) * u)); }
    return into;
  }
  const fresh = () => Object.fromEntries(MOVES.joints.map(k => [k, new THREE.Vector3()])), one = fresh(), two = fresh(), sum = fresh();
  const PARTS = ['pelvis', 'neck', 'head', 'face', 'shR', 'shL', 'anR', 'anL'], turned = J => Math.atan2(J.shL.z - J.shR.z, J.shR.x - J.shL.x), bent = J => Math.atan2(-(J.neck.z - J.pelvis.z), J.neck.y - J.pelvis.y);
  function added(list, tall) { // what several movements at once add to a standing man. list: { clip, t, k, flip }. turn and bend say how far his chest went, so the weapon goes with it
    for (const k of PARTS) sum[k].set(0, 0, 0); sum.turn = sum.bend = 0;
    for (const m of list) { at(m.clip, m.t, tall, m.flip, one); at(m.clip, 0, tall, m.flip, two); for (const k of PARTS) sum[k].addScaledVector(one[k].sub(two[k]), m.k); for (const k of ['shR', 'shL', 'neck', 'pelvis']) one[k].add(two[k]); if (!m.still) { sum.turn += (turned(one) - turned(two)) * m.k; sum.bend += (bent(one) - bent(two)) * m.k; } }
    return sum;
  }
  // push: which way the bullet knocks him, seen from where he stands (x: to his right, z: backwards). side: 1 right, -1 left, 0 neither
  const flinch = (part, push, side) => { const from = side || (Math.abs(push.x) > .35 ? -Math.sign(push.x) : Math.random() < .5 ? 1 : -1), flip = from < 0; return part === 'head' ? { clip: 'head', flip } : part === 'leg' ? { clip: 'knee', flip } : part === 'arm' || Math.abs(push.x) > .75 ? { clip: 'arm', flip } : push.z < 0 ? { clip: 'behind', flip } : Math.random() < .25 ? { clip: 'arm', flip } : { clip: 'chest', flip }; };
  const fall = (part, push, side, forward) => { const { flip } = flinch('arm', push, side), r = Math.random(); return { flip, clip: part === 'head' ? 'drop' : part === 'leg' ? 'leg' : push.z < -.4 || forward ? 'front' : part === 'arm' ? 'spin' : r < .45 ? 'back' : r < .75 ? 'knees' : 'spin' }; };
  return { at, added, flinch, fall, long: k => C[k].long, fresh, HIPS };
})();
