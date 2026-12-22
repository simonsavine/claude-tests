{
const A = Astronomy, T = Tour, R = Math.PI / 180, MIN = 6e4, DAY = 864e5;
const $ = i => document.getElementById(i), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, k) => a + (b - a) * k;
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const LANG = /^en/.test(navigator.language) ? navigator.language : 'en-GB';
const store = { get: () => { try { return JSON.parse(localStorage.getItem('sky') || '{}'); } catch { return {}; } }, set: o => { try { localStorage.setItem('sky', JSON.stringify(o)); } catch {} } };

/* ---------- state ---------- */
const saved = store.get();
const layers = { lines: true, names: true, deep: true, milky: true, ground: true, grid: false, red: false, ...saved.layers };
const LAYERS = [['lines', 'Constellation lines'], ['names', 'Names'], ['deep', 'Clusters and galaxies'], ['milky', 'Milky Way'], ['ground', 'Ground'], ['grid', 'Height and compass grid'], ['red', 'Red light, to protect night vision']];
let dark = saved.dark || 6.6, place = saved.place || guess(), obs, tour, stop = -1, auto = false, autoAt = 0, sel = null, card = 'tour';
let time = Date.now(), live = true, playing = false, follow = false;
const cam = { az: 180, alt: 40, fov: 100 }; let tween = null, dirty = true;
let W, H, dpr, ox = 0, oy = 0, tox = 0, toy = 0, free = 600;

function guess() {
  let tz = 'Europe/London'; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || tz; } catch {}
  const p = SKY.places.find(p => p[3] === tz && tz.endsWith(p[0].replace(/ /g, '_'))) || SKY.places.find(p => p[3] === (SKY.links[tz] || tz)) || SKY.places.find(p => p[0] === 'London');
  return { name: p[0], lat: p[1], lon: p[2], tz: p[3], guessed: true };
}
const fmt = (o, t) => new Intl.DateTimeFormat(LANG, { ...o, timeZone: place.tz }).format(new Date(t));
const clock = t => fmt({ hour: 'numeric', minute: '2-digit' }, t);
const date = t => fmt({ day: 'numeric', month: 'long' }, t);
const parts = t => Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: place.tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date(t)).map(p => [p.type, p.value]));
const isoDay = t => { const p = parts(t); return `${p.year}-${p.month}-${p.day}`; };
const localNoon = iso => { const g = Date.parse(iso + 'T12:00Z'), p = parts(g); return g - (Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - g); };
const save = () => store.set({ layers, dark, place: place.guessed ? undefined : place });

/* ---------- the sky itself ---------- */
const TINT = ['#a9c4ff', '#cbdaff', '#f3f5ff', '#fff3e2', '#ffe0b8', '#ffcb98', '#ffae78'], tintOf = b => b < -.1 ? 0 : b < .15 ? 1 : b < .42 ? 2 : b < .72 ? 3 : b < 1.05 ? 4 : b < 1.45 ? 5 : 6;
const stars = SKY.stars.map((s, i) => ({ kind: 'star', v: T.vec(s[0], s[1]), ra: s[0], dec: s[1], mag: s[2], tint: tintOf(s[3]), bv: s[3], name: s[4], tag: s[5], ph: i * 2.4 }));
const deep = SKY.messier.map(m => ({ kind: 'deep', v: T.vec(m[4], m[5]), ra: m[4], dec: m[5], mag: m[3], name: m[0], alt: m[1], type: m[2] }));
const cons = Object.entries(SKY.cons).map(([id, c]) => ({ kind: 'con', id, name: c[0].replace(/ (Caput|Cauda)$/, ''), en: c[1], ra: c[2], dec: c[3], rank: c[4], v: T.vec(c[2], c[3]),
  segs: c[5].flatMap(l => l.slice(1).map((b, i) => arc(T.vec(...l[i]), T.vec(...b)))) }));
const COLORS = { Sun: '#fff4d8', Moon: '#eef0ea', Mercury: '#d8cfc4', Venus: '#fffbe9', Mars: '#ff9a68', Jupiter: '#fff0d6', Saturn: '#f6dda2', Uranus: '#b8ecee', Neptune: '#9db8ff' };
const bodies = Object.keys(COLORS).map(name => ({ kind: 'body', name }));
const byName = n => bodies.find(b => b.name === n);
function arc(a, b) { const n = Math.max(1, Math.ceil(T.sep(a, b) / 4)), out = []; for (let i = 0; i <= n; i++) { const k = i / n, v = a.map((x, j) => mix(x, b[j], k)), l = Math.hypot(...v); out.push(v.map(x => x / l)); } return out; }

let M, bodyT = 0, sunH, moonH, sunAlt = -30, moonLit = 0, limit = 6;
function ephemeris() {
  M = T.matrix(time, obs);
  if (Math.abs(time - bodyT) > 800) {
    bodyT = time;
    for (const b of bodies) { const e = T.body(b.name, time, obs), il = b.name === 'Sun' ? { mag: -26.7 } : A.Illumination(b.name, new Date(time)); Object.assign(b, e, { mag: il.mag, lit: il.phase_fraction, ring: il.ring_tilt }); }
  }
  sunH = T.mul(M, byName('Sun').v); moonH = T.mul(M, byName('Moon').v); sunAlt = T.altaz(sunH).alt; moonLit = moonH[2] > 0 ? byName('Moon').lit : 0;
  limit = Math.min(dark - moonLit * 1, mix(dark, -4, clamp((sunAlt + 15) / 17, 0, 1)));
}
const horizon = az => layers.ground ? .035 + .018 * Math.sin(3 * az + 1) + .012 * Math.sin(7 * az + 2.1) + .006 * Math.sin(17 * az) : -2;
const hid = h => layers.ground && h[2] < .1 && h[2] < Math.sin(horizon(Math.atan2(-h[1], h[0])));

/* ---------- projection: stereographic, x north, y west, z up ---------- */
let F, Rt, Up, k;
function basis() {
  const a = cam.az * R, e = cam.alt * R;
  F = [Math.cos(e) * Math.cos(a), -Math.cos(e) * Math.sin(a), Math.sin(e)]; Rt = [-Math.sin(a), -Math.cos(a), 0]; Up = [-Math.sin(e) * Math.cos(a), Math.sin(e) * Math.sin(a), Math.cos(e)];
  k = free / 2 / Math.tan(cam.fov * R / 4);
}
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function proj(h) { const z = dot(h, F); if (z < -.85) return null; const s = k / (1 + z); return [W / 2 + ox + dot(h, Rt) * s, H / 2 + oy - dot(h, Up) * s]; }
const onScreen = (p, m = 20) => p && p[0] > -m && p[1] > -m && p[0] < W + m && p[1] < H + m;

