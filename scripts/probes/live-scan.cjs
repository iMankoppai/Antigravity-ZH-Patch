// 只读实机扫描：连接运行中客户端的 CDP，枚举当前可见的英文 UI 文本。
// 不做 DOM 写入。候选 = 可见英文文本节点 - 已在词库中的键。
'use strict';
const fs = require('fs');
const http = require('http');

function getJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      let data = '';
      res.on('data', (c) => (data += c));
      res.on('end', () => { try { resolve(JSON.parse(data)); } catch (e) { reject(e); } });
    }).on('error', reject);
  });
}

async function main() {
  const port = fs.readFileSync(process.env.APPDATA + '\\Antigravity\\DevToolsActivePort', 'utf8').trim().split('\n')[0].trim();
  const targets = await getJson(`http://127.0.0.1:${port}/json/list`);
  const pages = targets.filter(t => t.type === 'page' && t.webSocketDebuggerUrl);
  console.log(`CDP port: ${port}, page targets: ${pages.length}`);

  const expr = `JSON.stringify((() => {
    const dict = window.__antigravityZhPatchDictionary || {};
    const results = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let node;
    const isVisible = (el) => {
      if (!el || !el.getBoundingClientRect) return false;
      const r = el.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) return false;
      const st = getComputedStyle(el);
      if (st.display === 'none' || st.visibility === 'hidden' || Number(st.opacity) === 0) return false;
      return true;
    };
    while ((node = walker.nextNode())) {
      const raw = node.nodeValue;
      if (!raw) continue;
      const text = raw.trim();
      if (text.length < 2 || text.length > 300) continue;
      // 仅含拉丁字母/数字/常用标点且含至少 3 个连续字母 → 英文候选
      if (!/^[A-Za-z0-9 ,.!?'"()\\/:;+&@#%*_\\-\\[\\]…·]+$/.test(text)) continue;
      if (!/[A-Za-z]{3}/.test(text)) continue;
      if (dict[text] !== undefined) continue;
      const el = node.parentElement;
      if (!el || !isVisible(el)) continue;
      // 排除正文/代码/终端/输入等受保护区域
      if (el.closest('[data-antigravity-user-content="true"], pre, code, .xterm-screen, textarea, input, [contenteditable="true"], [data-antigravity-zh-detail-view]')) continue;
      const r = el.getBoundingClientRect();
      results.push({ text, tag: el.tagName, tid: (el.closest('[data-testid]') || {}).dataset?.testid || '', cls: (el.className || '').toString().slice(0, 60), x: Math.round(r.x), y: Math.round(r.y) });
    }
    return { url: location.href.slice(0, 80), title: document.title, count: results.length, items: results };
  })())`;

  for (const page of pages) {
    const ws = new WebSocket(page.webSocketDebuggerUrl);
    const result = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('timeout')), 15000);
      ws.onopen = () => ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: expr, returnByValue: true } }));
      ws.onmessage = (ev) => {
        const msg = JSON.parse(ev.data);
        if (msg.id === 1) { clearTimeout(timer); resolve(msg.result?.result?.value); ws.close(); }
      };
      ws.onerror = () => { clearTimeout(timer); reject(new Error('ws error')); };
    }).catch(e => 'PROBE_ERROR: ' + e.message);

    console.log('\n=== ' + (page.title || '(untitled)') + ' | ' + page.url.slice(0, 80));
    if (typeof result !== 'string') { console.log(String(result)); continue; }
    const info = JSON.parse(result);
    console.log('untranslated visible english nodes:', info.count);
    const seen = new Set();
    for (const it of info.items) {
      if (seen.has(it.text)) continue;
      seen.add(it.text);
      console.log(JSON.stringify(it));
    }
  }
}

main().catch(e => { console.error('ERR', e.message); process.exit(1); });
