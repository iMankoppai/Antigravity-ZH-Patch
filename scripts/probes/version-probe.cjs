// 读取指定 app.asar 的客户端版本（只读）。
'use strict';
const fs = require('fs');
const crypto = require('crypto');
const clientPaths = require('../../tests/packaging/lib/client-paths.cjs');
const target = process.argv[2] || clientPaths.asarPath();
if (!target) { console.error('未探测到 Antigravity 安装目录，请通过参数传入 app.asar 路径或设置 ZH_INSTALL_DIR'); process.exit(1); }
const buf = fs.readFileSync(target);
const totalHeaderSize = buf.readUInt32LE(4);
const base = 8 + totalHeaderSize;
const jsonLen = buf.readUInt32LE(12);
const header = JSON.parse(buf.slice(16, 16 + jsonLen).toString('utf8'));
const e = header.files['package.json'];
const pkg = JSON.parse(buf.slice(base + parseInt(e.offset), base + parseInt(e.offset) + e.size).toString('utf8').replace(/^\uFEFF/, ''));
console.log('version:', pkg.version);
console.log('sha256 :', crypto.createHash('sha256').update(buf).digest('hex'));
console.log('bytes  :', buf.length);
