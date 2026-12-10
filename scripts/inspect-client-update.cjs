'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { parseArgs } = require('node:util');
const { open, sha256 } = require('../tests/packaging/lib/asar-reader.cjs');
const { checkAnchors } = require('./lib/client-anchors.cjs');

const help = 'node scripts/inspect-client-update.cjs --old-asar <官方原版> --new-asar <官方原版> ' +
  '[--old-renderer <main.js> --new-renderer <main.js>]';

function readClient(file) {
  const archive = open(file);
  const manifest = archive.read('package.json')?.toString('utf8').replace(/^\uFEFF/, '') ?? '{}';
  const version = JSON.parse(manifest).version;
  if (typeof version !== 'string' || !version) throw new Error('归档缺少客户端版本：' + file);
  if (archive.read('dist/zh-bundle.js') !== null) throw new Error('请提供官方原版归档：' + file);
  return { archive, identity: { file, version, bytes: archive.bytes, sha256: archive.sha256 } };
}

function describe(archive, entry) {
  if (entry.link) return { type: 'link', target: entry.linkTarget };
  if (entry.unpacked) {
    return {
      type: 'unpacked',
      bytes: entry.size,
      algorithm: entry.integrity?.algorithm ?? null,
      hash: entry.integrity?.hash ?? null,
    };
  }
  return { type: 'packed', bytes: entry.size, sha256: sha256(archive.read(entry.path)) };
}

function diffArchives(before, after) {
  const index = archive => new Map(archive.entries.map(entry => [entry.path.slice(1), entry]));
  const oldEntries = index(before);
  const newEntries = index(after);
  const result = { added: [], removed: [], changed: [], identical: 0, unverifiedUnpacked: [] };

  for (const name of [...new Set([...oldEntries.keys(), ...newEntries.keys()])].sort()) {
    const oldEntry = oldEntries.get(name);
    const newEntry = newEntries.get(name);
    if (!oldEntry) {
      result.added.push({ file: name, ...describe(after, newEntry) });
      continue;
    }
    if (!newEntry) {
      result.removed.push({ file: name, ...describe(before, oldEntry) });
      continue;
    }
    const oldFile = describe(before, oldEntry);
    const newFile = describe(after, newEntry);
    if (oldFile.type === 'unpacked' && newFile.type === 'unpacked' && oldFile.bytes === newFile.bytes &&
        (!oldFile.hash || !newFile.hash || oldFile.algorithm !== newFile.algorithm)) {
      result.unverifiedUnpacked.push(name);
    } else if (JSON.stringify(oldFile) === JSON.stringify(newFile)) {
      result.identical++;
    } else {
      result.changed.push({ file: name, before: oldFile, after: newFile });
    }
  }
  return result;
}

function readLiterals(source) {
  const { tokenizer } = require('acorn');
  const literals = new Map();
  const tokens = tokenizer(source, { ecmaVersion: 'latest', sourceType: 'module', locations: true });
  for (const token of tokens) {
    const label = token.type.label;
    if (label !== 'string' && label !== 'template') continue;
    if (typeof token.value !== 'string' || !token.value || literals.has(token.value)) continue;
    const { line, column } = token.loc.start;
    literals.set(token.value, { line, column: column + 1, offset: token.start, end: token.end });
  }
  return literals;
}

function looksLikeUiText(text) {
  if (text.length < 3 || text.length > 500 || !/\p{L}{2,}/u.test(text)) return false;
  if (/[\n\r\t;{}=<>|\x60^~]|https?:|:\/\/|\b(?:function|return|const|var|typeof|import|export)\b/.test(text)) return false;
  if (/^[0-9a-f]{16,}$/i.test(text) || /\.(?:js|ts|json|css|html?|png|svg|jpg|md|py|tsx|jsx|ya?ml|map|wasm|pak|dll|exe|asar)$/i.test(text)) return false;
  if (/^[@#./\\]|^[A-Z0-9_ &.-]+$/.test(text)) return false;
  if (text.split(/\s+/).some(word => /^[a-z]+[A-Z]/.test(word))) return false;
  return /^[A-Z][a-z]{2,}$/.test(text) || /[A-Za-z]{2,}\s+[a-z]{2,}/.test(text);
}

function diffRenderer(oldFile, newFile) {
  const oldSource = fs.readFileSync(oldFile, 'utf8');
  const newSource = fs.readFileSync(newFile, 'utf8');
  const before = readLiterals(oldSource);
  const after = readLiterals(newSource);
  const dictionaryPath = path.join(__dirname, '../src/AntigravityZhManager/Assets/dictionaries.json');
  const known = new Set(Object.keys(JSON.parse(fs.readFileSync(dictionaryPath, 'utf8'))).map(text => text.trim()));
  const candidates = new Map();
  let added = 0;
  for (const [literal, location] of after) {
    if (before.has(literal)) continue;
    added++;
    const text = literal.trim();
    if (!looksLikeUiText(literal) || known.has(text) || candidates.has(text)) continue;
    const context = newSource.slice(Math.max(0, location.offset - 60), location.end + 60);
    candidates.set(text, { text, ...location, context });
  }
  return {
    before: { file: oldFile, literals: before.size },
    after: { file: newFile, literals: after.size },
    added,
    removed: [...before.keys()].filter(text => !after.has(text)).length,
    candidates: [...candidates.values()],
  };
}

try {
  const { values } = parseArgs({
    options: {
      'old-asar': { type: 'string' },
      'new-asar': { type: 'string' },
      'old-renderer': { type: 'string' },
      'new-renderer': { type: 'string' },
      help: { type: 'boolean' },
    },
  });
  if (values.help) {
    console.log(help);
  } else {
    const { 'old-asar': oldAsar, 'new-asar': newAsar, 'old-renderer': oldRenderer, 'new-renderer': newRenderer } = values;
    if (!oldAsar || !newAsar || Boolean(oldRenderer) !== Boolean(newRenderer)) throw new Error('请成对提供新旧文件。');

    const before = readClient(oldAsar);
    const after = readClient(newAsar);
    const report = {
      before: before.identity,
      after: after.identity,
      modules: diffArchives(before.archive, after.archive),
      anchors: { before: checkAnchors(before.archive), after: checkAnchors(after.archive) },
    };
    if (oldRenderer) report.renderer = diffRenderer(oldRenderer, newRenderer);
    console.log(JSON.stringify(report, null, 2));
    if (report.anchors.after.failures.length) process.exitCode = 1;
  }
} catch (error) {
  console.error(error.message);
  console.error(help);
  process.exitCode = 2;
}
