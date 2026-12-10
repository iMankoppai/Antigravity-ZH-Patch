'use strict';
// skill-detail-lazy-regression.cjs - 验证技能正文索引+按需懒加载机制。
// 覆盖：仅注入轻量索引（不含 renderedHtml）→ 打开弹窗触发单篇按需拉取 → 交付后渲染完整中文视图 →
// 再次打开命中本地缓存不再重复请求 → 切换文档按需加载第二篇 → 恢复英文清理状态。
const fs = require('node:fs');
const assert = require('node:assert/strict');
const fixture = require('./lib/chrome-fixture.cjs');
const cases = require('./fixtures/official-skill-bodies.json');

const fullCatalogue = JSON.parse(fs.readFileSync('src/AntigravityZhManager/Assets/skill-details.json', 'utf8'));
const dictionary = JSON.parse(fs.readFileSync('src/AntigravityZhManager/Assets/dictionaries.json', 'utf8'));
const runtime = fs.readFileSync('src/AntigravityZhManager/Assets/translate.js', 'utf8');

// 构造与内核生成器一致的轻量索引与按需 HTML 池
const htmlPool = {};
const stripList = (list, prefix) => (list || []).map((item, idx) => {
  if (!item || typeof item.renderedHtml !== 'string') return item;
  const { renderedHtml, ...rest } = item;
  const hid = `${prefix}:${idx}`;
  htmlPool[hid] = renderedHtml;
  return { ...rest, _hid: hid };
});
const indexCatalogue = {
  ...fullCatalogue,
  documents: stripList(fullCatalogue.documents, 'd'),
  additionalDocuments: stripList(fullCatalogue.additionalDocuments, 'a'),
  builtinDocuments: stripList(fullCatalogue.builtinDocuments, 'b'),
};

const sampleA = cases[0];
const sampleB = cases.find((c) => c.plugin === 'gslides') || cases[1];
const docA = fullCatalogue.documents.find((d) => d.plugin === sampleA.plugin && d.skill === sampleA.skill);
const docB = fullCatalogue.documents.find((d) => d.plugin === sampleB.plugin && d.skill === sampleB.skill);
assert.ok(docA && docB, '回归夹具应命中技能目录中的两篇文档');

const html = '<!doctype html><body><div id="host"></div></body>';

