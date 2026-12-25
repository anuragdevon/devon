---
title: "Firestore data shows on one device but not another"
subtitle: "Check for a swallowed error first."
description: "The device that saved the data looks fine, and every other device is empty. The usual cause is a query that fails for lack of an index, hidden by an empty error handler."
date: 2026-11-04
topic: Firebase
demo: missing-index
next: [test-firestore-security-rules-in-ci, onsnapshot-overwrites-local-edits]
---

You save something on your laptop, and it's there. You reload, and it's still there. You open the same account on your phone, and the screen is empty. No error appears anywhere.

This one hid in my apps for weeks, because the device I developed on always looked perfect.

{{< demo "missing-index" >}}Open the notes on the phone. Then turn on error logging, and then create the index.{{< /demo >}}

## Why one device lies to you

With offline persistence on, Firestore keeps a local copy of what the device has read and written. A listener shows matching data from that copy first, then asks the server.

So if the server **refuses** the query, the device that wrote the data still shows it from its own copy. Every other device has nothing to show. The failure is real everywhere, but you can only see it on the devices you don't test on.

## Find the error

Look for these in your code:

```js
query.onSnapshot(render, () => {});       // hides the reason
const snap = await ref.get().catch(() => null);  // turns an error into "not found"
```

Replace them with something that speaks:

```js
query.onSnapshot(render, err => {
  console.error('notes listener failed', err.code, err.message);
  showToast('Could not load notes');
});
```

A listener that fails **stops for good**. It won't retry by itself, so staying silent also means staying broken.

Now open the app on the empty device and read the console.

## If it says `failed-precondition`

The query needs a composite index. This happens when you filter on one field and sort by another:

```js
db.collection('notes')
  .where('members', 'array-contains', uid)
  .orderBy('updatedAt', 'desc');
```

You have two ways out:

1. **Create the index.** The error message contains a link that sets it up for you. Then add it to `firestore.indexes.json`, so your next project or environment has it too.
2. **Drop the `orderBy`** and sort in the browser. For a few dozen documents this is simpler, and I often choose it.

## If it says `permission-denied`

Your security rules refused the read. A query must be allowed for **every** document it could return, so filter by the same field that your rules check. Rules don't quietly remove the documents a user can't see. They refuse the whole query.

> [!WARNING] The emulator won't catch this
> The Firestore emulator doesn't check for composite indexes. A query can pass every local test and still fail in production.

## The habit that prevents it

Test every sync change on a **clean device**: a private window or a second browser profile, signed in to the same account. It has no local copy, so it shows you what everybody else sees.

- Save on device A, then open device B, which has never loaded this data.
- Watch the console on B, not on A.
- Search the code for `() => {}` and `catch(() => null)` before you search for anything clever.
