// 全量悬停扫描：对当前界面所有 data-tooltip-id 触发器逐一悬停，
// 捕获可见 tooltip 文本，输出未在词库中的条目。只读（鼠标移动不改变状态，
// 但悬停本身可能触发预览——仅限 tooltip 类控件）。
'use strict';
const fs = require('fs');
const path = require('path');
const http = require('http');

function getJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, res => { let d = ''; res.on('data', c => d += c); res.on('end', () => resolve(JSON.parse(d))); }).on('error', reject);
  });
}

const CDP = (() => {
  let idSeq = 1;
  let ws = null;
  const pending = new Map();
  function attach(socket) {
    ws = socket;
    ws.addEventListener('message', ev => {
      const m = JSON.parse(ev.data);
      if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
    });
  }
  function send(method, params) {
    const id = idSeq++;
    return new Promise(resolve => {
      pending.set(id, m => resolve(m.result?.result?.value !== undefined ? m.result.result.value : m.result));
      ws.send(JSON.stringify({ id, method, params }));
    });
  }
  return { attach, send };
})();

async function main() {
  const dict = require('../../src/AntigravityZhManager/Assets/dictionaries.json');
  const port = fs.readFileSync(path.join(process.env.APPDATA, 'Antigravity', 'DevToolsActivePort'), 'utf8').trim().split('\n')[0].trim();
  const targets = await getJson('http://127.0.0.1:' + port + '/json/list');
  const page = targets.find(t => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  CDP.attach(ws);

  // 1. 收集触发器（含位置），按 y 分组减少滚动
  const triggers = await CDP.send('Runtime.evaluate', {
    expression: `JSON.stringify([...document.querySelectorAll('[data-tooltip-id]')].map(e => {
      const r = e.getBoundingClientRect();
      return { tid: e.dataset.testid || e.getAttribute('data-tooltip-id'), x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2), visible: r.width > 0 && r.height > 0, label: (e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 30) };
    }).filter(t => t.visible && t.x > 0 && t.y > 0))`,
    returnByValue: true,
  });
  const list = JSON.parse(triggers);
  console.log('tooltip triggers on this screen:', list.length);

  const found = new Map();
  for (const t of list) {
    await CDP.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: t.x, y: t.y });
    await new Promise(r => setTimeout(r, 650));
    const tip = await CDP.send('Runtime.evaluate', {
      expression: `JSON.stringify((()=>{const el=document.querySelector('[role=tooltip]'); if(!el||el.getBoundingClientRect().width===0) return null; return el.textContent.trim();})())`,
      returnByValue: true,
    });
    await CDP.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 5, y: 300 });
    await new Promise(r => setTimeout(r, 120));
    if (tip && !dict[tip]) {
      if (!found.has(tip)) found.set(tip, []);
      found.get(tip).push(t.label || t.tid);
    }
  }
  console.log('=== untranslated tooltips ===');
  for (const [text, sources] of found) console.log(JSON.stringify(text), '<-', sources.join(' | ').slice(0, 80));
  console.log('total untranslated:', found.size);
  ws.close();
}
main().catch(e => { console.error('ERR', e.message); process.exit(1); });
