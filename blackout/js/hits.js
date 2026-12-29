// What you see and hear when a shot lands: the mark on the crosshair, the health bar over a gunman you have hit, and your own health.
// main.js calls Hits.hit() when your shot lands on someone you can see, and Hits.frame() once a frame. Looks are in css/hits.css.
const Hits = (() => {
  const $ = id => document.getElementById(id), S = UI.set, HOLD = 4.5; // HOLD: seconds a gunman's bar stays up after your last hit
  const write = (el, k, v) => { if (el.dataset[k] !== v) { el.dataset[k] = v; el.style.setProperty(`--${k}`, v); } }, flag = (el, k, on) => { if (el.classList.contains(k) !== !!on) el.classList.toggle(k, !!on); };
  $('hud').insertAdjacentHTML('beforeend', '<div id="foes"></div><div id="mark"><s></s><i></i><i></i><i></i><i></i></div>');
  $('hud').insertAdjacentHTML('beforeend', '<div id="hp" role="img"><u></u><i></i><b></b></div>');

  // ---- the mark. head: gold, plate: steel blue and blunt, down: red with a ring. A lesser hit never covers a man going down
  const LASTS = { hit: .34, plate: .34, head: .5, down: .75 }, RANK = { hit: 0, plate: 0, head: 1, down: 2 }; let G = null, left = 0, kind = 'hit', combo = 0;
  function hit(m, what, part) {
    if (what === 'down') m.lastPart = part; const k = what === 'down' ? 'down' : what === 'plate' ? 'plate' : part === 'head' ? 'head' : 'hit'; m.barFor = k === 'down' ? 1.1 : HOLD; m.struck = 1;
    if (!S.marks) return; Sound.play(k === 'down' ? part === 'head' ? 'markdownhead' : 'markdown' : `mark${k}`); if (left > .1 && RANK[k] < RANK[kind]) return;
    combo = left > 0 && k === kind ? Math.min(3, combo + 1) : 0; kind = k; left = LASTS[k]; const el = $('mark'); el.className = k === 'down' && part === 'head' ? 'down skull' : k; el.style.setProperty('--grow', 1 + combo * .12); for (const e of [el, ...el.children]) { e.style.animation = 'none'; } void el.offsetWidth; for (const e of [el, ...el.children]) e.style.animation = '';
  }

  // ---- a bar over each gunman you have hit. It is only there while you can see him, so it never gives away someone behind a wall
  const bars = new Map(), at = new THREE.Vector3(), eye = new THREE.Vector3();
  function drop(m) { bars.get(m)?.remove(); bars.delete(m); }
  function over(dt, cam, flat) {
    for (const m of bars.keys()) if (!G.gunmen.includes(m)) drop(m); const W = $('hud').clientWidth, H = $('hud').clientHeight; eye.setFromMatrixPosition(cam.matrixWorld);
    for (const m of G.gunmen) {
      if (!(m.barFor > 0) || !S.bars) { if (bars.has(m)) drop(m); continue; } m.barFor -= dt; m.struck = Math.max(0, (m.struck || 0) - dt * 5); const hp = Math.max(0, Math.min(1, m.hp / 100)); m.trail = Math.max(hp, (m.trail ?? 1) - dt * (m.struck > 0 ? 0 : 1.3));
      const h = m.p.J.head, seen = !m.away && !m.gave && clear(flat, eye, { x: h.x, y: h.y, z: h.z }); m.barSeen = Math.max(0, Math.min(1, (m.barSeen || 0) + (seen ? dt * 14 : -dt * 7)));
      let el = bars.get(m); if (!el) { if (!seen) continue; el = document.createElement('div'); el.innerHTML = '<u></u><i></i>'; if (m.plate) el.className = 'plate'; $('foes').append(el); bars.set(m, el); }
      const d = at.set(h.x, h.y + .24, h.z).distanceTo(eye); at.project(cam); const on = at.z < 1 && Math.abs(at.x) < 1.1; el.style.opacity = on ? (m.barSeen * Math.min(1, m.barFor * 2.5)).toFixed(2) : 0; if (!on) continue;
      const w = Math.round(Math.max(38, Math.min(84, 190 / Math.max(1, d)))); el.style.transform = `translate(${((at.x + 1) / 2 * W - w / 2).toFixed(1)}px,${Math.max(8, (1 - at.y) / 2 * H).toFixed(1)}px)`; el.style.width = `${w}px`;
      write(el, 'hp', hp.toFixed(3)); write(el, 'was', m.trail.toFixed(3)); flag(el, 'low', hp < .35); flag(el, 'struck', m.struck > .4);
    }
  }

  // ---- your own health: always there, with the part you have just lost showing in red before it drains away
  let was = 1, shown = 1, last = 100;
  function mine(dt, p) {
    const hp = Math.max(0, Math.min(1, p.hp / 100)), el = $('hp'); el.hidden = !S.health; if (!S.health) return; was = hp >= was ? hp : p.hurt < .45 ? was : Math.max(hp, was - dt * .9); if (hp >= was) was = hp; shown += (hp - shown) * Math.min(1, dt * 18); if (Math.abs(shown - hp) < .002) shown = hp;
    write(el, 'hp', shown.toFixed(3)); write(el, 'was', was.toFixed(3)); flag(el, 'low', p.hp < 35); flag(el, 'mend', p.hp < 99.5 && p.hp > last + 1e-4); flag(el, 'hit', p.hurt < .25); flag(el, 'full', p.hp >= 99.5); last = p.hp;
    const n = String(Math.ceil(p.hp)); if (el.lastElementChild.textContent !== n) { el.lastElementChild.textContent = n; el.setAttribute('aria-label', `${T('Health')} ${n}`); }
  }

  function frame(dt, g, cam, flat) {
    if (g !== G) { G = g; left = 0; was = shown = Math.max(0, g.player.hp / 100); for (const m of [...bars.keys()]) if (!g.gunmen.includes(m)) drop(m); }
    left = Math.max(0, left - dt); $('mark').style.opacity = Math.min(1, left * 7); mine(dt, g.player); over(dt, cam, flat);
  }
  return { hit, frame, bars };
})();
