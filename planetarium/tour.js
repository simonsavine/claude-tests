// Works out what is worth seeing on a given night from a given place, and when.
// Everything numeric comes from Astronomy Engine; the prose about each star or cluster is written by hand below.
window.Tour = (() => {
const A = Astronomy, R = Math.PI / 180, DAY = 864e5, MIN = 6e4;
const PLANETS = ['Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn'];
const star = n => SKY.stars.find(s => s[4] === n), mess = n => SKY.messier.find(m => m[0] === n);
const at = n => { const s = star(n), m = !s && mess(n); return s ? [s[0], s[1]] : [m[4], m[5]]; };

// p: how much it deserves a place in the tour. fov: degrees shown. faint: spoiled by a bright Moon.
const SIGHTS = [
  { id: 'orion', name: 'Orion and its nebula', pos: [83.8, -1.5], con: ['Ori'], fov: 42, p: 10, need: 'Naked eye, binoculars for the nebula', mark: ['Betelgeuse', 'Rigel', 'M42'],
    find: 'Three evenly matched stars in a short straight row make the belt. Nothing else in the sky looks like it.',
    text: 'Compare the two brightest corners. Betelgeuse is a cool orange supergiant near the end of its life; Rigel is hot, blue-white and roughly 860 light-years away. In the sword that hangs off the belt, the middle “star” looks soft because it is not a star at all. That is the Orion Nebula, a cloud about 1,300 light-years away where stars are forming now.' },
  { id: 'pleiades', name: 'The Pleiades', pos: at('M45'), con: ['Tau'], fov: 22, p: 9, need: 'Naked eye, best in binoculars', mark: ['M45', 'Aldebaran'],
    find: 'Look for a tight, misty knot of stars like a very small dipper.',
    text: 'Most people count six stars, and a dark site may give you more. Binoculars show dozens. They are siblings, born together about 100 million years ago, when dinosaurs were alive. Orange Aldebaran nearby marks the eye of Taurus the bull.' },
  { id: 'sirius', name: 'Sirius, the brightest star', pos: at('Sirius'), con: ['CMa'], fov: 36, p: 7, need: 'Naked eye', mark: ['Sirius'],
    find: 'Follow the line of Orion’s belt and it leads straight to it.',
    text: 'Sirius outshines every other star in the night sky, partly because it is one of the nearest, 8.6 light-years away. When it is low it flashes red, blue and green. That is our own air splitting its light. A white dwarf about the size of Earth circles it, lost in the glare.' },
  { id: 'capella', name: 'Capella', pos: at('Capella'), con: ['Aur'], fov: 38, p: 4, need: 'Naked eye', mark: ['Capella'],
    find: 'It is the brightest corner of a large, lopsided ring of stars, the constellation Auriga.',
    text: 'It looks like a single golden star. It is really two giant stars circling each other every 104 days, closer together than Earth is to the Sun, with a pair of faint red dwarfs much farther out. The system is 43 light-years away.' },
  { id: 'gemini', name: 'Castor and Pollux', pos: [114.8, 30], con: ['Gem'], fov: 34, p: 5, need: 'Naked eye', mark: ['Castor', 'Pollux'],
    find: 'Two bright stars sit side by side, about three finger-widths apart at arm’s length.',
    text: 'The twins do not match. Pollux is an orange giant with a planet of its own. Castor is whiter, and is really six stars bound together, though the eye sees only one.' },
  { id: 'beehive', name: 'The Beehive cluster', pos: at('M44'), con: ['Cnc'], fov: 20, p: 4, faint: 1, need: 'Binoculars', mark: ['M44'],
    find: 'Sweep the dim patch between Pollux and Regulus.',
    text: 'To the eye it is a smudge. Galileo turned an early telescope on it and found a crowd of stars instead. Binoculars give you the same surprise. It lies about 600 light-years away.' },
  { id: 'leo', name: 'Leo and Regulus', pos: [157, 16], con: ['Leo'], fov: 46, p: 6, need: 'Naked eye', mark: ['Regulus', 'Denebola'],
    find: 'A backwards question mark forms the lion’s head, with Regulus as its dot.',
    text: 'Regulus spins so fast that it bulges at the middle. It turns once in about 16 hours, while our Sun takes nearly a month. The galaxies scattered beneath the lion’s belly need a telescope.' },
  { id: 'dipper', name: 'The Big Dipper', pos: [186, 55], con: ['UMa'], fov: 48, p: 8, need: 'Naked eye', mark: ['Dubhe', 'Merak', 'Mizar'],
    find: 'Seven bright stars make a bowl and a bent handle, larger than your outstretched hand.',
    text: 'Look hard at Mizar, the bend in the handle. It has a faint companion, Alcor, that people have long used as an eyesight test. Then draw a line through Merak and Dubhe, the two stars at the end of the bowl, and carry on about five times that distance. You arrive at Polaris.' },
  { id: 'polaris', name: 'Polaris', pos: at('Polaris'), con: ['UMi'], fov: 40, p: 5, need: 'Naked eye', mark: ['Polaris'],
    find: 'It is only moderately bright, and it stands alone. The end stars of the Big Dipper point to it.',
    text: 'Everything else in this sky turns around Polaris once a day, because Earth’s axis points almost straight at it. Its height above your horizon is close to your latitude. That is how sailors knew how far north they were.' },
  { id: 'cass', name: 'Cassiopeia', pos: [14.5, 60.3], con: ['Cas'], fov: 32, p: 6, need: 'Naked eye', mark: ['Shedar', 'Caph'],
    find: 'Five stars zigzag in a W, or an M, depending on the hour.',
    text: 'Cassiopeia sits across Polaris from the Big Dipper, so when one is low the other is high. The Milky Way runs right through it. On a dark night, sweep binoculars along the W and count the small clusters.' },
  { id: 'andromeda', name: 'The Andromeda Galaxy', pos: at('M31'), con: ['And'], fov: 28, p: 8, faint: 1, need: 'Dark sky or binoculars', mark: ['M31', 'Mirach'],
    find: 'From Mirach, the middle bright star of Andromeda, hop up two fainter stars. The glow is beside the second.',
    text: 'This faint oval is the most distant thing most people ever see without a telescope. Its light left about 2.5 million years ago, before our species existed. It is a whole galaxy, larger than our own, and it covers more sky than the full Moon does.' },
  { id: 'algol', name: 'Algol, the winking star', pos: at('Algol'), con: ['Per'], fov: 34, p: 3, need: 'Naked eye', mark: ['Algol', 'Mirfak'],
    find: 'It is the second-brightest star of Perseus, between Capella and Andromeda.',
    text: 'Every 2 days, 20 hours and 49 minutes, Algol fades to about a third of its usual light over a few hours, then recovers. A dimmer star is passing in front of a brighter one. Compare it with its neighbours tonight and again tomorrow.' },
  { id: 'pegasus', name: 'The Great Square of Pegasus', pos: [355, 21], con: ['Peg'], fov: 46, p: 4, need: 'Naked eye', mark: ['Markab', 'Scheat', 'Alpheratz'],
    find: 'Four similar stars mark the corners of a large, nearly empty box.',
    text: 'Count the stars you can see inside the square. None or one means a bright city sky. Five or more means yours is properly dark. The corner called Alpheratz officially belongs to Andromeda.' },
  { id: 'arcturus', name: 'Arcturus', pos: at('Arcturus'), con: ['Boo'], fov: 44, p: 6, need: 'Naked eye', mark: ['Arcturus'],
    find: 'Continue the curve of the Big Dipper’s handle and you “arc to Arcturus”.',
    text: 'This orange giant is 37 light-years away and older than the Sun. It shows what our own star is due to become: swollen, cooler at the surface and far brighter overall.' },
  { id: 'spica', name: 'Spica', pos: at('Spica'), con: ['Vir'], fov: 44, p: 4, need: 'Naked eye', mark: ['Spica'],
    find: 'From the Dipper’s handle, arc to Arcturus, then speed on to Spica.',
    text: 'Spica is two hot blue stars so close that they circle each other in four days and pull each other into egg shapes. They are about 250 light-years away.' },
  { id: 'triangle', name: 'The Summer Triangle', pos: [297, 32], con: ['Lyr', 'Cyg', 'Aql'], fov: 62, p: 8, need: 'Naked eye', mark: ['Vega', 'Deneb', 'Altair'],
    find: 'Three bright stars form a huge triangle, each in a constellation of its own.',
    text: 'Vega and Altair are neighbours, 25 and 17 light-years away. Deneb looks a little fainter than both, yet it is probably well over a thousand light-years off. It is one of the most luminous stars you can see. The Milky Way passes through the triangle, split by lanes of dark dust.' },
  { id: 'm13', name: 'The Hercules cluster', pos: at('M13'), con: ['Her'], fov: 28, p: 4, faint: 1, need: 'Binoculars', mark: ['M13'],
    find: 'Find the four-sided “keystone” of Hercules, between Vega and Arcturus. The cluster is on one of its long sides.',
    text: 'Binoculars show a round, fuzzy spot. It is a ball of several hundred thousand very old stars. In 1974 the Arecibo telescope beamed a message towards it. The reply is not due for about 50,000 years.' },
  { id: 'antares', name: 'Antares and the Scorpion', pos: [250, -30], con: ['Sco'], fov: 42, p: 8, need: 'Naked eye', mark: ['Antares'],
    find: 'Look for a distinctly red star with a hooked line of stars trailing away from it.',
    text: 'The name means “rival of Mars”, and the colours do match. Antares is a red supergiant. Put it where the Sun is and it would swallow the orbit of Mars. It lies about 550 light-years away.' },
  { id: 'centre', name: 'The heart of the Milky Way', pos: [269, -29], con: ['Sgr'], fov: 58, p: 9, faint: 1, need: 'Naked eye, dark sky', mark: ['Kaus Australis', 'M8', 'M22'],
    find: 'The brightest stars of Sagittarius make a teapot. The Milky Way rises from its spout like steam.',
    text: 'You are looking towards the centre of our galaxy, about 26,000 light-years away, where a black hole of four million solar masses sits behind the dust. Sweep here with binoculars and nearly every field holds a cluster or a nebula.' },
  { id: 'crux', name: 'The Southern Cross', pos: at('Acrux'), con: ['Cru', 'Cen'], fov: 36, p: 10, need: 'Naked eye', mark: ['Acrux', 'Rigil Kentaurus', 'Hadar'],
    find: 'Two bright pointer stars, Rigil Kentaurus and Hadar, lead to a small, compact cross.',
    text: 'The brighter pointer is Alpha Centauri, the nearest star system to ours, just over four light-years away. Extend the long arm of the cross about four and a half times its length and you reach the south celestial pole, the point this sky turns around.' },
  { id: 'canopus', name: 'Canopus', pos: at('Canopus'), con: ['Car'], fov: 40, p: 5, need: 'Naked eye', mark: ['Canopus'],
    find: 'After Sirius, it is the brightest star in the night sky.',
    text: 'Canopus is about 310 light-years away, some 36 times farther than Sirius, so it must be giving out vastly more light to look this bright. Spacecraft have often used it as a guide star.' },
  { id: 'clouds', name: 'The Magellanic Clouds', pos: [58, -73], con: [], fov: 46, p: 8, faint: 1, need: 'Naked eye, dark sky', mark: [], tags: [['Large Magellanic Cloud', 80.9, -69.75], ['Small Magellanic Cloud', 13.2, -72.8]],
    find: 'Two pale patches look like torn-off pieces of the Milky Way.',
    text: 'They are separate small galaxies travelling near ours. The larger is about 160,000 light-years away. In 1987 a star exploded in it, brightly enough to be seen by eye.' },
  { id: 'fomalhaut', name: 'Fomalhaut', pos: at('Fomalhaut'), con: ['PsA'], fov: 44, p: 4, need: 'Naked eye', mark: ['Fomalhaut'],
    find: 'It is the only bright star in a very empty stretch of sky.',
    text: 'Fomalhaut is a young star, 25 light-years away, surrounded by rings of dust and debris. Telescopes have photographed them, and they resemble what our own solar system may once have looked like.' },
];
const PLANET_TEXT = {
  Mercury: ['Look low over the horizon where the glow is strongest. You have only a short window.', 'Many keen skywatchers have never knowingly seen Mercury, because it never strays far from the Sun. If you find it, you are looking at a small, cratered world whose year lasts 88 days.', 40],
  Venus: ['It is the brightest thing in the sky apart from the Sun and Moon, and it shines steadily.', 'Thick white cloud reflects most of the sunlight that reaches it, which is why it dazzles. Underneath, the surface is hot enough to melt lead. A small telescope shows no detail, but it does show phases like the Moon’s.', 54],
  Mars: ['Look for a steady, rust-orange light that does not twinkle like the stars around it.', 'The colour is real: iron-rich dust, seen from across space. Earth overtakes Mars about every 26 months, and in between it fades to an ordinary-looking star.', 52],
  Jupiter: ['It is a steady cream-white light, brighter than any star.', 'Hold binoculars very still, or rest them on a wall, and you should see up to four tiny points in a line. They are the moons Galileo found in 1610. The view below shows where they are at this moment.', 52],
  Saturn: ['Look for a calm, pale yellow light among fainter stars.', 'The rings need a telescope, and even a small one will do. They are mostly water ice, enormously wide and only tens of metres thick in most places. Their tilt changes as Saturn goes round the Sun, and they turn edge-on to us about every 15 years.', 56],
};
const SHOWERS = [['Quadrantids', 1, 3.5, 230, 49, 110], ['Lyrids', 4, 22.5, 271, 34, 18], ['Eta Aquariids', 5, 6, 338, -1, 50], ['Southern Delta Aquariids', 7, 30.5, 340, -16, 25], ['Perseids', 8, 12.8, 48, 58, 100], ['Orionids', 10, 21.5, 95, 16, 20], ['Leonids', 11, 17.8, 152, 22, 15], ['Geminids', 12, 14, 112, 33, 150], ['Ursids', 12, 22.5, 217, 76, 10]];

const vec = (ra, dec) => [Math.cos(dec * R) * Math.cos(ra * R), Math.cos(dec * R) * Math.sin(ra * R), Math.sin(dec * R)];
const matrix = (t, obs) => { const r = A.Rotation_EQJ_HOR(new Date(t), obs).rot; return [0, 1, 2].map(i => [r[0][i], r[1][i], r[2][i]]); };
const mul = (m, v) => m.map(r => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]);
const altaz = h => ({ alt: Math.asin(Math.max(-1, Math.min(1, h[2]))) / R, az: (Math.atan2(-h[1], h[0]) / R + 360) % 360 });
const body = (name, t, obs) => { const e = A.Equator(name, new Date(t), obs, false, true); return { ra: e.ra * 15, dec: e.dec, v: vec(e.ra * 15, e.dec), dist: e.dist }; };
const sep = (a, b) => Math.acos(Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])) / R;
const sunAlt = (t, obs) => altaz(mul(matrix(t, obs), body('Sun', t, obs).v)).alt;
const constel = (ra, dec) => A.Constellation(ra / 15, dec);
const cname = (ra, dec) => { const c = constel(ra, dec); return SKY.cons[c.symbol] ? SKY.cons[c.symbol][0].replace(/ (Caput|Cauda)$/, '') : c.name; };

