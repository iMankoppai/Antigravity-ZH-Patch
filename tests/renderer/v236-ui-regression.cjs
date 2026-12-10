'use strict';
const fs = require('fs');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const additions = require('../../localization/v89-ui-additions.json');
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
      <pre id="code">Scroll to Bottom (3 unread)</pre>
      <button data-testid="model-selector-trigger" id="model">Gemini 3.8 Flash High</button>
      <span id="tpl-scroll">Scroll to Bottom (3 unread)</span>
      <span id="tpl-max-att">Maximum 5 attachments reached</span>
      <span id="tpl-uploading">Uploading demo.png…</span>
      <span id="tpl-retry">Retry uploading demo.png</span>
      <span id="tpl-upload-fail">Upload failed for demo.png</span>
      <span id="tpl-click-retry">Upload failed. Click to retry.</span>
      <span id="tpl-reserved">Environment variable "PATH" is reserved by the system and cannot be used. Choose a different key.</span>
      <span id="tpl-used-by">Environment variable "API_KEY" is already used by a Network Secret ("OpenAI") in this scope. Choose a different name or delete the existing credential.</span>
      <span id="tpl-project">Project: Demo App</span>
      <span id="tpl-replace-var">Replace environment variable: APP_ENV</span>
      <span id="tpl-add-secret">Add network secret: Stripe</span>
      <span id="tpl-plugin-cfg">Couldn't load plugin configuration: timeout</span>
      <span id="tpl-copy-link">Copy link to Weekly Sync</span>
      <span id="tpl-reacted">You reacted with 👍</span>
      <span id="tpl-replies">4 replies</span>
      <span id="tpl-matches">12+ matches</span>
      <span id="tpl-quota-reached">Your quota for Gemini 3.8 Pro has been reached.</span>
      <span id="tpl-quota-resets">Your quota for Gemini 3.8 Pro resets tomorrow.</span>
      <span id="tpl-bg-agents">2 agents are working quietly in the background. Anything that needs your input will show up here.</span>
      <span id="tpl-sidebar-count">Show in Sidebar (3/8)</span>
      <span id="tpl-needing">4 needing your input</span>
      <span id="tpl-restore-split">Subagent needs approval — restore split view</span>
      <span id="tpl-org-bundle">5 plugins. Managed by your organization. Disabling the bundle turns off its plugins.</span>
      <p id="split-settings-empty"></p>
      <p id="split-msg-empty"></p>
      <span id="split-searching"></span>
      <button id="split-show-all"></button>
      <button id="split-show-hidden"></button>
      <button id="split-reset"></button>
      <button id="split-hide-nonadmin"></button>
      <p id="split-worker"></p>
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

      const s1 = document.getElementById('split-settings-empty');
      s1.append(document.createTextNode('No settings match “'), document.createTextNode('proxy'), document.createTextNode('”'));

      const s2 = document.getElementById('split-msg-empty');
      s2.append(document.createTextNode('No messages matching “'), document.createTextNode('hello'), document.createTextNode('”'), document.createTextNode(' in loaded messages.'));

      const s3 = document.getElementById('split-searching');
      s3.append(document.createTextNode('Searching '), document.createTextNode('42'), document.createTextNode(' loaded'), document.createTextNode(' '), document.createTextNode('messages'), document.createTextNode(' — older history available'));

      const s4 = document.getElementById('split-show-all');
      s4.append(document.createTextNode('Show all ('), document.createTextNode('15'), document.createTextNode(')'));

      const s5 = document.getElementById('split-show-hidden');
      s5.append(document.createTextNode('Show all ('), document.createTextNode('3'), document.createTextNode(' hidden)'));

      const s6 = document.getElementById('split-reset');
      s6.append(document.createTextNode('Reset ('), document.createTextNode('2'), document.createTextNode(' cleared)'));

      const s7 = document.getElementById('split-hide-nonadmin');
      s7.append(document.createTextNode('Hide non-admin ('), document.createTextNode('6'), document.createTextNode(')'));

      const s8 = document.getElementById('split-worker');
      const parentSpan = document.createElement('span');
      parentSpan.textContent = 'Main Refactor';
      s8.append(document.createTextNode('Worker'), document.createTextNode(' spawned from'), document.createTextNode(' '), parentSpan, document.createTextNode('.'));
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

    check(await page.locator('#tpl-scroll').textContent(), '滚动到底部（3 条未读）', '滚动到底部未读数');
    check(await page.locator('#tpl-max-att').textContent(), '最多只能附加 5 个附件', '附件数量上限');
    check(await page.locator('#tpl-uploading').textContent(), '正在上传 demo.png…', '正在上传文件');
    check(await page.locator('#tpl-retry').textContent(), '重试上传 demo.png', '重试上传文件');
    check(await page.locator('#tpl-upload-fail').textContent(), 'demo.png 上传失败', '上传失败提示');
    check(await page.locator('#tpl-click-retry').textContent(), '上传失败。点击重试。', '点击重试组合提示');
    check(await page.locator('#tpl-reserved').textContent(), '环境变量“PATH”已被系统保留，无法使用。请更换其他键名。', '系统保留环境变量提示');
    check(await page.locator('#tpl-used-by').textContent(), '环境变量“API_KEY”在此作用域中已被 某个网络密钥 ("OpenAI") 使用。请更换其他名称，或删除现有凭证。', '环境变量冲突提示');
    check(await page.locator('#tpl-project').textContent(), '项目：Demo App', '项目作用域标签');
    check(await page.locator('#tpl-replace-var').textContent(), '替换环境变量：APP_ENV', '替换环境变量标题');
    check(await page.locator('#tpl-add-secret').textContent(), '添加网络密钥：Stripe', '添加网络密钥标题');
    check(await page.locator('#tpl-plugin-cfg').textContent(), '无法加载插件配置：timeout', '加载插件配置错误');
    check(await page.locator('#tpl-copy-link').textContent(), '复制 Weekly Sync 的链接', '复制链接模板');
    check(await page.locator('#tpl-reacted').textContent(), '你添加了 👍 回应', '表情回应模板');
    check(await page.locator('#tpl-replies').textContent(), '4 条回复', '回复数模板');
    check(await page.locator('#tpl-matches').textContent(), '12+ 个匹配项', '匹配数模板');
    check(await page.locator('#tpl-quota-reached').textContent(), '你在 Gemini 3.8 Pro 上的额度已达上限。', '模型额度达上限模板');
    check(await page.locator('#tpl-quota-resets').textContent(), '你在 Gemini 3.8 Pro 上的额度将于 tomorrow 重置。', '模型额度重置模板');
    check(await page.locator('#tpl-bg-agents').textContent(), '有 2 个智能体正在后台静默运行。任何需要你输入的内容都会显示在这里。', '后台智能体运行提示');
    check(await page.locator('#tpl-sidebar-count').textContent(), '在侧边栏中显示（3/8）', '侧边栏显示计数');
    check(await page.locator('#tpl-needing').textContent(), '4 项等待你的输入', '待输入徽章计数');
    check(await page.locator('#tpl-restore-split').textContent(), '子代理需要批准 — 恢复分屏视图', '悬浮条恢复分屏提示');
    check(await page.locator('#tpl-org-bundle').textContent(), '包含 5 个插件。由你的组织管理。禁用插件包将关闭其包含的插件。', '组织托管插件包提示');

    check(await page.locator('#split-settings-empty').textContent(), '没有与“proxy”匹配的设置', '设置搜索无匹配拆分句');
    check(await page.locator('#split-msg-empty').textContent(), '没有找到匹配“hello”的消息（在已加载的消息中）。', '消息搜索无匹配拆分句');
    check(await page.locator('#split-searching').textContent(), '正在搜索已加载的 42 条消息 — 有更早的历史记录可加载', '加载更早历史拆分句');
    check(await page.locator('#split-show-all').textContent(), '显示全部（15）', '显示全部计数拆分句');
    check(await page.locator('#split-show-hidden').textContent(), '显示全部（已隐藏 3 项）', '显示全部隐藏计数拆分句');
    check(await page.locator('#split-reset').textContent(), '重置（已清除 2 项）', '重置已清除计数拆分句');
    check(await page.locator('#split-hide-nonadmin').textContent(), '隐藏非管理员（6）', '隐藏非管理员计数拆分句');
    check(await page.locator('#split-worker').textContent(), '工作进程 衍生自 Main Refactor。', '子代理衍生关系拆分句');
    check(await page.locator('#split-worker span').textContent(), 'Main Refactor', '父对话名称受保护');

    // 保护区
    check(await page.locator('#authored').textContent(), staticCases.slice(0, 20).map(x => x.original).join('\n'), '新增文案在作者正文中受保护');
    check(await page.locator('#code').textContent(), 'Scroll to Bottom (3 unread)', '代码块受保护');
    check(await page.locator('#model').textContent(), 'Gemini 3.8 Flash High', '模型名称受保护');

    // 精确还原
    await page.evaluate(() => window.__antigravityZhPatchRestore());
    await page.evaluate(() => { document.querySelectorAll('script').forEach(e => e.remove()); });
    check(await page.locator('body').innerHTML(), before, '所有节点属性与拆分文本精确还原');
    console.log('v236 2.36.0 网页回归: ' + checks + ' PASS');
  } finally {
    await browser.close();
  }
})().catch(e => {
  console.error(e);
  process.exit(1);
});
