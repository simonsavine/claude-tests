// Short tips in the first minutes, one at a time, each shown once and only when it matters. The words are COACH, in mission.js.
// main.js calls Coach.frame() once a frame while you play. Tips say nothing about who somebody is, or where.
const Coach = (() => {
  const S = UI.set, STAY = 5.5, REST = 2.5, RANK = { move: 0, loot: 1, shout: 2, seen: 2, fight: 3, hurt: 3 }; let G = null, now = null, left = 0, rest = 0;
  document.getElementById('hud').insertAdjacentHTML('beforeend', '<div id="coach" role="status"></div>'); const el = document.getElementById('coach');
  const told = id => S.tips.split(' ').includes(id);
  document.querySelector('[data-set=coach]').addEventListener('click', () => { if (S.coach) { S.tips = ''; UI.save(); } }); // switching tips back on starts them again
  function due(g, shout) { // what is worth saying at this moment, most pressing first
    const p = g.player, men = g.gunmen.filter(m => !m.away && !m.down);
    if (p.hp > 0 && p.hp < 60) return 'hurt';
    if (men.some(m => m.state === 'fight' && m.sees(g.eye()))) return 'fight';
    if (shout) return 'shout';
    if (S.seen && men.some(m => m.state !== 'fight' && m.notice > .15)) return 'seen';
    if (g.gunmen.some(m => m.down && !m.looted && !m.away && dist(p, m.p.pos) < 6 && m.sees(g.eye())) && !men.some(m => m.state === 'fight')) return 'loot';
    if (g.t > .8) return 'move'; return null;
  }
  function frame(dt, g, touch, joy, shout) {
    if (g !== G) { G = g; now = null; left = rest = 0; } if (now) { left -= dt; if (left <= 0) { now = null; rest = REST; } } else rest -= dt;
    if (S.coach && !joy && !g.over) { const id = due(g, shout), c = id && COACH[id], text = c && (touch ? S.auto && c.auto || c.touch : c.keys); if (text && !told(id) && (now ? RANK[id] > RANK[now] : rest <= 0 || RANK[id] > 2)) { now = id; left = STAY; S.tips = `${S.tips} ${id}`.trim(); UI.save(); el.textContent = T(text); } }
    const on = now && !g.over ? '1' : '0'; if (el.style.opacity !== on) el.style.opacity = on;
  }
  return { frame, get now() { return now; } };
})();