let checks = 0;
fixture(html, async (evaluate, pause) => {
  // 1. 注入轻量索引 + 模拟 Promise-Bridge 请求捕获器（验证初始页面不含任何 renderedHtml）
  await evaluate(`(() => {
    window.__zhLazyRequests = [];
    window.__antigravityZhRequestDetail = (hid) => { window.__zhLazyRequests.push(hid); };
    window.__antigravityZhPatchDictionary = ${JSON.stringify(dictionary)};
    window.__antigravityZhSkillDetails = ${JSON.stringify(indexCatalogue)};
  })()`);
  await evaluate(runtime);

  const hasPreloadedHtml = await evaluate(`window.__antigravityZhSkillDetails.documents.some(d => Boolean(d.renderedHtml))`);
  assert.equal(hasPreloadedHtml, false, '初始轻量索引不应预载任何 renderedHtml'); checks++;

  // 2. 打开第一篇技能弹窗，应触发唯一一次按需请求
  await evaluate(`(() => {
    const host = document.getElementById('host');
    host.innerHTML = '<section id="m1"><div data-testid="doc-row-modal"><div class="leading-relaxed select-text" data-zh-skill-body></div></div></section>';
    const body = host.querySelector('[data-zh-skill-body]');
    body.innerHTML = ${JSON.stringify(sampleA.html)};
    body.__reactFiber$fixture = { return: { memoizedProps: { markdown: ${JSON.stringify(sampleA.markdown)} } } };
  })()`);
  for (let i = 0; i < 60 && !(await evaluate('window.__zhLazyRequests.length >= 1')); i++) await pause(20);
  const req1 = await evaluate('window.__zhLazyRequests.slice()');
  assert.equal(req1.length, 1, '打开第一篇弹窗应只触发 1 次按需请求'); checks++;
  assert.ok(Object.hasOwn(htmlPool, req1[0]), '请求的 _hid 应存在于主进程压缩正文池中'); checks++;
  assert.equal(await evaluate('document.querySelectorAll("[data-antigravity-zh-detail-view]").length'), 0, '正文交付前不应渲染空译文视图'); checks++;

  // 3. 主进程交付该篇 HTML，弹窗应自动原地渲染中文视图
  await evaluate(`window.__antigravityZhDeliverDetail(${JSON.stringify(req1[0])}, ${JSON.stringify(htmlPool[req1[0]])})`);
  const view1 = await evaluate(`(() => {
    const v = document.querySelector('#m1 [data-antigravity-zh-detail-view]');
    if (!v) return null;
    const clone = v.cloneNode(true);
    clone.querySelectorAll('style,.zh-copy-code').forEach(e => e.remove());
    return { attr: v.getAttribute('data-antigravity-zh-detail-view'), html: clone.innerHTML };
  })()`);
  assert.ok(view1, '交付单篇 HTML 后应渲染中文详情视图'); checks++;
  assert.equal(view1.attr, `${sampleA.plugin}/${sampleA.skill}`); checks++;
  assert.equal(view1.html, docA.renderedHtml, '懒加载渲染内容应与全量目录逐字符一致'); checks++;

  // 4. 再次打开同一篇技能，应直接命中缓存，不再发出二次请求
  await evaluate(`(() => {
    const host = document.getElementById('host');
    const s = document.createElement('section');
    s.id = 'm1-again';
    s.innerHTML = '<div data-testid="doc-row-modal"><div class="leading-relaxed select-text" data-zh-skill-body></div></div>';
    const body = s.querySelector('[data-zh-skill-body]');
    body.innerHTML = ${JSON.stringify(sampleA.html)};
    body.__reactFiber$fixture = { return: { memoizedProps: { markdown: ${JSON.stringify(sampleA.markdown)} } } };
    host.appendChild(s);
  })()`);
  for (let i = 0; i < 60 && !(await evaluate('Boolean(document.querySelector("#m1-again [data-antigravity-zh-detail-view]"))')); i++) await pause(20);
  assert.ok(await evaluate('Boolean(document.querySelector("#m1-again [data-antigravity-zh-detail-view]"))'), '二次打开同篇应直接渲染'); checks++;
  assert.equal(await evaluate('window.__zhLazyRequests.length'), 1, '已缓存文档不应重复触发主进程拉取'); checks++;

  // 5. 在同一弹窗节点切换到第二篇技能，应触发第二篇按需请求并更新视图
  await evaluate(`(() => {
    const body = document.querySelector('#m1 [data-zh-skill-body]');
    body.innerHTML = ${JSON.stringify(sampleB.html)};
    body.__reactFiber$fixture = { return: { memoizedProps: { markdown: ${JSON.stringify(sampleB.markdown)} } } };
  })()`);
  for (let i = 0; i < 60 && !(await evaluate('window.__zhLazyRequests.length >= 2')); i++) await pause(20);
  const req2 = await evaluate('window.__zhLazyRequests[1]');
  assert.ok(req2 && req2 !== req1[0] && Object.hasOwn(htmlPool, req2), '切换文档应请求新的 _hid'); checks++;
  await evaluate(`window.__antigravityZhDeliverDetail(${JSON.stringify(req2)}, ${JSON.stringify(htmlPool[req2])})`);
  const view2Attr = await evaluate('document.querySelector("#m1 [data-antigravity-zh-detail-view]")?.getAttribute("data-antigravity-zh-detail-view")');
  assert.equal(view2Attr, `${sampleB.plugin}/${sampleB.skill}`, '交付第二篇后视图应切换到第二篇'); checks++;

  // 6. 验证插件详情页 <section aria-label="Readme"> 概览容器按需懒加载整篇渲染（覆盖签名匹配与 React fiber 精确匹配）
  const midpageDoc = (fullCatalogue.additionalDocuments || []).find((d) => d.plugin === 'midpage' && d.kind === 'readme');
  if (midpageDoc) {
    const reqCountBefore = await evaluate('window.__zhLazyRequests.length');
    await evaluate(`(() => {
      const host = document.getElementById('host');
      const sec = document.createElement('section');
      sec.id = 'readme-midpage';
      sec.setAttribute('aria-label', 'Readme');
      const body = document.createElement('div');
      body.className = 'leading-relaxed select-text';
      body.innerHTML = '<h1>Midpage Legal Research</h1><p>' + ${JSON.stringify(midpageDoc.signature)} + '</p>';
      sec.appendChild(body);
      host.appendChild(sec);
    })()`);
    for (let i = 0; i < 60 && !(await evaluate(`window.__zhLazyRequests.length > ${reqCountBefore}`)); i++) await pause(20);
    const reqReadme = await evaluate(`window.__zhLazyRequests[${reqCountBefore}]`);
    assert.ok(reqReadme && Object.hasOwn(htmlPool, reqReadme), '打开插件概览页应触发对应 README 的按需拉取'); checks++;
    await evaluate(`window.__antigravityZhDeliverDetail(${JSON.stringify(reqReadme)}, ${JSON.stringify(htmlPool[reqReadme])})`);
    const readmeViewText = await evaluate('document.querySelector("#readme-midpage [data-antigravity-zh-detail-view]")?.textContent || ""');
    assert.ok(/[\u4e00-\u9fff]/.test(readmeViewText) && readmeViewText.includes('Midpage'), '交付后插件概览页应整篇渲染中文并保留品牌名'); checks++;
  }

  // 7. 还原英文时应清理所有译文视图与交付钩子
  await evaluate('window.__antigravityZhPatchRestore()');
  assert.equal(await evaluate('document.querySelectorAll("[data-antigravity-zh-detail-view]").length'), 0, '还原英文应移除所有懒加载视图'); checks++;
  assert.equal(await evaluate('typeof window.__antigravityZhDeliverDetail'), 'undefined', '还原英文应清理交付钩子'); checks++;

  console.log(JSON.stringify({ passed: true, checks, indexBytes: Buffer.byteLength(JSON.stringify(indexCatalogue)), fullBytes: Buffer.byteLength(JSON.stringify(fullCatalogue)) }));
}).catch((e) => { console.error(e); process.exitCode = 1; });