/* ---------- background shader: air, Milky Way, hills ---------- */
const canvas = $('gl'), gl = canvas.getContext('webgl', { antialias: false, alpha: false });
let U, prog;
if (gl) {
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(o)); return o; };
  prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, `precision highp float;
uniform vec2 c;uniform float k,sun,moon,milky,ground,poll;uniform vec3 F,Rt,Up,S,L;uniform mat3 M;uniform sampler2D mw;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float n3(vec3 p){return (noise(p.xy)+noise(p.yz+7.)+noise(p.zx+13.))/3.;}
vec3 air(vec3 d){
 float up=clamp(d.z,0.,1.),low=exp(-up*5.5),day=smoothstep(-9.,4.,sun),tw=smoothstep(-19.,-4.,sun)*(1.-smoothstep(2.,14.,sun));
 float near=max(dot(normalize(vec3(d.xy,0.0001)),normalize(vec3(S.xy,0.0001))),0.);
 vec3 night=mix(vec3(.013,.045,.066),vec3(.05,.105,.125),low)+vec3(.075,.05,.04)*poll*(.35+low);
 night+=vec3(.05,.075,.1)*moon*(.45+1.3*exp(-3.*(1.-dot(d,L))))+vec3(.16,.19,.21)*moon*exp(-60.*(1.-dot(d,L)));
 vec3 blue=mix(vec3(.16,.36,.62),vec3(.55,.72,.82),low);
 vec3 col=mix(night,blue,day);
 float g=tw*(.18+.82*pow(near,2.));
 col=mix(col,vec3(.93,.45,.36),g*exp(-up*9.)*.8);
 col=mix(col,vec3(.42,.27,.45),g*exp(-abs(up-.2)*7.)*.35);
 return col+vec3(.5,.4,.25)*day*exp(-30.*(1.-dot(d,S)));
}
void main(){
 vec2 p=(gl_FragCoord.xy-c)/k;float r=dot(p,p);
 vec3 q=vec3(2.*p,1.-r)/(1.+r),d=q.x*Rt+q.y*Up+q.z*F;
 vec3 col=air(d);
 vec3 e=M*d;float ra=atan(e.y,e.x)/6.2831853;
 float m=texture2D(mw,vec2(fract(ra+1.),.5-asin(clamp(e.z,-1.,1.))/3.14159265)).r;
 float tex=n3(e*9.)*.55+n3(e*24.)*.3+n3(e*60.)*.15;
 col+=mix(vec3(.42,.5,.56),vec3(.72,.6,.52),m)*pow(m,1.25)*(.18+1.05*tex)*milky*smoothstep(-.02,.25,d.z);
 float az=atan(-d.y,d.x),alt=asin(clamp(d.z,-1.,1.)),px=1.2/k;
 float h1=.035+.018*sin(3.*az+1.)+.012*sin(7.*az+2.1)+.006*sin(17.*az);
 float t=az*150.;float h2=.008+.012*sin(5.*az+4.)+.008*sin(11.*az)+.022*noise(vec2(az*9.,3.))+.013*noise(vec2(t,1.))*(1.-abs(fract(t*.7)-.5));
 vec3 base=air(normalize(vec3(d.xy,.06)));
 vec3 far=base*.42,nearc=base*.16+vec3(.002,.006,.008);
 if(ground>.5){col=mix(col,far,smoothstep(px,-px,alt-h1));col=mix(col,mix(nearc,nearc*.35,smoothstep(0.,-.6,alt)),smoothstep(px,-px,alt-h2));}
 else col*=mix(.45,1.,smoothstep(-.01,.01,alt));
 col+=(hash(gl_FragCoord.xy)-.5)/255.;
 gl_FragColor=vec4(col,1.);}`));
  gl.linkProgram(prog); gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(prog, 0, 'a'); gl.vertexAttribPointer(gl.getAttribLocation(prog, 'a'), 2, gl.FLOAT, false, 0, 0);
  U = n => gl.getUniformLocation(prog, n); const cache = {}; const raw = U; U = n => cache[n] ||= raw(n);
  const tex = () => { gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); };
  tex(); gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, 1, 1, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, new Uint8Array([0]));
  const im = new Image(); im.onload = () => { gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, gl.LUMINANCE, gl.UNSIGNED_BYTE, im); dirty = true; }; im.src = SKY.milkyWay;
}
function background() {
  if (!gl) { document.body.style.background = sunAlt > -3 ? '#4f88b5' : '#0a222c'; return; }
  gl.viewport(0, 0, canvas.width, canvas.height); const s = canvas.width / W;
  gl.uniform2f(U('c'), (W / 2 + ox) * s, (H / 2 - oy) * s); gl.uniform1f(U('k'), k * s);
  for (const [n, v] of [['F', F], ['Rt', Rt], ['Up', Up], ['S', sunH], ['L', moonH]]) gl.uniform3fv(U(n), v);
  gl.uniformMatrix3fv(U('M'), false, [...M[0], ...M[1], ...M[2]]); // columns are the rows of M: its inverse
  gl.uniform1f(U('sun'), sunAlt); gl.uniform1f(U('moon'), moonLit); gl.uniform1f(U('ground'), +layers.ground);
  const poll = clamp((6.6 - dark) / 2.8, 0, 1);
  gl.uniform1f(U('poll'), poll); gl.uniform1f(U('milky'), layers.milky ? (1 - poll * .95) * (1 - moonLit * .6) * clamp((-8 - sunAlt) / 8, 0, 1) : 0);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}

/* ---------- foreground ---------- */
const sky = $('sky'), g = sky.getContext('2d');
const glow = c => { const o = document.createElement('canvas'); o.width = o.height = 64; const x = o.getContext('2d'), r = x.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(.1, c); r.addColorStop(.22, c + '66'); r.addColorStop(.5, c + '18'); r.addColorStop(1, c + '00'); x.fillStyle = r; x.fillRect(0, 0, 64, 64); return o; };
const sprites = TINT.map(glow), bodySprite = Object.fromEntries(Object.entries(COLORS).map(([n, c]) => [n, glow(c)]));
const moonFace = (() => { // north up, as seen by eye
  const o = document.createElement('canvas'); o.width = o.height = 240; const x = o.getContext('2d');
  x.beginPath(); x.arc(120, 120, 119, 0, 7); x.clip(); x.fillStyle = '#e6e6de'; x.fillRect(0, 0, 240, 240); x.filter = 'blur(3px)'; x.fillStyle = '#a3a9a8';
  for (const [a, b, r, s, q] of [[82, 74, 34, 28, -.3], [122, 77, 18, 17, 0], [146, 98, 25, 19, .5], [181, 92, 11, 9, 0], [172, 127, 17, 24, -.5], [150, 137, 11, 10, 0], [46, 108, 26, 50, .15], [72, 147, 22, 14, .3], [51, 161, 11, 11, 0], [98, 36, 44, 5, -.12]]) { x.beginPath(); x.ellipse(a, b, r, s, q, 0, 7); x.fill(); }
  x.fillStyle = '#ffffff88'; for (const [a, b, r] of [[107, 199, 6], [84, 110, 5], [58, 103, 3]]) { x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); }
  x.strokeStyle = '#ffffff40'; x.lineWidth = 2; for (let i = 0; i < 11; i++) { const a = i * .57; x.beginPath(); x.moveTo(107, 199); x.lineTo(107 + Math.cos(a) * 70, 199 + Math.sin(a) * 70); x.stroke(); }
  return o; })();
