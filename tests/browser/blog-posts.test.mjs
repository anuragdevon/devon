// Blog posts from content/blogs in headless Chrome, under the real headers: each post fits a phone
// and its animation survives every button, choice, slider and text box. Runs beside site.test.mjs.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { SITE, serve } from './serve.mjs';

const { launch, sleep } = createRequire(import.meta.url)('./cdp.cjs');
const POSTS = fs.readdirSync('content/blogs').filter(f => f.endsWith('.md') && f !== '_index.md').map(f => {
  const src = fs.readFileSync('content/blogs/' + f, 'utf8');
  return { url: `/blogs/${f.slice(0, -3)}/`, date: src.match(/^date: (.+)$/m)[1], demo: src.match(/^demo: (.+)$/m)?.[1] };
});
const WATCH_CSP = `window.__csp = []; document.addEventListener('securitypolicyviolation', e => window.__csp.push(e.violatedDirective + ' ' + e.blockedURI));`;

let server, browser, origin;
before(async () => {
  assert.ok(fs.existsSync(path.join(SITE, 'index.html')), `${SITE} has no build; run npm run build:test`);
  server = await serve();
  origin = `http://127.0.0.1:${server.address().port}`;
  browser = await launch(9950 + Math.floor(Math.random() * 40), fs.mkdtempSync(path.join(os.tmpdir(), 'devon-posts-')));
});
after(() => { browser?.close(); server?.close(); });

async function open(url, { calm = true, width = 375 } = {}) {
  const p = await browser.newPage(url, width, 812, width < 600);
  await browser.send('Page.addScriptToEvaluateOnNewDocument', { source: WATCH_CSP }, p.sessionId);
  // "Reduce motion" makes every move instant, so whole sequences run in milliseconds.
  await p.media([{ name: 'prefers-reduced-motion', value: calm ? 'reduce' : 'no-preference' }]);
  await p.goto(origin + url);
  await p.waitFor("document.readyState === 'complete'");
  return p;
}
const overflow = p => p.eval('document.documentElement.scrollWidth - document.documentElement.clientWidth');
async function assertClean(p, url) {
  assert.deepEqual(await p.eval('window.__csp'), [], `${url}: CSP violations`);
  assert.deepEqual(p.logs.filter(l => /EXCEPTION|\berror:/i.test(l)), [], `${url}: console errors`);
}

test('the blog list is newest first and has every post once', async () => {
  const p = await open('/blogs/', { width: 1280 });
  const links = await p.eval("[...document.querySelectorAll('.blog-card')].map(a => new URL(a.href).pathname)");
  assert.equal(new Set(links).size, links.length, 'a post is listed twice');
  const mine = links.filter(l => POSTS.some(x => x.url === l)).map(l => POSTS.find(x => x.url === l).date);
  assert.equal(mine.length, POSTS.length);
  assert.deepEqual(mine, [...mine].sort().reverse());
  for (const l of links) assert.equal((await fetch(origin + l)).status, 200, l);
  await assertClean(p, '/blogs/');
  await p.close();
});

for (const { url, demo } of POSTS) {
  test(`${url}: fits a phone, links work, the animation takes every input`, { timeout: 60000 }, async () => {
    const p = await open(url);
    assert.equal(await overflow(p), 0, 'horizontal overflow');
    const links = await p.eval("[...new Set([...document.querySelectorAll('.andromeda-blog-content a')].map(a => new URL(a.href)).filter(u => u.origin === location.origin).map(u => u.pathname))]");
    for (const l of links) assert.equal((await fetch(origin + l)).status, 200, `links to missing ${l}`);
    if (demo) {
      await p.waitFor(`document.querySelector('.demo[data-demo="${demo}"][data-ready]')`);
      const idle = "![...document.querySelectorAll('.demo .demo-btn')].some(b => b.getAttribute('aria-disabled') === 'true')";
      const press = async (sel, i) => { await p.eval(`document.querySelectorAll('${sel}')[${i}].click(); true`); await sleep(20); await p.waitFor(idle, 10000); };
      const count = sel => p.eval(`document.querySelectorAll('${sel}').length`);
      const buttons = await count('.demo .demo-btn');
      const choices = await count('.demo .demo-choice button');
      assert.ok(buttons, 'no buttons');
      for (let c = 0; c < Math.max(1, choices); c++) {
        if (choices) await press('.demo .demo-choice button', c);
        for (let i = 0; i < buttons; i++) await press('.demo .demo-btn', i);
      }
      await p.eval(`document.querySelectorAll('.demo input').forEach(i => { for (const v of i.type === 'range' ? [i.min, i.max, (+i.min + +i.max) / 2] : ['', '(((', "<img src=x onerror=alert(1)>'", 'a = 1 AND (b = 2 OR NOT c != 3)']) { i.value = v; i.dispatchEvent(new Event('input')); } }); true`);
      assert.ok(await p.eval("document.querySelector('.demo-status').textContent.length > 0"), 'no status text');
      assert.equal(await p.eval("document.querySelectorAll('.demo img').length"), 0, 'typed text became HTML');
      assert.equal(await overflow(p), 0, 'overflow after playing');
    }
    await assertClean(p, url);
    await p.close();
  });
}