const POINTS = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'];
const point = az => POINTS[Math.round(az / 45) % 8];
const where = ({ alt, az }) => alt > 72 ? 'almost overhead' : `${alt < 20 ? 'low in' : alt > 50 ? 'high in' : 'in'} the ${point(az)}`;
const fists = alt => { const n = Math.round(alt / 5) / 2; return n <= 1 ? 'about one fist' : `about ${Number.isInteger(n) ? n : Math.floor(n) + '½'} fists`; };
const facing = p => p.alt > 72 ? 'Look almost straight up.' : `Face ${point(p.az)} and look ${fists(p.alt)} above the horizon, with your arm held out.`;

// The night that contains t, or the next one if the Sun is up.
function night(t, obs) {
  const d = new Date(t), get = (dir, from, lim) => { const r = A.SearchRiseSet('Sun', obs, dir, from, lim); return r && +r.date; };
  const up = sunAlt(t, obs) > -.833;
  let set = up ? get(-1, d, 1.2) : get(-1, d, -1.2), rise = set && get(1, new Date(up ? set : t), 1.2);
  if (set && rise && rise - set < DAY) return { set, rise, kind: 'normal' };
  // No sunset or no sunrise: take the 18 hours around the Sun's lowest point.
  const low = +A.SearchHourAngle('Sun', obs, 12, new Date(t - DAY / 2)).time.date;
  return { set: low - 9 * 36e5, rise: low + 9 * 36e5, kind: sunAlt(low, obs) > -.833 ? 'midnight sun' : 'polar night' };
}