// A lit globe: `lit` is the illuminated fraction, `toSun` the screen angle of the bright limb.
function globe(c, x, y, r, lit, toSun, paint, shade = '#0b2029') {
  c.save(); c.translate(x, y); c.beginPath(); c.arc(0, 0, r, 0, 7); c.clip(); paint(c, r); c.rotate(toSun); c.beginPath(); c.arc(0, 0, r + 1, Math.PI / 2, Math.PI * 1.5);
  const w = (1 - 2 * lit) * (r + 1); c.ellipse(0, 0, Math.abs(w), r + 1, 0, -Math.PI / 2, Math.PI / 2, w < 0); c.fillStyle = shade; c.globalAlpha = .94; c.fill(); c.restore();
}
const toward = (from, to, at) => { const v = from.map((x, i) => x + .01 * (to[i] - dot(from, to) * from[i])), l = Math.hypot(...v), a = at(from), b = at(v.map(x => x / l)); return a && b ? Math.atan2(b[1] - a[1], b[0] - a[0]) : 0; };

let boxes = [], shown = [];
function label(t, x, y, { size = 14, color = '#d5e2e0', weight = 400, must = false, center = false } = {}) {
  g.font = `${weight} ${size}px Jost,Futura,sans-serif`; const w = g.measureText(t).width, l = center ? x - w / 2 : x, b = [l - 3, y - size, l + w + 3, y + 4];
  if (!must && boxes.some(o => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1])) return false;
  boxes.push(b); g.lineWidth = 3; g.strokeStyle = '#06161daa'; g.strokeText(t, l, y); g.fillStyle = color; g.fillText(t, l, y); return true;
}
const meteors = []; let nextMeteor = 0;
function draw(now) {
  basis(); background(); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H); boxes = []; shown = [];
  const cur = card === 'tour' && stop >= 0 ? tour.stops[stop] : null, hot = new Set(cur?.con || (sel?.kind === 'con' ? [sel.id] : [])), marks = new Set(cur?.mark || []);
  if (layers.grid) grid();
  const vis = 1 - clamp((sunAlt + 8) / 8, 0, 1);
  const at = v => { const h = T.mul(M, v); return proj(h); };
  // constellations
  for (const c of cons) {
    const on = hot.has(c.id); if (!(layers.lines && vis > 0) && !on) continue;
    g.beginPath(); for (const s of c.segs) { let pen = false; for (const v of s) { const h = T.mul(M, v), p = hid(h) ? null : proj(h); if (!p || (!onScreen(p, 300))) { pen = false; continue; } pen ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); pen = true; } }
    g.strokeStyle = on ? `rgba(255,156,138,.85)` : `rgba(150,196,204,${.3 * vis})`; g.lineWidth = on ? 1.8 : 1; g.stroke();
  }
  // deep-sky objects
  if (layers.deep) for (const d of deep) {
    const want = marks.has(d.name) || sel === d; if (!want && (d.mag > limit + (cam.fov < 40 ? 3 : .3) || vis < .5)) continue;
    const h = T.mul(M, d.v); if (hid(h)) continue; const p = proj(h); if (!onScreen(p)) continue; d.p = p; shown.push(d);
    const r = clamp(300 / cam.fov, 5, 15); g.globalAlpha = .55; g.drawImage(sprites[1], p[0] - r, p[1] - r, r * 2, r * 2); g.globalAlpha = 1;
    g.strokeStyle = 'rgba(190,220,224,.6)'; g.lineWidth = 1; g.setLineDash([2, 3]); g.beginPath(); g.arc(p[0], p[1], r * .75, 0, 7); g.stroke(); g.setLineDash([]);
  }
  // stars
  const lim = Math.min(limit, cam.fov > 110 ? 5 : cam.fov > 70 ? 5.7 : 6.6), size = clamp(1.25 - (cam.fov - 60) / 260, .8, 1.5) * (free < 420 ? .85 : 1);
  g.globalCompositeOperation = 'lighter';
  for (const s of stars) {
    if (s.mag > lim) { if (s.mag > 2.6 || s.mag > lim + 3) break; continue; }
    s.p = null; const h = T.mul(M, s.v); if (hid(h)) continue; const p = proj(h); if (!onScreen(p)) continue; s.p = p; shown.push(s);
    const b = lim - s.mag; let a = clamp(.25 + b * .32, .25, 1); const r = size * (.5 + Math.pow(Math.max(0, 6.4 - s.mag), 1.35) * .165) * clamp(.55 + b * .2, .55, 1);
    if (!calm && s.mag < 3.2) a *= 1 - (.1 + .22 * clamp(1 - h[2] * 1.6, 0, 1)) * (1 + Math.sin(now * .006 * (1 + s.ph % 1) + s.ph)) ;
    g.globalAlpha = a; if (s.mag < 3.6) { const q = r * 5; g.drawImage(sprites[s.tint], p[0] - q, p[1] - q, q * 2, q * 2); }
    else { g.fillStyle = TINT[s.tint]; if (r < .9) g.fillRect(p[0] - r, p[1] - r, r * 2, r * 2); else { g.beginPath(); g.arc(p[0], p[1], r, 0, 7); g.fill(); } }
  }
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  // Sun, Moon, planets
  const north = at([0, 0, 1]);
  for (const b of bodies) {
    b.p = null; const h = T.mul(M, b.v); if (hid(h)) continue; const p = proj(h); if (!onScreen(p, 60)) continue;
    if (b.mag > limit + 1.5 && b !== sel && b.name !== 'Sun') continue; b.p = p; shown.push(b);
    if (b.name === 'Sun') { g.drawImage(bodySprite.Sun, p[0] - 90, p[1] - 90, 180, 180); g.fillStyle = '#fffbe8'; g.beginPath(); g.arc(p[0], p[1], 13, 0, 7); g.fill(); continue; }
    if (b.name === 'Moon') {
      const r = Math.max(free < 420 ? 11 : 14, k * .0045 / 2), up = toward(h, T.mul(M, [0, 0, 1]), proj);
      g.globalAlpha = .25 + .5 * b.lit; g.drawImage(bodySprite.Moon, p[0] - r * 5, p[1] - r * 5, r * 10, r * 10); g.globalAlpha = 1;
      globe(g, p[0], p[1], r, b.lit, toward(h, sunH, proj), c => { c.save(); c.rotate(up + Math.PI / 2); c.drawImage(moonFace, -r, -r, r * 2, r * 2); c.restore(); }); continue;
    }
    const r = clamp(11 - b.mag * 2.2, 5, 21) * (free < 420 ? .85 : 1); g.globalCompositeOperation = 'lighter'; g.drawImage(bodySprite[b.name], p[0] - r, p[1] - r, r * 2, r * 2); g.globalCompositeOperation = 'source-over';
  }
  // names, most important first
  if (sel?.p || cur) ring(cur, at);
  const beside = (t, p) => { const o = { size: 15, weight: 500, color: '#ffc3b7' }; g.font = '500 15px Jost,Futura,sans-serif'; const w = g.measureText(t).width; label(t, p[0] + 11, p[1] + 5, o) || label(t, p[0] - 11 - w, p[1] + 5, o) || label(t, p[0], p[1] + 25, { ...o, center: true }) || label(t, p[0], p[1] - 14, { ...o, center: true, must: true }); };
  if (cur) for (const n of marks) { const o = stars.find(s => s.name === n) || deep.find(d => d.name === n); if (o?.p) beside(o.alt || n, o.p); }
  for (const [t, ra, dec] of cur?.tags || []) { const h = T.mul(M, T.vec(ra, dec)), p = proj(h); if (p && !hid(h)) label(t, p[0], p[1] + 34, { size: 15, weight: 500, color: '#ffc3b7', center: true, must: true }); }
  if (sel?.p && sel.kind !== 'con') label(title(sel), sel.p[0] + 14, sel.p[1] + 5, { size: 16, weight: 500, color: '#ffc3b7', must: true });
  if (layers.names) {
    for (const b of bodies) if (b.p && (b.mag < 5 || cam.fov < 40)) label(b.name, b.p[0] + (b.name === 'Moon' ? 22 : 12), b.p[1] + 5, { size: 16, weight: 500, color: '#fff' });
    const nameLim = cam.fov > 110 ? .7 : cam.fov > 60 ? 1.6 : cam.fov > 32 ? 2.6 : 4.5;
    for (const s of stars) { if (s.mag > nameLim) break; if (s.p && s.name) label(s.name, s.p[0] + 9, s.p[1] + 5); }
    if (cam.fov < 45) for (const d of deep) if (d.p && shown.includes(d) && !marks.has(d.name) && sel !== d) label(d.name, d.p[0] + 13, d.p[1] + 5, { color: '#a9c8cc' });
    if (vis > .3) for (const c of cons) { c.p = null; if (c.rank > (cam.fov > 110 ? 1 : cam.fov > 60 ? 2 : 3)) continue; const h = T.mul(M, c.v); if (h[2] < .08 && layers.ground) continue; const p = proj(h); if (!onScreen(p)) continue; if (label(c.name, p[0], p[1], { size: 15, color: '#8fb6bd', center: true })) { c.p = p; shown.push(c); } }
  }
  // compass
  for (let i = 0; i < 8; i++) { const a = i * 45 * R, h = [Math.cos(a) * .9994, -Math.sin(a) * .9994, -.034], p = proj(h); if (onScreen(p, 0)) label(['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][i], p[0], p[1] + 12, { size: i % 2 ? 15 : 21, weight: 600, color: i % 2 ? '#aebfc0' : '#fff', center: true, must: true }); }
  if (cur?.kind === 'shower' && !calm) shoot(now, T.mul(M, T.vec(...cur.pos)));
}
function ring(cur, at) {
  const o = sel?.p && card === 'object' ? sel.p : cur?.kind === 'body' ? byName(cur.body).p : null; if (!o || sel?.kind === 'con') return;
  const r = (cur?.body === 'Moon' || sel?.name === 'Moon') ? 26 : 17; g.strokeStyle = '#ff9c8a'; g.lineWidth = 2; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(o[0], o[1], r, i * Math.PI / 2 + .35, i * Math.PI / 2 + 1.22); g.stroke(); }
}
function grid() {
  g.strokeStyle = 'rgba(174,205,210,.22)'; g.lineWidth = 1; g.beginPath();
  const run = f => { let pen = false; for (let i = 0; i <= 90; i++) { const [az, al] = f(i / 90), h = [Math.cos(al) * Math.cos(az), -Math.cos(al) * Math.sin(az), Math.sin(al)], p = proj(h); if (!p || !onScreen(p, 400)) { pen = false; continue; } pen ? g.lineTo(...p) : g.moveTo(...p); pen = true; } };
  for (let a = 0; a < 90; a += 15) run(u => [u * 2 * Math.PI, a * R]); for (let a = 0; a < 360; a += 30) run(u => [a * R, u * Math.PI / 2]); g.stroke();
  for (let a = 15; a < 90; a += 15) { const h = [Math.cos(a * R) * Math.cos(cam.az * R), -Math.cos(a * R) * Math.sin(cam.az * R), Math.sin(a * R)], p = proj(h); if (onScreen(p)) label(a + '°', p[0], p[1] - 3, { color: '#aebfc0' }); }
}
function shoot(now, rad) {
  if (now > nextMeteor) { nextMeteor = now + 700 + Math.random() * 1500; const a = Math.random() * 7, t = Math.abs(rad[2]) < .9 ? [0, 0, 1] : [1, 0, 0]; let u = t.map((x, i) => x - dot(t, rad) * rad[i]); const l = Math.hypot(...u); u = u.map(x => x / l); const w = [rad[1] * u[2] - rad[2] * u[1], rad[2] * u[0] - rad[0] * u[2], rad[0] * u[1] - rad[1] * u[0]]; meteors.push({ t: now, e: u.map((x, i) => x * Math.cos(a) + w[i] * Math.sin(a)), s: .2 + Math.random() * .6, l: .12 + Math.random() * .16 }); }
  for (let i = meteors.length; i--;) { const m = meteors[i], q = (now - m.t) / 650; if (q > 1) { meteors.splice(i, 1); continue; }
    const pt = d => rad.map((x, j) => x * Math.cos(d) + m.e[j] * Math.sin(d)), h = pt(m.s + m.l * q), tl = pt(m.s + m.l * Math.max(0, q - .55)); if (h[2] < .1) continue; const p = proj(h), o = proj(tl); if (!p || !o) continue;
    const gr = g.createLinearGradient(...o, ...p); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, `rgba(255,255,255,${1 - q})`); g.strokeStyle = gr; g.lineWidth = 2; g.beginPath(); g.moveTo(...o); g.lineTo(...p); g.stroke(); }
}

