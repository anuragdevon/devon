---
title: "Google sign-in fails on mobile: popup or redirect?"
subtitle: "Use the popup. Keep redirect for emergencies."
description: "Firebase signInWithPopup gets blocked, and signInWithRedirect gets lost inside an installed iPhone app. What worked in practice, with the code."
date: 2026-11-06
topic: Firebase
demo: sign-in-doors
next: [add-to-home-screen-prompt-android-ios, firestore-data-missing-on-one-device]
---

I changed the sign-in in my to-do app three times in one day. First popup, then redirect on phones, then popup again. Here is what I learned, so that you can do it once.

{{< demo "sign-in-doors" >}}An app on an iPhone home screen. Try the redirect, then the popup.{{< /demo >}}

## Why redirect looked right

`signInWithPopup` opens a new window. Phones sometimes block those, so the common advice is to use `signInWithRedirect` on mobile. It worked in my browser, so I shipped it.

Then I tried the app from the **home screen** of an iPhone. The redirect left the app and opened Safari. Sign-in finished there, in Safari. The installed app never heard about it, and it still showed the sign-in screen.

Redirect has a second problem. Several browsers now block storage shared between different sites, and the redirect flow depends on it when your app and Firebase's sign-in page are on different domains. Firebase documents workarounds, and the main one is to serve the sign-in helper from your own domain.

## What works

Use the popup everywhere, and fall back to redirect only when the popup was really blocked:

```js
function signIn() {
  const provider = new firebase.auth.GoogleAuthProvider();
  auth.signInWithPopup(provider).catch(err => {
    if (err.code === 'auth/popup-blocked') {
      return auth.signInWithRedirect(provider);
    }
    if (err.code === 'auth/popup-closed-by-user') return; // they changed their mind
    console.error('sign-in failed', err);
    showToast('Sign in failed');
  });
}
```

On Android the popup opens as a tab over the app. On an iPhone it opens as a sheet inside the app. Both hand the result back.

## Stop causing the block yourself

Browsers allow a popup only as a direct result of a tap. If you wait for something first, that link is lost:

```js
button.onclick = async () => {
  await loadSettings();      // the tap is "used up" here
  await auth.signInWithPopup(provider);   // may be blocked
};
```

Call the popup first, and do everything else after it returns.

## Three smaller traps

**The sign-in screen flashes on every load.** Firebase may report "no user" for a moment while it checks the saved session. Wait for the first `onAuthStateChanged` result before you show a sign-in screen.

**The service worker gets in the way.** If yours caches every request, make it ignore sign-in traffic: anything under `/__/auth`, and Google's sign-in hosts. A cached answer there breaks sign-in in confusing ways.

**It works locally but not when deployed.** Add your real domain under Authentication → Settings → Authorized domains.

## Test the installed app

"Works on my phone" has two meanings: in the browser, and from the home screen. They behave differently, and mine only failed in the second. Add the app to a real home screen, sign out, and sign in again from there.
