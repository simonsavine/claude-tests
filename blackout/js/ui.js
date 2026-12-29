// The interface: the Settings and Controls pages, the menu cards, and what the screen tells you during a run.
// main.js calls UI.screen() when a menu opens, UI.hit() when your shot lands, and UI.frame() once a frame. Looks are in css/ui.css.
const UI = (() => {
  const $ = id => document.getElementById(id), KEY = 'blackout-1-ui', HTML = document.documentElement;
  // What the player can change here. told: they have played, so the menu can skip the story. health, marks, seen and way switch one part of the display off each.
  const set = { aim: 65, size: 100, show: 100, lefty: false, told: false, health: true, marks: true, seen: true, way: true };
  try { const s = JSON.parse(localStorage.getItem(KEY)) || {}; for (const k in set) if (typeof s[k] === typeof set[k]) set[k] = s[k]; } catch {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(set)); } catch {} };
  const write = (el, t) => { if (el.textContent !== t) el.textContent = t; }, flag = (el, k, on) => { if (el.classList.contains(k) !== !!on) el.classList.toggle(k, !!on); };

  // ---- settings
  function apply() {
    const fit = Math.min(set.size / 100, Math.max(.8, (HTML.clientHeight - 100) / 240)); // big buttons must still leave room for Torch and Pause above them
    HTML.style.setProperty('--k', fit.toFixed(3)); HTML.style.setProperty('--o', set.show / 100); HTML.classList.toggle('lefty', set.lefty);
    for (const id of ['aim', 'size', 'show']) $('s_' + id).value = set[id];
    for (const b of document.querySelectorAll('[data-set]')) b.setAttribute('aria-checked', set[b.dataset.set]);
  }
  for (const id of ['aim', 'size', 'show']) $('s_' + id).oninput = e => { set[id] = +e.target.value; apply(); save(); };
  for (const b of document.querySelectorAll('[data-set]')) b.onclick = () => { set[b.dataset.set] = !set[b.dataset.set]; apply(); save(); };
  addEventListener('resize', apply); apply();

  // ---- pages of the menu: '' is the menu itself
  function page(name) { $('panel').dataset.page = name; $('panel').scrollTop = 0; $('back').hidden = $('pageName').hidden = !name; $('title').hidden = !!name; $('pageName').textContent = name ? T(name === 'settings' ? 'Settings' : 'Controls') : ''; $('bControls').hidden = $('bSettings').hidden = !!name; $('pSettings').hidden = name !== 'settings'; $('pControls').hidden = name !== 'controls'; }
  $('bSettings').onclick = () => page('settings'); $('bControls').onclick = () => page('controls'); $('back').onclick = () => page('');
  $('lang').addEventListener('click', () => setTimeout(() => page('settings'))); // changing the language redraws the menu, so come back here
  page('');

  function screen(mode, run, floor, won, goal) { // a menu has just opened
    $('panel').dataset.mode = mode; page(''); if (mode === 'pause' || mode === 'end') { set.told = true; save(); } $('text').hidden = mode === 'title' && set.told; const steps = $('floors'), on = !!run && !run.hold && !run.range && (mode === 'pause' || mode === 'end'); steps.hidden = !on; steps.textContent = '';
    if (on) PLANS.forEach((p, i) => { if (p.targets) return; const li = document.createElement('li'); li.textContent = p.open ? T('Roof') : `${T('Flat')} ${p.flat}`; li.className = won || i < floor ? 'done' : i === floor ? 'here' : ''; if (i === floor && !won) li.setAttribute('aria-current', 'step'); steps.append(li); });
    $('now').hidden = !(mode === 'pause' && goal); $('nowText').textContent = goal || '';
  }

  // ---- during a run
  $('hud').insertAdjacentHTML('beforeend', '<div id="hp" role="img"><i></i></div><div id="mark"><i></i><i></i><i></i><i></i></div><div id="eyes"></div><div id="way"><i></i><span></span></div>');
  $('ammo').insertAdjacentHTML('beforeend', '<u id="rounds"></u>');
  const arcs = []; let G = null, marked = 0, kind = '', full = 0, wayOn = 0;
  function hit(what) { if (!set.marks) return; if (marked > 0 && kind === 'down' && what !== 'down') return; kind = what; marked = what === 'down' ? .55 : .3; const m = $('mark'); m.className = what; m.style.animation = 'none'; void m.offsetWidth; m.style.animation = ''; }

  function frame(dt, g, cam, floor, hold) {
    if (g !== G) { G = g; marked = full = wayOn = 0; } const p = G.player;
    marked = Math.max(0, marked - dt); $('mark').style.opacity = Math.min(1, marked * 8);
    // Health: only on screen while you are hurt, and for a moment after you have recovered.
    full = p.hp < 99.5 ? 1.6 : full - dt; const h = $('hp'); h.style.opacity = set.health && full > 0 ? Math.min(1, full * 2) : 0; h.style.setProperty('--hp', Math.max(0, p.hp / 100).toFixed(3)); flag(h, 'low', p.hp < 35); h.setAttribute('aria-label', `${T('Health')} ${Math.round(p.hp)}`);
    ammo(p); eyes(dt, p); way(dt, p, cam, floor, hold);
  }
  function ammo(p) { // a line of rounds under the count, which fills as you reload
    const long = p.hands === 'long', n = long ? p.rifle : p.mag, max = long ? 20 : 15, k = p.reload ? Math.min(1, p.reload / RELOAD.time[p.empty ? 'empty' : 'full']) : Math.min(1, n / max), v = k.toFixed(3), u = $('rounds');
    if (u.dataset.v !== v) { u.dataset.v = v; u.style.setProperty('--n', v); } flag($('ammo'), 'low', !long && !p.reload && n < 4 && p.spare > 0);
  }
  function eyes(dt, p) { // an arc towards each gunman who is looking at you. It fills as he makes you out, and turns red when he has
    let i = 0; if (set.seen && !G.over) for (const m of G.gunmen) {
      if (m.down || m.away || m.giving > 0) continue; const sure = m.state === 'fight', k = Math.min(1, m.notice); m.redFor = sure ? (m.redFor ?? .9) - dt : undefined;
      if (sure ? m.redFor <= 0 : k < .06) continue; let a = arcs[i]; if (!a) { a = arcs[i] = document.createElement('i'); $('eyes').append(a); } i++;
      a.style.transform = `rotate(${(-wrap(yawTo(p, m.p.pos) - p.yaw)).toFixed(3)}rad)`; a.style.opacity = sure ? Math.min(1, m.redFor * 3) : .35 + k * .65; a.style.setProperty('--w', `${Math.round(18 + k * 62)}px`); flag(a, 'sure', sure);
    }
    for (; i < arcs.length; i++) arcs[i].style.opacity = 0;
  }
  function place(p, floor, hold) { // where to go next, but only places you already know: never where somebody is. A floor can name its own in G.mark
    if (hold || G.over) return null; if (G.mark !== undefined) return G.mark && { y: 1.5, ...G.mark }; if (inWell(p)) return null; const N = G.neighbour, stairs = { x: -1, y: 1.5, z: 9.5 }, corridor = roomAt(p.x, p.z) === 'corridor';
    if (G.stage === 'climb' || N?.out && !N.leaving) return stairs; if (!corridor || !G.landed) return null; const f = WALLS[1].holes[0]; return { x: 0, y: 1.5, z: (f.a + f.b) / 2 };
  }
  const at = new THREE.Vector3();
  function way(dt, p, cam, floor, hold) {
    const el = $('way'), to = set.way ? place(p, floor, hold) : null, W = HTML.clientWidth, H = $('hud').clientHeight, d = to ? Math.hypot(to.x - p.x, to.z - p.z) : 0; wayOn = Math.max(0, Math.min(1, wayOn + (to && d > 1.6 ? dt : -dt) * 4)); el.style.opacity = wayOn * (G.t > (G.fresh || 0) + 9 ? .5 : 1) * (1 - p.ads * .8); if (!to) return;
    at.set(to.x, to.y, to.z).applyMatrix4(cam.matrixWorldInverse); const behind = at.z > -.05; at.applyMatrix4(cam.projectionMatrix); let x = at.x, y = at.y; if (behind) { x = x > 0 ? -1 : 1; y = 0; }
    const side = Math.min(150, W * .22), px = (x + 1) / 2 * W, qx = Math.max(side, Math.min(W - side - (W > H ? 130 : 0), px)), qy = Math.max(H * .3, Math.min(H * .55, (1 - y) / 2 * H)), off = px < qx - 1 ? 'left' : px > qx + 1 ? 'right' : '';
    el.style.transform = `translate(${qx.toFixed(1)}px,${qy.toFixed(1)}px)`; if (el.className !== off) el.className = off; write(el.lastElementChild, `${Math.round(d)}\u00a0m`);
  }
  return { set, screen, page, hit, frame };
})();
