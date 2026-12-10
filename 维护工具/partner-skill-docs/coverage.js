'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..', '..');
const base = process.env.ZH_PARTNER_ARCHIVES_DIR || path.join(ROOT, 'work', 'partner-archives');
const zhBase = path.join(ROOT, 'localization', 'partner-skill-docs');
const sd = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/AntigravityZhManager/Assets/skill-details.json'), 'utf8'));
const covered = new Set(sd.additionalDocuments.filter(d => d.kind === 'skills').map(d => d.plugin));
function count(dir) { let n = 0; (function w(d) { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); const st = fs.statSync(p); if (st.isDirectory()) w(p); else if (f === 'SKILL.md') n++; } })(dir); return n; }
if (!fs.existsSync(base)) {
  console.error('未找到英文源目录（可设置 ZH_PARTNER_ARCHIVES_DIR）：' + base);
  process.exit(1);
}
const rows = [];
for (const slug of fs.readdirSync(base)) {
  const dir = path.join(base, slug); if (!fs.statSync(dir).isDirectory()) continue;
  const n = count(dir); if (!n) continue;
  const zhp = path.join(zhBase, slug);
  const zh = fs.existsSync(zhp) ? count(zhp) : 0;
  rows.push({ slug, n, zh, done: covered.has(slug) });
}
rows.sort((a, b) => b.n - a.n);
console.log('plugins with skills:', rows.length);
for (const r of rows) console.log(`${r.slug}\tsrc=${r.n}\tzh=${r.zh}\t${r.done ? 'DONE' : (r.zh ? (r.zh >= r.n ? 'READY' : 'PARTIAL') : 'TODO')}`);
console.log('TOTAL skills:', rows.reduce((s, r) => s + r.n, 0), 'DONE plugins:', rows.filter(r => r.done).length);
