---
title: "Firestore onSnapshot is overwriting local edits"
subtitle: "Your own echo is doing it."
description: "Make two quick edits and the second one disappears. The cause is a snapshot of your first save arriving late. Here is the check that fixes it."
date: 2026-11-21
topic: Firebase
demo: snapshot-echo
next: [recover-overwritten-firestore-document, firestore-data-missing-on-one-device]
---

In my to-do app, a test added six items quickly. Two of them vanished. There was no error, no second device and no bad network. The app was overwriting itself.

{{< demo "snapshot-echo" >}}Add two items fast and watch the second one. Then switch the listener and try again.{{< /demo >}}

## What is going on

Many apps keep their state in memory and sync it like this:

```js
ref.onSnapshot(snap => {
  state = snap.data();   // take whatever arrives
  render();
});

function addItem(item) {
  state.items.push(item);
  ref.set(state);        // save everything
}
```

`onSnapshot` doesn't only report changes from other devices. It also fires for **your own writes**, straight away, before the server has confirmed them. That is a feature: it makes the screen feel instant.

The trouble is timing. The snapshot arrives slightly after the write, not at the same moment:

1. You add "milk". The app saves `[milk]`.
2. You add "bread". Memory is now `[milk, bread]`.
3. The snapshot of save number 1 arrives. It says `[milk]`.
4. The listener replaces memory with `[milk]`. Bread is gone.
5. The next save uploads `[milk]`, and the loss is permanent.

## The fix

Never apply a snapshot while one of your own writes is still on its way.

```js
let saving = 0;

ref.onSnapshot({ includeMetadataChanges: true }, snap => {
  if (snap.metadata.hasPendingWrites || saving > 0) return;
  if (snap.exists) { state = snap.data(); render(); }
}, err => console.error('sync failed', err));

async function save() {
  saving++;
  try { await ref.set(state); }
  finally { saving--; }
}
```

Three parts matter here:

- **`hasPendingWrites`** is true when the snapshot includes a change the server hasn't confirmed.
- **The `saving` counter** covers the small gap between your code changing memory and the SDK knowing about it.
- **`includeMetadataChanges: true`** makes Firestore fire again once the write is confirmed. Without it, you would skip the early snapshot and might never get the final one.

> [!NOTE] Offline
> `await ref.set()` doesn't finish while the device is offline, so `saving` stays above zero. That's what you want: local edits win until they've been sent.

## Remember to reset the counter

If the user signs out during a save, the counter can carry over to the next account and block its updates. Reset it to zero on sign-out, and make old saves skip their `saving--`. A session number that you compare before decrementing is enough.

## A better shape, if you can change it

The deeper cause is saving a whole list as one value. If each item is its own document, two quick edits touch two documents and can't erase each other. For small lists in one document, `arrayUnion` also avoids it, because it says "add this" and not "the list is now this".

I kept the single document, because it is cheap to read and simple. The check above is the price.

## How to test it

Make the edits a few milliseconds apart, in a real browser, and count what survives:

```js
for (let i = 0; i < 6; i++) addItem('item ' + i);
await settled();
assert.equal((await ref.get({ source: 'server' })).data().items.length, 6);
```

Clicking by hand is too slow to show this bug. That is why I only found it with a test.