/* ---------- telescope view ---------- */
function scope(name) {
  const c = $('scope'); if (!c) return; const w = c.clientWidth, h = c.clientHeight; c.width = w * dpr; c.height = h * dpr; const x = c.getContext('2d'); x.scale(dpr, dpr);
  const b = byName(name), e = T.vec(b.ra + 90, 0), n = T.vec(b.ra, b.dec + 90), flat = v => [w / 2 - dot(v, e), h / 2 - dot(v, n)], cx = w / 2, cy = h / 2; // north up, east left
  const s = byName('Sun').v, sunA = Math.atan2(-dot(s, n), -dot(s, e)); let note;
  const pole = p => { const v = A.RotationAxis(p, new Date(time)).north; const u = [v.x, v.y, v.z]; return Math.atan2(-dot(u, n), -dot(u, e)) + Math.PI / 2; };
  const shaded = (col, edge) => (c, r) => { const q = c.createRadialGradient(0, 0, r * .3, 0, 0, r); q.addColorStop(0, col); q.addColorStop(1, edge); c.fillStyle = q; c.fillRect(-r, -r, 2 * r, 2 * r); };
  if (name === 'Moon') { globe(x, cx, cy, h * .44, b.lit, sunA, (c, r) => c.drawImage(moonFace, -r, -r, 2 * r, 2 * r), '#04121a'); note = `Tonight’s phase, ${Math.round(b.lit * 100)}% lit, with north at the top.`; }
  else if (name === 'Jupiter') {
    const j = A.JupiterMoons(new Date(time - b.dist * 499004.8)), list = [['Io', j.io], ['Europa', j.europa], ['Ganymede', j.ganymede], ['Callisto', j.callisto]].map(([n, v]) => [n, [v.x, v.y, v.z]]), au = 71492 / 149597870.7;
    const span = Math.max(8, ...list.map(([, v]) => Math.hypot(dot(v, e), dot(v, n)) / au)), sc = Math.min((w / 2 - 34) / span, 9), r = Math.max(sc, 9), a = pole('Jupiter');
    x.save(); x.translate(cx, cy); x.rotate(a); x.beginPath(); x.ellipse(0, 0, r, r * .935, 0, 0, 7); x.clip(); x.fillStyle = '#f0dfc2'; x.fillRect(-r, -r, 2 * r, 2 * r); x.fillStyle = '#b98d6a'; x.fillRect(-r, -r * .42, 2 * r, r * .24); x.fillRect(-r, r * .16, 2 * r, r * .24); x.restore();
    let side = 0; x.font = '14px Jost,sans-serif'; x.textAlign = 'center'; list.sort((p, q) => dot(q[1], e) - dot(p[1], e));
    for (const [nm, v] of list) { const p = [cx - dot(v, e) / au * sc, cy - dot(v, n) / au * sc], d = Math.hypot(p[0] - cx, p[1] - cy), behind = dot(v, b.v) > 0; if (d < r && behind) { side++; continue; } x.fillStyle = '#fff'; x.beginPath(); x.arc(p[0], p[1], 2.4, 0, 7); x.fill(); const y = p[1] + [-22, 32, -42, 52][side++ % 4]; x.strokeStyle = '#4b6a74'; x.beginPath(); x.moveTo(p[0], p[1] + Math.sign(y - p[1]) * 6); x.lineTo(p[0], y - (y > p[1] ? 13 : -4)); x.stroke(); x.fillStyle = '#d5e2e0'; x.fillText(nm, clamp(p[0], 34, w - 34), y); }
    note = `Jupiter and its four large moons at ${clock(time)}, north at the top.`;
  } else if (name === 'Saturn') {
    const r = Math.min(h * .27, w * .15), t = Math.max(.02, Math.abs(Math.sin(b.ring * R))), a = pole('Saturn'), south = b.ring < 0; x.translate(cx, cy); x.rotate(a);
    const half = f => { for (const [q, lw, col] of [[1.38, .3, '#a8946e'], [1.74, .4, '#e8d3a0'], [2.15, .24, '#bda983']]) { x.strokeStyle = col; x.beginPath(); x.save(); x.scale(1, t); x.arc(0, 0, q * r, f ? 0 : Math.PI, f ? Math.PI : 2 * Math.PI); x.lineWidth = lw * r; x.stroke(); x.restore(); } };
    x.save(); half(south); x.restore(); x.beginPath(); x.ellipse(0, 0, r, r * .91, 0, 0, 7); const q = x.createLinearGradient(0, -r, 0, r); q.addColorStop(0, '#cbb07a'); q.addColorStop(.4, '#f7e3b0'); q.addColorStop(.6, '#e6cb8f'); q.addColorStop(1, '#bfa370'); x.fillStyle = q; x.fill(); half(!south);
    note = `Rings tilted ${Math.abs(b.ring).toFixed(0)}° towards us, north at the top.`;
  } else { const look = { Venus: ['#fffbea', '#e3d5a8'], Mercury: ['#cfc5ba', '#8e857c'], Mars: ['#f0986a', '#b45a38'] }[name]; if (!look) { c.parentNode.remove(); return; }
    globe(x, cx, cy, h * .34, b.lit, sunA, shaded(...look), '#04121a'); note = `The shape in a telescope, ${Math.round(b.lit * 100)}% lit, with north at the top.`; }
  c.nextElementSibling.textContent = note;
}

