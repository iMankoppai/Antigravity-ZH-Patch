'use strict';
// 2.43.0 网页回归：覆盖 v97 新增 193 条静态界面词条（2.43.0 官方 zh-CN 目录补齐、人工补译及候选复核）
// 与新增动态模板（$NAME$ 占位符模板、限额提示及 ICU plural 展开模板），含正文/代码/模型名保护与精确还原。
const fs = require('fs');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const additionsFile = require('../../localization/v97-ui-additions.json');
const additions = additionsFile.dictionary || additionsFile;
const dictionary = require('../../src/AntigravityZhManager/Assets/dictionaries.json');
const catalogue = require('../../src/AntigravityZhManager/Assets/skill-details.json');
const runtime = fs.readFileSync('src/AntigravityZhManager/Assets/translate.js', 'utf8');

let checks = 0;
const check = (a, b, label) => { assert.deepEqual(a, b, label); checks++; };

const staticCases = Object.entries(additions).map(([original, expected]) => ({ original, expected }));

const templateCases = [
  ['tpl-weekly-hit-credits', 'You have hit your weekly limit, it refreshes in 2 days. If on a supported paid plan, you can use AI credits in the interim or upgrade to a higher tier.',
    '您已达到每周限额，该限额将在 2 days后刷新。如果您使用的是受支持的付费方案，在此期间可以使用 AI 点数，或升级到更高级别的方案。'],
  ['tpl-billing-console', 'Billing is not enabled for your organization. Please ask your administrator to review billing in the Gemini Admin Console at https://admin.google.com.',
    '您的组织尚未启用结算功能。请让您的管理员在 Gemini 管理控制台（https://admin.google.com）中检查结算设置。'],
  ['tpl-5h-no-weekly', 'You have hit your 5-hour limit, so the weekly limit does not currently apply. Your 5-hour limit will refresh in 3h.',
    '您已达到 5 小时限额，因此每周限额目前不适用。您的 5 小时限额将在 3h后刷新。'],
  ['tpl-marketplace-unsynced', 'My Market has not synced yet. Its plugins show up here once it has.',
    'My Market 尚未同步。同步后，其中的插件会显示在此处。'],
  ['tpl-automation-workspace', 'This workspace is managed by the Daily Sync automation and can only be deleted by deleting that automation.',
    '此工作区由自动化任务“Daily Sync”管理，只能通过删除该自动化任务来将其删除。'],
  ['tpl-automation-failed', 'Run of "Nightly Check" failed.', '“Nightly Check”运行失败。'],
  ['tpl-add-marketplace-err', 'Could not add marketplace: invalid URL', '无法添加插件市场：invalid URL'],
  ['tpl-plugins-count', 'Plugins (12)', '插件（12）'],
  ['tpl-subagents-count', 'Subagents (3)', '子代理（3）'],
  ['tpl-skills-count', 'Skills (8)', '技能（8）'],
  ['tpl-running-plural', '4 running', '4 项正在运行'],
  ['tpl-imported-plural', 'Imported 3 items.', '已导入 3 项内容。'],
  ['tpl-comments-plural', 'View all 5 comments', '查看全部 5 条评论'],
  ['tpl-stop-all-plural', 'Stop all 2 items', '停止全部 2 项'],
  ['tpl-audio-time', '01:23 of 04:56', '01:23 / 04:56'],
  ['tpl-playback-speed', 'Playback speed 1.5x', '播放速度 1.5 倍'],
  ['tpl-daily-refresh', 'Your daily limit refreshes in 5h 20m', '您的每日限额将在 5h 20m后刷新'],
  ['tpl-daily-refresh-dot', 'Your daily limit refreshes in 5h 20m.', '您的每日限额将在 5h 20m后刷新。'],
  ['tpl-media-host', 'Click to load video from example.com', '点击从 example.com 加载视频'],
  ['tpl-subagent-name', 'Subagent: CodeReviewer', '子代理：CodeReviewer'],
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
      <pre id="code">Plugins (12) 1.5x</pre>
      <button data-testid="model-selector-trigger" id="model">Gemini 4 Neon High</button>
      ${tplHtml}
      <span id="guard-plain">5 of 10 files were copied into the folder</span>
      <span id="guard-key">Ctrl</span>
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
    check(await page.locator('#code').textContent(), 'Plugins (12) 1.5x', '代码块受保护');
    check(await page.locator('#model').textContent(), 'Gemini 4 Neon High', '模型名称受保护');
    check(await page.locator('#guard-plain').textContent(), '5 of 10 files were copied into the folder', '普通英文句子不被时间格式规则误伤');
    check(await page.locator('#guard-key').textContent(), 'Ctrl', '按键名不被翻译');

    await page.evaluate(() => window.__antigravityZhPatchRestore());
    await page.evaluate(() => { document.querySelectorAll('script').forEach(e => e.remove()); });
    check(await page.locator('body').innerHTML(), before, '所有节点属性与拆分文本精确还原');
    console.log('v243 2.43.0 网页回归: ' + checks + ' PASS');
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e); process.exit(1); });