function opposition(name, t) {
  const next = +A.SearchRelativeLongitude(name, 0, new Date(t)).date;
  const prev = +A.SearchRelativeLongitude(name, 0, new Date(t - 60 * DAY)).date;
  return prev < t ? prev : next;
}

function moonText(t, obs, fmt) {
  const ph = A.MoonPhase(new Date(t)), lit = Math.round(A.Illumination('Moon', new Date(t)).phase_fraction * 100);
  const nextFull = +A.SearchMoonPhase(180, new Date(t), 32).date, nextNew = +A.SearchMoonPhase(0, new Date(t), 32).date;
  const name = lit >= 99 ? 'Full Moon' : ph < 80 ? 'Waxing crescent Moon' : ph < 100 ? 'First-quarter Moon' : ph < 180 ? 'Waxing gibbous Moon' : ph < 260 ? 'Waning gibbous Moon' : ph < 280 ? 'Last-quarter Moon' : 'Waning crescent Moon';
  const text = ph < 80 || ph > 280 ? 'Look at the dark part. It is not quite black, because sunlight bouncing off Earth is lighting it: that is earthshine. Craters stand out best along the line between light and dark.'
    : ph < 100 || (ph > 260 && ph <= 280) ? 'This is the best time to look at the Moon with any magnification. Along the line between day and night the Sun is low, so craters and mountains throw long shadows.'
    : 'The grey patches are plains of ancient lava, once thought to be seas and still named that way. The brilliant spot with rays spreading from it is Tycho, a crater about 85 kilometres across.';
  return { name, lit, ph, nextFull, nextNew, text: `${text} ${lit >= 99 ? '' : ph < 180 ? `The Moon is full on ${fmt(nextFull)}.` : `The next new Moon, and the darkest skies, come on ${fmt(nextNew)}.`}`.trim() };
}

