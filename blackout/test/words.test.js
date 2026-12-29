// Checks that everything the game shows has a French version, and that both languages have every spoken line.
// Run with: node test/words.test.js
const fs = require('fs'), path = require('path'), read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const { FR, VOICES, VOICES_FR } = new Function('navigator', read('js/words.js') + read('js/voices.js') + read('js/voices-fr.js') + read('js/voices-roof.js') + ';Object.assign(VOICES,VOICES_ROOF.en);Object.assign(VOICES_FR,VOICES_ROOF.fr);return{FR,VOICES,VOICES_FR}')({ language: 'en' });
const html = read('index.html'), plan = read('js/mission.js'), code = read('js/main.js') + read('js/minds.js') + read('js/roof.js') + read('js/ui.js') + read('js/coach.js') + plan, shown = new Set(), STR = "'((?:[^'\\\\]|\\\\.)*)'"; let bad = 0; const fail = m => { bad++; console.log('FAIL', m); };
for (const [, t] of html.matchAll(/data-t="([^"]*)"/g)) shown.add(t.replace(/&quot;/g, '"'));
for (const id of ['title', 'text']) shown.add(html.match(new RegExp(`id="${id}"[^>]*>([^<]*)<`))[1].trim());
for (const [, call] of code.matchAll(/\b((?:say|goal|finish|show|stopped|T|pick)\((?:[^()]|\([^()]*\))*\)|text: [^}]*)/g)) for (const [, s] of call.matchAll(new RegExp(STR, 'g'))) { const t = s.replace(/\\'/g, "'"); if (/^[A-Z{].* |^[A-Z][a-z]+[.!?]?$/.test(t) && !/^Key/.test(t)) shown.add(t); }
for (const [, s] of plan.replace(/\/\/.*/g, '').matchAll(new RegExp(STR, 'g'))) { const t = s.replace(/\\'/g, "'"); if (/ /.test(t)) shown.add(t); } for (const who of ['Neighbour', 'Witness']) { shown.add(who); shown.add(who + ', '); } // the mission is nothing but text
for (const t of [...shown]) if (/, $/.test(t)) { shown.delete(t); for (const side of ['ahead of you', 'behind you', 'to your left', 'to your right']) shown.add(t + side); } // "Neighbour, " is finished off with a direction
for (const t of shown) if (!(t in FR)) fail('no French for: ' + t);
for (const t in FR) if (Array.isArray(FR[t]) && FR[t].length !== 2) fail('needs a man and a woman version: ' + t);
for (const k in VOICES) if (!VOICES_FR[k]) fail('no French recording of ' + k);
for (const k in VOICES_FR) if (!VOICES[k.replace(/^((?:radio|gun|you)_\w+)_f$/, '$1')]) fail('no English recording of ' + k);
for (const [, k] of plan.matchAll(/ask: \[.*?'(\w+)'\]/g)) for (const w of ['nbm_', 'nbf_']) if (!VOICES[w + k]) fail('never recorded: ' + w + k);
const used = [...shown]; for (const t in FR) if (!used.includes(t) && !code.includes(t.replace(/'/g, "\\'")) && !html.includes(t)) fail('French for something the game no longer says: ' + t);
for (const [, k] of code.matchAll(/'((?:gun|radio|you)_\w+)'/g)) if (!VOICES[k]) fail('the game plays a line that was never recorded: ' + k);
if (!bad) console.log(`ok: ${shown.size} phrases and ${Object.keys(VOICES).length} spoken lines, all in both languages`); process.exit(bad ? 1 : 0);