/* ---------- camera ---------- */
function layout() {
  W = innerWidth; H = innerHeight; dpr = Math.min(devicePixelRatio || 1, 2); sky.width = W * dpr; sky.height = H * dpr; const q = Math.min(dpr, 1.25); canvas.width = W * q; canvas.height = H * q; room(); ox = tox; oy = toy; dirty = true;
}
function room() { // centre the view on whatever the panels leave uncovered
  const f = document.querySelector('footer').offsetHeight, c = $('card').hidden ? null : $('card').getBoundingClientRect(), top = document.querySelector('header').offsetHeight;
  let l = 0, b = H - f; if (c && W > 640) l = c.right; else if (c) b = Math.min(b, c.top);
  tox = (l + W) / 2 - W / 2; toy = (top * .6 + b) / 2 - H / 2; free = Math.max(160, Math.min(W - l, b - top * .6)); dirty = true;
}
function go(az, alt, fov, t = time, ms = 2600) {
  live = false; if (calm) ms = 1; const d = ((az - cam.az + 540) % 360) - 180;
  tween = { from: { ...cam, t: time }, d, alt: clamp(alt, 0, 90), fov, t, at: performance.now(), ms };
}
const lookAt = (h, fov, t, ms) => { const p = T.altaz(h); go(p.az, clamp(p.alt - fov * .04, Math.min(12, fov * .3), 88), fov, t, ms); };
function setTime(t) { time = t; dirty = true; }
let last = 0, lastDraw = 0;
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(100, now - last); last = now;
  if (tween) {
    const u = clamp((now - tween.at) / tween.ms, 0, 1), e = u < .5 ? 4 * u ** 3 : 1 - (2 - 2 * u) ** 3 / 2, f = tween.from, dip = Math.sin(u * Math.PI) * Math.min(35, Math.abs(tween.d) * .3);
    cam.az = (f.az + tween.d * e + 360) % 360; cam.alt = mix(f.alt, tween.alt, e); cam.fov = mix(f.fov, tween.fov, e) + dip; time = mix(f.t, tween.t, e); dirty = true; if (u === 1) { tween = null; panelLive(); }
  } else if (playing) {
    time += dt * 9e3 / 10; if (time >= tour.rise + 15 * MIN) { time = tour.rise + 15 * MIN; setPlaying(false); }
    if (follow && sel) { const p = T.altaz(T.mul(T.matrix(time, obs), sel.v)); if (p.alt > 0) { cam.az = p.az; cam.alt = Math.min(88, p.alt); } else follow = false; } dirty = true;
  } else if (live && Math.abs(Date.now() - time) > 1000) { time = Date.now(); dirty = true; }
  if (Math.abs(ox - tox) + Math.abs(oy - toy) > .5) { const q = calm ? 1 : .16; ox = mix(ox, tox, q); oy = mix(oy, toy, q); dirty = true; }
  if (auto && !tween) { const s = tour.stops[stop], len = (s.find.length + s.text.length) * 58 + 2500; autoAt += dt; $('bar').firstChild.style.width = Math.min(100, autoAt / len * 100) + '%'; if (autoAt > len) stop < tour.stops.length - 1 ? show(stop + 1) : setAuto(false); }
  if (dirty || (!calm && now - lastDraw > 33)) { dirty = false; lastDraw = now; ephemeris(); draw(now); ticker(); }
}
let tickKey;
function ticker() {
  const key = clock(time) + live + tour.set; if (key === tickKey) return; tickKey = key;
  $('clock').innerHTML = `${esc(clock(time))}<small>${esc(fmt({ weekday: 'short', day: 'numeric', month: 'short' }, time))}</small>`;
  const [a, b] = span(); if (document.activeElement !== $('time') || playing || tween || live) $('time').value = clamp((time - a) / (b - a), 0, 1);
  $('time').setAttribute('aria-valuetext', clock(time)); $('now').setAttribute('aria-pressed', live);
}

