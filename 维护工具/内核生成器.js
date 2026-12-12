'use strict';
// 内核生成器的唯一实现。包装器模板只在这里维护一份；
// 维护工具/重建汉化内核.js 是它的统一命令行入口。
//
// 生成逻辑是确定性的：同样的 dictionaries.json 与 translate.js 必然得到
// 同样的 zh-bundle.js 字节，不含时间戳、随机数或环境相关内容。
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');
const zlib = require('zlib');

const root = path.resolve(__dirname, '..');
const assets = path.join(root, 'src', 'AntigravityZhManager', 'Assets');
const dictPath = path.join(assets, 'dictionaries.json');
const translatePath = path.join(assets, 'translate.js');
const bundlePath = path.join(assets, 'zh-bundle.js');

function splitSkillDetails(detailCatalogue) {
  const htmlMap = {};
  const stripList = (list, prefix) => {
    if (!Array.isArray(list)) return list;
    return list.map((item, idx) => {
      if (!item || typeof item !== 'object' || typeof item.renderedHtml !== 'string') return item;
      const { renderedHtml, ...rest } = item;
      const hid = `${prefix}:${idx}`;
      htmlMap[hid] = renderedHtml;
      return { ...rest, _hid: hid };
    });
  };
  const index = { ...detailCatalogue };
  if (Array.isArray(detailCatalogue.documents)) index.documents = stripList(detailCatalogue.documents, 'd');
  if (Array.isArray(detailCatalogue.additionalDocuments)) index.additionalDocuments = stripList(detailCatalogue.additionalDocuments, 'a');
  if (Array.isArray(detailCatalogue.builtinDocuments)) index.builtinDocuments = stripList(detailCatalogue.builtinDocuments, 'b');
  const htmlBuf = Buffer.from(JSON.stringify(htmlMap), 'utf8');
  const compressed = zlib.brotliCompressSync(htmlBuf, {
    params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 8 },
  });
  return { index, htmlBrotliBase64: compressed.toString('base64') };
}

function loadSources() {
  const dict = JSON.parse(fs.readFileSync(dictPath, 'utf8'));
  const translateSrc = fs.readFileSync(translatePath, 'utf8');
  for (const [key, value] of Object.entries(dict)) {
    if (!key || typeof value !== 'string' || !value) throw new Error('Invalid dictionary entry: ' + key);
  }
  new vm.Script(translateSrc);
  return { dict, translateSrc };
}

