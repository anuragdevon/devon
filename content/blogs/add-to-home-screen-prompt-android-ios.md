---
title: "Add to Home Screen: an install prompt for Android and iPhone"
subtitle: "One gets a button. The other gets instructions."
description: "Android gives you an event to show an install button. iPhones give you nothing. One small script that handles both, and knows when to stay quiet."
date: 2026-11-24
topic: Web apps
demo: home-screen
next: [service-worker-response-body-already-used, firebase-google-sign-in-popup-blocked-mobile]
---

A web app can live on the home screen like any other app, but few people know how to put it there. You can help, but Android and iPhone need two completely different kinds of help.

{{< demo "home-screen" >}}Pick a device and open the site.{{< /demo >}}

## Android, Chrome and Edge: a real button

When the browser thinks your app can be installed, it fires `beforeinstallprompt`. Keep that event, and use it when the user taps your own button:

```js
let installEvent = null;

window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();        // no automatic banner
  installEvent = e;
  paint();
});

installButton.addEventListener('click', async () => {
  const e = installEvent;
  installEvent = null;       // each event works once
  e.prompt();
  const { outcome } = await e.userChoice;
  if (outcome !== 'accepted') snooze();
  paint();
});

window.addEventListener('appinstalled', () => { installEvent = null; paint(); });
```

If the event never fires, check that the site uses HTTPS and has a manifest with a name, a `start_url`, `display: standalone`, and 192 px and 512 px icons.

## iPhone and iPad: tell them how

Safari has no such event and no way to open the dialog from code. All you can do is explain: *tap Share, then Add to Home Screen*. So you have to know that you're in Safari on iOS:

```js
function isIosSafari() {
  const ua = navigator.userAgent;
  const ios = /iphone|ipad|ipod/i.test(ua)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  return ios && /safari/i.test(ua)
    && !/chrome|crios|fxios|edgios|opios/i.test(ua);
}
```

The second line is there because an iPad says it's a Mac. A Mac with a touch screen is an iPad.

Also add an `apple-touch-icon`, or the home screen may show a small screenshot of your page as the icon.

## When to say nothing

```js
const installed = matchMedia('(display-mode: standalone)').matches
  || navigator.standalone === true;   // iOS

function paint() {
  const mode = installed || snoozed() ? null
    : installEvent ? 'button'
    : isIosSafari() ? 'steps' : null;
  strip.hidden = !mode;
  installButton.hidden = mode !== 'button';
  iosSteps.hidden = mode !== 'steps';
}
```

It stays hidden when the app is already installed, when the user closed it recently, and in browsers where neither way works. I save the time it was closed in `localStorage` and wait 30 days before I ask again.

> [!TIP] Ask at a good moment
> A small strip at the edge of the page is fine. A pop-up on the first visit isn't, because nobody installs an app that they haven't used yet.

## Test the iPhone path without an iPhone

In Chrome's device tools, choose an iPhone, which also changes the browser's name. If the button appears instead of the steps, Chrome has fired its own install event. For an automated test, stop that event before your script sees it.

Then try it once on a real phone, from the home screen. [Sign-in behaves differently there](/blogs/firebase-google-sign-in-popup-blocked-mobile/), and it's better that you find out before your users do.