function plan(now, place, fmtDate) {
  const obs = new A.Observer(place.lat, place.lon, 0);
  let n = night(now, obs);
  const sample = nn => { const out = []; for (let t = Math.ceil(nn.set / MIN / 10) * MIN * 10; t <= nn.rise; t += 10 * MIN) { const m = matrix(t, obs); out.push({ t, m, sun: altaz(mul(m, body('Sun', t, obs).v)).alt }); } return out; };
  let s = sample(n), lowest = Math.min(...s.map(x => x.sun)), thr = Math.max(-9, lowest + 1);
  const darkOf = () => s.filter(x => x.sun <= thr);
  if (n.kind === 'normal') {
    const d = darkOf();
    if (d.length && now > d[d.length - 1].t - 40 * MIN) { n = night(n.rise + 36e5, obs); s = sample(n); lowest = Math.min(...s.map(x => x.sun)); thr = Math.max(-9, lowest + 1); }
  }
  const dark = darkOf(), dusk = dark[0]?.t ?? n.set, dawn = dark[dark.length - 1]?.t ?? n.rise;
  const started = now > n.set && now < n.rise, from = started ? now : n.set;
  const out = { ...n, obs, dusk, dawn, started, start: Math.max(from, dusk), stops: [], lowest, planets: [] };
  const mid = (Math.max(from, dusk) + dawn) / 2;
  const moonMid = body('Moon', mid, obs), moon = moonText(mid, obs, fmtDate); out.moon = moon;
  const day = new Date(n.set), sh = SHOWERS.find(x => Math.abs(day.getUTCMonth() + 1 === x[1] ? day.getUTCDate() + .8 - x[2] : 99) < 1.6);
  if (n.kind === 'midnight sun') return out;

  // First good moment for something: up to 25 degrees, or nearly as high as it gets.
  const window_ = (posAt, sunMax, minAlt) => {
    const w = s.filter(x => x.t >= from - 5 * MIN && x.sun <= sunMax).map(x => ({ t: Math.max(x.t, from), alt: altaz(mul(x.m, posAt(x.t))).alt })).filter(x => x.alt >= minAlt);
    if (!w.length) return null;
    const max = Math.max(...w.map(x => x.alt)), first = w.find(x => x.alt >= Math.min(25, .85 * max));
    return { t: first.t, max, end: w[w.length - 1].t };
  };
  const add = (o, w) => out.stops.push({ ...o, t: w.t, end: w.end, max: w.max });

  const mw = window_(t => body('Moon', t, obs).v, Math.max(-4, thr), 8);
  if (mw && moon.lit > 1) add({ id: 'Moon', kind: 'body', body: 'Moon', fov: 30, need: 'Naked eye, or anything that magnifies' }, mw);
  for (const p of PLANETS) {
    const w = window_(t => body(p, t, obs).v, Math.max(p === 'Venus' || p === 'Mercury' ? -5 : -8, thr), 8);
    if (!w || A.Illumination(p, new Date(w.t)).mag > 1.6) continue;
    out.planets.push(p); add({ id: p, kind: 'body', body: p, fov: PLANET_TEXT[p][2], need: p === 'Saturn' ? 'Naked eye, telescope for the rings' : p === 'Jupiter' ? 'Naked eye, binoculars for its moons' : 'Naked eye' }, w);
  }
  if (sh) {
    const v = vec(sh[3], sh[4]), w = window_(() => v, thr, 15);
    if (w) { out.shower = sh[0]; add({ id: 'shower', kind: 'shower', name: `The ${sh[0]}`, pos: [sh[3], sh[4]], con: [], mark: [], fov: 90, need: 'Naked eye, and patience', shower: sh }, w); }
  }
  const early = Math.max(from, dusk) + Math.max(3 * 36e5, (dawn - Math.max(from, dusk)) * .4);
  const picks = SIGHTS.map(o => { const v = vec(...o.pos), w = window_(() => v, thr, 14); if (!w) return null;
    const moonUp = moon.lit > 45 && altaz(mul(matrix(w.t, obs), moonMid.v)).alt > 0;
    return { o, w, score: o.p + Math.min(w.max, 60) / 20 - (w.t > early ? 4 : 0) - (o.faint && moonUp ? 6 : 0) }; }).filter(Boolean).sort((a, b) => b.score - a.score);
  for (const { o, w } of picks.slice(0, Math.max(4, 9 - out.stops.length))) add({ ...o, kind: 'sight' }, w);

  // Walk through the night in order; when several things are ready at once, take the first to set.
  out.stops.sort((a, b) => Math.round((a.t - b.t) / (15 * MIN)) || a.end - b.end);
  let last = 0; for (const x of out.stops) { x.t = last = Math.max(x.t, Math.min(last + 5 * MIN, Math.max(x.end, x.t))); }
  out.stops.sort((a, b) => a.t - b.t);
  out.stops.forEach(x => describe(x, out, fmtDate));
  return out;
}

