'use strict';
// 2.42.0 网页回归：覆盖 v96 新增 328 条静态界面词条（2.42.0 官方 zh-CN 目录补齐 + 界面候选复核补充）
// 与 93 条 $NAME$ 占位符动态模板，含正文/代码/模型名保护与精确还原。
const fs = require('fs');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const additionsFile = require('../../localization/v96-ui-additions.json');
const additions = additionsFile.dictionary || additionsFile;
const dictionary = require('../../src/AntigravityZhManager/Assets/dictionaries.json');
const catalogue = require('../../src/AntigravityZhManager/Assets/skill-details.json');
const runtime = fs.readFileSync('src/AntigravityZhManager/Assets/translate.js', 'utf8');

let checks = 0;
const check = (a, b, label) => { assert.deepEqual(a, b, label); checks++; };

const staticCases = Object.entries(additions).map(([original, expected]) => ({ original, expected }));

const templateCases = [
  ['tpl-attachments-total', "Combined attachments can't exceed 25MB per message.", '每条消息的附件总大小不能超过 25MB。'],
  ['tpl-browser-controlled', "Chrome can't be controlled by Computer Use. Browser Use is disabled by your organization's administrator.",
    '计算机使用无法控制 Chrome。您的组织管理员已停用浏览器使用。'],
  ['tpl-plugins-env', 'Plugins environment: my-env', '插件环境：my-env'],
  ['tpl-zoom-result', 'Zoom final result of Notepad', '放大 Notepad 的最终结果'],
  ['tpl-server-start', 'Added my-server, but it failed to start', '已添加“my-server”，但未能启动'],
  ['tpl-filename-chars', 'File name must be at most 128 characters', '文件名不得超过 128 个字符'],
  ['tpl-filename-not-allowed', 'File name "report.txt" is not allowed', '不允许使用文件名“report.txt”'],
  ['tpl-filename-size', '"report.txt" exceeds the 50 MB file size limit', '“report.txt”超过 50 MB 的文件大小上限'],
  ['tpl-delete-credential', 'Are you sure you want to delete Google?', '确定要删除“Google”吗？'],
  ['tpl-setup-update', 'Setup required to finish updating Extensions', '需要设置才能完成“Extensions”的更新'],
  ['tpl-expand-threads', 'Expand threads for Reviewer', '展开“Reviewer”的线程'],
  ['tpl-hold-shift', 'Hold Shift to add to Agent', '按住 Shift 键添加到智能体'],
  ['tpl-credentials-error', "Couldn't load saved credentials: timeout", '无法加载已保存的凭据：timeout'],
  ['tpl-attackers-host', 'Attackers might be trying to steal your information from example.com (for example, passwords, messages, or credit cards).',
    '攻击者可能会尝试从 example.com 盗取您的信息（例如密码、消息或信用卡）。'],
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
    console.log('v242 2.42.0 网页回归: ' + checks + ' PASS');
  } finally {
    await browser.close();
  }
})().catch(e => {
  console.error(e);
  process.exit(1);
});
