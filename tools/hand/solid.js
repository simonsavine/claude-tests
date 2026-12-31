// Runs in the page, for clip.js and refit.js: how deep the hands, sleeves and magazines sit inside the guns and inside each other, in metres.
const Solid = (() => {
  const inv = new THREE.Matrix4(), q = new THREE.Vector3(), S = [];
  const closed = m => m.isMesh && !m.isSkinnedMesh && !/Circle|Plane|Ring/.test(m.geometry.type) && !(m.geometry.type === 'CylinderGeometry' && m.geometry.parameters?.openEnded) && !m.material.transparent;
  const of = m => m.userData.solid ||= (() => { const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry, p = g.attributes.position.array; m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox; return { p, b }; })();
  function depth(m, x, y, z, far) { // how far inside this closed mesh a point is (0 when outside, or with `far` minus the distance to it); m.matrixWorld must be fresh
    const { p, b } = of(m); inv.copy(m.matrixWorld).invert(); q.set(x, y, z).applyMatrix4(inv); if (!far && !b.containsPoint(q)) return 0; let n = 0, best = 1e9; const X = q.x, Y = q.y + 1.3e-6, Z = q.z + 1.7e-6;
    for (let i = 0; i < p.length; i += 9) {
      const ax = p[i] - X, ay = p[i + 1] - Y, az = p[i + 2] - Z, bx = p[i + 3] - X, by = p[i + 4] - Y, bz = p[i + 5] - Z, cx = p[i + 6] - X, cy = p[i + 7] - Y, cz = p[i + 8] - Z;
      const u = by * cz - bz * cy, v = cy * az - cz * ay, w = ay * bz - az * by; if ((u >= 0 && v >= 0 && w >= 0) || (u <= 0 && v <= 0 && w <= 0)) { const s = u + v + w; if (s && (ax * u + bx * v + cx * w) / s > 0) n += Math.sign(s); }
      const e1x = bx - ax, e1y = by - ay, e1z = bz - az, e2x = cx - ax, e2y = cy - ay, e2z = cz - az, a = e1x * e1x + e1y * e1y + e1z * e1z, bb = e1x * e2x + e1y * e2y + e1z * e2z, c = e2x * e2x + e2y * e2y + e2z * e2z, d = e1x * ax + e1y * ay + e1z * az, e = e2x * ax + e2y * ay + e2z * az, det = a * c - bb * bb; // nearest point of the triangle
      let s = det > 1e-20 ? (bb * e - c * d) / det : 0, t = det > 1e-20 ? (bb * d - a * e) / det : 0; const D = (s, t) => { const x = ax + s * e1x + t * e2x, y = ay + s * e1y + t * e2y, z = az + s * e1z + t * e2z; return x * x + y * y + z * z; }, k = v => v < 0 ? 0 : v > 1 ? 1 : v;
      best = Math.min(best, s >= 0 && t >= 0 && s + t <= 1 && det > 1e-20 ? D(s, t) : Math.min(D(k(-d / (a || 1)), 0), D(0, k(-e / (c || 1))), (() => { const o = k((a + d - bb - e) / ((a - 2 * bb + c) || 1)); return D(1 - o, o); })()));
    }
    return n ? Math.sqrt(best) : far ? -Math.sqrt(best) : 0;
  }
  const H = handShape || (new Hand(skinMaterial(), sleeveMaterial()), handShape), G = H.geo.attributes, ids = []; for (let i = 0; i < G.position.count; i += 3) ids.push(i);
  const own = ids.map(i => { let k = 0; for (let j = 1; j < 4; j++) if (G.skinWeight.getComponent(i, j) > G.skinWeight.getComponent(i, k)) k = j; return H.names[G.skinIndex.getComponent(i, k)]; }), pad = ids.map(i => [G.fin.getX(i), G.fin.getY(i), G.fin.getZ(i)]);
  function skin(hand, gun) { // the hand's points and normals in gun space
    const inside = new THREE.Matrix4().copy(gun.matrixWorld).invert(), M = H.names.map((n, i) => new THREE.Matrix4().multiplyMatrices(inside, hand.b[n].matrixWorld).multiply(H.bind[i])), P = new Float32Array(ids.length * 3), N = new Float32Array(ids.length * 3);
    ids.forEach((v, i) => { const x = G.position.getX(v), y = G.position.getY(v), z = G.position.getZ(v), a = G.normal.getX(v), b = G.normal.getY(v), c = G.normal.getZ(v); for (let j = 0; j < 4; j++) { const w = G.skinWeight.getComponent(v, j); if (!w) continue; const e = M[G.skinIndex.getComponent(v, j)].elements; for (let r = 0; r < 3; r++) { P[i * 3 + r] += w * (e[r] * x + e[4 + r] * y + e[8 + r] * z + e[12 + r]); N[i * 3 + r] += w * (e[r] * a + e[4 + r] * b + e[8 + r] * c); } } });
    return { P, N, own };
  }
  function sleeve(hand, gun) { // the outside of the sleeve
    const s = hand.sleeve, a = s.geometry.attributes.position, m = new THREE.Matrix4().copy(gun.matrixWorld).invert().multiply(s.matrixWorld), P = [], v = new THREE.Vector3(); for (let i = 41 * 14; i < a.count; i += 7) { v.fromBufferAttribute(a, i).applyMatrix4(m); P.push(v.x, v.y, v.z); } return { P, own: P.map(() => 'sleeve') };
  }
  const worst = (A, meshes, tol = 0) => { let d = 0, at = '', sum = 0; for (let i = 0; i < A.P.length; i += 3) for (const m of meshes) { const k = depth(m, A.P[i], A.P[i + 1], A.P[i + 2]); if (k > d) { d = k; at = A.own[i / 3]; } if (k > tol) sum += (k - tol) ** 2; } return { d, at, sum }; };
  const between = (A, B, tol = 0) => { let d = 0, at = '', sum = 0; const n = B.P.length, c = [9, 9, 9, -9, -9, -9]; for (let i = 0; i < n; i++) { const r = i % 3; c[r] = Math.min(c[r], B.P[i]); c[r + 3] = Math.max(c[r + 3], B.P[i]); } // two hands: nearest point of the other one, and which side of its skin you are on
    for (let i = 0; i < A.P.length; i += 3) { const x = A.P[i], y = A.P[i + 1], z = A.P[i + 2]; if (x < c[0] || y < c[1] || z < c[2] || x > c[3] || y > c[4] || z > c[5]) continue; let b = 1e9, j = 0; for (let k = 0; k < n; k += 3) { const u = (x - B.P[k]) ** 2 + (y - B.P[k + 1]) ** 2 + (z - B.P[k + 2]) ** 2; if (u < b) { b = u; j = k; } } const s = -((x - B.P[j]) * B.N[j] + (y - B.P[j + 1]) * B.N[j + 1] + (z - B.P[j + 2]) * B.N[j + 2]); if (s > .45 * Math.sqrt(b)) { if (s > d) { d = s; at = A.own[i / 3] + '/' + B.own[j / 3]; } if (s > tol) sum += (s - tol) ** 2; } } return { d, at, sum }; };
  const points = m => { const a = m.geometry.attributes.position, P = [], v = new THREE.Vector3(); for (let i = 0; i < a.count; i += 3) { const c = [0, 1, 2].map(k => new THREE.Vector3().fromBufferAttribute(a, Math.min(a.count - 1, i + k)).applyMatrix4(m.matrixWorld)); for (const [f, g] of [[0, 0], [1, 0], [0, 1], [.33, .33], [.5, 0], [0, .5], [.5, .5], [.7, .15], [.15, .7], [.15, .15]]) { v.copy(c[0]).multiplyScalar(1 - f - g).addScaledVector(c[1], f).addScaledVector(c[2], g); P.push(v.x, v.y, v.z); } } return { P, own: P.map(() => 'mag') }; }; // spread over a magazine's surface
  const parts = (o, skip = []) => { const L = []; const go = x => { if (skip.includes(x)) return; if (closed(x)) L.push(x); x.children.forEach(go); }; go(o); return L; };
  return { skin, sleeve, worst, between, points, parts, depth, own, pad, H };
})();
