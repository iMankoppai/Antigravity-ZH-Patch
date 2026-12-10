// 只读探针：连接运行中 Antigravity 客户端的 CDP，核实内核加载状态与页面文案。
// 不做任何 DOM 写入、不注入、不修改客户端状态。
const http = require('node:http');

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
  const portFile = require('node:fs').readFileSync(
    process.env.APPDATA + '\\Antigravity\\DevToolsActivePort', 'utf8').trim().split('\n')[0].trim();
  const targets = await getJson(`http://127.0.0.1:${portFile}/json/list`);
  const pages = targets.filter(t => t.type === 'page' && t.webSocketDebuggerUrl);
  console.log(`CDP port: ${portFile}, page targets: ${pages.length}`);

  const expr = `JSON.stringify((() => {
    const t = (sel) => { try { return (document.querySelector(sel)||{}).textContent || null; } catch { return null; } };
    return {
      installed: !!window.__antigravityZhPatchInstalled,
      nativeAutoload: !!window.__antigravityZhNativeAutoload,
      dictSize: window.__antigravityZhPatchDictionarySize || null,
      hasRestore: typeof window.__antigravityZhPatchRestore === 'function',
      ua: navigator.userAgent.slice(0, 160),
      title: document.title,
      bodySample: (document.body && document.body.innerText ? document.body.innerText : '').slice(0, 600)
    };
  })())`;

  for (const page of pages) {
    const ws = new WebSocket(page.webSocketDebuggerUrl);
    const result = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('timeout')), 8000);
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
    console.log('  kernel installed :', info.installed);
    console.log('  native autoload  :', info.nativeAutoload);
    console.log('  dictionary size  :', info.dictSize);
    console.log('  restore fn       :', info.hasRestore);
    console.log('  ua               :', info.ua);
    console.log('  title            :', info.title);
    const head = (info.bodySample || '').split('\n').filter(s => s.trim()).slice(0, 12).join(' | ');
    console.log('  body head        :', head.slice(0, 500));
  }
}

main().catch(e => { console.error('PROBE FAILED:', e.message); process.exit(1); });