/* ---------- night strip ---------- */
const span = () => [tour.set - 30 * MIN, tour.rise + 30 * MIN];
function strip() {
  const [a, b] = span(), col = s => { const st = [[-18, 9, 34, 48], [-12, 22, 52, 76], [-7, 74, 72, 112], [-3, 196, 112, 104], [0, 238, 168, 130], [6, 140, 190, 214]]; let i = 0; while (i < 4 && s > st[i + 1][0]) i++; const q = clamp((s - st[i][0]) / (st[i + 1][0] - st[i][0]), 0, 1); return `rgb(${[1, 2, 3].map(j => Math.round(mix(st[i][j], st[i + 1][j], q)))})`; };
  $('strip').style.background = `linear-gradient(90deg,${Array.from({ length: 33 }, (_, i) => col(T.sunAlt(a + (b - a) * i / 32, obs))).join()})`;
  $('strip').innerHTML = tour.stops.map((s, i) => `<i class="${i === stop ? 'on' : ''}" style="left:${(s.t - a) / (b - a) * 100}%"></i>`).join('');
  const every = (b - a) / 36e5 / ($('track').clientWidth / 74), step = [1, 2, 3, 4, 6].find(s => s >= every) || 6; let h = '';
  for (let t = Math.ceil(a / 36e5) * 36e5 - 36e5; t < b; t += 15 * MIN) { const p = parts(t), x = (t - a) / (b - a) * 100; if (p.minute === '00' && p.hour % step === 0 && x > 3 && x < 97) h += `<span style="left:${x}%">${esc(fmt({ hour: 'numeric', ...(/\b[ap]m/i.test(clock(t)) ? {} : { minute: '2-digit' }) }, t))}</span>`; }
  $('hours').innerHTML = h;
}

/* ---------- guide card ---------- */
const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
function intro() {
  const m = tour.moon, sunLine = tour.kind === 'midnight sun' ? 'The Sun does not set here tonight, so the stars stay hidden. Pick another date or place for a tour.'
    : tour.kind === 'polar night' ? 'The Sun does not rise here at this time of year, so you can look at any hour.' : `The Sun sets at ${clock(tour.set)} and it is dark enough for stars from about ${clock(tour.dusk)} to ${clock(tour.dawn)}.`;
  const up = tour.planets.length ? `${list(tour.planets)} ${tour.planets.length > 1 ? 'are' : 'is'} out at some point. ` : '';
  return `<h2>${esc(isoDay(tour.set) === isoDay(Date.now()) || tour.started && live ? 'Tonight' : date(tour.set))} over ${esc(place.name)}</h2><p>${esc(sunLine)} ${tour.stops.length ? esc(up) + `The Moon is ${m.lit}% lit${m.lit > 60 ? ', so faint things will be hard to see while it is up' : m.lit < 25 ? ', so the sky will be properly dark' : ''}.` : ''}</p>
  <ol>${tour.stops.map((s, i) => `<li><button data-stop="${i}"><time>${esc(clock(s.t))}</time><span>${esc(s.name)}</span></button></li>`).join('')}</ol>`;
}
const TYPES = { oc: 'Open star cluster', gc: 'Globular star cluster', e: 'Elliptical galaxy', s: 'Spiral galaxy', i: 'Irregular galaxy', pn: 'Planetary nebula', rn: 'Reflection nebula', sfr: 'Star-forming nebula', snr: 'Supernova remnant', pos: 'Star group' };
const title = o => o.kind === 'deep' ? o.alt ? `${o.alt} (${o.name})` : o.name : o.name || o.tag.split('|')[0];
function riseSet(o) {
  let b = o.name; if (o.kind !== 'body') { A.DefineStar('Star1', o.ra / 15, o.dec, 1000); b = 'Star1'; }
  const f = d => { try { const r = A.SearchRiseSet(b, obs, d, new Date(time), 1.1); return r && +r.date; } catch { return null; } }, r = f(1), s = f(-1); return { r, s };
}
function objectCard(o) {
  const p = T.altaz(T.mul(M, o.v)), { r, s } = riseSet(o), rows = [];
  const type = o.kind === 'star' ? `Star in ${T.cname(o.ra, o.dec)}` : o.kind === 'deep' ? `${TYPES[o.type]} in ${T.cname(o.ra, o.dec)}` : o.kind === 'con' ? `Constellation, ${/^the /i.test(o.en) ? '' : 'the '}${o.en}` : o.name === 'Sun' ? 'Our star' : `${o.name === 'Moon' ? 'Our Moon' : 'Planet'}, in ${T.cname(o.ra, o.dec)}`;
  rows.push(['Position', p.alt < 0 ? 'Below the horizon' : `${Math.round(p.alt)}° up, ${T.point(p.az)}`]);
  if (o.kind !== 'con') rows.push(['Brightness', `magnitude ${o.mag.toFixed(1)}`]);
  if (o.kind !== 'con' && o.name !== 'Sun') rows.push(['You need', o.mag <= limit ? 'Just your eyes' : o.mag < 9 ? 'Binoculars' : 'A telescope']);
  if (o.kind === 'star') rows.push(['Colour', ['Blue', 'Blue-white', 'White', 'Yellow-white', 'Yellow-orange', 'Orange', 'Deep orange'][o.tint]]);
  if (o.kind === 'star' && o.name) rows.push(['Also called', o.tag.split('|')[0]]);
  if (o.kind === 'body') rows.push(['Distance', o.name === 'Moon' ? `${Math.round(o.dist * 149597.8707).toLocaleString(LANG)} thousand km` : `${Math.round(o.dist * 149.5979).toLocaleString(LANG)} million km`]);
  if (r) rows.push(['Next rises', clock(r)]); if (s) rows.push(['Next sets', clock(s)]);
  if (!r && !s) rows.push(['Tonight', p.alt > 0 ? 'Never sets from here' : 'Never rises from here']);
  return `<h2>${esc(title(o))}</h2><p class="need">${esc(type)}</p><dl>${rows.map(x => `<dt>${x[0]}</dt><dd>${esc(x[1])}</dd>`).join('')}</dl>${o.kind === 'body' && ['Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn'].includes(o.name) ? '<figure><canvas id="scope"></canvas><figcaption></figcaption></figure>' : ''}`;
}
const btn = (id, t, c = '', x = '') => `<button data-do="${id}" class="${c}" ${x}>${t}</button>`;
function render() {
  const b = $('body'), f = $('foot'), s = tour.stops[stop]; b.scrollTop = 0;
  if (card === 'object' && sel) { b.innerHTML = objectCard(sel); f.innerHTML = btn('back', 'Back to tour') + btn('hide', 'Hide', 'grow'); if (sel.kind === 'body') scope(sel.name); }
  else if (s) {
    b.innerHTML = `<h2>${esc(s.name)}</h2><p class="when">${esc(clock(s.t))}, ${esc(s.where)}</p><p class="need">${esc(s.need)}</p><p>${esc(s.find)}</p>${s.kind === 'body' ? '<figure><canvas id="scope"></canvas><figcaption></figcaption></figure>' : ''}<p>${esc(s.text)}</p>`;
    f.innerHTML = btn('prev', stop ? 'Back' : 'List') + (stop < tour.stops.length - 1 ? btn('next', 'Next', 'go') : btn('list', 'Finish', 'go')) + btn('auto', auto ? 'Pause' : 'Auto', '', `aria-pressed="${auto}"`) + btn('hide', 'Hide', 'grow'); if (s.kind === 'body' && !tween) scope(s.body);
  } else { b.innerHTML = intro(); f.innerHTML = (tour.stops.length ? btn('start', 'Start the tour', 'go') : '') + btn('hide', 'Hide', 'grow'); }
  if (!auto) $('bar').firstChild.style.width = s && card === 'tour' ? (stop + 1) / tour.stops.length * 100 + '%' : 0;
  strip(); room();
}
function panelLive() { ephemeris(); const s = tour.stops[stop]; if (card === 'object' && sel?.kind === 'body') scope(sel.name); else if (s?.kind === 'body') scope(s.body); }
function show(i) { stop = i; card = 'tour'; sel = null; autoAt = 0; setPlaying(false); $('card').hidden = false; const s = tour.stops[i]; if (s) lookAt(T.mul(T.matrix(s.t, obs), T.vec(...s.pos)), W < 640 ? s.fov * 1.1 : s.fov, s.t); else setAuto(false, 1); hideBtn(); render(); }
function setAuto(v, quiet) { auto = v; autoAt = 0; if (!quiet) render(); }
function setPlaying(v) { playing = v; if (v) { live = false; tween = null; } $('run').textContent = v ? 'Pause' : 'Play night'; $('run').setAttribute('aria-pressed', v); }
function hideBtn() { $('dome').textContent = $('card').hidden ? 'Show guide' : 'Whole sky'; }
function pick(o, move) { sel = o; card = 'object'; follow = true; setAuto(false, 1); $('card').hidden = false; hideBtn(); ephemeris(); render(); if (move) { const h = T.mul(M, o.v); if (h[2] < 0 && layers.ground) return; const was = live; lookAt(h, o.kind === 'con' ? 50 : Math.min(cam.fov, 45), time, 1500); live = false; if (was) setTimeout(() => { live = Math.abs(Date.now() - time) < 5000 && !playing; tickKey = 0; }, 1600); } }
$('card').addEventListener('click', e => {
  const st = e.target.closest('[data-stop]'), d = e.target.closest('[data-do]')?.dataset.do; if (st) return show(+st.dataset.stop);
  ({ start: () => show(0), next: () => show(stop + 1), prev: () => show(stop - 1), list: () => show(-1), back: () => { sel = null; stop < 0 ? show(-1) : show(stop); }, auto: () => setAuto(!auto), hide: () => { $('card').hidden = true; setAuto(false); hideBtn(); room(); } })[d]?.();
});

