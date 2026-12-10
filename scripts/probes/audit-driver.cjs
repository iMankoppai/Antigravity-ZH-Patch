// 多界面实机巡航审计：依次导航到各界面，逐屏做可见英文扫描 + 悬停 tooltip 扫描。
// 导航通过真实鼠标点击完成；扫描只读。输出 work/v72/audit-report.json。
'use strict';
const fs = require('fs');
const path = require('path');
const http = require('http');

function getJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, res => { let d = ''; res.on('data', c => d += c); res.on('end', () => resolve(JSON.parse(d))); }).on('error', reject);
  });
}

const pending = new Map();
let idSeq = 1;
let ws = null;
function attach(socket) {
  ws = socket;
  ws.addEventListener('message', ev => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result?.result?.value); pending.delete(m.id); }
  });
}
function ev(expression) {
  const id = idSeq++;
  return new Promise(resolve => {
    pending.set(id, v => resolve(v));
    ws.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression, returnByValue: true } }));
  });
}
async function jv(expression) {
  const v = await ev('JSON.stringify((()=>{' + expression + '})())');
  return v === undefined || v === 'undefined' ? null : JSON.parse(v);
}
async function mouse(type, x, y) {
  const id = idSeq++;
  const params = { type, x, y };
  if (type === 'mousePressed' || type === 'mouseReleased') { params.button = 'left'; params.clickCount = 1; }
  ws.send(JSON.stringify({ id, method: 'Input.dispatchMouseEvent', params }));
}
async function click(x, y) {
  await mouse('mouseMoved', x, y);
  await new Promise(r => setTimeout(r, 120));
  await mouse('mousePressed', x, y);
  await mouse('mouseReleased', x, y);
  await new Promise(r => setTimeout(r, 800));
}
async function key(code, modifiers) {
  const base = { windowsVirtualKeyCode: code, code: 'Key' + String.fromCharCode(65) };
  delete base.code;
  ws.send(JSON.stringify({ id: idSeq++, method: 'Input.dispatchKeyEvent', params: { type: 'keyDown', windowsVirtualKeyCode: code, modifiers: modifiers || 0 } }));
  ws.send(JSON.stringify({ id: idSeq++, method: 'Input.dispatchKeyEvent', params: { type: 'keyUp', windowsVirtualKeyCode: code, modifiers: modifiers || 0 } }));
}

const dict = require('../../src/AntigravityZhManager/Assets/dictionaries.json');

const SCAN_EXPR = `JSON.stringify((() => {
  const dict = window.__antigravityZhPatchDictionary || {};
  const results = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let node;
  const isVisible = (el) => {
    if (!el || !el.getBoundingClientRect) return false;
    const r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return false;
    const st = getComputedStyle(el);
    return st.display !== 'none' && st.visibility !== 'hidden' && Number(st.opacity) !== 0;
  };
  while ((node = walker.nextNode())) {
    const raw = node.nodeValue; if (!raw) continue;
    const text = raw.trim();
    if (text.length < 2 || text.length > 300) continue;
    if (!/^[A-Za-z0-9 ,.!?'"()\\\\/:;+&@#%*_\\-\\[\\]…·]+$/.test(text)) continue;
    if (!/[A-Za-z]{3}/.test(text)) continue;
    if (dict[text] !== undefined) continue;
    const el = node.parentElement;
    if (!el || !isVisible(el)) continue;
    if (el.closest('[data-antigravity-user-content="true"], pre, code, .xterm-screen, textarea, input, [contenteditable="true"], [data-antigravity-zh-detail-view]')) continue;
    results.push({ text, tid: (el.closest('[data-testid]') || {}).dataset ? el.closest('[data-testid]').dataset.testid : '' });
  }
  return [...new Map(results.map(r => [r.text, r])).values()];
})())`;

async function scanVisible() {
  return JSON.parse(await ev(SCAN_EXPR));
}

async function hoverSweep() {
  const triggers = await jv(`return [...document.querySelectorAll('[data-tooltip-id]')].map(e => { const r = e.getBoundingClientRect(); return { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2), visible: r.width > 0 && r.height > 0 }; }).filter(t => t.visible && t.x > 0 && t.y > 0);`);
  const found = [];
  for (const t of triggers) {
    await mouse('mouseMoved', t.x, t.y);
    await new Promise(r => setTimeout(r, 600));
    const tip = await jv(`const el=document.querySelector('[role=tooltip]'); return (el && el.getBoundingClientRect().width>0) ? el.textContent.trim() : null;`);
    await mouse('mouseMoved', 5, 300);
    await new Promise(r => setTimeout(r, 100));
    if (tip && !dict[tip] && !found.includes(tip)) found.push(tip);
  }
  return found;
}

async function centerOf(selector) {
  const p = await jv(`const e=document.querySelector(${JSON.stringify(selector)}); if(!e) return null; const r=e.getBoundingClientRect(); return (r.width>0&&r.height>0) ? {x:r.x+r.width/2,y:r.y+r.height/2} : null;`);
  return p;
}

async function auditScreen(name, report) {
  await new Promise(r => setTimeout(r, 600));
  const visible = await scanVisible();
  const tooltips = await hoverSweep();
  report[name] = { visible, tooltips };
  console.log(`[${name}] visible: ${visible.length}  tooltips: ${tooltips.length}`);
  if (visible.length) console.log('   visible:', JSON.stringify(visible.slice(0, 12)));
  if (tooltips.length) console.log('   tooltips:', JSON.stringify(tooltips.slice(0, 12)));
}

async function main() {
  const port = fs.readFileSync(path.join(process.env.APPDATA, 'Antigravity', 'DevToolsActivePort'), 'utf8').trim().split('\n')[0].trim();
  const targets = await getJson('http://127.0.0.1:' + port + '/json/list');
  const page = targets.find(t => t.type === 'page');
  ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  attach(ws);

  const report = {};

  // 1. 打开一个对话
  let p = await centerOf('[data-testid="conversation-row-sidebar"]');
  if (p) { await click(p.x, p.y); await auditScreen('conversation', report); }

  // 2. 设置：点击设置按钮；各分页
  p = await centerOf('[data-testid="settings-button"]');
  if (p) {
    await click(p.x, p.y);
    await auditScreen('settings-root', report);
    const navs = await jv(`return [...document.querySelectorAll("[data-testid^='settings-nav-item']")].map(e=>{const r=e.getBoundingClientRect(); return {tid:e.dataset.testid, x:Math.round(r.x+r.width/2), y:Math.round(r.y+r.height/2)};});`);
    for (const n of navs) {
      await click(n.x, n.y);
      await auditScreen(n.tid, report);
    }
    await key('Escape');
    await new Promise(r => setTimeout(r, 500));
  }

  // 3. 左侧导航文字入口
  for (const label of ['自定义项', '自动化', '对话历史', '项目']) {
    p = await jv(`return [...document.querySelectorAll('button, a, [role=button]')].map(e=>{const r=e.getBoundingClientRect(); return {t:(e.textContent||'').trim(), x:Math.round(r.x+r.width/2), y:Math.round(r.y+r.height/2), ok:r.width>0};}).find(i=>i.ok && i.t===${JSON.stringify(label)} && i.x>0);`);
    if (p) { await click(p.x, p.y); await auditScreen(label, report); }
  }

  fs.writeFileSync(path.join(__dirname, 'audit-report.json'), JSON.stringify(report, null, 1));
  console.log('report saved -> work/v72/audit-report.json');
  ws.close();
}
main().catch(e => { console.error('ERR', e.stack); process.exit(1); });
