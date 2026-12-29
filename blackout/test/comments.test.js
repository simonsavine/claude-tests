// The code uses long lines, so a comment put in the middle of one silently switches off everything after it. This finds those.
// Run: node blackout/test/comments.test.js
const fs = require('fs'), path = require('path'), dir = path.join(__dirname, '..'); let bad = 0, seen = 0;
const files = [...fs.readdirSync(path.join(dir, 'js')).map(f => 'js/' + f), 'sw.js'];
const comment = l => { // where a line's comment starts, leaving out // inside quotes and patterns
  let q = null; for (let i = 0; i < l.length; i++) { const c = l[i]; if (q) { if (c === '\\') i++; else if (c === q) q = null; } else if (c === '"' || c === '\'' || c === '`') q = c; else if (c === '/' && l[i + 1] === '/' && l[i - 1] !== '\\' && l[i - 1] !== ':') return i; } return -1;
};
const CODE = /\b(const|let|var)\s+[\w{[]+.*=|;\s*(if|for|while|return|else)\b|\bif \(.+\) .*[;={]|=>|\w\(.*\);|[\w\])]\s*[-+*]?=\s*[\w'"([{].*;|[;{}]\s*$/;
for (const f of files) fs.readFileSync(path.join(dir, f), 'utf8').split('\n').forEach((l, n) => { const i = comment(l); if (i < 0) return; seen++; const t = l.slice(i + 2); if (CODE.test(t)) { bad++; console.log(`${f}:${n + 1} this comment looks like code: ${t.trim().slice(0, 110)}`); } });
if (bad) { console.log(`${bad} comments may be hiding code`); process.exit(1); } console.log(`ok: ${seen} comments, none hiding code`);
