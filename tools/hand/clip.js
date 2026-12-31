// Walks through every reload and says how deep, in millimetres, anything passes through anything else. node tools/hand/clip.js [pistol|rifle|shotgun] [step in seconds]
const { chromium } = require('playwright'), fs = require('fs'), D = __dirname + '/../../blackout/js/', only = process.argv[2], step = +process.argv[3] || .02;
(async () => {
  const b = await chromium.launch(), p = await b.newPage(); p.on('pageerror', e => console.log('ERR', String(e.stack).slice(0, 500))); await p.setContent('<body></body>');
  for (const f of ['../vendor/three.min', 'words', 'flat', 'textures', 'clothes', 'scene', 'people', 'hand-shape', 'hands', 'rifle-shape', 'shotgun-shape', 'gun']) await p.addScriptTag({ content: fs.readFileSync(D + f + '.js', 'utf8') }); await p.addScriptTag({ content: fs.readFileSync(__dirname + '/solid.js', 'utf8') });
  const rows = await p.evaluate(({ only, step }) => {
    const gun = buildPistol({}), out = [], down = v3(0, -1, 0), { left, right, firing, body, long, shot } = gun; gun.g.position.set(0, 0, 0);
    const mm = r => r.d < .0005 ? null : `${(r.d * 1000).toFixed(1)} ${r.at}`;
    const look = (name, t, frame, mags, old) => {
      gun.g.updateMatrixWorld(true); const solids = Solid.parts(frame, [...mags, ...old]), M = mags.filter(m => m.visible).flatMap(m => Solid.parts(m)), O = old.filter(m => m.visible).flatMap(m => Solid.parts(m)), L = Solid.skin(left, gun.g), R = Solid.skin(firing, gun.g), S = Solid.sleeve(left, gun.g), r = { name, t: +t.toFixed(3) };
      r.handGun = mm(Solid.worst(L, solids)); r.handHand = mm(Solid.between(L, R)); r.handMag = mm(Solid.worst(L, M)); r.sleeve = mm(Solid.worst(S, solids)); r.sleeveHand = mm(Solid.between(S, R)); r.rightMag = mm(Solid.worst(R, M)); r.dropped = mm(Solid.worst(L, O)); r.droppedRight = mm(Solid.worst(R, O));
      for (const [k, list] of [['magGun', mags], ['oldGun', old]]) for (const m of list) if (m.visible && m !== shot.shell) { const o = m.position, ax = frame === body ? MAG_AXIS : RIFLE.axis, s = o.x * ax[0] + o.y * ax[1] + o.z * ax[2], off = Math.hypot(o.x - ax[0] * s, o.y - ax[1] * s, o.z - ax[2] * s); if (off > .0012 || Math.abs(m.rotation.x) + Math.abs(m.rotation.z) > .02) { let w = { d: 0 }; for (const q of Solid.parts(m)) { const e = Solid.worst(Solid.points(q), solids); if (e.d > w.d) w = e; } if (w.d > .0005) r[k] = mm(w); } }
      out.push(r);
    };
    const set = L => { body.visible = !L; long.g.visible = L === 'rifle'; shot.g.visible = L === 'shot'; right.position.set(...L ? LONG.hand : [0, 0, 0]); firing.pose(L ? FIRING_LONG : FIRING); gun.fore = L === 'shot' ? SHOT.fore : HANDS.fore; gun.idle = false; gun.kind = L; };
    if (!only || only === 'pistol') { set(null); for (const m of ['full', 'empty']) for (let t = m === 'full' ? 0 : SEAT; t <= RELOAD.time[m]; t += step) { poseReload(gun, t, m, down); look('pistol ' + m, t, body, [gun.mag], [gun.old]); } }
    if (!only || only === 'rifle') { set('rifle'); for (const m of ['longfull', 'longempty']) for (let t = m === 'longfull' ? 0 : RIFLE.seat; t <= RELOAD.time[m]; t += step) { poseRifle(gun, t, m, down); look('rifle ' + m, t, long.g, [long.mag], [long.old]); } }
    if (!only || only === 'shotgun') { set('shot'); for (const [at, T] of [['in', SHOT.load.in], ['loop', SHOT.load.each], ['out', SHOT.load.out]]) for (let t = 0; t <= T; t += step) { poseShot(gun, { hands: 'long', kind: 'shot', load: { at, t } }); look('shotgun ' + at, t, shot.g, [shot.shell], []); } }
    return out;
  }, { only, step });
  for (const { name, t, ...r } of rows) console.log(name.padEnd(17), t.toFixed(2), Object.entries(r).filter(e => e[1]).map(([k, v]) => `${k} ${v}`).join(' | ')); await b.close();
})();