function describe(x, n, fmtDate) {
  const { obs } = n, m = matrix(x.t, obs), moon = body('Moon', x.t, obs);
  if (x.kind === 'body') {
    const b = body(x.body, x.t, obs); x.pos = [b.ra, b.dec]; x.at = altaz(mul(m, b.v)); x.mark = []; x.con = [];
    const mins = b.dist * 8.3168, inCon = cname(b.ra, b.dec);
    if (x.body === 'Moon') {
      const o = moonText(x.t, obs, fmtDate); x.name = o.name;
      x.find = `${facing(x.at)} It is in ${inCon} tonight, ${o.lit}% lit.`;
      x.text = o.text;
    } else {
      const [find, text] = PLANET_TEXT[x.body]; x.name = x.body;
      x.find = `${facing(x.at)} ${find}`;
      const near = sep(b.v, moon.v), extra = [];
      if (near < 9) extra.push(`The Moon is close by, about ${near < 1.5 ? 'one degree' : Math.round(near) + ' degrees'} away.`);
      extra.push(`It is in ${inCon}, and the light reaching you left it ${Math.round(mins)} minutes ago.`);
      if (['Mars', 'Jupiter', 'Saturn'].includes(x.body)) { const op = opposition(x.body, x.t), d = (op - x.t) / DAY;
        if (Math.abs(d) < 2) extra.push('Earth is passing between it and the Sun right now, so it is up all night and near its best.');
        else if (d > 0 && d < 90) extra.push(`It is still brightening, and is at its best around ${fmtDate(op)}.`); }
      x.text = `${text} ${extra.join(' ')}`;
    }
  } else {
    x.at = altaz(mul(m, vec(...x.pos)));
    if (x.kind === 'shower') { const s = x.shower;
      x.find = `The meteors appear to stream from a point ${where(x.at)}, but they can cross any part of the sky. Lie back and take in as much of it as you can.`;
      x.text = `The ${s[0]} peak around now. Under a perfect dark sky you might count up to ${s[5]} an hour at the peak; expect far fewer in practice${n.moon.lit > 50 ? ', and tonight’s bright Moon will hide the faint ones' : ''}. Each streak is a grain of ${s[0] === 'Geminids' || s[0] === 'Quadrantids' ? 'asteroid' : 'comet'} dust burning up around 100 kilometres above you. The meteors drawn here are for illustration.`;
    } else x.find = `${facing(x.at)} ${x.find}`;
  }
  x.where = where(x.at);
}
return { plan, night, matrix, mul, vec, altaz, body, sep, sunAlt, constel, cname, where, point, PLANETS, SIGHTS };
})();