// 受审查的 Electron 包装器模板。改动这里等于改动运行时注入方式，必须单独审查。
function buildBundle(dict, translateSrc) {
  const detailCatalogue = JSON.parse(fs.readFileSync(path.join(assets, 'skill-details.json'), 'utf8'));
  const { index: skillDetailsIndex, htmlBrotliBase64 } = splitSkillDetails(detailCatalogue);
  const nativeSrc = fs.readFileSync(path.join(assets, 'native-ui.js'), 'utf8');
  const themeCss = fs.readFileSync(path.join(assets, 'theme-azure-bubble.css'), 'utf8');
  new vm.Script(nativeSrc);
  const bundleLines = [
    "'use strict';",
    "const dict = " + JSON.stringify(dict) + ";",
    "const translateCode = " + JSON.stringify(translateSrc) + ";",
    "const skillDetailsIndex = " + JSON.stringify(skillDetailsIndex) + ";",
    "const skillHtmlBrotli = " + JSON.stringify(htmlBrotliBase64) + ";",
    "const themeCss = " + JSON.stringify(themeCss) + ";",
    nativeSrc,
    "const nativeUi = createNativeUi(dict);",
    "const windows = new WeakSet();",
    "let cachedSkillHtmlMap = null;",
    "function getSkillHtmlMap() {",
    "  if (!cachedSkillHtmlMap) {",
    "    const zlib = require('zlib');",
    "    cachedSkillHtmlMap = JSON.parse(zlib.brotliDecompressSync(Buffer.from(skillHtmlBrotli, 'base64')).toString('utf8'));",
    "  }",
    "  return cachedSkillHtmlMap;",
    "}",
    "const detailBridgeBootstrap =",
    "  'if (!window.__agZhDetailBridgeInstalled) {' +",
    "  '  window.__agZhDetailBridgeInstalled = true;' +",
    "  '  const __q = []; let __w = null;' +",
    "  '  window.__antigravityZhRequestDetail = (hid) => {' +",
    "  '    if (typeof hid !== \"string\" || !hid) return;' +",
    "  '    if (__w) { const r = __w; __w = null; r([hid]); }' +",
    "  '    else if (!__q.includes(hid)) __q.push(hid);' +",
    "  '  };' +",
    "  '  window.__agZhNextDetailRequests = () => {' +",
    "  '    if (__q.length) return Promise.resolve(__q.splice(0, 16));' +",
    "  '    return new Promise((resolve) => { __w = resolve; });' +",
    "  '  };' +",
    "  '}\\n';",
    "const coreInjectScript = '(() => {\\n' +",
    "  detailBridgeBootstrap +",
    "  '  window.__antigravityZhPatchDictionary = ' + JSON.stringify(dict) + ';\\n' +",
    "  '  window.__antigravityZhPatchDictionaryRevision = 1;\\n' +",
    "  '  window.__antigravityZhSkillDetails = ' + JSON.stringify(skillDetailsIndex) + ';\\n' +",
    "  '  window.__antigravityZhNativeAutoload = true;\\n' +",
    "  translateCode + '\\n' +",
    "  '})()';",
    "const themeCssLiteral = JSON.stringify(themeCss);",
    "",
    "function attach(win, url) {",
    "  if (!win || win.isDestroyed()) return;",
    "  let allowedOrigin;",
    "  try {",
    "    const parsed = new URL(url);",
    "    const isLoopbackHttp = (parsed.protocol === 'https:' || parsed.protocol === 'http:') && parsed.hostname === '127.0.0.1';",
    "    const isData = parsed.protocol === 'data:';",
    "    if (!isLoopbackHttp && !isData) return;",
    "    allowedOrigin = isData ? 'data:' : parsed.origin;",
    "  } catch { return; }",
    "  ",
    "  let contents = win.webContents;",
    "  // Antigravity 2.34.0 起 Hub UI 改为 WebContentsView；win.webContents 不再是",
    "  // 承载页面的 Trusted Hub WebContents。优先向 utils.getHubWebContents(win) 注入。",
    "  try { const u = require('./utils'); const hub = u && typeof u.getHubWebContents === 'function' ? u.getHubWebContents(win) : null; if (hub) contents = hub; } catch (e) {}",
    "  if (!contents) return;",
    "  if (windows.has(contents)) return;",
    "  windows.add(contents);",
    "  let activeBridgeToken = 0;",
    "",
    "  async function runDetailBridge(token) {",
    "    while (!contents.isDestroyed() && activeBridgeToken === token) {",
    "      let ids;",
    "      try {",
    "        ids = await contents.executeJavaScript('window.__agZhNextDetailRequests ? window.__agZhNextDetailRequests() : null', false);",
    "      } catch { break; }",
    "      if (contents.isDestroyed() || activeBridgeToken !== token || !Array.isArray(ids) || !ids.length) break;",
    "      let htmlMap;",
    "      try { htmlMap = getSkillHtmlMap(); } catch { break; }",
    "      const payload = {};",
    "      for (const id of ids) {",
    "        if (typeof id === 'string' && Object.hasOwn(htmlMap, id)) payload[id] = htmlMap[id];",
    "      }",
    "      if (!Object.keys(payload).length) continue;",
    "      const deliverScript = '(() => { const d = ' + JSON.stringify(payload) + '; if (typeof window.__antigravityZhDeliverDetail === \"function\") { for (const [k, v] of Object.entries(d)) window.__antigravityZhDeliverDetail(k, v); } })()';",
    "      try { await contents.executeJavaScript(deliverScript, false); } catch { break; }",
    "    }",
    "  }",
    "",
    "  const inject = () => {",
    "    if (contents.isDestroyed()) return;",
    "    try { const cur = new URL(contents.getURL()); const key = cur.protocol === 'data:' ? 'data:' : cur.origin; if (key !== allowedOrigin) return; } catch { return; }",
    "    contents.executeJavaScript('Boolean(window.__antigravityZhPatchInstalled && window.__agZhDetailBridgeInstalled)', false).then((alreadyReady) => {",
    "      if (contents.isDestroyed()) return;",
    "      const done = alreadyReady ? Promise.resolve() : contents.executeJavaScript(coreInjectScript, false);",
    "      return done.then(() => {",
    "        if (contents.isDestroyed()) return;",
    "        if (!alreadyReady) {",
    "          const token = ++activeBridgeToken;",
    "          runDetailBridge(token).catch(() => {});",
    "        }",
    "      });",
    "    }).catch(() => {});",
    "    let themeOn = false;",
    "    try { const fs = require('fs'); const path = require('path'); const base = process.env.APPDATA || process.env.HOME || ''; if (base) { const cfg = JSON.parse(fs.readFileSync(path.join(base, 'Antigravity', 'zh-theme.json'), 'utf8')); themeOn = cfg && cfg.azureBubble === true; } } catch {}",
    "    const themeScript = '(() => {\\n' +",
    "      '  const id = \"ag-azure-bubble-style\";\\n' +",
    "      '  let el = document.getElementById(id);\\n' +",
    "      '  if (!' + themeOn + ') { if (el) el.remove(); window.__antigravityZhThemeEnabled = false; return; }\\n' +",
    "      '  if (!el) { el = document.createElement(\"style\"); el.id = id; (document.head || document.documentElement).appendChild(el); }\\n' +",
    "      '  const css = ' + themeCssLiteral + ';\\n' +",
    "      '  if (el.textContent !== css) el.textContent = css;\\n' +",
    "      '  window.__antigravityZhThemeEnabled = true;\\n' +",
    "      '})()';",
    "    contents.executeJavaScript(themeScript, false).catch(() => {});",
    "  };",
    "",
    "  contents.on('dom-ready', inject);",
    "  contents.on('did-finish-load', inject);",
    "  inject();",
    "}",
    "",
    "module.exports = { attach, installNativeDialogs: nativeUi.installNativeDialogs, translateContextMenuLabel: nativeUi.translateContextMenuLabel };",
    ""
  ];
  return bundleLines.join('\n');
}

function describe(dict, translateSrc, bundleText, stale) {
  return {
    checkOnly: null,
    terms: Object.keys(dict).length,
    patchVersion: Number(translateSrc.match(/const patchVersion = (\d+)/)?.[1]),
    changed: stale,
    bundleSha256: crypto.createHash('sha256').update(bundleText).digest('hex')
  };
}

// 生成（或只检查）内核。返回摘要；检查模式下不同步会抛错。
function generate({ checkOnly = false } = {}) {
  const { dict, translateSrc } = loadSources();
  const desired = buildBundle(dict, translateSrc);
  new vm.Script(desired);
  const current = fs.readFileSync(bundlePath, 'utf8');
  const stale = current !== desired;
  if (checkOnly) {
    if (stale) throw new Error('zh-bundle.js 与源码不同步，请先运行规范生成入口重建内核。');
  } else if (stale) {
    fs.writeFileSync(bundlePath, desired, 'utf8');
  }
  return Object.assign(describe(dict, translateSrc, desired, stale), { checkOnly });
}

module.exports = { generate, buildBundle, loadSources, bundlePath, assets };
