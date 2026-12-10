'use strict';
// 通用增量词条合并脚本：将指定增量 JSON 合入 src/AntigravityZhManager/Assets/dictionaries.json。
// 取代原先每版复制一份的 sync-vXX-localization.cjs。
//
// 用法：
//   node scripts/sync-localization.cjs <additions.json> [--dry-run] [--override]
//
// 支持增量文件结构：
//   - { "dictionary": { "English": "中文", ... } }
//   - { "fixed": { "English": "中文", ... } }
//   - 直接顶层键值对象 { "English": "中文", ... }
const fs = require('fs');
const path = require('path');

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const allowOverride = args.includes('--override');
const inputArg = args.find((a) => !a.startsWith('--'));

if (!inputArg) {
  console.error('用法: node scripts/sync-localization.cjs <additions.json> [--dry-run] [--override]');
  process.exit(1);
}

const root = path.resolve(__dirname, '..');
const dictFile = path.join(root, 'src', 'AntigravityZhManager', 'Assets', 'dictionaries.json');
const additionsFile = path.resolve(process.cwd(), inputArg);

if (!fs.existsSync(additionsFile)) {
  console.error('未找到增量文件：' + additionsFile);
  process.exit(1);
}

const dictionary = JSON.parse(fs.readFileSync(dictFile, 'utf8'));
for (const key of Object.keys(dictionary)) {
  if (key.trim() !== key) {
    if (!Object.hasOwn(dictionary, key.trim())) dictionary[key.trim()] = dictionary[key];
    delete dictionary[key];
  }
}

const raw = JSON.parse(fs.readFileSync(additionsFile, 'utf8'));
const entries = raw.dictionary || raw.fixed || raw;
if (!entries || typeof entries !== 'object' || Array.isArray(entries)) {
  console.error('增量文件格式无效，未找到词条映射对象：' + additionsFile);
  process.exit(1);
}

let added = 0;
let updated = 0;
let unchanged = 0;

for (const [rawKey, value] of Object.entries(entries)) {
  if (typeof value !== 'string') continue;
  const key = rawKey.trim();
  if (!key || !value.trim()) throw new Error(`无效词条：${JSON.stringify(rawKey)}`);
  if (Object.hasOwn(dictionary, key)) {
    if (dictionary[key] === value) {
      unchanged++;
      continue;
    }
    if (!allowOverride) {
      throw new Error(`词条已存在且译文不同（如需覆盖请加 --override）：${key}`);
    }
    dictionary[key] = value;
    updated++;
    continue;
  }
  dictionary[key] = value;
  added++;
}

if (!dryRun) {
  fs.writeFileSync(dictFile, JSON.stringify(dictionary, null, 2) + '\n', 'utf8');
}

console.log(JSON.stringify({
  source: path.relative(root, additionsFile).replace(/\\/g, '/'),
  dryRun,
  added,
  updated,
  unchanged,
  termsTotal: Object.keys(dictionary).length,
}, null, 2));
