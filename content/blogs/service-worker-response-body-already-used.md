---
title: "Service worker caches nothing: “Response body is already used”"
subtitle: "Clone first, then cache."
description: "The service worker installs, the site works, and yet nothing is saved for offline. One line in the wrong place causes it. Here is the fix, and a test for it."
date: 2026-11-14
topic: Web apps
demo: one-straw
next: [strict-csp-netlify-static-site, add-to-home-screen-prompt-android-ios]
---

My app had a service worker for months. It installed, it ran, and the app worked. Then I went offline and got nothing. The cache had been failing on every request, and the only sign was an error that nobody was reading.

{{< demo "one-straw" >}}Fetch a file with each version of the code and see who goes thirsty.{{< /demo >}}

## The code that looks right

```js
self.addEventListener('fetch', e => {
  e.respondWith(
    fetch(e.request).then(res => {
      caches.open('v1').then(c => c.put(e.request, res.clone()));
      return res;
    })
  );
});
```

It even calls `clone()`, as every guide says. It still fails:

```text
TypeError: Failed to execute 'clone' on 'Response': Response body is already used
```

## Why

A response body is a stream, and it can be read **once**. `clone()` gives you a second copy, but only if nobody has started reading.

Look at the order. `caches.open()` takes a moment, so its `.then()` runs later. Meanwhile, `return res` hands the response to the page, which starts reading at once. By the time `clone()` runs, it's too late.

## The fix

Clone right away, before anything waits:

```js
function keepCopy(request, res) {
  const copy = res.clone();              // now, not later
  return caches.open('v1')
    .then(c => c.put(request, copy))
    .catch(err => console.warn('cache failed:', err));
}

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request)
      .then(res => {
        if (res.ok) e.waitUntil(keepCopy(e.request, res));
        return res;
      })
      .catch(async () => (await caches.match(e.request)) || Response.error())
  );
});
```

Three other details are worth copying:

- **`e.waitUntil`** asks the browser to keep the worker alive until the copy is saved.
- **`res.ok`** stops you from saving error pages.
- **`.catch` with a log** means the next problem won't be silent.

> [!TIP] After the fix
> Change the cache name (`v1` to `v2`) and delete the old ones in the `activate` event, so nobody is left with a half-empty cache.

## Why nobody noticed

The error was inside a promise that nobody waited for. The page still got its response, so every online visit was fine. Offline support is only used when things go wrong, and that's exactly when you find out that it's broken.

## Test it properly

Looking at "Service worker: activated" in DevTools proves only that it installed. Check the contents:

```js
const cache = await caches.open('v2');
const urls = (await cache.keys()).map(r => new URL(r.url).pathname);
console.log(urls);   // your CSS and JS should be here
```

Then tick **Offline** in the Network tab and reload. In my test suite, one browser test loads the app and checks that the main script is in the cache. It would have caught this on day one.
