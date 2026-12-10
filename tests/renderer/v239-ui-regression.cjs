'use strict';
// 2.39.0 网页回归：覆盖 v92 新增 973 条静态界面词条（正文 + 无障碍名称）、
// 2.39.0 新增动态模板、普通英文句防误伤、正文/代码/模型名保护与精确还原。
const fs = require('fs');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const additionsFile = require('../../localization/v92-ui-additions.json');
const additions = additionsFile.dictionary || additionsFile;
const dictionary = require('../../src/AntigravityZhManager/Assets/dictionaries.json');
const catalogue = require('../../src/AntigravityZhManager/Assets/skill-details.json');
const runtime = fs.readFileSync('src/AntigravityZhManager/Assets/translate.js', 'utf8');

// 该条目是 React 拆分标签的前半段，单独渲染时会被结构守卫放行，不纳入静态断言。
const SKIP_STANDALONE = new Set(['Open Subagent:']);

let checks = 0;
const check = (a, b, label) => { assert.deepEqual(a, b, label); checks++; };

const staticCases = Object.entries(additions)
  .filter(([original]) => !SKIP_STANDALONE.has(original))
  .map(([original, expected]) => ({ original, expected }));

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.ZH_CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless: true,
  });
  try {
    const page = await browser.newPage();
    await page.route('**/*', r => r.abort());
    await page.setContent(`<!doctype html><body>
      <main id="ui"></main>
      <div data-testid="planner-response-text" id="authored"></div>
      <pre id="code">Voice speed, 1.5x</pre>
      <button data-testid="model-selector-trigger" id="model">Gemini 4 Neon High</button>

      <span id="tpl-voice-speed">Voice speed, 1.5x</span>
      <span id="tpl-show-linked">Show 3 more linked artifacts</span>
      <span id="tpl-more-linked">4 more linked artifacts</span>
      <span id="tpl-computer-steps">7 computer steps</span>
      <span id="tpl-showing-computer">Showing latest 5 computer steps</span>
      <span id="tpl-still-thinking">Still thinking, 12 seconds</span>
      <span id="tpl-default-account">alice@example.com is now the default account</span>
      <span id="tpl-new-agents">3 new agents available</span>
      <span id="tpl-new-team-agents">2 new team agents available</span>
      <span id="tpl-show-sidebar">Show Design Bot in sidebar</span>
      <span id="tpl-hide-sidebar">Hide Design Bot from sidebar</span>
      <span id="tpl-added-sidebar">Added Design Bot to sidebar</span>
      <span id="tpl-hidden-sidebar">Hidden Design Bot from sidebar</span>
      <span id="tpl-added-team">Added 3 team agents to sidebar</span>
      <span id="tpl-hidden-team">Hidden 3 team agents from sidebar</span>
      <span id="tpl-skills-uploaded">5 skills uploaded to Remote</span>
      <span id="tpl-earlier-updates">2 earlier updates</span>
      <span id="tpl-confirm-action-in">Confirm action in Slack</span>
      <span id="tpl-loading-open">Loading open threads and recent activity...</span>
      <span id="tpl-analyzing-open">Analyzing open threads...</span>
      <span id="tpl-checking-open">Checking open threads...</span>
      <span id="tpl-plus-more">+5 more (Show all)</span>
      <span id="tpl-message-queued">Message queued. 3 messages in queue. Sends after agent finishes working. Actions available: Send Now, Edit, Delete.</span>
      <span id="tpl-matches">12 matches</span>
      <span id="tpl-of">3 of 8</span>
      <span id="tpl-turn">Turn 2 of 5</span>
      <span id="tpl-turn-colon">Turn: 2/5</span>
      <span id="guard-plain">Show me the design in sidebar view</span>
      <span id="tpl-relative">3m ago</span>
      <div role="article" aria-label="Agent response">
        <h6 data-testid="agent-response" class="sr-only" id="lbl-agent">Agent said</h6>
        <h5 data-testid="user-message" class="sr-only" id="lbl-you">You said</h5>
        <span data-testid="user-message-actions"><span id="tpl-ago">10m ago</span><span id="tpl-justnow">just now</span></span>
        <span data-testid="step-plan-chip" id="tpl-steps">4/4 steps</span>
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

    check(await page.locator('#tpl-voice-speed').textContent(), '语音速度，1.5x', '语音速度');
    check(await page.locator('#tpl-show-linked').textContent(), '再显示 3 个关联产物', '展开更多关联产物');
    check(await page.locator('#tpl-more-linked').textContent(), '另有 4 个关联产物', '关联产物溢出计数');
    check(await page.locator('#tpl-computer-steps').textContent(), '7 个电脑操作步骤', '电脑操作步骤计数');
    check(await page.locator('#tpl-showing-computer').textContent(), '正在显示最近 5 个电脑操作步骤', '仅显示最近电脑步骤');
    check(await page.locator('#tpl-still-thinking').textContent(), '仍在思考，12 秒', '仍在思考计时');
    check(await page.locator('#tpl-default-account').textContent(), 'alice@example.com 现在是默认账户', '设为默认账户');
    check(await page.locator('#tpl-new-agents').textContent(), '3 个新智能体可用', '新智能体可用');
    check(await page.locator('#tpl-new-team-agents').textContent(), '2 个新的团队智能体可用', '新团队智能体可用');
    check(await page.locator('#tpl-show-sidebar').textContent(), '在侧边栏中显示 Design Bot', '在侧边栏显示团队智能体');
    check(await page.locator('#tpl-hide-sidebar').textContent(), '在侧边栏中隐藏 Design Bot', '从侧边栏隐藏团队智能体');
    check(await page.locator('#tpl-added-sidebar').textContent(), '已将 Design Bot 添加到侧边栏', '已添加团队智能体到侧边栏');
    check(await page.locator('#tpl-hidden-sidebar').textContent(), '已从侧边栏隐藏 Design Bot', '已隐藏团队智能体');
    check(await page.locator('#tpl-added-team').textContent(), '已将 3 个团队智能体添加到侧边栏', '批量添加团队智能体');
    check(await page.locator('#tpl-hidden-team').textContent(), '已从侧边栏隐藏 3 个团队智能体', '批量隐藏团队智能体');
    check(await page.locator('#tpl-skills-uploaded').textContent(), '已将 5 项技能上传到远程', '远程技能上传计数');
    check(await page.locator('#tpl-earlier-updates').textContent(), '2 条更早的更新', '更早更新计数');
    check(await page.locator('#tpl-confirm-action-in').textContent(), '在 Slack 中确认操作', '在应用中确认操作');
    check(await page.locator('#tpl-loading-open').textContent(), '正在加载未关闭话题串和近期活动...', '加载未关闭话题串');
    check(await page.locator('#tpl-analyzing-open').textContent(), '正在分析未关闭话题串...', '分析未关闭话题串');
    check(await page.locator('#tpl-checking-open').textContent(), '正在检查未关闭话题串...', '检查未关闭话题串');
    check(await page.locator('#tpl-plus-more').textContent(), '另有 5 项（显示全部）', '另有更多项并显示全部');
    check(await page.locator('#tpl-message-queued').textContent(), '消息已排队。队列中有 3 条消息。代理完成工作后发送。可用操作：立即发送、编辑、删除。', '消息排队提示');
    check(await page.locator('#tpl-matches').textContent(), '12 个匹配项', '搜索匹配计数');
    check(await page.locator('#tpl-of').textContent(), '3 / 8', '序号/总数');
    check(await page.locator('#tpl-turn').textContent(), '第 2 轮，共 5 轮', '轮次 X of Y');
    check(await page.locator('#tpl-turn-colon').textContent(), '轮次：2/5', '轮次 X/Y');
    check(await page.locator('#tpl-relative').textContent(), '3 分钟前', '相对时间');

    check(await page.locator('#lbl-agent').textContent(), '智能体说', 'sr-only Agent said');
    check(await page.locator('#lbl-you').textContent(), '你说', 'sr-only You said');
    check(await page.locator('#tpl-ago').textContent(), '10 分钟前', '消息操作行相对时间');
    check(await page.locator('#tpl-justnow').textContent(), '刚刚', '消息操作行 just now');
    check(await page.locator('#tpl-steps').textContent(), '4/4 步', '步骤计数');
    check(await page.locator('#guard-region-body').textContent(), 'This English sentence is model output and must stay.', '消息正文英文仍受保护');

    check(await page.locator('#authored').textContent(), staticCases.slice(0, 20).map(x => x.original).join('\n'), '新增文案在作者正文中受保护');
    check(await page.locator('#code').textContent(), 'Voice speed, 1.5x', '代码块受保护');
    check(await page.locator('#model').textContent(), 'Gemini 4 Neon High', '模型名称受保护');
    check(await page.locator('#guard-plain').textContent(), 'Show me the design in sidebar view', '普通英文句子不被侧边栏规则误伤');

    await page.evaluate(() => window.__antigravityZhPatchRestore());
    await page.evaluate(() => { document.querySelectorAll('script').forEach(e => e.remove()); });
    check(await page.locator('body').innerHTML(), before, '所有节点属性与拆分文本精确还原');
    console.log('v239 2.39.0 网页回归: ' + checks + ' PASS');
  } finally {
    await browser.close();
  }
})().catch(e => {
  console.error(e);
  process.exit(1);
});
