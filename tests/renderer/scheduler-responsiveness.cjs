'use strict';
// Exercise the real runtime in Chrome. A timer must get a turn before a large
// translation scan completes; otherwise the nominal time slices still freeze UI.
const fs = require('node:fs');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const dictionary = require('../../src/AntigravityZhManager/Assets/dictionaries.json');
const runtime = fs.readFileSync(process.env.ZH_RUNTIME_SOURCE || 'src/AntigravityZhManager/Assets/translate.js', 'utf8');
let checks = 0;
function check(value, message) { assert.ok(value, message); checks++; }

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.ZH_CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  // Host-side watchdog still works if the renderer starves timers and CDP.
  const watchdog = setTimeout(() => { console.error('FAIL: renderer watchdog expired'); process.exit(1); }, 45000);
  try {
    const page = await browser.newPage();
    await page.route('**/*', r => r.abort());
    await page.setContent('<button id="settings">Settings</button><main id="items"></main><div data-testid="planner-response-text" id="authored">Settings Read Copy</div><input id="input" value="Settings">');
    await page.evaluate(d => {
      window.__antigravityZhPatchDictionary = d;
      window.clicks = 0;
      document.querySelector('#settings').onclick = () => window.clicks++;
      const fragment = document.createDocumentFragment();
      for (let i = 0; i < 3000; i++) {
        const span = document.createElement('span'); span.textContent = 'Settings'; fragment.append(span);
      }
      document.querySelector('#items').append(fragment);
    }, dictionary);
    // Installing and queuing the input timer in one browser task eliminates
    // races between protocol calls and the runtime's first scheduled slice.
    await page.evaluate(source => {
      window.timerDuringScan = false;
      setTimeout(() => {
        window.timerDuringScan = !window.__antigravityZhPatchInstalled;
        document.querySelector('#settings').click();
      }, 0);
      (0, eval)(source);
    }, runtime);
    await page.waitForFunction(() => window.__antigravityZhPatchInstalled);
    check(await page.evaluate(() => window.timerDuringScan), 'input/timer task must run before the full scan finishes');
    check(await page.evaluate(() => window.clicks === 1), 'click handler remains attached');
    await page.waitForFunction(() => [...document.querySelectorAll('#items span')].every(e => e.textContent === '设置'));
    check(await page.locator('#authored').textContent() === 'Settings Read Copy', 'authored text is protected');
    check(await page.locator('#input').inputValue() === 'Settings', 'input value is protected');

    // Repeated characterData and childList updates emulate streaming replies
    // and route rendering. Send a real input event while work remains queued.
    await page.evaluate(() => {
      window.streamTicks = 0;
      window.streamTimer = setInterval(() => {
        window.streamTicks++;
        document.querySelector('#items span').firstChild.nodeValue = window.streamTicks % 2 ? 'Copy' : 'Settings';
        const span = document.createElement('span'); span.textContent = 'Settings';
        document.querySelector('#items').append(span);
        document.querySelector('#authored').textContent = 'Settings Read Copy ' + window.streamTicks;
      }, 20);
    });
    await page.locator('#settings').click({ timeout: 5000 });
    await page.waitForFunction(() => window.streamTicks >= 15);
    await page.evaluate(() => clearInterval(window.streamTimer));
    check(await page.evaluate(() => window.clicks === 2), 'real click works during continuous DOM changes');
    await page.waitForFunction(() => document.querySelector('#items span:last-child').textContent === '设置');
    check((await page.locator('#authored').textContent()).startsWith('Settings Read Copy '), 'streamed authored content stays unchanged');

    // Once settled, the observer must not continually rewrite its own output.
    await page.waitForTimeout(300);
    const mutations = await page.evaluate(() => new Promise(resolve => {
      let count = 0;
      const observer = new MutationObserver(ms => count += ms.length);
      observer.observe(document.querySelector('#items'), { subtree: true, characterData: true, attributes: true, childList: true });
      setTimeout(() => { observer.disconnect(); resolve(count); }, 250);
    }));
    check(mutations === 0, 'translation settles without a self-triggered mutation loop');
    await page.evaluate(() => window.__antigravityZhPatchRestore());
    check(await page.locator('#settings').textContent() === 'Settings', 'English restore works');

    // A hidden window may never receive animation frames. The timeout fallback
    // must finish translation, and stopping must cancel both scheduled paths.
    await page.evaluate(source => {
      window.requestAnimationFrame = () => 123456;
      window.cancelAnimationFrame = () => {};
      (0, eval)(source);
    }, runtime);
    await page.waitForFunction(() => window.__antigravityZhPatchInstalled, { timeout: 15000 });
    check(await page.locator('#settings').textContent() === '设置', 'timer fallback translates when animation frames stop');
    await page.evaluate(() => {
      document.querySelector('#settings').firstChild.nodeValue = 'Copy';
      queueMicrotask(() => window.__antigravityZhPatchRestore());
    });
    await page.waitForTimeout(200);
    check(await page.locator('#settings').textContent() === 'Copy', 'stopping cancels pending translation');
    check(await page.evaluate(() => window.__antigravityZhPatchController.timers.size === 0 && window.__antigravityZhPatchController.frames.size === 0), 'stop releases scheduled handles');
    console.log(`scheduler responsiveness: ${checks} PASS`);
  } finally { clearTimeout(watchdog); await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
