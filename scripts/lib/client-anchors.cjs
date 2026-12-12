'use strict';

// Ordered alternatives follow the branches in AsarCleanPatcher.cs.
// Format: [file, label, alternatives, expected = 1, diagnosticHints = []]
const required = [
  ['dist/ipcHandlers.js', '打开工作区标题', ["title: 'Open workspace'"], 1, ['Open workspace', 'showOpenDialog']],
  ['dist/ipcHandlers.js', '多工作区标题', ["title: 'Open workspaces'"], 1, ['Open workspaces', 'showOpenDialog']],
  ['dist/ipcHandlers.js', '原生右键菜单标签', ["label: item.label ?? '',"], 2, ['item.label', 'buildContextMenuTemplate']],
  ['dist/main.js', '原生弹窗与 AppUserModelId', ['const electron_1 = require("electron");'], 1, ['require("electron")', "require('electron')"]],
  ['dist/main.js', '托盘后台', [
    '    settingsService = new settingsService_1.SettingsService(storageManager);\n    // Handle deep link URL from command line arguments (All platforms)\n',
    '    settingsService = new settingsService_1.SettingsService(storageManager);\n',
  ], 1, ['SettingsService', 'storageManager']],
  ['dist/main.js', '主窗口注入', ['                        void win.loadURL(newUrl);', 'const electron_1 = require("electron");'], 1, ['loadURL(', 'createWindow']],
  ['dist/utils.js', 'setAppDetails', [
    '    // Truncation keeps the menu dropdown from being very wide.',
    '    // Prevent the menu dropdown from being very wide due to long page titles',
    '    const handleTitleUpdate = (_event, title) => {\n',
  ], 1, ['handleTitleUpdate', 'setTitle', 'maxLength']],
  ['dist/utils.js', '关闭到托盘导出', ['exports.showQuitConfirmation = false;\nfunction setShowQuitConfirmation(value) {\n'], 1, ['showQuitConfirmation', 'setShowQuitConfirmation']],
  ['dist/utils.js', '关闭到托盘与工具窗口注入', [
    '    void win.loadURL(url);\n    return win;\n',
    '    }\n    void win.loadURL(url);\n',
    'async function invokeWindowLoadUrl(win, url) {\n    try {\n        await win.loadURL(url);',
    '    void loadHubWindowUrl(win, url, { skipBootstrapMint });\n    return win;\n',
  ], 1, ['invokeWindowLoadUrl', 'loadHubWindowUrl', 'loadURL(']],
  ['dist/tray.js', '托盘菜单本地化', ['let contextMenu = null;\n/**'], 1, ['contextMenu', 'Menu.buildFromTemplate']],
  ['dist/tray.js', '托盘菜单构建', ['    contextMenu = electron_1.Menu.buildFromTemplate(actions);'], 1, ['buildFromTemplate']],
  ['dist/tray.js', '托盘双击唤醒', ["    if (onClick && !(0, utils_1.isMacOS)()) {\n        tray.on('click', onClick);\n    }"], 1, ["tray.on('click'", 'isMacOS']],
  ['dist/tray.js', '托盘菜单插入本地化', [
    '    contextMenu.insert(Math.min(offset + position, contextMenu.items.length), new electron_1.MenuItem(options));\n    // Re-set the menu so the tray picks up the change.\n',
    '    contextMenu.insert(Math.min(offset + position, contextMenu.items.length), new electron_1.MenuItem(options));\n',
    '    contextMenu.insert(Math.min(position, contextMenu.items.length), new electron_1.MenuItem(options));\n    // Re-set the menu so the tray picks up the change.\n',
    '    contextMenu.insert(Math.min(position, contextMenu.items.length), new electron_1.MenuItem(options));\n',
  ], 1, ['contextMenu.insert', 'MenuItem(']],
  ['dist/tray.js', '托盘运行计数', [
    "function formatRunningAgentsLabel(count) {\n    return ((count > 0 ? `${count}` : 'No') +\n        ' agent' +\n        (count === 1 ? '' : 's') +\n        ' running');\n}",
    "        if (countItem) {\n            countItem.label =\n                (count > 0 ? `${count}` : 'No') +\n                    ' agent' +\n                    (count === 1 ? '' : 's') +\n                    ' running';\n            tray.setContextMenu(contextMenu);\n",
  ], 1, ['formatRunningAgentsLabel', 'countItem', 'running']],
  ['dist/ideInstall/wizard.js', '首次运行向导', [
    '        void wizardWindow.loadURL(\n        // eslint-disable-next-line no-restricted-syntax -- frameless install wizard modal with its own close button\n        `data:text/html;charset=utf-8,${encodeURIComponent(html)}`);',
    '        void wizardWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);',
  ], 1, ['wizardWindow.loadURL', 'data:text/html']],
];

