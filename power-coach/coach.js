// The coaching rules. No page code here: everything is a plain function of the profile and the training log.
// Strength is tracked as an estimated one-rep max (Epley, counting reps left in reserve).
(function (root) {
const LIFTS = { squat: 'Squat', bench: 'Bench press', deadlift: 'Deadlift', press: 'Overhead press' };
const LB = 2.20462;
// muscles: first is primary (1 set), the rest count half. r: rep range. s: smallest jump in kg / lb. alt: swaps.
const EX = {
  'Squat': { m: ['Quads', 'Glutes'] }, 'Bench press': { m: ['Chest', 'Triceps', 'Shoulders'] }, 'Deadlift': { m: ['Hamstrings', 'Back', 'Glutes'] }, 'Overhead press': { m: ['Shoulders', 'Triceps'] },
  'Romanian deadlift': { m: ['Hamstrings', 'Glutes'], r: [8, 10], alt: ['Good morning', 'Back extension'] }, 'Good morning': { m: ['Hamstrings', 'Glutes'], r: [8, 10] }, 'Back extension': { m: ['Hamstrings', 'Glutes'], r: [10, 15] },
  'Leg press': { m: ['Quads', 'Glutes'], r: [10, 15], s: [5, 10], alt: ['Bulgarian split squat', 'Hack squat'] }, 'Bulgarian split squat': { m: ['Quads', 'Glutes'], r: [8, 12], s: [2, 5] }, 'Hack squat': { m: ['Quads', 'Glutes'], r: [8, 12] },
  'Leg curl': { m: ['Hamstrings'], r: [10, 15], alt: ['Nordic curl', 'Dumbbell leg curl'] }, 'Nordic curl': { m: ['Hamstrings'], r: [5, 10] }, 'Dumbbell leg curl': { m: ['Hamstrings'], r: [10, 15], s: [2, 5] },
  'Leg extension': { m: ['Quads'], r: [10, 15], alt: ['Walking lunge', 'Goblet squat'] }, 'Walking lunge': { m: ['Quads', 'Glutes'], r: [10, 15], s: [2, 5] }, 'Goblet squat': { m: ['Quads', 'Glutes'], r: [10, 15], s: [2, 5] },
  'Hanging leg raise': { m: ['Abs'], r: [8, 15], alt: ['Cable crunch', 'Ab wheel'] }, 'Cable crunch': { m: ['Abs'], r: [10, 15] }, 'Ab wheel': { m: ['Abs'], r: [8, 15] },
  'Barbell row': { m: ['Back', 'Biceps'], r: [6, 10], alt: ['Dumbbell row', 'Seated cable row'] }, 'Dumbbell row': { m: ['Back', 'Biceps'], r: [8, 12], s: [2, 5] }, 'Seated cable row': { m: ['Back', 'Biceps'], r: [8, 12] },
  'Chest-supported row': { m: ['Back', 'Biceps'], r: [8, 12], alt: ['Seated cable row', 'Dumbbell row'] },
  'Lat pulldown': { m: ['Back', 'Biceps'], r: [8, 12], alt: ['Pull-up', 'Assisted pull-up'] }, 'Pull-up': { m: ['Back', 'Biceps'], r: [5, 10] }, 'Assisted pull-up': { m: ['Back', 'Biceps'], r: [8, 12] },
  'Incline dumbbell press': { m: ['Chest', 'Shoulders', 'Triceps'], r: [8, 12], s: [2, 5], alt: ['Incline bench press', 'Dip'] }, 'Incline bench press': { m: ['Chest', 'Shoulders', 'Triceps'], r: [8, 12] }, 'Dip': { m: ['Chest', 'Triceps'], r: [6, 12] },
  'Cable fly': { m: ['Chest'], r: [12, 15], alt: ['Dumbbell fly', 'Pec deck'] }, 'Dumbbell fly': { m: ['Chest'], r: [10, 15], s: [2, 5] }, 'Pec deck': { m: ['Chest'], r: [12, 15] },
  'Lateral raise': { m: ['Shoulders'], r: [12, 20], s: [1, 5], alt: ['Cable lateral raise', 'Upright row'] }, 'Cable lateral raise': { m: ['Shoulders'], r: [12, 20] }, 'Upright row': { m: ['Shoulders'], r: [10, 15] },
  'Rear delt fly': { m: ['Shoulders', 'Back'], r: [12, 20], s: [1, 5], alt: ['Face pull', 'Reverse pec deck'] }, 'Face pull': { m: ['Shoulders', 'Back'], r: [12, 20] }, 'Reverse pec deck': { m: ['Shoulders', 'Back'], r: [12, 20] },
  'Triceps pushdown': { m: ['Triceps'], r: [10, 15], alt: ['Overhead triceps extension', 'Close-grip bench press'] }, 'Overhead triceps extension': { m: ['Triceps'], r: [10, 15] }, 'Close-grip bench press': { m: ['Triceps', 'Chest'], r: [6, 10] },
  'Skullcrusher': { m: ['Triceps'], r: [8, 12], alt: ['Overhead triceps extension', 'Triceps pushdown'] },
  'Dumbbell curl': { m: ['Biceps'], r: [8, 12], s: [1, 5], alt: ['Barbell curl', 'Hammer curl'] }, 'Barbell curl': { m: ['Biceps'], r: [8, 12] }, 'Hammer curl': { m: ['Biceps'], r: [8, 12], s: [1, 5] },
};
const BODYWEIGHT = new Set(['Pull-up', 'Dip', 'Hanging leg raise', 'Ab wheel', 'Nordic curl', 'Back extension']); // weight means added weight, 0 is fine
const MUSCLES = ['Chest', 'Back', 'Shoulders', 'Quads', 'Hamstrings', 'Glutes', 'Biceps', 'Triceps', 'Abs'];

const M = l => ({ kind: 'main', lift: l }), V = l => ({ kind: 'vol', lift: l }), X = ex => ({ kind: 'acc', ex });
const FOUR = [
  ['Squat day', M('squat'), X('Romanian deadlift'), X('Leg press'), X('Leg curl'), X('Hanging leg raise')],
  ['Bench day', M('bench'), X('Barbell row'), X('Incline dumbbell press'), X('Lateral raise'), X('Triceps pushdown')],
  ['Deadlift day', M('deadlift'), V('squat'), X('Lat pulldown'), X('Leg extension'), X('Dumbbell curl')],
  ['Press day', M('press'), V('bench'), X('Chest-supported row'), X('Rear delt fly'), X('Skullcrusher')],
];
const PLANS = {
  3: [['Squat day', M('squat'), V('bench'), X('Barbell row'), X('Leg curl'), X('Lateral raise')],
    ['Bench day', M('bench'), X('Romanian deadlift'), X('Lat pulldown'), X('Leg press'), X('Dumbbell curl')],
    ['Deadlift and press day', M('deadlift'), M('press'), X('Chest-supported row'), X('Triceps pushdown'), X('Hanging leg raise')]],
  4: FOUR,
  5: [...FOUR, ['Size day', X('Incline dumbbell press'), X('Lat pulldown'), X('Cable fly'), X('Lateral raise'), X('Dumbbell curl'), X('Triceps pushdown')]],
};
// Each block is four weeks. top: [reps, reps left in reserve]; back: [sets, reps, % of max]; vol: same for the second lift.
const WEEKS = {
  1: { name: 'Build', top: [5, 3], back: [3, 6, .70], vol: [3, 8, .65], acc: 3, say: 'Build week. The top set should feel smooth, with three good reps left when you rack it.' },
  2: { name: 'Push', top: [4, 2], back: [3, 5, .74], vol: [3, 7, .675], acc: 3, say: 'A step heavier than last week. Stop the top set with two reps still in you.' },
  3: { name: 'Heavy', top: [3, 1], back: [2, 4, .79], vol: [3, 6, .70], acc: 3, say: 'The heavy week. One hard set of three, then lighter work. This set decides your numbers for the next block.' },
  4: { name: 'Easy', top: null, back: [3, 5, .60], vol: [2, 6, .55], acc: 2, say: 'Easy week. It should feel too light. That is the point: you recover now and lift more next block.' },
};

const e1rm = (w, reps, rir = 0) => { const r = reps + rir; return r <= 1 ? w : w * (1 + r / 30); };
const share = (reps, rir) => 1 / (1 + (reps + rir) / 30);
const step = (u, i) => u === 'lb' ? 5 : 2.5;
const round = (x, s) => Math.max(0, Math.round(x / s + 1e-9) * s);
const jump = (ex, u) => (EX[ex]?.s || [2.5, 5])[u === 'lb' ? 1 : 0];
const conv = (x, from, to) => x == null || from === to ? x : Math.round((to === 'lb' ? x * LB : x / LB) * 2) / 2;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const byDate = (a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : a.at - b.at;
const dayNo = d => Math.round(Date.parse(d + 'T00:00Z') / 864e5);

// Log entries in the profile's unit, oldest first.
function normal(p, log) {
  return log.map(x => x.u === p.u ? x : x.type === 'max' ? { ...x, u: p.u, value: conv(x.value, x.u, p.u) } : { ...x, u: p.u, items: x.items.map(i => ({ ...i, sets: i.sets.map(s => ({ ...s, w: conv(s.w, x.u, p.u) })) })) }).sort(byDate);
}

// Judge one heavy set against the plan and move the working max.
function judge(max, set, week) {
  const [reps, rir] = WEEKS[week].top, est = e1rm(set.w, set.r, set.rir), d = est / max - 1;
  let k = Math.abs(d) < .015 ? 0 : clamp(d / 2, -.04, .025);
  if (week === 3 && set.r >= reps && set.rir >= rir && k < .01) k = .01;
  if (set.r >= reps && set.rir >= rir) k = Math.max(k, 0); // rounding to real plates must not count against you
  const next = Math.round(max * (1 + k) * 2) / 2;
  return { est, k, next: k > 0 ? Math.max(next, max + .5) : next };
}

// Replays the log. Because nothing is stored but the log, editing or deleting a workout always leaves the numbers right.
function replay(p, rawLog) {
  const log = normal(p, rawLog), max = { ...p.start }, points = { squat: [], bench: [], deadlift: [], press: [] }, last = {}, changes = {}; let pos = null, lastDate = null;
  for (const x of log) {
    if (x.type === 'max') { max[x.lift] = x.value; continue; }
    changes[x.id] = [];
    for (const i of x.items) {
      const done = i.sets.filter(s => s.done && s.r > 0); if (!done.length) continue;
      if (i.kind === 'main') { const t = done.find(s => s.top);
        if (t && WEEKS[x.week]?.top) { const has = t.rir != null, j = has ? judge(max[i.lift], t, x.week) : { est: e1rm(t.w, t.r, 0), k: 0, next: max[i.lift] };
          changes[x.id].push({ lift: i.lift, set: t, before: max[i.lift], after: j.next, est: j.est, rated: has }); max[i.lift] = j.next;
          points[i.lift].push({ date: x.date, est: Math.round(j.est * 10) / 10, w: t.w, r: t.r, id: x.id }); } }
      else if (i.kind === 'acc' && x.week !== 4) last[i.ex] = { date: x.date, sets: done };
    }
    pos = { block: x.block, week: x.week, day: x.day }; lastDate = x.date;
  }
  const n = PLANS[p.days].length; let next = { block: 1, week: 1, day: 0 };
  if (pos) { next = { ...pos, day: pos.day + 1 }; if (next.day >= n) { next.day = 0; next.week++; if (next.week > 4) { next.week = 1; next.block++; } } }
  return { max, points, last, changes, next, lastDate, log, workouts: log.filter(x => x.type === 'w') };
}

// Next weight and rep target for an accessory: add reps until every set is at the top of the range, then add weight.
function accessory(ex, st, u) {
  const [lo, hi] = EX[ex].r, prev = st.last[ex], j = jump(ex, u);
  if (!prev) return { w: BODYWEIGHT.has(ex) ? 0 : null, r: lo, why: BODYWEIGHT.has(ex) ? `First time. Start with bodyweight, ${lo} to ${hi} reps.` : `First time. Pick a weight you could lift about ${lo + 2} times and do ${lo}.` };
  const w = Math.max(...prev.sets.map(s => s.w || 0)), at = prev.sets.filter(s => (s.w || 0) === w), low = Math.min(...at.map(s => s.r));
  if (low >= hi && prev.sets.length >= 2) return { w: w + j, r: lo, why: `You hit ${hi} on every set, so the weight goes up.` };
  if (at.filter(s => s.r < lo).length >= 2 && w > j) return { w: Math.max(j, round(w * .92, j)), r: lo, why: `Last time fell short of ${lo} reps, so take a little off and rebuild.` };
  return { w, r: clamp(low + 1, lo, hi), why: `Same weight. Beat last time’s ${prev.sets.map(s => s.r).join(', ')}.` };
}

function build(p, st, pos) {
  const wk = WEEKS[pos.week], [title, ...slots] = PLANS[p.days][pos.day], s = step(p.u), bar = p.bar;
  const set = (w, r, x) => ({ w, r, done: false, ...x }), of = (l, q) => Math.max(bar, round(st.max[l] * q, s));
  const items = slots.map(o => {
    if (o.kind === 'main') { const sets = []; if (wk.top) sets.push(set(of(o.lift, share(...wk.top)), wk.top[0], { top: true, plan: wk.top[1] })); for (let i = 0; i < wk.back[0]; i++) sets.push(set(of(o.lift, wk.back[2]), wk.back[1])); return { ex: LIFTS[o.lift], ...o, sets }; }
    if (o.kind === 'vol') return { ex: LIFTS[o.lift], ...o, sets: Array.from({ length: wk.vol[0] }, () => set(of(o.lift, wk.vol[2]), wk.vol[1])) };
    return accItem(p, st, p.swaps?.[o.ex] || o.ex, o.ex, wk.acc, pos.week);
  });
  return { type: 'w', u: p.u, ...pos, title, items, note: '' };
}
function accItem(p, st, ex, slot, n, week) {
  const a = accessory(ex, st, p.u), easy = week === 4 && a.w;
  return { kind: 'acc', ex, slot, why: week === 4 ? 'Easy week: lighter, and stop well short of failure.' : a.why, sets: Array.from({ length: n }, () => ({ w: easy ? round(a.w * .85, jump(ex, p.u)) : a.w, r: week === 4 ? EX[ex].r[0] : a.r, done: false })) };
}
const swaps = slot => [slot, ...(EX[slot]?.alt || [])];

function warmup(w, bar, u) {
  const s = step(u), out = [[bar, 8]]; for (const [q, r] of [[.45, 5], [.65, 3], [.82, 1]]) { const x = round(w * q, s); if (x > out[out.length - 1][0] && x < w) out.push([x, r]); } return w > bar ? out : [];
}
const PLATES = { kg: [25, 20, 15, 10, 5, 2.5, 1.25], lb: [45, 35, 25, 10, 5, 2.5] };
function plates(w, bar, u) { let side = (w - bar) / 2; const out = []; if (side < 0) return null; for (const x of PLATES[u]) while (side >= x - 1e-9) { out.push(x); side -= x; } return { list: out, over: Math.round(side * 200) / 100 }; }

// Hard sets per muscle in the seven days ending on `day`.
function volume(st, day) {
  const out = Object.fromEntries(MUSCLES.map(m => [m, 0])), d = dayNo(day);
  for (const x of st.workouts) { const n = d - dayNo(x.date); if (n < 0 || n > 6) continue; for (const i of x.items) { const c = i.sets.filter(s => s.done && s.r > 0).length; (EX[i.ex]?.m || []).forEach((m, k) => out[m] += k ? c / 2 : c); } }
  return out;
}
// Straight-line pace over the last 12 weeks, only when there is enough to go on.
function pace(points, goal, max, today) {
  const t = dayNo(today), p = points.map(q => [dayNo(q.date), q.est]).filter(q => t - q[0] <= 84); if (p.length < 4 || p[p.length - 1][0] - p[0][0] < 21) return null;
  const mx = p.reduce((a, q) => a + q[0], 0) / p.length, my = p.reduce((a, q) => a + q[1], 0) / p.length, slope = p.reduce((a, q) => a + (q[0] - mx) * (q[1] - my), 0) / p.reduce((a, q) => a + (q[0] - mx) ** 2, 0);
  const days = goal > max && slope > 0 ? (goal - max) / slope : null; return { month: slope * 30, days: days && days < 366 ? Math.round(days) : null };
}
function records(st, w) { // best estimated max or best set per exercise, against everything before this workout
  const before = st.workouts.filter(x => byDate(x, w) < 0 && x.id !== w.id), out = [];
  for (const i of w.items) { const val = s => BODYWEIGHT.has(i.ex) ? (s.w || 0) * 100 + s.r : e1rm(s.w || 0, s.r), best = a => a.flatMap(x => x.items.filter(y => y.ex === i.ex).flatMap(y => y.sets.filter(s => s.done && s.r > 0))).sort((a, b) => val(b) - val(a))[0];
    const now = best([{ items: [i] }]), old = best(before); if (now && old && val(now) > val(old) * 1.001) out.push({ ex: i.ex, set: now, old }); }
  return out;
}
const api = { LIFTS, EX, BODYWEIGHT, MUSCLES, PLANS, WEEKS, e1rm, round, step, jump, conv, replay, judge, build, accItem, accessory, swaps, warmup, plates, volume, pace, records, dayNo, byDate };
if (typeof module !== 'undefined') module.exports = api; root.Coach = api;
})(typeof window === 'undefined' ? globalThis : window);
