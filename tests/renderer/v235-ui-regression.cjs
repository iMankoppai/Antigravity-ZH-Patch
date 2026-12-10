'use strict';
const fs = require('fs');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const cases = require('./fixtures/v235-ui-cases.json');
const dictionary = require('../../src/AntigravityZhManager/Assets/dictionaries.json');
const catalogue = require('../../src/AntigravityZhManager/Assets/skill-details.json');
const runtime = fs.readFileSync('src/AntigravityZhManager/Assets/translate.js', 'utf8');

let checks = 0;
const check = (a, b, label) => { assert.deepEqual(a, b, label); checks++; };

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.ZH_CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless: true,
  });
  try {
    const page = await browser.newPage();
    await page.route('**/*', r => r.abort());
    await page.setContent(`<!doctype html><body><main id="ui"></main>
      <div data-testid="planner-response-text" id="authored"></div>
      <pre id="code">Your plan: Pro</pre>
      <button data-testid="model-selector-trigger" id="model">Gemini 3.8 Flash High</button>
      <span id="tpl-plan">Your plan: Pro</span>
      <span id="tpl-credits">Available AI credits: 120</span>
      <span id="tpl-lang">No matching languages for "xyz"</span>
      <span id="tpl-revoke">All 3 will be revoked. The plugin will ask before doing this again.</span>
      <span id="tpl-approval">Waiting for approval to run: npm test</span>
      <span id="tpl-queued">Message queued. 2 messages in queue. Sends after background work finishes. Actions available: Send Now, Edit, Delete.</span>
      <span id="tpl-waiting">Waiting on 1 subagent and 2 background tasks</span>
      <span id="tpl-remove">Remove this conversation from its project?</span>
      <ol id="tpl-step-plan" aria-label="Plan, 2 of 5 steps done"></ol>
      <div data-testid="plugin-grant-card" id="grant-card"><span id="grant-text">GitHub</span></div>
      <div id="decision-wrap"><button data-decision-row="true" id="decision-btn"></button></div>
      <div id="cel-hint"><span>— specify at least one user, team, component, or resource (joined with <code>&amp;&amp;</code>)</span></div>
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
      document.getElementById('authored').textContent = cases.map(x => x.original).join('\n');
      const grantText = document.getElementById('grant-text');
      grantText.append(document.createTextNode(' can now '), document.createTextNode('create pull requests'));
      const decisionBtn = document.getElementById('decision-btn');
      const strong = document.createElement('strong');
      strong.textContent = 'git status';
      decisionBtn.append(
        document.createTextNode("Yes, save rule for '"),
        strong,
        document.createTextNode("' in this conversation")
      );
    }, cases);

    const before = await page.locator('body').innerHTML();
    await page.evaluate(({ d, c }) => {
      window.__antigravityZhPatchDictionary = d;
      window.__antigravityZhSkillDetails = c;
    }, { d: dictionary, c: catalogue });
    await page.addScriptTag({ content: runtime });
    await page.waitForFunction(() => window.__antigravityZhPatchInstalled);
    await page.waitForTimeout(120);

    for (const [i, c] of cases.entries()) {
      check(await page.locator('#case-' + i).textContent(), c.expected, '文本 ' + c.original);
      check(await page.locator('#case-' + i).getAttribute('aria-label'), c.expected, '无障碍名称 ' + c.original);
    }

    check(await page.locator('#tpl-plan').textContent(), '你的订阅方案：Pro', '订阅方案模板');
    check(await page.locator('#tpl-credits').textContent(), '可用 AI 积分：120', '可用 AI 积分模板');
    check(await page.locator('#tpl-lang').textContent(), '没有匹配“xyz”的语言', '无匹配语言模板');
    check(await page.locator('#tpl-revoke').textContent(), '全部 3 项权限都将被撤销。此插件下次执行该操作前会重新询问。', '全部撤销提示模板');
    check(await page.locator('#tpl-approval').textContent(), '正在等待批准运行：npm test', '等待批准确认模板');
    check(await page.locator('#tpl-queued').textContent(), '消息已排队。队列中有 2 条消息。后台工作完成后发送。可用操作：立即发送、编辑、删除。', '排队消息后台工作无障碍模板');
    check(await page.locator('#tpl-waiting').textContent(), '正在等待 1 个子代理 和 2 个后台任务', '正在等待后台工作模板');
    check(await page.locator('#tpl-remove').textContent(), '要将此对话从其项目中移除吗？', '移除对话确认模板');
    check(await page.locator('#tpl-step-plan').getAttribute('aria-label'), '计划，已完成 2 / 5 步', '计划步骤进度 aria-label');
    check(await page.locator('#grant-text').textContent(), 'GitHub 现在可以 create pull requests', '插件授权通知卡片拆分句');
    check(await page.locator('#decision-btn').textContent(), '在此对话中为“git status”保存规则', '内联权限选项强调拆分句');
    check(await page.locator('#decision-btn strong').textContent(), 'git status', '内联权限选项参数内容保护');
    check(await page.locator('#cel-hint').textContent(), '— 请至少指定一个用户、团队、组件或资源（使用 && 连接）', 'CEL 目标提示拆分句');

    // 保护区
    check(await page.locator('#authored').textContent(), cases.map(x => x.original).join('\n'), '全部新增文案在作者正文中受保护');
    check(await page.locator('#code').textContent(), 'Your plan: Pro', '代码块受保护');
    check(await page.locator('#model').textContent(), 'Gemini 3.8 Flash High', '模型名称受保护');

    // 精确还原
    await page.evaluate(() => window.__antigravityZhPatchRestore());
    await page.evaluate(() => { document.querySelectorAll('script').forEach(e => e.remove()); });
    check(await page.locator('body').innerHTML(), before, '所有节点属性与拆分文本精确还原');
    console.log('v235 2.35.0 网页回归: ' + checks + ' PASS');
  } finally {
    await browser.close();
  }
})().catch(e => {
  console.error(e);
  process.exit(1);
});
