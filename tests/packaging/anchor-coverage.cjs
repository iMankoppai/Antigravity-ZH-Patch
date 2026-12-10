'use strict';

const fs = require('node:fs');
const { open } = require('./lib/asar-reader.cjs');
const { pristinePath } = require('./lib/client-paths.cjs');
const { checkAnchors } = require('../../scripts/lib/client-anchors.cjs');

const index = process.argv.indexOf('--asar');
const archivePath = process.argv.includes('--no-asar') ? '' : index >= 0
  ? process.argv[index + 1] ?? ''
  : process.env.ZH_PRISTINE_ASAR || pristinePath();
if (!archivePath) {
  console.log('anchor coverage gate: SKIP（未提供官方原版 ASAR）');
  process.exit(3);
}
if (!fs.existsSync(archivePath)) {
  console.error('找不到指定的官方原版 ASAR：' + archivePath);
  process.exit(1);
}

const archive = open(archivePath);
const { checks, failures, diagnostics } = checkAnchors(archive);
const out = { archivePath, sha256: archive.sha256, anchors: checks.length, failures };
if (diagnostics && diagnostics.length) out.diagnostics = diagnostics;
console.log(JSON.stringify(out, null, 2));
if (failures.length) process.exitCode = 1;
