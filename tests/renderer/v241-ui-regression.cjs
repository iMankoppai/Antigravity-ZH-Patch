'use strict';
// 2.41.1 网页回归：覆盖 v95 新增 269 条静态界面词条（2.41.1 引入的 chrome.i18n
// 消息目录静态文案）与 653 条 $NAME$ 占位符动态模板，含正文/代码/模型名保护与精确还原。
const fs = require('fs');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const additionsFile = require('../../localization/v95-ui-additions.json');
const additions = additionsFile.dictionary || additionsFile;
const dictionary = require('../../src/AntigravityZhManager/Assets/dictionaries.json');
const catalogue = require('../../src/AntigravityZhManager/Assets/skill-details.json');
const runtime = fs.readFileSync('src/AntigravityZhManager/Assets/translate.js', 'utf8');

let checks = 0;
const check = (a, b, label) => { assert.deepEqual(a, b, label); checks++; };

const staticCases = Object.entries(additions).map(([original, expected]) => ({ original, expected }));

const templateCases = [
  ['tpl-microphone', 'Microphone access for Chrome was denied. Quit and reopen the app to be asked again.',
    'Chrome 的麦克风访问权限已被拒绝。请退出并重新打开应用，以便系统再次向您询问。'],
  ['tpl-older-messages', "Couldn't load older messages, retry, showing 3 of 12", '无法加载较早的消息，重试，已显示 3 条，共 12 条'],
  ['tpl-dev-servers', 'Intended primarily for previewing local development servers (e.g., http://localhost:3000).', '主要用于预览本地开发服务器（例如 http://localhost:3000）。'],
  ['tpl-manage-settings', 'Manage Antigravity app settings.', '管理 Antigravity 应用设置。'],
  ['tpl-workspace-not-running', 'The build workspace is not running', 'build 工作区未运行'],
  ['tpl-hostname-not-found', 'example.com could not find the requested page.', 'example.com 找不到请求的页面。'],
  ['tpl-relaunch', 'Relaunch Antigravity to apply Screen Recording.', '重新启动 Antigravity 以使“屏幕录制”权限生效。'],
  ['tpl-connect-account', 'Connect your account to browse Acme.', '请连接您的账号以浏览 Acme。'],
  ['tpl-trigger-unavailable', '@build is currently unavailable', '@build 目前不可用'],
  ['tpl-port', 'Nothing is running on port 3000', '端口 3000 上未运行任何服务'],
  ['tpl-downloads', 'Yes, allow downloads from example.com for this run', '是，在本次运行中允许从 example.com 下载'],
  ['tpl-hid', 'https://example.com wants to connect to a HID device', 'https://example.com 请求连接到 HID 设备'],
  ['tpl-mcp-auth', 'MCP server github requires authentication', 'MCP 服务器 github 需要身份验证'],
  ['tpl-max-depth', 'Folder is nested deeper than 5', '文件夹嵌套深度超过 5 层'],
];

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.ZH_CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless: true,
  });
  try {
    const page = await browser.newPage();
    await page.route('**/*', r => r.abort());
    const tplHtml = templateCases.map(([id, text]) => `<span id="${id}">${text.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</span>`).join('\n      ');
    await page.setContent(`<!doctype html><body>
      <main id="ui"></main>
      <div data-testid="planner-response-text" id="authored"></div>
      <pre id="code">Voice speed, 1.5x</pre>
      <button data-testid="model-selector-trigger" id="model">Gemini 4 Neon High</button>
      ${tplHtml}
      <span id="guard-plain">Show me the design in sidebar view</span>
      <div role="article" aria-label="Agent response">
        <p id="guard-region-body">This English sentence is model output and must stay.</p>
      </div>
    </body>`);

    await page.evaluate(cases => {
      const ui = document.getElementById('ui');
      for (const [i, c] of cases.entries()) {
        const e = document.createElement('button');
        e.id = 'case-' + i;
        e.textContent = c.original;
        e.setAttribute('aria-label', c.original);
        ui.append(e);
      }
      document.getElementById('authored').textContent = cases.slice(0, 20).map(x => x.original).join('\n');
    }, staticCases);

    const before = await page.locator('body').innerHTML();
    await page.evaluate(({ d, c }) => {
      window.__antigravityZhPatchDictionary = d;
      window.__antigravityZhSkillDetails = c;
    }, { d: dictionary, c: catalogue });
    await page.addScriptTag({ content: runtime });
    await page.waitForFunction(() => window.__antigravityZhPatchInstalled);
    await page.waitForTimeout(300);

    for (const [i, c] of staticCases.entries()) {
      check(await page.locator('#case-' + i).textContent(), c.expected, '文本 ' + c.original);
      check(await page.locator('#case-' + i).getAttribute('aria-label'), c.expected, '无障碍名称 ' + c.original);
    }

    for (const [id, , expected] of templateCases) {
      check(await page.locator('#' + id).textContent(), expected, id);
    }

    check(await page.locator('#guard-region-body').textContent(), 'This English sentence is model output and must stay.', '消息正文英文仍受保护');
    check(await page.locator('#authored').textContent(), staticCases.slice(0, 20).map(x => x.original).join('\n'), '新增文案在作者正文中受保护');
    check(await page.locator('#code').textContent(), 'Voice speed, 1.5x', '代码块受保护');
    check(await page.locator('#model').textContent(), 'Gemini 4 Neon High', '模型名称受保护');
    check(await page.locator('#guard-plain').textContent(), 'Show me the design in sidebar view', '普通英文句子不被误伤');

    await page.evaluate(() => window.__antigravityZhPatchRestore());
    await page.evaluate(() => { document.querySelectorAll('script').forEach(e => e.remove()); });
    check(await page.locator('body').innerHTML(), before, '所有节点属性与拆分文本精确还原');
    console.log('v241 2.41.1 网页回归: ' + checks + ' PASS');
  } finally {
    await browser.close();
  }
})().catch(e => {
  console.error(e);
  process.exit(1);
});
