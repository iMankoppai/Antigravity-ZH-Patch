'use strict';
const fs = require('fs');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const additionsFile = require('../../localization/v90-ui-additions.json');
const additions = additionsFile.dictionary || additionsFile;
const dictionary = require('../../src/AntigravityZhManager/Assets/dictionaries.json');
const catalogue = require('../../src/AntigravityZhManager/Assets/skill-details.json');
const runtime = fs.readFileSync('src/AntigravityZhManager/Assets/translate.js', 'utf8');

let checks = 0;
const check = (a, b, label) => { assert.deepEqual(a, b, label); checks++; };

const staticCases = Object.entries(additions).map(([original, expected]) => ({ original, expected }));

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
      <pre id="code">Edit Daily Digest in chat</pre>
      <button data-testid="model-selector-trigger" id="model">Gemini 3.8 Flash High</button>
      <span id="tpl-react-with">React with 👍</span>
      <span id="tpl-and-other">and 1 other</span>
      <span id="tpl-and-others">and 4 others</span>
      <span id="tpl-1-person">1 person</span>
      <span id="tpl-3-people">3 people</span>
      <span id="tpl-reacted-1-person">1 person reacted with 👍</span>
      <span id="tpl-reacted-alice-others">Alice, Bob, and 2 others reacted with 🔥</span>
      <button id="tpl-retry-signin" aria-label="Retry loading sign-in for GitHub">Try again</button>
      <span id="tpl-load-link-title">Couldn't load link title</span>
      <span id="tpl-load-provider-title">Couldn't load Google Docs link title</span>
      <span id="tpl-no-access-link">You don't have access to this Google Docs link, so its title couldn't be added.</span>
      <span id="tpl-timeout-link">Timed out fetching the link's title.</span>
      <span id="tpl-fetch-link">Couldn't fetch the Jira link's title.</span>
      <span id="tpl-custom-setting">Antigravity ZH setting</span>
      <button id="tpl-add-apply" aria-label="Add & apply Tokyo Night">Add & apply</button>
      <button id="tpl-enable-apply" aria-label="Enable & apply Nord">Enable & apply</button>
      <button id="tpl-applied-preset" aria-label="Applied Catppuccin">Applied</button>
      <button id="tpl-apply-preset" aria-label="Apply Dracula">Apply</button>
      <button id="tpl-adding-preset" aria-label="Adding Vesper">Adding...</button>
      <button id="tpl-enabling-preset" aria-label="Enabling Everforest">Enabling...</button>
      <p id="guard-apply-sentence">Apply changes carefully before merging.</p>
      <span id="tpl-switch-branch">Couldn't switch to feature/ui: working tree dirty</span>
      <span id="tpl-branch-gone">Branch release/2.37 no longer exists</span>
      <span id="tpl-save-branch">Couldn't save base branch: permission denied</span>
      <button id="tpl-edit-in-chat" aria-label="Edit Daily Digest in chat">Edit in chat</button>
      <button id="tpl-more-subagent-1">Show 1 more subagent</button>
      <button id="tpl-more-subagent-3">Show 3 more subagents</button>
      <span id="tpl-pct-left">20% left</span>
      <span id="split-pct-left"></span>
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
      document.getElementById('authored').textContent = cases.slice(0, 15).map(x => x.original).join('\n');

      const pct = document.getElementById('split-pct-left');
      pct.append(document.createTextNode('80'), document.createTextNode('% left'));
    }, staticCases);

    const before = await page.locator('body').innerHTML();
    await page.evaluate(({ d, c }) => {
      window.__antigravityZhPatchDictionary = d;
      window.__antigravityZhSkillDetails = c;
    }, { d: dictionary, c: catalogue });
    await page.addScriptTag({ content: runtime });
    await page.waitForFunction(() => window.__antigravityZhPatchInstalled);
    await page.waitForTimeout(150);

    for (const [i, c] of staticCases.entries()) {
      check(await page.locator('#case-' + i).textContent(), c.expected, '文本 ' + c.original);
      check(await page.locator('#case-' + i).getAttribute('aria-label'), c.expected, '无障碍名称 ' + c.original);
    }

    check(await page.locator('#tpl-react-with').textContent(), '用 👍 回应', '表情回应按钮模板');
    check(await page.locator('#tpl-and-other').textContent(), '以及其他 1 人', '回应人数单数溢出');
    check(await page.locator('#tpl-and-others').textContent(), '以及其他 4 人', '回应人数复数溢出');
    check(await page.locator('#tpl-1-person').textContent(), '1 人', '回应单人计数');
    check(await page.locator('#tpl-3-people').textContent(), '3 人', '回应多人计数');
    check(await page.locator('#tpl-reacted-1-person').textContent(), '1 人添加了 👍 回应', '1人回应提示');
    check(await page.locator('#tpl-reacted-alice-others').textContent(), 'Alice, Bob 和其他 2 人添加了 🔥 回应', '多人及溢出回应提示');
    check(await page.locator('#tpl-retry-signin').getAttribute('aria-label'), '重试加载 GitHub 的登录', '登录重试无障碍标签');
    check(await page.locator('#tpl-load-link-title').textContent(), '无法加载链接标题', '通用链接标题加载失败');
    check(await page.locator('#tpl-load-provider-title').textContent(), '无法加载 Google Docs 链接标题', '供应商链接标题加载失败');
    check(await page.locator('#tpl-no-access-link').textContent(), '你没有访问此 Google Docs 链接的权限，因此无法添加其标题。', '无权限访问链接提示');
    check(await page.locator('#tpl-timeout-link').textContent(), '获取该链接标题超时。', '获取链接标题超时');
    check(await page.locator('#tpl-fetch-link').textContent(), '无法获取该 Jira 链接标题。', '无法获取供应商链接标题');
    check(await page.locator('#tpl-custom-setting').textContent(), 'Antigravity ZH 设置', '自定义项目来源设置');
    check(await page.locator('#tpl-add-apply').getAttribute('aria-label'), '添加并应用 Tokyo Night', '添加并应用主题无障碍标签');
    check(await page.locator('#tpl-enable-apply').getAttribute('aria-label'), '启用并应用 Nord', '启用并应用主题无障碍标签');
    check(await page.locator('#tpl-applied-preset').getAttribute('aria-label'), '已应用 Catppuccin', '已应用主题无障碍标签');
    check(await page.locator('#tpl-apply-preset').getAttribute('aria-label'), '应用 Dracula', '应用主题无障碍标签');
    check(await page.locator('#tpl-adding-preset').getAttribute('aria-label'), '正在添加 Vesper', '正在添加主题无障碍标签');
    check(await page.locator('#tpl-enabling-preset').getAttribute('aria-label'), '正在启用 Everforest', '正在启用主题无障碍标签');
    check(await page.locator('#guard-apply-sentence').textContent(), 'Apply changes carefully before merging.', '带句号长句不被主题 Apply 规则误伤');
    check(await page.locator('#tpl-switch-branch').textContent(), '无法切换到 feature/ui：working tree dirty', '切换分支失败提示');
    check(await page.locator('#tpl-branch-gone').textContent(), '分支 release/2.37 已不存在', '分支不存在提示');
    check(await page.locator('#tpl-save-branch').textContent(), '无法保存基础分支：permission denied', '保存基础分支失败提示');
    check(await page.locator('#tpl-edit-in-chat').getAttribute('aria-label'), '在对话中编辑 Daily Digest', '对话中编辑远程自动化无障碍标签');
    check(await page.locator('#tpl-more-subagent-1').textContent(), '显示其余 1 个子代理', '展开更多子代理单数');
    check(await page.locator('#tpl-more-subagent-3').textContent(), '显示其余 3 个子代理', '展开更多子代理复数');
    check(await page.locator('#tpl-pct-left').textContent(), '20% 剩余', '剩余额度百分比单节点');
    check(await page.locator('#split-pct-left').textContent(), '80% 剩余', '剩余额度百分比拆分节点');

    // 保护区
    check(await page.locator('#authored').textContent(), staticCases.slice(0, 15).map(x => x.original).join('\n'), '新增文案在作者正文中受保护');
    check(await page.locator('#code').textContent(), 'Edit Daily Digest in chat', '代码块受保护');
    check(await page.locator('#model').textContent(), 'Gemini 3.8 Flash High', '模型名称受保护');

    // 精确还原
    await page.evaluate(() => window.__antigravityZhPatchRestore());
    await page.evaluate(() => { document.querySelectorAll('script').forEach(e => e.remove()); });
    check(await page.locator('body').innerHTML(), before, '所有节点属性与拆分文本精确还原');
    console.log('v237 2.37.0 网页回归: ' + checks + ' PASS');
  } finally {
    await browser.close();
  }
})().catch(e => {
  console.error(e);
  process.exit(1);
});
