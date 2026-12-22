{
const C = Coach, $ = i => document.getElementById(i);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`);
const num = x => Number.isFinite(+x) ? String(Math.round(+x * 100) / 100) : '';
const today = () => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(x => String(x).padStart(2, '0')).join('-'); };
const nice = (d, o = { weekday: 'short', day: 'numeric', month: 'short' }) => new Date(d + 'T12:00').toLocaleDateString(/^en/.test(navigator.language) ? navigator.language : 'en-GB', o);
const later = n => { const d = new Date(); d.setDate(d.getDate() + n); return nice([d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-'), { month: 'long', year: 'numeric' }); };

/* ---------- storage: the person's private rows when signed in, else this browser ---------- */
const docs = new Map(); let col = null, writing = new Map(), notice = '';
const LOCAL = 'powerbuilding-log';
const keepLocal = () => { try { localStorage.setItem(LOCAL, JSON.stringify([...docs])); return true; } catch { return false; } };
// One write at a time per row; a newer value waits for the one in flight.
async function push(id) {
  if (writing.has(id)) { writing.set(id, true); return; } writing.set(id, false);
  let ok = true; try { const v = docs.get(id); v ? await col.doc(id).set(JSON.parse(JSON.stringify(v))) : await col.doc(id).delete(); } catch (e) { ok = false; }
  const again = writing.get(id); writing.delete(id); if (again) return push(id);
  if (!ok) say('That didn’t save. Check your connection.', 'Try again', () => push(id));
}
function put(id, v) { v ? docs.set(id, v) : docs.delete(id); if (col) push(id); else if (!keepLocal()) say('This browser is not letting the page save.'); }
let pendingDraft; const putDraft = () => { clearTimeout(pendingDraft); pendingDraft = setTimeout(flushDraft, 700); };
const flushDraft = () => { if (pendingDraft) { clearTimeout(pendingDraft); pendingDraft = 0; put('draft', draft); } };
addEventListener('pagehide', flushDraft); document.addEventListener('visibilitychange', () => document.hidden && flushDraft());

function useLocal(why) { notice = why; try { for (const [k, v] of JSON.parse(localStorage.getItem(LOCAL) || '[]')) docs.set(k, v); } catch {} begin(); }
async function open() {
  if (!window.claude?.use) return useLocal('Your log is saved in this browser only.');
  let settled = false; const slow = setTimeout(() => { if (!settled) trouble(); }, 12000);
  try {
    const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]), id = db && user && await user.id(); if (settled) return;
    if (!id) { settled = true; clearTimeout(slow); return useLocal('You are not signed in, so your log is saved in this browser only.'); }
    const c = db.collection('data/users/' + id);
    c.onSnapshot(s => {
      if (!settled && s.metadata?.fromCache && !s.docs.length) return; // an empty cache is not an empty log
      let changed = false; const seen = new Set();
      for (const d of s.docs) { seen.add(d.id); if (writing.has(d.id) || (d.id === 'draft' && pendingDraft)) continue; const v = JSON.parse(JSON.stringify(d.data())); if (JSON.stringify(sorted(v)) !== JSON.stringify(sorted(docs.get(d.id)))) { docs.set(d.id, v); changed = true; } }
      if (!s.metadata?.fromCache) for (const k of [...docs.keys()]) if (!seen.has(k) && !writing.has(k) && !(k === 'draft' && pendingDraft)) { docs.delete(k); changed = true; }
      if (!settled) { settled = true; clearTimeout(slow); col = c; begin(); } else if (changed && !$('main').contains(document.activeElement)) { draft = docs.get('draft') || null; render(); }
    }, () => { if (!settled) trouble(); });
  } catch { if (!settled) trouble(); }
  function trouble() { settled = true; clearTimeout(slow); $('stage').innerHTML = '<h1>Couldn’t open your log</h1><p class="sub">Your saved workouts are not lost. The page just can’t reach them right now.</p><div class="acts"><button class="go" id="again">Try again</button></div>'; $('again').onclick = () => { $('stage').innerHTML = '<h1>Opening your log</h1>'; docs.clear(); open(); }; }
}
const sorted = v => Array.isArray(v) ? v.map(sorted) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, sorted(v[k])])) : v;

/* ---------- state ---------- */
let P, st, draft = null, choose = null, finished = null, editing = false, rest = null;
const log = () => [...docs.values()].filter(d => d.type === 'w' || d.type === 'max');
const refresh = () => { P = docs.get('profile'); if (P) st = C.replay(P, log()); };
const view = () => ['progress', 'history', 'plan'].includes(location.hash.slice(1)) ? location.hash.slice(1) : 'train';
function begin() { draft = docs.get('draft') || null; editing = !!draft?.id; render(); }
const uid = () => 'w-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

/* ---------- barbell drawing, plates to scale by size ---------- */
const PC = { kg: { 25: ['#c4122b', 92, 15], 20: ['#1f56b3', 92, 13], 15: ['#f3c22b', 82, 11], 10: ['#2c8a4b', 68, 10], 5: ['#f7f4ee', 50, 8], 2.5: ['#c4122b', 40, 7], 1.25: ['#8f8a84', 32, 6] }, lb: { 45: ['#1f56b3', 92, 14], 35: ['#f3c22b', 82, 12], 25: ['#2c8a4b', 68, 10], 10: ['#f7f4ee', 50, 8], 5: ['#c4122b', 40, 7], 2.5: ['#8f8a84', 32, 6] } };
function barbell(w, bar, u) {
  const p = C.plates(w || bar, bar, u) || { list: [] }, mid = 400, y = 62; let s = '';
  for (const d of [-1, 1]) {
    let x = 196; s += `<rect x="${d < 0 ? mid - 370 : mid + 190}" y="${y - 7}" width="180" height="14" rx="3" fill="#8d8b88"/><rect x="${d < 0 ? mid - 370 : mid + 190}" y="${y - 7}" width="180" height="5" rx="2" fill="#c9c7c3"/><rect x="${mid + d * 190 - 5}" y="${y - 13}" width="10" height="26" rx="2" fill="#5d5a57"/>`;
    for (const q of p.list) { const [c, h, t] = PC[u][q], X = d > 0 ? mid + x : mid - x - t; s += `<rect x="${X}" y="${y - h * .62}" width="${t}" height="${h * 1.24}" rx="3" fill="${c}" stroke="#1b1613" stroke-width="1.5"/><rect x="${X + 2}" y="${y - h * .62 + 3}" width="2.5" height="${h * 1.24 - 6}" fill="#fff" opacity=".35"/>`; x += t + 1; }
    if (p.list.length) s += `<rect x="${d > 0 ? mid + x + 1 : mid - x - 10}" y="${y - 12}" width="9" height="24" rx="2" fill="#1b1613"/>`;
  }
  return `<svg class="bar" viewBox="20 0 760 128" role="img" aria-label="Barbell loaded to ${num(w)} ${u}"><rect x="40" y="119" width="720" height="5" rx="2.5" fill="#9a6a34" opacity=".55"/><rect x="${mid - 190}" y="${y - 4}" width="380" height="8" fill="#a5a29e"/><rect x="${mid - 190}" y="${y - 4}" width="380" height="3" fill="#d9d7d3"/><g fill="#77736f"><rect x="${mid - 130}" y="${y - 4}" width="80" height="8" opacity=".5"/><rect x="${mid + 50}" y="${y - 4}" width="80" height="8" opacity=".5"/></g>${s}</svg>`;
}
const side = (w, bar, u) => { const p = C.plates(w, bar, u); if (!p) return 'Lighter than the bar'; return (p.list.length ? `Each side: ${p.list.join(' + ')}` : 'Empty bar') + (p.over ? `, ${p.over} ${u} short` : ''); };
const isBar = i => i.kind !== 'acc';
const stage = h => $('stage').innerHTML = h, main = h => $('main').innerHTML = h;

/* ---------- views ---------- */
function render() {
  refresh(); $('nav').hidden = !P; const v = view();
  for (const a of $('nav').children) a.toggleAttribute('aria-current', a.hash === '#' + v);
  if (!P) return setup(); ({ train, progress, history, plan })[v]();
  if (notice) $('main').insertAdjacentHTML('beforeend', `<p class="note" style="margin-top:32px">${esc(notice)}</p>`);
}

const REPS = Array.from({ length: 10 }, (_, i) => i + 1);
function setup() {
  stage(`<h1>Get stronger, get bigger</h1><p class="sub">Tell the coach what you lift now. It writes every session, then adjusts the weights from what you log.</p><div id="preview">${barbell(100, 20, 'kg')}</div>`);
  main(`<form id="setup" novalidate><h2>Your recent best sets</h2><p style="margin-top:6px;max-width:64ch">Use an honest set from the last month or so, not an old record. If you have never done a lift, put a light weight you could do five times.</p>
  <div class="form">${Object.entries(C.LIFTS).map(([k, n]) => `<fieldset><legend>${n}</legend><div class="pair"><label>Weight<input type="number" inputmode="decimal" min="1" step="any" id="w-${k}"></label><label>Reps<select id="r-${k}">${REPS.map(r => `<option ${r === 5 ? 'selected' : ''}>${r}</option>`).join('')}</select></label></div></fieldset>`).join('')}</div>
  <div class="form" style="margin-top:28px"><label>Units<select id="unit"><option value="kg">Kilograms</option><option value="lb">Pounds</option></select></label><label>Training days a week<select id="days"><option value="3">3 days</option><option value="4" selected>4 days</option><option value="5">5 days</option></select></label><label>Bar weight<input type="number" inputmode="decimal" id="barw" value="20" min="0" step="any"></label></div>
  <p class="err" id="err" role="alert"></p><div class="acts"><button class="go">Write my first block</button></div>
  <p style="margin-top:24px;color:var(--soft);font-size:15px;max-width:66ch">This suits people who already know how to do these lifts. If you are new to them, injured, or have a health condition, get someone qualified to look at you first.</p></form>`);
  const paint = () => { const u = $('unit').value, w = parseFloat(document.activeElement?.id?.startsWith('w-') ? document.activeElement.value : $('w-squat').value); $('preview').innerHTML = barbell(w || (u === 'kg' ? 100 : 225), parseFloat($('barw').value) || 0, u); };
  $('setup').oninput = paint; $('unit').onchange = () => { $('barw').value = $('unit').value === 'kg' ? 20 : 45; paint(); };
  $('setup').onsubmit = e => { e.preventDefault(); const start = {}; for (const k in C.LIFTS) { const w = parseFloat($('w-' + k).value); if (!(w > 0 && w < 2000)) { $('err').textContent = `Add a weight for the ${C.LIFTS[k].toLowerCase()}.`; $('w-' + k).focus(); return; } start[k] = Math.round(C.e1rm(w, +$('r-' + k).value) * 2) / 2; }
    put('profile', { type: 'profile', u: $('unit').value, days: +$('days').value, bar: Math.max(0, parseFloat($('barw').value) || 0), start, goal: {}, swaps: {}, since: today() }); location.hash = 'train'; render(); scrollTo(0, 0); };
}

function coachSays(w) {
  const out = []; if (!st.workouts.length) out.push('This is your first session. The weights come from the sets you entered, and they are deliberately a little easy. Log what really happens and the next ones will fit you better.');
  else {
    const gap = C.dayNo(today()) - C.dayNo(st.lastDate); const eased = st.log.some(x => x.type === 'max' && x.date >= st.lastDate && x.ease);
    if (gap >= 14 && !eased) out.push(`It has been ${gap} days since your last session. Coming back about 10% lighter is safer, and you will be back to these weights within a couple of weeks.<br><button data-do="ease" style="margin-top:10px">Take 10% off</button>`);
  }
  out.push(C.WEEKS[w.week].say);
  const m = w.items.find(i => i.kind === 'main'); if (m) { const prev = [...st.workouts].reverse().find(x => x.id !== w.id && st.changes[x.id]?.some(c => c.lift === m.lift)), c = prev && st.changes[prev.id].find(c => c.lift === m.lift);
    if (c) out.push(c.rated ? `Your last top ${m.ex.toLowerCase()} set was ${num(c.set.w)} × ${c.set.r}${c.after > c.before ? `, better than planned, so today works from a max of ${num(c.after)} instead of ${num(c.before)}` : c.after < c.before ? `, harder than planned, so today works from ${num(c.after)} instead of ${num(c.before)}` : ', right on plan'}.` : `You did not rate your last top ${m.ex.toLowerCase()} set, so the weights have not moved. Tell me how many reps you had left and I can adjust.`); }
  return out.map(x => `<p>${x}</p>`).join('');
}

function train() {
  if (finished) return summary();
  const pos = choose || st.next, w = draft || C.build(P, st, pos), live = !!draft;
  hero(w, live);
  main(`${live ? '' : `<div class="say">${coachSays(w)}</div>`}
  ${live ? `<div style="max-width:220px"><label>Date<input type="date" id="date" value="${esc(w.date)}" max="${today()}"></label></div>` : ''}
  ${w.items.map((it, i) => exercise(it, i, live, w)).join('')}
  ${live ? `<label style="margin-top:22px">Notes<textarea id="note" placeholder="How it felt, what to change">${esc(w.note)}</textarea></label><div class="acts"><button class="go" data-do="finish">${editing ? 'Save changes' : 'Finish session'}</button><button class="txt" data-do="discard">${editing ? 'Cancel editing' : 'Discard session'}</button></div>`
    : `<div class="acts"><button class="go" data-do="start">Start session</button><a href="#plan" style="color:inherit">Train a different day</a></div>`}`);
}
function hero(w = draft, live = true) {
  let i = w.items.findIndex(x => isBar(x) && x.sets.some(s => !s.done)); if (i < 0) i = w.items.findIndex(isBar);
  const head = `<h1>${esc(w.title)}</h1><p class="sub">Block ${w.block}, week ${w.week} of 4: ${C.WEEKS[w.week].name.toLowerCase()}${live && editing ? '. You are editing a saved session.' : ''}</p>`;
  if (i < 0) return stage(head + barbell(0, P.bar, P.u)); const it = w.items[i], s = it.sets.find(s => !s.done) || it.sets[0];
  stage(`${head}<div aria-live="polite">${barbell(s.w, P.bar, P.u)}<div class="lift"><b>${num(s.w)} ${P.u} × ${num(s.r)}</b><span>${esc(it.ex)}${s.top ? `, leave ${s.plan} in reserve` : ''}</span><span>${esc(side(s.w, P.bar, P.u))}</span></div></div>${live ? '' : '<div class="acts" style="margin-top:16px"><button class="go" data-do="start">Start session</button></div>'}`);
}
function exercise(it, i, live, w) {
  const top = it.sets.find(s => s.top), warm = it.kind === 'main' ? C.warmup(it.sets[0].w, P.bar, P.u) : [];
  const how = it.kind === 'main' ? (top ? `One top set, then ${it.sets.length - 1} lighter sets. Stop the top set when you have ${top.plan} good rep${top.plan > 1 ? 's' : ''} left.` : 'Light, crisp sets. Move the bar fast.') : it.kind === 'vol' ? 'Practice sets at a moderate weight. Every rep should look the same.' : it.why;
  if (!live) return `<section class="ex"><div><h3>${esc(it.ex)}</h3></div><div><strong>${setsLine(it, true)}</strong><p>${esc(how)}</p></div></section>`;
  return `<section class="ex" data-i="${i}"><div><h3>${esc(it.ex)}</h3><p>${esc(how)}</p>${warm.length ? `<p>Warm up: ${warm.map(([a, r]) => `${num(a)} × ${r}`).join(', ')}</p>` : ''}
  <div class="tools"><button class="txt" data-do="addset">Add set</button>${it.sets.length > 1 ? '<button class="txt" data-do="dropset">Remove set</button>' : ''}${it.kind === 'acc' && !editing && !it.sets.some(s => s.done) ? `<select data-swap aria-label="Swap ${esc(it.ex)}" id="swap-${i}" style="width:auto;max-width:100%">${C.swaps(it.slot).map(x => `<option ${x === it.ex ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select>` : ''}</div></div>
  <div><div class="set h"><span></span><span style="text-align:center">${C.BODYWEIGHT.has(it.ex) ? 'Added ' : ''}${P.u}</span><span style="text-align:center">Reps</span><span></span></div>${it.sets.map((s, j) => setRow(it, s, i, j)).join('')}</div></section>`;
}
const setRow = (it, s, i, j) => `<div class="set ${s.done ? 'done' : ''}" data-j="${j}"><span>${s.top ? 'Top set' : 'Set ' + (j + 1)}</span><input type="number" inputmode="decimal" min="0" step="any" id="w${i}-${j}" data-f="w" aria-label="${esc(it.ex)} set ${j + 1} weight" value="${s.w == null ? '' : num(s.w)}"><input type="number" inputmode="numeric" min="0" step="1" id="r${i}-${j}" data-f="r" aria-label="${esc(it.ex)} set ${j + 1} reps" value="${num(s.r)}"><button data-do="tick" aria-pressed="${s.done}">${s.done ? 'Done ✓' : 'Log'}</button></div>${s.top && s.done ? `<div class="rir" data-j="${j}"><p>How many more reps could you have done?</p>${[0, 1, 2, 3, 4, 5].map(n => `<button data-rir="${n}" aria-pressed="${s.rir === n}">${n === 5 ? '5+' : n}</button>`).join('')}</div>` : ''}`;
function setsLine(it, plan) {
  const s = plan ? it.sets : it.sets.filter(x => x.done && x.r > 0), g = []; for (const x of s) { const l = g[g.length - 1]; if (l && l.w === x.w && l.r === x.r && !l.top) l.n++; else g.push({ ...x, n: 1 }); }
  return g.map(x => `${x.w == null ? 'pick a weight' : C.BODYWEIGHT.has(it.ex) ? (x.w ? `+${num(x.w)} ${P.u}` : 'bodyweight') : num(x.w) + ' ' + P.u} × ${x.r}${x.n > 1 ? `, ${x.n} sets` : ''}${!plan && x.rir != null ? ` (${x.rir === 5 ? '5+' : x.rir} left)` : ''}`).join('; ');
}

function summary() {
  const w = st.workouts.find(x => x.id === finished); if (!w) { finished = null; return train(); }
  const ch = st.changes[w.id] || [], rec = C.records(st, w), sets = w.items.reduce((a, i) => a + i.sets.filter(s => s.done).length, 0), n = st.next, m = w.items.find(isBar);
  stage(`<h1>${esc(w.title)} done</h1><p class="sub">${sets} sets logged on ${nice(w.date)}.</p>${barbell(m ? m.sets[0].w : 0, P.bar, P.u)}`);
  main(`<h2>What changes</h2><div class="say" style="margin-top:12px">${ch.length ? ch.map(c => `<p><strong>${C.LIFTS[c.lift]}:</strong> ${num(c.set.w)} × ${c.set.r}${c.rated ? ` with ${c.set.rir === 5 ? '5 or more' : c.set.rir} left. ${c.after > c.before ? `Your working max goes up from ${num(c.before)} to ${num(c.after)} ${P.u}.` : c.after < c.before ? `That was harder than planned, so your working max drops from ${num(c.before)} to ${num(c.after)} ${P.u}. One tough day is normal.` : 'Right on plan, so the working max stays put.'}` : '. You did not say how many reps you had left, so nothing moves.'}</p>`).join('') : `<p>${w.week === 4 ? 'Easy weeks do not change your numbers. Sleep, eat and come back fresh.' : 'No top set was logged, so your working maxes stay as they are.'}</p>`}</div>
  ${rec.length ? `<h2 style="margin-top:24px">New bests</h2><div class="say" style="margin-top:12px">${rec.map(r => `<p><strong>${esc(r.ex)}:</strong> ${num(r.set.w)} × ${r.set.r}, up from ${num(r.old.w)} × ${r.old.r}</p>`).join('')}</div>` : ''}
  <h2 style="margin-top:24px">Next: ${esc(C.PLANS[P.days][n.day][0].toLowerCase())}</h2><p style="margin-top:8px">Block ${n.block}, week ${n.week}. Leave at least a day between hard sessions for the same muscles.</p><div class="acts"><button class="go" data-do="ok">See next session</button><a href="#progress" style="color:inherit">See progress</a></div>`);
}

function spark(l) {
  const pts = st.points[l], goal = P.goal?.[l]; if (!pts.length) return '';
  const W = 260, H = 120, xs = pts.map(p => C.dayNo(p.date)), ys = pts.map(p => p.est).concat(goal || []), lo = Math.min(...ys) * .97, hi = Math.max(...ys) * 1.02, x0 = xs[0], x1 = Math.max(xs[xs.length - 1], x0 + 7), X = d => 4 + (d - x0) / (x1 - x0) * (W - 12), Y = v => H - 18 - (v - lo) / (hi - lo) * (H - 28), q = pts.map((p, i) => [X(xs[i]), Y(p.est)]);
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${C.LIFTS[l]} estimated max, ${pts.map(p => `${p.date} ${p.est}`).join(', ')}">${goal ? `<line x1="0" x2="${W}" y1="${Y(goal)}" y2="${Y(goal)}" stroke="var(--soft)" stroke-dasharray="4 4"/><text x="${W}" y="${Y(goal) - 5}" text-anchor="end" font-size="13" fill="var(--soft)">Goal ${num(goal)}</text>` : ''}<line x1="0" x2="${W}" y1="${H - 16}" y2="${H - 16}" stroke="var(--line)"/><polyline points="${q.map(p => p.map(n => n.toFixed(1)).join()).join(' ')}" fill="none" stroke="var(--red)" stroke-width="2.5" stroke-linejoin="round"/>${q.map((p, i) => `<circle cx="${p[0]}" cy="${p[1]}" r="${i === q.length - 1 ? 5 : 3}" fill="var(--red)"><title>${nice(pts[i].date)}: ${num(pts[i].w)} × ${pts[i].r}, about ${num(pts[i].est)} ${P.u}</title></circle>`).join('')}<text x="0" y="${H - 1}" font-size="13" fill="var(--soft)">${nice(pts[0].date, { day: 'numeric', month: 'short' })}</text>${pts.length > 1 ? `<text x="${W}" y="${H - 1}" text-anchor="end" font-size="13" fill="var(--soft)">${nice(pts[pts.length - 1].date, { day: 'numeric', month: 'short' })}</text>` : ''}</svg>`;
}
function progress() {
  const m = st.max, total = m.squat + m.bench + m.deadlift, was = P.start.squat + P.start.bench + P.start.deadlift, vol = C.volume(st, today()), any = st.workouts.length, wk = st.workouts.filter(x => C.dayNo(today()) - C.dayNo(x.date) < 28).length;
  stage(`<h1>${num(total)} ${P.u} total</h1><p class="sub">Your estimated squat, bench and deadlift maxes added up${total !== was ? `, ${total > was ? 'up' : 'down'} ${num(Math.abs(total - was))} ${P.u} since you started` : ''}. ${any ? `${wk} session${wk === 1 ? '' : 's'} in the last four weeks.` : 'Log a session and the charts begin.'}</p>${barbell(m.deadlift, P.bar, P.u)}<p>Your deadlift max, loaded.</p>`);
  main(`<h2>Strength</h2><div class="big">${Object.entries(C.LIFTS).map(([l, n]) => { const pc = C.pace(st.points[l], P.goal?.[l], m[l], today()), g = P.goal?.[l];
    return `<section><h3>${n}</h3><b>${num(m[l])} ${P.u}</b><p>${g && m[l] >= g ? 'Goal reached. Set a new one below.' : pc?.days ? `At this pace, ${num(g)} around ${later(pc.days)}` : pc && Math.abs(pc.month) < .5 ? 'Holding steady' : pc ? `${pc.month >= 0 ? 'Gaining' : 'Losing'} about ${num(Math.abs(Math.round(pc.month * 2) / 2))} ${P.u} a month` : st.points[l].length ? 'Pace shows after four top sets over three weeks' : 'No top sets logged yet'}</p>${spark(l)}<label style="margin-top:10px">Goal, ${P.u}<input type="number" inputmode="decimal" min="0" step="any" id="goal-${l}" data-goal="${l}" value="${g ? num(g) : ''}"></label></section>`; }).join('')}</div>
  <h2>Hard sets in the last seven days</h2><p style="margin:6px 0 14px;max-width:64ch">For growth, about 10 to 20 a week per muscle suits most people. That is the shaded zone. Sets that work a muscle indirectly count as half.</p>
  <div>${C.MUSCLES.map(k => `<div class="mus"><span>${k}</span><div><i style="width:${Math.min(100, vol[k] / 25 * 100)}%"></i></div><b>${num(vol[k])}</b></div>`).join('')}</div>`);
}

function history() {
  const all = [...st.workouts].reverse(); stage(`<h1>${all.length ? `${all.length} session${all.length > 1 ? 's' : ''} logged` : 'Nothing logged yet'}</h1><p class="sub">${all.length ? 'Fix a mistake here and the coach recalculates everything after it.' : 'Finished sessions show up here, set by set.'}</p>`);
  main(all.length ? `<ul class="hist">${all.map(w => `<li data-id="${esc(w.id)}"><div class="row"><h3>${esc(w.title)}</h3><span>${nice(w.date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</span><button data-do="edit">Edit</button><button data-do="del">Delete</button></div><dl>${w.items.map(i => { const s = setsLine(i); return s ? `<dt>${esc(i.ex)}</dt><dd>${esc(s)}</dd>` : ''; }).join('')}</dl>${w.note ? `<p style="margin-top:8px">${esc(w.note)}</p>` : ''}</li>`).join('')}</ul><div class="acts"><button data-do="copy">Copy log as CSV</button></div>` : '<div class="acts"><a href="#train" style="color:inherit">Go to today’s session</a></div>');
}

function plan() {
  const n = st.next, wk = C.WEEKS;
  stage(`<h1>Block ${n.block}</h1><p class="sub">Three weeks that climb and one that rests. Then it starts again, from whatever your numbers have become.</p>`);
  main(`<ol class="weeks">${[1, 2, 3, 4].map(k => `<li class="${k === n.week ? 'now' : ''}"><h3>Week ${k}: ${wk[k].name.toLowerCase()}</h3><p>${wk[k].top ? `Top set of ${wk[k].top[0]}, ${wk[k].top[1]} in reserve, then ${wk[k].back[0]} × ${wk[k].back[1]} at ${Math.round(wk[k].back[2] * 100)}%` : `${wk[k].back[0]} × ${wk[k].back[1]} at ${wk[k].back[2] * 100}%, no top set`}</p></li>`).join('')}</ol>
  <h2>This week’s sessions</h2><div class="days">${C.PLANS[P.days].map((d, i) => { const w = C.build(P, st, { ...n, day: i }), done = st.workouts.some(x => x.block === n.block && x.week === n.week && x.day === i); return `<section><h3>${esc(d[0])}</h3><p>${w.items.map(x => `${esc(x.ex)} ${x.sets[0].top ? `1 × ${x.sets[0].r}, ${x.sets.length - 1}` : x.sets.length} × ${x.sets[x.sets.length - 1].r}`).join('<br>')}</p>${done ? '<p><strong>Done this week</strong></p>' : draft ? '' : `<button data-do="pick" data-day="${i}">${i === n.day ? 'Up next' : 'Train this'}</button>`}</section>`; }).join('')}</div>
  <h2 style="margin-top:44px">Settings</h2><div class="form"><label>Training days a week<select id="s-days">${[3, 4, 5].map(d => `<option value="${d}" ${P.days === d ? 'selected' : ''}>${d} days</option>`).join('')}</select></label><label>Units<select id="s-u"><option value="kg" ${P.u === 'kg' ? 'selected' : ''}>Kilograms</option><option value="lb" ${P.u === 'lb' ? 'selected' : ''}>Pounds</option></select></label><label>Bar weight, ${P.u}<input type="number" inputmode="decimal" min="0" step="any" id="s-bar" value="${num(P.bar)}"></label></div>
  <h3 style="margin-top:28px">Working maxes, ${P.u}</h3><p style="color:var(--soft);font-size:15px;margin-top:4px">The coach moves these for you. Change one only if it is clearly wrong.</p><div class="form">${Object.entries(C.LIFTS).map(([l, x]) => `<label>${x}<input type="number" inputmode="decimal" min="1" step="any" id="max-${l}" data-max="${l}" value="${num(st.max[l])}"></label>`).join('')}</div>
  <p style="margin-top:28px;color:var(--soft);font-size:15px;max-width:66ch">Tired muscles are fine. Sharp or joint pain is not: stop that lift, and see a professional if it stays.</p>`);
}

/* ---------- actions ---------- */
let msgT; function say(t, act, fn) { const m = $('msg'); m.innerHTML = `<span style="padding:8px 0">${esc(t)}</span>${act ? `<button>${esc(act)}</button>` : '<span></span>'}`; m.hidden = false; if (act) m.querySelector('button').onclick = () => { m.hidden = true; fn(); }; clearTimeout(msgT); msgT = setTimeout(() => m.hidden = true, 7000); }
function startRest(sec) { rest = { end: Date.now() + sec * 1000, total: sec }; tick(); }
function tick() { const el = $('rest'); if (!rest) { el.hidden = true; return; } const l = Math.ceil((rest.end - Date.now()) / 1000); el.hidden = false; el.querySelector('b').textContent = l > 0 ? `${Math.floor(l / 60)}:${String(l % 60).padStart(2, '0')}` : 'Go'; el.querySelector('i').style.width = Math.max(0, Math.min(100, l / rest.total * 100)) + '%'; if (l < -60) rest = null; }
setInterval(() => rest && tick(), 500); $('more').onclick = () => { rest.end = Math.max(rest.end, Date.now()) + 3e4; rest.total += 30; tick(); }; $('skip').onclick = () => { rest = null; tick(); };
const redraw = i => { const el = $('main').querySelector(`.ex[data-i="${i}"]`); el.outerHTML = exercise(draft.items[i], i, true, draft); hero(); putDraft(); };

function doIt(a, b) {
  const ex = b.closest('.ex'), i = ex && +ex.dataset.i, it = ex && draft?.items[i], j = +b.closest('[data-j]')?.dataset.j;
  if (a === 'start') { draft = { ...C.build(P, st, choose || st.next), date: today(), at: Date.now() }; choose = null; editing = false; put('draft', draft); render(); scrollTo(0, 0); }
  if (a === 'tick') { const s = it.sets[j]; if (!s.done && s.w == null) { $(`w${i}-${j}`).focus(); return say('Add the weight you used first.'); } s.done = !s.done; if (!s.done) delete s.rir;
    if (s.done && !editing) { const more = draft.items.some(x => x.sets.some(q => !q.done)); if (more) startRest(it.kind === 'main' ? 180 : it.kind === 'vol' ? 150 : 90); } redraw(i); $('main').querySelector(`.ex[data-i="${i}"] .set[data-j="${j}"] button`)?.focus({ preventScroll: true }); if (s.top && s.done) $('main').querySelector(`.ex[data-i="${i}"] .rir`)?.scrollIntoView({ block: 'center' }); }
  if (a === 'addset') { const l = it.sets[it.sets.length - 1]; it.sets.push({ w: l.w, r: l.r, done: false }); redraw(i); }
  if (a === 'dropset') { const l = it.sets[it.sets.length - 1]; it.sets.pop(); redraw(i); if (l.done) say('Set removed.', 'Undo', () => { if (draft?.items[i] === it) { it.sets.push(l); redraw(i); } }); }
  if (a === 'finish') { if (!draft.items.some(x => x.sets.some(s => s.done && s.r > 0))) return say('Log at least one set first.'); const t = draft.items.flatMap(x => x.sets).find(s => s.top && s.done && s.rir == null);
    if (t && !b.dataset.sure) { b.dataset.sure = 1; $('main').querySelector('.rir')?.scrollIntoView({ block: 'center', behavior: 'smooth' }); return say('How many reps did you have left on the top set? Tap Finish again to skip.'); }
    clearTimeout(pendingDraft); pendingDraft = 0; const w = { ...draft, id: draft.id || uid() }; put(w.id, w); draft = null; put('draft', null); rest = null; tick(); const was = editing; editing = false; if (was) location.hash = 'history'; else finished = w.id; render(); scrollTo(0, 0); }
  if (a === 'discard') { clearTimeout(pendingDraft); pendingDraft = 0; const d = draft, e = editing; draft = null; editing = false; put('draft', null); rest = null; tick(); if (e) location.hash = 'history'; render(); scrollTo(0, 0); say(e ? 'Changes dropped.' : 'Session discarded.', 'Undo', () => { draft = d; editing = e; put('draft', d); location.hash = 'train'; render(); }); }
  if (a === 'ok') { finished = null; render(); scrollTo(0, 0); }
  if (a === 'pick') { choose = { ...st.next, day: +b.dataset.day }; finished = null; location.hash = 'train'; }
  if (a === 'ease') { for (const l in C.LIFTS) { const id = uid() + l; put(id, { type: 'max', id, u: P.u, lift: l, value: Math.round(st.max[l] * .9 * 2) / 2, date: today(), at: Date.now(), ease: true }); } render(); say('Done. Every max is 10% lighter.'); }
  if (a === 'edit') { if (draft && !editing) return say('Finish or discard the session you have open first.'); const w = st.workouts.find(x => x.id === b.closest('[data-id]').dataset.id); draft = JSON.parse(JSON.stringify(w)); editing = true; put('draft', draft); location.hash = 'train'; finished = null; }
  if (a === 'del') { const id = b.closest('[data-id]').dataset.id, w = docs.get(id); put(id, null); render(); say('Session deleted.', 'Undo', () => { put(id, w); render(); }); }
  if (a === 'copy') { const q = x => `"${String(x ?? '').replace(/"/g, '""').replace(/^([=+@-])/, "'$1")}"`, csv = ['date,session,exercise,set,weight,unit,reps,reps_left', ...st.workouts.flatMap(w => w.items.flatMap(i => i.sets.map((s, j) => s.done ? [w.date, q(w.title), q(i.ex), j + 1, s.w ?? '', P.u, s.r, s.rir ?? ''].join() : null).filter(Boolean)))].join('\n'); navigator.clipboard.writeText(csv).then(() => say('Copied. Paste it into a spreadsheet.'), () => say('Your browser blocked copying.')); }
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-do]'); if (b) return doIt(b.dataset.do, b);
  const r = e.target.closest('[data-rir]'); if (r) { const i = +r.closest('.ex').dataset.i, s = draft.items[i].sets[+r.closest('[data-j]').dataset.j]; s.rir = +r.dataset.rir; redraw(i); $('main').querySelector(`.ex[data-i="${i}"] [data-rir="${s.rir}"]`).focus({ preventScroll: true }); }
});
$('main').addEventListener('input', e => {
  const t = e.target; if (!draft) return; if (t.id === 'note') { draft.note = t.value; return putDraft(); }
  if (t.dataset.f) { const i = +t.closest('.ex').dataset.i, j = +t.closest('.set').dataset.j, it = draft.items[i], v = t.value === '' ? null : Math.max(0, parseFloat(t.value) || 0), old = it.sets[j].w; it.sets[j][t.dataset.f] = t.dataset.f === 'r' ? Math.round(v || 0) : v;
    if (t.dataset.f === 'w' && it.kind === 'acc') it.sets.forEach((s, n) => { if (n > j && !s.done && (s.w == null || s.w === old)) { s.w = v; $(`w${i}-${n}`).value = t.value; } }); hero(); putDraft(); }
});
$('main').addEventListener('change', e => {
  const t = e.target, v = parseFloat(t.value);
  if (t.id === 'date' && draft && t.value) { draft.date = t.value; putDraft(); }
  if (t.dataset.swap != null) { const i = +t.closest('.ex').dataset.i, it = draft.items[i]; draft.items[i] = C.accItem(P, st, t.value, it.slot, it.sets.length, draft.week); put('profile', { ...P, swaps: { ...P.swaps, [it.slot]: t.value } }); refresh(); redraw(i); }
  if (t.dataset.goal) { put('profile', { ...P, goal: { ...P.goal, [t.dataset.goal]: v > 0 ? v : null } }); render(); $(t.id)?.focus({ preventScroll: true }); }
  if (t.dataset.max) { if (!(v > 0)) { t.value = num(st.max[t.dataset.max]); return; } const id = uid(); put(id, { type: 'max', id, u: P.u, lift: t.dataset.max, value: v, date: today(), at: Date.now() }); render(); say('Working max updated.'); }
  if (t.id === 's-days') { put('profile', { ...P, days: +t.value }); choose = null; render(); say('Plan updated.'); }
  if (t.id === 's-bar' && v >= 0) { put('profile', { ...P, bar: v }); render(); }
  if (t.id === 's-u') { if (draft) { t.value = P.u; return say('Finish or discard the open session before changing units.'); } const u = t.value, c = o => Object.fromEntries(Object.entries(o || {}).map(([k, x]) => [k, x ? C.conv(x, P.u, u) : x])); put('profile', { ...P, u, start: c(P.start), goal: c(P.goal), bar: P.bar === 20 && u === 'lb' ? 45 : P.bar === 45 && u === 'kg' ? 20 : C.conv(P.bar, P.u, u) }); render(); say(`Everything is now in ${u === 'kg' ? 'kilograms' : 'pounds'}.`); }
});
addEventListener('hashchange', () => { if (P) { flushDraft(); if (view() !== 'train') finished = null; render(); scrollTo(0, 0); } });
open();
}
