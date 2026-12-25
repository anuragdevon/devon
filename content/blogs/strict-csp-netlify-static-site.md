---
title: "Add a strict CSP to a static site on Netlify"
subtitle: "No inline scripts, no nonces, no build tool."
description: "A Content-Security-Policy with script-src 'self' blocks injected scripts. How I moved 115 inline handlers out of one app, and how to test the policy before you deploy."
date: 2026-11-16
topic: Web apps
demo: castle-gate
next: [escapehtml-inside-onclick-xss, service-worker-response-body-already-used]
---

A Content-Security-Policy (CSP) tells the browser which scripts may run on your page. With a strict one, a script that an attacker sneaks into a comment or a name doesn't run. It's the best safety net a static site can have, and on Netlify it's one line in a text file.

The hard part is making your own site follow it.

{{< demo "castle-gate" >}}Send some scripts at the gate. Then remove the policy and send the bad one again.{{< /demo >}}

## The policy

Put this in a file called `_headers` in the folder you publish:

```text
/*
  Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
```

`script-src 'self'` means: run only script **files** that come from this site. It blocks inline `<script>` blocks, `onclick="…"` attributes, `eval`, and other people's servers.

You'll see many examples with `'unsafe-inline'` in `script-src`. That allows injected scripts too, so it removes most of the protection.

## Move the inline code out

One of my apps had 115 inline handlers. I replaced them all with a single listener.

Before:

```html
<button onclick="deleteItem('42')">Delete</button>
```

After:

```html
<button data-click="deleteItem" data-id="42">Delete</button>
```

```js
const actions = {
  deleteItem: el => deleteItem(el.dataset.id),
};

document.addEventListener('click', e => {
  const el = e.target.closest('[data-click]');
  if (!el) return;
  const run = actions[el.dataset.click];
  if (run) run(el); else console.error('unknown action', el.dataset.click);
});
```

It also works for buttons that you add later, because the listener is on the whole document. And ids no longer sit inside a string of JavaScript, which closes [another hole](/blogs/escapehtml-inside-onclick-xss/).

## The usual breakages

- **Theme flash.** The small script that sets dark mode before the page paints has to become a file too. Load it in `<head>` without `defer`.
- **Libraries from a CDN.** Host the file yourself. It's one less site to trust, and often faster.
- **Google Fonts.** Allow `https://fonts.googleapis.com` in `style-src`, and `https://fonts.gstatic.com` in `font-src`.
- **`style="…"` attributes.** These need `'unsafe-inline'` in `style-src`. I accept that on some sites. An injected style does far less damage than an injected script.

## Try it without breaking anything

Rename the header to `Content-Security-Policy-Report-Only`. The browser then reports problems in the console but blocks nothing. Click through the whole site, fix what shows up, and rename it back.

> [!WARNING] Your local server probably skips this
> `hugo server` and most development servers don't read `_headers`, so the site looks fine until you deploy.

To catch problems early, my tests serve the finished build **with** the real headers, and collect violations:

```js
window.__csp = [];
document.addEventListener('securitypolicyviolation', e =>
  window.__csp.push(e.violatedDirective + ' ' + e.blockedURI));
```

A page passes only if that list stays empty. The page you're reading is checked that way, animation included.