// 锚点失配时按语义关键词提取目标文件中最接近的候选行与上下文，加速新版适配定位。
function suggestCandidates(source, hints = [], maxMatches = 5) {
  if (typeof source !== 'string' || !source || !Array.isArray(hints) || !hints.length) return [];
  const lines = source.split(/\r?\n/);
  const matches = [];
  const seenLines = new Set();
  for (const hint of hints) {
    for (let i = 0; i < lines.length && matches.length < maxMatches; i++) {
      if (seenLines.has(i)) continue;
      if (lines[i].includes(hint)) {
        seenLines.add(i);
        const start = Math.max(0, i - 2);
        const end = Math.min(lines.length - 1, i + 2);
        matches.push({
          hint,
          line: i + 1,
          snippet: lines.slice(start, end + 1).map((l, idx) => `${start + idx + 1}: ${l}`).join('\n'),
        });
      }
    }
    if (matches.length >= maxMatches) break;
  }
  return matches;
}

function checkAnchors(archive) {
  const rules = [...required];
  const provision = 'dist/provisionSplash.js';
  const disconnected = 'dist/remote/disconnectedPage.js';
  const entries = new Set(archive.entries.map(entry => entry.path.replace(/^\//, '')));
  if (entries.has(provision)) {
    rules.push([provision, 'WSL 准备窗口', ['    void win.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);'], 1, ['loadURL(', 'data:text/html']]);
  }
  if (entries.has(disconnected)) {
    if (archive.read(disconnected)?.includes("stop: 'Stop Server'")) {
      rules.push([disconnected, 'SSH 断线页 Stop Server', ["stop: 'Stop Server',"], 1, ['Stop Server', 'BUTTON_LABELS']]);
      rules.push([disconnected, 'SSH 断线页 Reconnecting', ["'Reconnecting…'"], 1, ['Reconnecting', 'Disconnected']]);
    } else {
      rules.push([disconnected, 'SSH 断线页标题', ["const title = connecting ? 'Reconnecting…' : 'Disconnected';"], 1, ['Reconnecting', 'Disconnected']]);
      rules.push([disconnected, 'SSH 断线页重连', ['<a class="button primary" href="${action(\'reconnect\')}">Reconnect</a>'], 1, ['Reconnect', 'action(']]);
    }
  }

  const sourceByFile = new Map();
  const diagnostics = [];
  const checks = rules.map(([file, label, alternatives, expected = 1, hints = []]) => {
    if (!sourceByFile.has(file)) sourceByFile.set(file, archive.read(file)?.toString('utf8') ?? null);
    const source = sourceByFile.get(file);
    const needle = alternatives.find(candidate => source !== null && (source.split(candidate).length - 1) === expected)
      ?? alternatives.find(candidate => source?.includes(candidate))
      ?? alternatives[0];
    const count = source === null ? 0 : source.split(needle).length - 1;
    const passed = count === expected;
    if (!passed) {
      diagnostics.push({
        file,
        label,
        expected,
        actual: count,
        candidates: suggestCandidates(source, hints),
      });
    }
    return { file, label, needle, count, expected, passed };
  });
  const failures = checks.filter(check => !check.passed).map(
    ({ file, label, count, expected }) => `${label}（${file}）命中 ${count} 次，期望 ${expected} 次`);
  if (entries.has('dist/zh-bundle.js')) failures.push('归档已包含汉化内核，请使用官方原版归档。');
  return { checks, failures, diagnostics };
}

module.exports = { checkAnchors, suggestCandidates };
