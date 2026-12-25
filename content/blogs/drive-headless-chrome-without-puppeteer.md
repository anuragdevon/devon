---
title: "Drive headless Chrome without Puppeteer"
subtitle: "Node already has everything you need."
description: "About 40 lines of plain Node can open a page, run code in it, wait for things and take screenshots. How the Chrome DevTools Protocol works, and when to use a library instead."
date: 2026-11-28
topic: Web apps
demo: headless
next: [strict-csp-netlify-static-site, run-github-actions-only-on-label]
---

I wanted browser tests for a few small sites that have no dependencies. Adding Puppeteer or Playwright meant hundreds of megabytes to test a page of plain HTML. It turns out that Chrome has a remote control built in, and Node can use it directly.

{{< demo "headless" >}}Take its head off, then run the test a few times with each way of waiting.{{< /demo >}}

## How it works

Start Chrome with a debugging port, and it opens a WebSocket. You send small JSON messages such as "go to this page", and it answers. This is the Chrome DevTools Protocol, the same one that DevTools uses.

Node 22 has a built-in `WebSocket`, so there's nothing to install.

```js
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';

const CHROME = process.env.CHROME_PATH
  || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const sleep = ms => new Promise(r => setTimeout(r, ms));

const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=9333',
  '--user-data-dir=' + mkdtempSync('/tmp/chrome-'), '--no-first-run', 'about:blank']);

// Chrome needs a moment. Ask until it answers.
let info;
for (let i = 0; i < 100 && !info; i++) {
  try { info = await (await fetch('http://127.0.0.1:9333/json/version')).json(); }
  catch { await sleep(200); }
}
if (!info) { chrome.kill(); throw new Error('Chrome did not start'); }

const ws = new WebSocket(info.webSocketDebuggerUrl);
await new Promise(r => ws.addEventListener('open', r));

let id = 0;
const waiting = new Map();
ws.addEventListener('message', e => {
  const m = JSON.parse(e.data);
  if (!waiting.has(m.id)) return;
  const [ok, fail] = waiting.get(m.id);
  waiting.delete(m.id);
  m.error ? fail(new Error(m.error.message)) : ok(m.result);
});
const send = (method, params = {}, sessionId) => new Promise((ok, fail) => {
  waiting.set(++id, [ok, fail]);
  ws.send(JSON.stringify({ id, method, params, sessionId }));
});
```

That's the whole driver. The rest is asking for things.

## Open a page and use it

```js
const { targetId } = await send('Target.createTarget', { url: 'http://localhost:1313/' });
const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });

const run = async expression => {
  const r = await send('Runtime.evaluate',
    { expression, awaitPromise: true, returnByValue: true }, sessionId);
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.text);
  return r.result.value;
};

console.log(await run('document.title'));
await run(`document.querySelector('#save').click()`);

const { data } = await send('Page.captureScreenshot', {}, sessionId);
writeFileSync('page.png', Buffer.from(data, 'base64'));
chrome.kill();
```

## Wait for a thing, not for a time

This matters more than any library choice. A fixed `sleep(500)` passes on your laptop and fails on a slow build machine. Ask again and again until it's true:

```js
async function waitFor(expression, timeout = 15000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    if (await run(`!!(${expression})`)) return;
    await sleep(100);
  }
  throw new Error('Gave up waiting for: ' + expression);
}

await waitFor(`document.querySelector('#save')`);
```

It's faster when the page is fast, and patient when it's slow.

## What caught me out

- **Two users need two profiles.** Tabs in one Chrome share storage. For two players in one game, start two Chromes, each with its own `--user-data-dir`.
- **Always kill Chrome**, in a `finally` block. A forgotten one keeps Node alive, and your CI job runs until its time limit.
- **On Ubuntu 24.04** in GitHub Actions, Chrome's sandbox may be blocked. Allow it with `sudo sysctl -w kernel.apparmor_restrict_unprivileged_userns=0`, which is better than turning the sandbox off.
- **Look at the screenshots.** A script will tell you that the button exists. It won't tell you that it's behind the menu.

## When to use a library

Choose Playwright if you need Safari or Firefox, a large team is writing tests, or you want its recorder and trace viewer. For a small site, one file that you understand completely is hard to beat. I use this approach for several of my projects, this site included.