/* ---------- controls ---------- */
function replan(t, jump = true) {
  obs = new A.Observer(place.lat, place.lon, 0); tour = T.plan(t, place, date); bodyT = 0; stop = -1; sel = null; card = 'tour'; auto = false; setPlaying(false);
  const isNow = Math.abs(t - Date.now()) < 5000, darkNow = isNow && T.sunAlt(t, obs) < -6; live = darkNow; tween = null; time = darkNow ? Date.now() : Math.min(tour.start + 45 * MIN, (tour.start + tour.dawn) / 2);
  const f = tour.stops.find(s => s.kind === 'body') || tour.stops[0]; if (jump) Object.assign(cam, { az: place.lat < 0 ? 0 : 180, alt: 32, fov: 105 }, f && { az: T.altaz(T.mul(T.matrix(time, obs), T.vec(...f.pos))).az });
  $('placeBtn').textContent = place.name; $('lat').value = place.lat; $('lon').value = place.lon; $('date').value = isoDay(tour.set);
  $('tzNote').textContent = `${place.guessed ? 'Guessed from your time zone. ' : ''}Times are shown for ${place.tz.replace(/_/g, ' ')}.`; ephemeris(); hideBtn(); render();
}
const refDate = () => isoDay(tour.set) === isoDay(T.night(Date.now(), obs).set) ? Date.now() : localNoon(isoDay(tour.set));
function setPlace(p) { const today = Math.abs(refDate() - Date.now()) < 5000, iso = $('date').value; place = p; save(); replan(today ? Date.now() : localNoon(iso)); }
const pops = [...document.querySelectorAll('[data-pop]')];
const close = keep => pops.forEach(b => { if (b !== keep) { $(b.dataset.pop).hidden = true; b.setAttribute('aria-expanded', false); } });
for (const b of pops) b.onclick = () => { close(b); const p = $(b.dataset.pop), open = p.hidden; p.hidden = !open; b.setAttribute('aria-expanded', open); if (open && W > 640) p.querySelector('input,select').focus(); if (b.id === 'findBtn') search(); if (b.id === 'placeBtn') { $('city').value = ''; $('cityHits').innerHTML = ''; } };
addEventListener('keydown', e => { if (e.key === 'Escape') { const o = pops.find(b => b.getAttribute('aria-expanded') === 'true'); close(); o?.focus(); } });
const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const rank = (n, q) => { const i = norm(n).indexOf(q); return i < 0 ? 99 : i === 0 ? 0 : norm(n)[i - 1] === ' ' ? 1 : 2; };
$('city').oninput = () => { const q = norm($('city').value.trim()); const h = q ? SKY.places.map(p => [rank(p[0], q), p]).filter(x => x[0] < 99).sort((a, b) => a[0] - b[0]).slice(0, 6) : []; $('cityHits').innerHTML = h.map(([, p]) => `<li><button data-i="${SKY.places.indexOf(p)}">${esc(p[0])}<span>${esc(p[3].split('/')[0])}</span></button></li>`).join('') || (q ? '<li>No match. Enter a latitude and longitude instead.</li>' : ''); };
$('city').onkeydown = e => { if (e.key === 'Enter') $('cityHits').querySelector('button')?.click(); };
$('cityHits').onclick = e => { const b = e.target.closest('button'); if (!b) return; const p = SKY.places[b.dataset.i]; setPlace({ name: p[0], lat: p[1], lon: p[2], tz: p[3] }); close(); };
$('lat').onchange = $('lon').onchange = () => { const la = parseFloat($('lat').value), lo = parseFloat($('lon').value); if (!(Math.abs(la) <= 90 && Math.abs(lo) <= 180)) { $('tzNote').textContent = 'Latitude runs from −90 to 90 and longitude from −180 to 180.'; return; }
  const v = T.vec(lo, la), near = SKY.places.reduce((b, p) => { const d = T.sep(v, T.vec(p[2], p[1])); return d < b[0] ? [d, p] : b; }, [999])[1]; setPlace({ name: `${Math.abs(la).toFixed(1)}°${la < 0 ? 'S' : 'N'} ${Math.abs(lo).toFixed(1)}°${lo < 0 ? 'W' : 'E'}`, lat: la, lon: lo, tz: near[3] }); };
