// Menus, input, saving and the frame loop.
{
  const $ = id => document.getElementById(id), KEY = 'emberfox-1';
  let mode = 'title', w = makeWorld(0, false), done = [], falls = 0, carry = 0, last = 0, chain = 0, chainAt = 0, wait = 0, unlocked = 0;
  const keys = new Set(), touch = { x: 0, jump: false };
  const total = L => L.embers.reduce((n, e) => n + e[2], 0), got = () => w.embers.filter(e => e.got).length;
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ level: unlocked, sound: Sound.on })); } catch {} };
  try { const s = JSON.parse(localStorage.getItem(KEY)) || {}; unlocked = Math.min(LEVELS.length - 1, s.level | 0); Sound.on = s.sound !== false; } catch {}

  function panel(title, text, go, more = {}) {
    $('title').textContent = title; $('text').textContent = text; $('go').textContent = go;
    $('help').hidden = !more.help; $('again').hidden = !more.again; $('again').textContent = more.again || '';
    $('panel').hidden = false; $('hud').hidden = $('pad').hidden = true; keys.clear(); touch.x = 0; touch.jump = false; $('go').focus({ preventScroll: true });
  }
  function play() { mode = 'play'; $('panel').hidden = true; $('hud').hidden = $('pad').hidden = false; document.activeElement?.blur(); hud(); }
  function load(i) { w = makeWorld(i, i > 1); sparks = []; follow(w, 0, true); play(); }
  function pause() { if (mode !== 'play') return; mode = 'pause'; panel('Paused', w.L.tip, 'Resume', { help: true, again: 'Restart level' }); }
  function hud() {
    $('hearts').innerHTML = Array.from({ length: MAXHP }, (_, i) => `<svg viewBox="0 0 24 24" class="${i < w.p.hp ? '' : 'off'}"><path d="M12 21C5 15 2 12 2 8a5 5 0 0 1 10-2 5 5 0 0 1 10 2c0 4-3 7-10 13z" fill="#ff6b57"/></svg>`).join('');
    $('count').textContent = `${got()}/${w.embers.length}`; $('level').textContent = innerWidth < 480 ? '' : w.L.name;
  }
  function finish() {
    done[w.index] = { embers: got(), time: w.t }; falls += w.falls;
    const s = done.filter(Boolean), line = `Embers: ${got()} of ${w.embers.length}\nTime: ${clock(done[w.index].time)}`;
    if (w.index < LEVELS.length - 1) { unlocked = Math.max(unlocked, w.index + 1); save(); mode = 'next'; panel('Beacon lit', `${line}\nNext: ${LEVELS[w.index + 1].name}. ${LEVELS[w.index + 1].tip}`, 'Next level', { again: 'Replay level' }); }
    else {
      unlocked = 0; save(); mode = 'end';
      const all = s.length === LEVELS.length;
      panel('All beacons lit', all ? `The coast is bright again.\nEmbers: ${s.reduce((n, d) => n + d.embers, 0)} of ${LEVELS.reduce((n, L) => n + total(L), 0)}\nTotal time: ${clock(s.reduce((n, d) => n + d.time, 0))}\nFalls: ${falls}` : `The coast is bright again.\n${line}`, 'Play again', { again: 'Replay level' });
    }
  }
  const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

  function go() {
    Sound.start();
    if (mode === 'pause') play();
    else if (mode === 'next') load(w.index + 1);
    else if (mode === 'title') load(unlocked);
    else if (mode === 'end') { done = []; falls = 0; load(0); }
  }
  const label = () => { $('sound').textContent = `Sound: ${Sound.on ? 'on' : 'off'}`; };
  const mute = () => { Sound.on = !Sound.on; if (Sound.on) Sound.start(); label(); save(); };
  $('go').onclick = go; $('sound').onclick = mute; $('pause').onclick = pause;
  $('again').onclick = () => { if (mode === 'title') { unlocked = 0; save(); go(); } else { Sound.start(); load(w.index); } };

  const LEFT = ['ArrowLeft', 'KeyA'], RIGHT = ['ArrowRight', 'KeyD'], UP = ['Space', 'ArrowUp', 'KeyW'];
  addEventListener('keydown', e => {
    if (e.code === 'KeyM' && !e.repeat) mute();
    if (e.code === 'Escape' || e.code === 'KeyP') { if (e.repeat) return; if (mode === 'play') pause(); else if (mode === 'pause') go(); return; }
    if (mode !== 'play') return;
    if (e.code === 'KeyR' && !e.repeat && !e.ctrlKey && !e.metaKey) return load(w.index);
    if ([...LEFT, ...RIGHT, ...UP, 'ArrowDown'].includes(e.code)) { e.preventDefault(); keys.add(e.code); }
  });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', () => { keys.clear(); pause(); });
  document.addEventListener('visibilitychange', () => document.hidden && pause());
  const steer = e => { const r = $('move').getBoundingClientRect(); touch.x = e.clientX < r.left + r.width / 2 ? -1 : 1; };
  $('move').onpointerdown = e => { $('move').setPointerCapture(e.pointerId); steer(e); };
  $('move').onpointermove = e => { if (touch.x) steer(e); };
  $('move').onpointerup = $('move').onpointercancel = () => { touch.x = 0; };
  $('jump').onpointerdown = e => { $('jump').setPointerCapture(e.pointerId); touch.jump = true; };
  $('jump').onpointerup = $('jump').onpointercancel = () => { touch.jump = false; };
  addEventListener('contextmenu', e => e.preventDefault());

  const FIRE = ['#ffb347', '#ff7a3c', '#fff4dc'], DUST = ['#f5e3c8aa', '#ffffff66'];
  function react([name, x, y]) {
    if (name === 'ember') { chain = w.t - chainAt < .8 ? chain + 1 : 0; chainAt = w.t; }
    Sound.play(name, chain);
    if (name === 'ember') burst(x, y, 8, FIRE, 90);
    if (name === 'land' || name === 'jump') burst(x, y, 5, DUST, 60);
    if (name === 'flap') burst(x, y, 9, ['#bff3e2', '#fff4dc'], 100);
    if (name === 'stomp') { burst(x, y - 8, 14, ['#c23a55', '#e8687a', '#fff4dc']); cam.shake = 4; }
    if (name === 'hurt') { burst(x + 10, y + 14, 12, FIRE); cam.shake = 8; }
    if (name === 'check' || name === 'feather') burst(x, y, 22, FIRE, 130);
    if (name === 'win') { burst(x, y, 60, FIRE, 260); wait = 1.5; }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(.05, (now - last) / 1000 || 0); last = now;
    if (mode === 'play') {
      const on = list => list.some(k => keys.has(k));
      const input = { x: touch.x || on(RIGHT) - on(LEFT), jump: touch.jump || on(UP) };
      for (carry += dt; carry >= DT; carry -= DT) step(w, input);
      if (w.events.length) { w.events.splice(0).forEach(react); hud(); }
      Sound.music(w.index);
      if (w.won && (wait -= dt) < 0) finish();
    } else if (mode === 'title' && !calm.matches) w.t += dt;
    follow(w, dt); if (mode === 'title') { cam.x = w.p.x - view.w * .66; }
    draw(w, dt);
  }

  // Hosted copies hand the running game over when a new version is published.
  function boot(old) {
    if (matchMedia('(pointer:coarse)').matches) $('help').textContent = 'Slide between the arrows to move. Hold the jump button to jump higher.';
    label(); follow(w, 0, true);
    if (Number.isInteger(old?.level) && LEVELS[old.level]) { done = old.done || []; falls = old.falls | 0; load(old.level); pause(); }
    else panel('Emberfox', 'Three beacons have gone dark. Carry the flame to each one.', unlocked ? `Continue: ${LEVELS[unlocked].name}` : 'Play', { help: true, again: unlocked ? 'New game' : '' });
    requestAnimationFrame(frame);
  }
  const hot = window.claude?.hot;
  hot?.snapshot?.(() => mode === 'title' ? {} : { level: w.index, done, falls });
  if (hot?.ready) hot.ready(boot); else boot(hot?.data);
  window.emberfox = { get world() { return w; }, get mode() { return mode; }, load }; // for the console and tests
}
