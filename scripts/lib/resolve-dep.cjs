'use strict';
// 跨机依赖解析助手：避免在维护脚本中硬编码个人用户目录。
// 解析优先级：
//   1. 环境变量 ZH_NODE_MODULES
//   2. 当前仓库 node_modules（通过标准 Node 模块解析）
//   3. 常见运行缓存目录（基于 os.homedir()，不绑定具体用户名）
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

function resolveDep(moduleName) {
  const candidates = [];
  if (process.env.ZH_NODE_MODULES) {
    candidates.push(path.join(process.env.ZH_NODE_MODULES, moduleName));
  }
  candidates.push(moduleName);
  const home = os.homedir();
  if (home) {
    candidates.push(path.join(home, '.cache', 'codex-runtimes', 'codex-primary-runtime', 'dependencies', 'node', 'node_modules', moduleName));
  }
  for (const target of candidates) {
    try {
      if (target === moduleName || fs.existsSync(target)) {
        return require(target);
      }
    } catch { }
  }
  throw new Error(
    `未找到依赖模块 "${moduleName}"。请先在仓库根目录运行 npm ci（或 npm install --no-save ${moduleName}），` +
    `或通过环境变量 ZH_NODE_MODULES 指定包含该模块的 node_modules 目录。`
  );
}

module.exports = { resolveDep };
