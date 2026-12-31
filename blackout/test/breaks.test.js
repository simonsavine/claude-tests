// Checks that glass cracks without gaps, that no shard hangs in the air, and that every broken piece can be read.
// Run with: node test/breaks.test.js
const fs = require('fs'), path = require('path'), read = f => fs.readFileSync(path.join(__dirname, `../js/${f}.js`), 'utf8');
const { SHARDS, Shard } = new Function(read('shards') + read('breaks').split('const Break =')[0] + ';return{SHARDS,Shard}')(); let bad = 0, sheets = 0, fell = 0, pieces = 0, seed = 5; const ok = (c, m) => { if (!c) { bad++; if (bad < 9) console.log('FAIL', m); } }, rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
for (let n = 0; n < 600; n++) {
  const w = .3 + rnd() * .5, h = .27 + rnd() * .8, r = [-w / 2, w / 2, 0, h], hit = () => [(rnd() - .5) * w * .99, (.005 + rnd() * .99) * h], [u, v] = hit(), S = Shard.crack(SHARDS.pane[n % SHARDS.pane.length], r, u, v, rnd() * 6.28), area = S.reduce((a, q) => a + Math.abs(Shard.area(q.p)), 0); sheets++;
  ok(Math.abs(area / (w * h) - 1) < .004, `the shards cover ${(area / w / h).toFixed(3)} of the pane`); let a = [u, v];
  for (let k = 0; k < 5; k++) { fell += Shard.knock(S, ...a, .12, rnd).length; ok(!S.some(q => !q.gone && Shard.has(q.p, ...a)), 'a bullet left no hole'); const held = new Set(S.filter(q => !q.gone && q.held)), go = [...held]; while (go.length) for (const j of go.pop().near) if (!S[j].gone && !held.has(S[j])) { held.add(S[j]); go.push(S[j]); } ok(S.every(q => q.gone || held.has(q)), 'a shard hangs in the air'); a = hit(); }
}
for (const k of ['chair', 'cup', 'bottle', 'jar']) for (const [n, c, text] of SHARDS[k]) { pieces++; const b = Uint8Array.from(Buffer.from(text, 'base64')).buffer; ok(b.byteLength === n * 14 + c * 2, `${k}: a piece has the wrong length`); ok(new Uint16Array(b, n * 14, c).every(i => i < n) && c % 3 === 0, `${k}: a piece points at corners it doesn't have`); }
console.log(bad ? `${bad} problems` : `ok: ${sheets} panes cracked without gaps, ${fell} shards fell and none hang in the air, ${pieces} solid pieces readable`); process.exit(bad ? 1 : 0);