$('date').onchange = () => { const y = $('date').value; if (y >= '1900' && y <= '2101') replan(y === isoDay(T.night(Date.now(), obs).set) ? Date.now() : localNoon(y)); };
const all = [...bodies, ...cons, ...stars.filter(s => s.name), ...deep];
function search() {
  const q = norm($('q').value.trim()); ephemeris();
  const h = q ? all.map(o => [Math.min(rank(o.name, q), o.alt ? rank(o.alt, q) + .5 : 99, o.kind === 'con' ? rank(o.en, q) + .5 : 99), o]).filter(x => x[0] < 99).sort((a, b) => a[0] - b[0] || a[1].name.length - b[1].name.length).slice(0, 8).map(x => x[1]) : bodies.filter(b => T.mul(M, b.v)[2] > 0 && b.mag < 3);
  $('hits').innerHTML = h.map(o => { const p = T.altaz(T.mul(M, o.v)); return `<li><button data-i="${all.indexOf(o)}">${esc(title(o))}<span>${p.alt > 0 ? T.where(p) : 'below the horizon'}</span></button></li>`; }).join('') || (q ? '<li>Nothing by that name here.</li>' : '');
}
$('q').oninput = search; $('q').onkeydown = e => { if (e.key === 'Enter') $('hits').querySelector('button')?.click(); };
$('hits').onclick = e => { const b = e.target.closest('button'); if (b) { close(); pick(all[b.dataset.i], true); } };
$('layers').innerHTML = LAYERS.map(([k, t]) => `<label class="check"><input type="checkbox" id="l-${k}" ${layers[k] ? 'checked' : ''}>${t}</label>`).join('');
$('layers').onchange = e => { layers[e.target.id.slice(2)] = e.target.checked; $('red').hidden = !layers.red; dirty = true; save(); };
$('red').hidden = !layers.red; $('dark').value = dark; $('dark').onchange = () => { dark = +$('dark').value; dirty = true; save(); };
$('dome').onclick = () => { if ($('card').hidden) { $('card').hidden = false; hideBtn(); render(); } else { const was = live; go(180, 90, 202, time, 1600); live = was; follow = false; } };
$('run').onclick = () => { setAuto(false, 1); if (!playing && time >= tour.rise) time = tour.set; setPlaying(!playing); };
$('now').onclick = () => { if (Math.abs(refDate() - Date.now()) > 5000 || Date.now() < tour.set - 30 * MIN) { if (isoDay(tour.set) !== isoDay(T.night(Date.now(), obs).set)) replan(Date.now()); } setPlaying(false); setAuto(false, 1); tween = null; time = Date.now(); live = true; tickKey = 0; dirty = true; };
$('time').oninput = () => { const [a, b] = span(); live = false; tween = null; setPlaying(false); setAuto(false, 1); setTime(a + (b - a) * $('time').value); };
$('time').onchange = () => { if (card === 'object') render(); else panelLive(); };

/* ---------- looking around ---------- */
const ptr = new Map(); let moved = 0, pinch = 0;
const nudge = (dx, dy) => { tween = null; follow = false; const s = 2 / k / R; cam.az = (cam.az - dx * s / Math.max(.18, Math.cos(cam.alt * R)) + 360) % 360; cam.alt = clamp(cam.alt + dy * s * .5 * 1.6, layers.ground ? -5 : -89, 90); dirty = true; };
const zoom = f => { tween = null; cam.fov = clamp(cam.fov * f, 4, 210); dirty = true; };
sky.onpointerdown = e => { close(); sky.setPointerCapture(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY]); if (ptr.size === 1) moved = 0; pinch = 0; sky.classList.add('drag'); };
sky.onpointermove = e => { const p = ptr.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; ptr.set(e.pointerId, [e.clientX, e.clientY]); moved += Math.abs(dx) + Math.abs(dy);
  if (ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoom(pinch / d); pinch = d; nudge(dx / 2, dy / 2); } else if (moved > 5) nudge(dx, dy); };
sky.onpointerup = sky.onpointercancel = e => { const tap = moved <= 5 && ptr.size === 1 && e.type === 'pointerup'; ptr.delete(e.pointerId); pinch = 0; sky.classList.remove('drag'); if (!tap) return;
  let best, bd = 1e9; for (const o of shown) { if (!o.p) continue; const d = Math.hypot(o.p[0] - e.clientX, o.p[1] - e.clientY), r = o.kind === 'con' ? 30 : o.name === 'Moon' || o.name === 'Sun' ? 28 : 24; if (d > r) continue; const c = d + (o.kind === 'con' ? 25 : o.kind === 'deep' ? 6 : clamp(o.mag, -2, 6) * 2.5); if (c < bd) { bd = c; best = o; } }
  if (best) pick(best); else if (card === 'object') { sel = null; card = 'tour'; render(); } };
sky.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(clamp(e.deltaY, -120, 120) * .0022)); }, { passive: false });
sky.onkeydown = e => { const f = { ArrowLeft: [40, 0], ArrowRight: [-40, 0], ArrowUp: [0, 40], ArrowDown: [0, -40] }[e.key]; if (f) { nudge(...f); e.preventDefault(); } else if (e.key === '+' || e.key === '=') zoom(.85); else if (e.key === '-') zoom(1.18); };

/* ---------- start ---------- */
addEventListener('resize', () => { layout(); strip(); });
const start = d => {
  if (d?.place) place = d.place; replan(d?.day ? localNoon(d.day) : Date.now()); layout();
  if (d && tour.stops[d.stop]) { stop = d.stop; render(); } if (d?.cam) { Object.assign(cam, d.cam); if (!d.live) { time = d.time; live = false; } }
  requestAnimationFrame(frame);
};
const hot = window.claude?.hot;
hot?.snapshot?.(() => ({ place, cam: { ...cam }, time, live, stop, day: Math.abs(refDate() - Date.now()) < 5000 ? null : isoDay(tour.set) }));
hot?.ready ? hot.ready(start) : start(hot?.data);
window.planetarium = { cam, show: i => show(i), get tour() { return tour; }, get time() { return time; }, get stop() { return stop; }, get sel() { return sel; }, get M() { return M; } };
}
