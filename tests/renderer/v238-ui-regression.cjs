'use strict';
const fs = require('fs');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const additionsFile = require('../../localization/v91-ui-additions.json');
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
      <pre id="code">Import cookies from Chrome (github.com)</pre>
      <button data-testid="model-selector-trigger" id="model">Gemini 4 Neon High</button>

      <span id="tpl-restart">Changes take effect after restarting Antigravity.</span>
      <span id="tpl-key-ending">Saved Gemini API key ending in ab12</span>
      <span id="tpl-banked-avail">3 banked resets available</span>
      <span id="tpl-banked-count">2 banked resets</span>
      <button id="tpl-use-banked">Use banked reset (3 left)</button>
      <span id="tpl-left">5 left</span>
      <span id="tpl-redeemed">Redeemed Gemini quota reset! Gemini limits are back to 100%.</span>
      <span id="tpl-expires">· Expires Dec 31 (12d left)</span>

      <span id="tpl-cookie-fail">Could not import cookies for github.com.</span>
      <span id="tpl-cookie-fail-multi">Couldn't import cookies for 3 sites. Try again.</span>
      <span id="tpl-cookie-empty">No cookies found for github.com in Chrome.</span>
      <span id="tpl-cookie-reloaded">Imported 4 cookies from Chrome Default and reloaded github.com.</span>
      <span id="tpl-cookie-partial">Imported 6 cookies for 2 sites; couldn't import example.com.</span>
      <span id="tpl-cookie-imported">Imported 3 cookies for 2 sites from Chrome. No cookies found for foo.dev in Chrome.</span>
      <span id="tpl-no-sites">No sites match “github”.</span>
      <button id="tpl-import-site" aria-label="Import cookies for github.com">Import</button>
      <button id="tpl-update-site" aria-label="Update cookies for github.com">Update</button>
      <span id="tpl-chrome-profile">Chrome: Personal</span>

      <span id="tpl-host-save-choice">Antigravity couldn't save this choice. Choose an option below instead.</span>
      <span id="tpl-host-save-change">Antigravity couldn't save this change. Try again.</span>
      <span id="tpl-last-used">Last used 2026/12/4 09:00</span>
      <button id="tpl-perm-for" aria-label="Permission for Notepad">Ask</button>
      <span id="tpl-click-again">Click again in Antigravity.</span>
      <span id="tpl-saved-in">Already saved in Antigravity</span>
      <span id="tpl-verify-wait">Allow stays disabled until the host verifies this app. You can wait, retry, or deny.</span>
      <span id="tpl-verify-retry">Couldn’t verify this app with Antigravity. Allow stays disabled — retry or deny.</span>
      <span id="tpl-verify-deny">Couldn’t verify this app with Antigravity. Allow stays disabled — deny this request.</span>
      <span id="tpl-always-allow-app">Always allow Slack (still asks before deleting or sending)</span>
      <span id="tpl-never-allow-app">Never allow Slack</span>
      <span id="tpl-dot-verified">· verified by Antigravity</span>
      <span id="tpl-verified-by">Verified by Antigravity</span>
      <img id="tpl-screenshot" alt="Screenshot of the target in Slack" />
      <button id="tpl-relaunch" aria-label="Relaunch Antigravity for Screen Recording">Relaunch</button>
      <span id="tpl-stopped-agents">Stopped 2 agents · Always-allowed apps unchanged</span>

      <span id="tpl-trust-modal">Trust folders in Antigravity ZH?</span>
      <span id="tpl-trusted-through">Trusted through C:\\Projects</span>
      <button id="tpl-untrust-path" aria-label="Untrust C:\\Projects\\demo">Untrust</button>
      <button id="tpl-trust-path" aria-label="Trust C:\\Projects\\demo">Trust</button>
      <p id="guard-trust-sentence">Trust the process carefully.</p>

      <button id="tpl-upload-skill" aria-label="Upload my-skill to Remote">Upload</button>
      <button id="tpl-upload-all">Upload all local (4)</button>
      <span id="tpl-uploaded-one">my-skill uploaded to Remote</span>
      <span id="tpl-uploaded-many">3 skills uploaded to Remote</span>
      <span id="tpl-skill-empty">Folder "my-skill" is empty.</span>
      <span id="tpl-skill-root">Folder "my-skill" must contain a SKILL.md file at its root.</span>
      <span id="tpl-skill-256k">File "big.bin" exceeds the 256 KiB per-file limit.</span>

      <button id="tpl-ctx-compacted" aria-label="Context window about 72% full, compacted since the last response">72%</button>
      <button id="tpl-ctx-full" aria-label="Context window 45% full">45%</button>
      <div id="tpl-ctx-bar" role="img" aria-label="45% of the context window used"></div>
      <button id="tpl-show-more-rem">Show 200 more (1,240 remaining)</button>
      <button id="tpl-show-more">Show 42 more</button>
      <span id="tpl-users-count">12.5K users</span>
      <span id="tpl-oauth-expired">Your connection expired. Enter your server hostname to reconnect.</span>
      <span id="tpl-oauth-connect">Enter your server URL to connect an account.</span>
      <span id="tpl-auto-same">Gemini 4 Neon · This computer · Same conversation</span>
      <span id="tpl-offline-connect">Connect an account for GitHub, Slack so the agent can run automations while you're offline.</span>
      <canvas id="tpl-live-tab" aria-label="Live tab of Browser 1"></canvas>
      <textarea id="tpl-live-keys" aria-label="Keyboard input for Browser 1"></textarea>
      <span id="tpl-live-waits">Browser 1 waits while you use its tab; other agents keep working. Select Done to hand the tab back.</span>
      <span id="tpl-live-stopped">Browser 1 has stopped; other agents keep working. The tab is yours until you select Done.</span>
      <span id="tpl-loc-offline">Work Laptop is offline</span>
      <span id="tpl-managed-by">Managed by Acme Corp</span>
      <span id="tpl-remote-busy">Cloud agents are busy</span>

      <span id="split-chrome-import"></span>
      <p id="split-chrome-debug"></p>
      <p id="split-api-key"></p>
      <p id="split-opened-from"></p>
      <span id="split-already-on"></span>
      <div id="split-finish-in"></div>
      <span id="split-always-not-offered"></span>
      <div id="split-replace-skill"></div>
      <span id="split-banked-offer"></span>
      <span id="split-ctx-used"></span>
      <span id="split-ctx-tokens"></span>
      <div id="split-artifacts-err"></div>
      <span id="split-avail-count"></span>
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

      document.getElementById('split-chrome-import').append(
        document.createTextNode('Import cookies from Chrome ('),
        document.createTextNode('github.com'),
        document.createTextNode(')')
      );
      const dbg = document.getElementById('split-chrome-debug');
      const code = document.createElement('code');
      code.textContent = 'chrome://inspect/#remote-debugging';
      dbg.append(
        document.createTextNode('Chrome blocked cookie access while running. Open'),
        document.createTextNode(' '),
        code,
        document.createTextNode(' '),
        document.createTextNode('in Chrome, turn on remote debugging, then try again.')
      );
      const apiKey = document.getElementById('split-api-key');
      const link = document.createElement('a');
      link.textContent = 'your Google AI Studio key';
      apiKey.append(
        document.createTextNode('Add '),
        link,
        document.createTextNode(' to use Gemini models at API pricing for chats on this computer.')
      );
      const opened = document.getElementById('split-opened-from');
      const pathSpan = document.createElement('span');
      pathSpan.textContent = 'Settings → General → Permissions';
      opened.append(
        document.createTextNode('Opened from '),
        pathSpan,
        document.createTextNode(' '),
        document.createTextNode('— edits here update the single shared list.')
      );
      document.getElementById('split-already-on').append(
        document.createTextNode('Already turned on '),
        document.createTextNode('Screen Recording'),
        document.createTextNode('?')
      );
      document.getElementById('split-finish-in').append(
        document.createTextNode("You're in control — the agent has stopped. Finish in"),
        document.createTextNode(' '),
        document.createTextNode('Slack'),
        document.createTextNode(', then message the agent if you want it to continue.')
      );
      document.getElementById('split-always-not-offered').append(
        document.createTextNode("Always isn't offered for "),
        document.createTextNode('Slack'),
        document.createTextNode(': it can reach your messages, files or the web.')
      );
      const repSkill = document.getElementById('split-replace-skill');
      const skillStrong = document.createElement('strong');
      skillStrong.textContent = 'my-skill';
      repSkill.append(
        document.createTextNode('A personal skill named '),
        skillStrong,
        document.createTextNode(' already exists. Replace it with the selected folder?')
      );
      const banked = document.getElementById('split-banked-offer');
      const bStrong = document.createElement('strong');
      bStrong.textContent = 'Gemini quota reset';
      banked.append(
        document.createTextNode('You have'),
        document.createTextNode(' '),
        bStrong,
        document.createTextNode(' '),
        document.createTextNode('— use it now to restore 100%.')
      );
      document.getElementById('split-ctx-used').append(
        document.createTextNode('45'),
        document.createTextNode('% used')
      );
      document.getElementById('split-ctx-tokens').append(
        document.createTextNode('450K'),
        document.createTextNode(' of'),
        document.createTextNode(' '),
        document.createTextNode('1M'),
        document.createTextNode(' tokens')
      );
      document.getElementById('split-artifacts-err').append(
        document.createTextNode('Error: Artifacts from '),
        document.createTextNode('remote'),
        document.createTextNode(' conversations are not available here.')
      );
      document.getElementById('split-avail-count').append(
        document.createTextNode('3'),
        document.createTextNode(' available')
      );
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

    check(await page.locator('#tpl-restart').textContent(), '更改将在重启 Antigravity 后生效。', '重启生效模板');
    check(await page.locator('#tpl-key-ending').textContent(), '已保存尾号为 ab12 的 Gemini API 密钥', '已保存密钥尾号');
    check(await page.locator('#tpl-banked-avail').textContent(), '3 次储备重置可用', '储备重置可用数');
    check(await page.locator('#tpl-banked-count').textContent(), '2 次储备重置', '储备重置次数');
    check(await page.locator('#tpl-use-banked').textContent(), '使用储备重置（剩余 3 次）', '使用储备重置按钮');
    check(await page.locator('#tpl-left').textContent(), '剩余 5 次', '剩余次数徽标');
    check(await page.locator('#tpl-redeemed').textContent(), '已兑换 Gemini 额度重置！Gemini 额度已恢复至 100%。', '兑换储备重置成功');
    check(await page.locator('#tpl-expires').textContent(), '· Dec 31 过期（剩余 12 天）', '过期倒计时');

    check(await page.locator('#tpl-cookie-fail').textContent(), '无法导入 github.com 的 Cookie。', '单站点导入失败');
    check(await page.locator('#tpl-cookie-fail-multi').textContent(), '无法导入 3 个网站的 Cookie，请重试。', '多站点导入失败');
    check(await page.locator('#tpl-cookie-empty').textContent(), '在 Chrome 中未找到 github.com 的 Cookie。', '未找到站点 Cookie');
    check(await page.locator('#tpl-cookie-reloaded').textContent(), '已从 Chrome Default 导入 4 条 Cookie 并重新加载了 github.com。', '导入并重新加载');
    check(await page.locator('#tpl-cookie-partial').textContent(), '已为 2 个网站导入 6 条 Cookie；无法导入 example.com。', '部分站点导入失败');
    check(await page.locator('#tpl-cookie-imported').textContent(), '已从 Chrome 为 2 个网站 导入 3 条 Cookie。在 Chrome 中未找到 foo.dev 的 Cookie。', '导入并附带空站点说明');
    check(await page.locator('#tpl-no-sites').textContent(), '没有匹配“github”的网站。', '搜索无匹配站点');
    check(await page.locator('#tpl-import-site').getAttribute('aria-label'), '导入 github.com 的 Cookie', '导入按钮无障碍标签');
    check(await page.locator('#tpl-update-site').getAttribute('aria-label'), '更新 github.com 的 Cookie', '更新按钮无障碍标签');
    check(await page.locator('#tpl-chrome-profile').textContent(), 'Chrome：Personal', 'Chrome 配置文件前缀');

    check(await page.locator('#tpl-host-save-choice').textContent(), 'Antigravity 无法保存此选择，请改选下方的选项。', '宿主无法保存选择');
    check(await page.locator('#tpl-host-save-change').textContent(), 'Antigravity 无法保存此更改，请重试。', '宿主无法保存更改');
    check(await page.locator('#tpl-last-used').textContent(), '上次使用：2026/12/4 09:00', '上次使用时间');
    check(await page.locator('#tpl-perm-for').getAttribute('aria-label'), 'Notepad 的权限', '应用权限无障碍标签');
    check(await page.locator('#tpl-click-again').textContent(), '请在 Antigravity 中再次点击。', '在应用中再次点击');
    check(await page.locator('#tpl-saved-in').textContent(), '已保存在 Antigravity 中', '已保存在宿主中');
    check(await page.locator('#tpl-verify-wait').textContent(), '在宿主应用验证此应用之前，“允许”将保持禁用。你可以等待、重试或拒绝。', '等待验证应用身份');
    check(await page.locator('#tpl-verify-retry').textContent(), '无法通过 Antigravity 验证此应用。“允许”将保持禁用 — 请重试或拒绝。', '验证失败可重试');
    check(await page.locator('#tpl-verify-deny').textContent(), '无法通过 Antigravity 验证此应用。“允许”将保持禁用 — 请拒绝此请求。', '验证失败需拒绝');
    check(await page.locator('#tpl-always-allow-app').textContent(), '始终允许 Slack（删除或发送前仍会询问）', '始终允许应用选项');
    check(await page.locator('#tpl-never-allow-app').textContent(), '从不允许 Slack', '从不允许应用选项');
    check(await page.locator('#tpl-dot-verified').textContent(), '· 由 Antigravity 验证', '带点验证来源');
    check(await page.locator('#tpl-verified-by').textContent(), '由 Antigravity 验证', '验证来源标题');
    check(await page.locator('#tpl-screenshot').getAttribute('alt'), 'Slack中目标区域的截图', '目标截图替代文本');
    check(await page.locator('#tpl-relaunch').getAttribute('aria-label'), '重启 Antigravity 以启用 屏幕录制', '重启生效权限无障碍标签');
    check(await page.locator('#tpl-stopped-agents').textContent(), '已停止 2 个智能体 · 始终允许的应用保持不变', '停止全部智能体提示');

    check(await page.locator('#tpl-trust-modal').textContent(), '信任 Antigravity ZH 中的文件夹吗？', '信任项目文件夹弹窗标题');
    check(await page.locator('#tpl-trusted-through').textContent(), '通过 C:\\Projects 继承信任', '继承信任来源');
    check(await page.locator('#tpl-untrust-path').getAttribute('aria-label'), '取消信任 C:\\Projects\\demo', '取消信任路径无障碍标签');
    check(await page.locator('#tpl-trust-path').getAttribute('aria-label'), '信任 C:\\Projects\\demo', '信任路径无障碍标签');
    check(await page.locator('#guard-trust-sentence').textContent(), 'Trust the process carefully.', '普通英文句子不被 Trust 规则误伤');

    check(await page.locator('#tpl-upload-skill').getAttribute('aria-label'), '将 my-skill 上传到远程', '上传技能无障碍标签');
    check(await page.locator('#tpl-upload-all').textContent(), '上传全部本地技能（4）', '上传全部本地技能按钮');
    check(await page.locator('#tpl-uploaded-one').textContent(), 'my-skill 已上传到远程', '单个技能已上传');
    check(await page.locator('#tpl-uploaded-many').textContent(), '已将 3 项技能上传到远程', '多个技能已上传');
    check(await page.locator('#tpl-skill-empty').textContent(), '文件夹“my-skill”为空。', '技能文件夹为空');
    check(await page.locator('#tpl-skill-root').textContent(), '文件夹“my-skill”根目录必须包含 SKILL.md 文件。', '技能缺少根目录 SKILL.md');
    check(await page.locator('#tpl-skill-256k').textContent(), '文件“big.bin”超过单文件 256 KiB 限制。', '技能文件超 256 KiB');

    check(await page.locator('#tpl-ctx-compacted').getAttribute('aria-label'), '上下文窗口已占用约 72%，自上次回复后已压缩', '上下文压缩后占用标签');
    check(await page.locator('#tpl-ctx-full').getAttribute('aria-label'), '上下文窗口已占用 45%', '上下文占用标签');
    check(await page.locator('#tpl-ctx-bar').getAttribute('aria-label'), '已使用 45% 的上下文窗口', '上下文进度条无障碍标签');
    check(await page.locator('#tpl-show-more-rem').textContent(), '再显示 200 项（还剩 1,240 项）', '展开更多带剩余项');
    check(await page.locator('#tpl-show-more').textContent(), '再显示 42 项', '展开更多项');
    check(await page.locator('#tpl-users-count').textContent(), '12.5K 名用户', '插件用户数');
    check(await page.locator('#tpl-oauth-expired').textContent(), '你的连接已过期。请输入你的服务器主机名以重新连接。', '动态 OAuth 连接过期');
    check(await page.locator('#tpl-oauth-connect').textContent(), '请输入你的服务器 URL 以连接账号。', '动态 OAuth 连接账号');
    check(await page.locator('#tpl-auto-same').textContent(), 'Gemini 4 Neon · 本机 · 同一对话', '自动化同一对话摘要');
    check(await page.locator('#tpl-offline-connect').textContent(), '请为 GitHub, Slack 连接账号，以便智能体在你离线时运行自动化任务。', '离线自动化连接提示');
    check(await page.locator('#tpl-live-tab').getAttribute('aria-label'), 'Browser 1 的实时标签页', '实时浏览器画布标签');
    check(await page.locator('#tpl-live-keys').getAttribute('aria-label'), 'Browser 1 的键盘输入', '实时浏览器键盘输入标签');
    check(await page.locator('#tpl-live-waits').textContent(), '你操作该标签页时 Browser 1 会暂停等待；其他智能体将继续运行。点击“完成”可将标签页交回。', '接管等待横幅');
    check(await page.locator('#tpl-live-stopped').textContent(), 'Browser 1 已停止；其他智能体将继续运行。在点击“完成”前该标签页由你控制。', '停止后接管横幅');
    check(await page.locator('#tpl-loc-offline').textContent(), 'Work Laptop 已离线', '离线位置标题');
    check(await page.locator('#tpl-managed-by').textContent(), '由 Acme Corp 管理', '组织管理副标题');
    check(await page.locator('#tpl-remote-busy').textContent(), '云端智能体当前繁忙', '云端智能体繁忙');

    // 拆分句核验
    check(await page.locator('#split-chrome-import').textContent(), '从 Chrome 导入 Cookie（github.com）', '拆分句：导入 Chrome Cookie');
    check(await page.locator('#split-chrome-debug').textContent(), 'Chrome 在运行期间阻止了 Cookie 访问。请在 Chrome 中打开 chrome://inspect/#remote-debugging，开启远程调试后重试。', '拆分句：Chrome 远程调试提示');
    check(await page.locator('#split-api-key').textContent(), '添加你的 Google AI Studio 密钥，即可在本机对话中按 API 定价使用 Gemini 模型。', '拆分句：添加 AI Studio 密钥');
    check(await page.locator('#split-opened-from').textContent(), '打开自 设置 → 通用 → 权限 — 此处的编辑会同步更新唯一的共享列表。', '拆分句：共享网站白名单提示');
    check(await page.locator('#split-already-on').textContent(), '已经开启屏幕录制了吗？', '拆分句：已开启权限重启提示');
    check(await page.locator('#split-finish-in').textContent(), '已由你接管 — 智能体已停止。请在 Slack 中完成操作，如需智能体继续请再发送消息。', '拆分句：亲自接管后续指引');
    check(await page.locator('#split-always-not-offered').textContent(), '不对 Slack 提供“始终允许”：该应用可访问你的消息、文件或网络。', '拆分句：敏感应用不提供始终允许');
    check(await page.locator('#split-replace-skill').textContent(), '已存在名为 my-skill 的个人技能。要用所选文件夹替换它吗？', '拆分句：替换同名个人技能');
    check(await page.locator('#split-banked-offer').textContent(), '你有 Gemini 额度重置 — 立即使用以恢复至 100%。', '拆分句：储备重置提示');
    check(await page.locator('#split-ctx-used').textContent(), '45% 已用', '拆分句：上下文窗口已用百分比');
    check(await page.locator('#split-ctx-tokens').textContent(), '450K / 1M tokens', '拆分句：上下文窗口 token 比例');
    check(await page.locator('#split-artifacts-err').textContent(), '错误：此处无法访问远程对话中的成果。', '拆分句：远程成果不可用错误');
    check(await page.locator('#split-avail-count').textContent(), '3 次可用', '拆分句：储备重置可用计数');

    // 保护区
    check(await page.locator('#authored').textContent(), staticCases.slice(0, 20).map(x => x.original).join('\n'), '新增文案在作者正文中受保护');
    check(await page.locator('#code').textContent(), 'Import cookies from Chrome (github.com)', '代码块受保护');
    check(await page.locator('#model').textContent(), 'Gemini 4 Neon High', '模型名称受保护');

    // 精确还原
    await page.evaluate(() => window.__antigravityZhPatchRestore());
    await page.evaluate(() => { document.querySelectorAll('script').forEach(e => e.remove()); });
    check(await page.locator('body').innerHTML(), before, '所有节点属性与拆分文本精确还原');
    console.log('v238 2.38.0 网页回归: ' + checks + ' PASS');
  } finally {
    await browser.close();
  }
})().catch(e => {
  console.error(e);
  process.exit(1);
});
