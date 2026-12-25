---
title: "Recover an overwritten Firestore document without backups"
subtitle: "You have about an hour."
description: "Firestore keeps old versions of every document for an hour, even with no backups set up. How to read the old version, save it, and write it back safely."
date: 2026-11-02
topic: Firebase
demo: time-machine
next: [onsnapshot-overwrites-local-edits, firestore-data-missing-on-one-device]
---

One of my apps replaced a full account with a blank one. There were no backups. Everything still came back within the hour, because Firestore quietly keeps old versions of your documents.

If this is happening to you right now, stop reading the intro and go to the first step. The clock is running.

{{< demo "time-machine" >}}Drag the clock back past the bad write, then restore. Go too far and the version is gone.{{< /demo >}}

## The short answer

Firestore can read a document **as it was at an earlier time**, using a parameter called `readTime`. By default it works for the past hour. If you turned on point-in-time recovery before the accident, it works for seven days.

> [!WARNING] Do this first
> Stop whatever is writing to the document. Close the app on every device. A device with stale data can overwrite your repair.

## Step 1: Save the old version to a file

You need the `gcloud` command line, signed in to an account that can read the database. Pick a time shortly **before** the bad write, in UTC.

```bash
PROJECT=your-project-id
DOC="users/USER_ID"
BASE="https://firestore.googleapis.com/v1/projects/$PROJECT/databases/(default)/documents"
TOKEN=$(gcloud auth print-access-token)

curl -s -H "Authorization: Bearer $TOKEN" \
  "$BASE/$DOC?readTime=2026-10-31T09:15:00Z" > before.json
```

Open `before.json` and check that your data is in it. If it's still blank, go a few minutes earlier. If you get an error about the read time being too old, that version is gone.

Don't restore anything until this file is safe on your disk. Once you have it, the hour no longer matters.

## Step 2: See what is there now

```bash
curl -s -H "Authorization: Bearer $TOKEN" "$BASE/$DOC" > now.json
jq -r .updateTime now.json
```

Compare the two files. Someone may have added real data after the accident, and you may want to merge it by hand.

## Step 3: Write it back, but only if nothing changed

The `updateTime` you just read works as a safety catch. Send it as a precondition, and Firestore refuses the write if anything touched the document in between.

```bash
UPDATED=$(jq -r .updateTime now.json)

jq '{fields}' before.json | curl -s -X PATCH \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  "$BASE/$DOC?currentDocument.updateTime=$UPDATED" -d @-
```

This replaces the whole document with the saved fields. Subcollections aren't touched, so if those were damaged too, repeat the steps for each document.

## Why it happened, in one line

My code read the document, saw "missing", and created a default one. But "missing" came from an empty local cache, not from the server. The fix is to create only inside a transaction, which always asks the server:

```js
await db.runTransaction(async tx => {
  const snap = await tx.get(ref);
  if (!snap.exists) tx.set(ref, defaults);
});
```

I wrote about that bug, and its cousins, in [Bugs that erase data](/blogs/sync-data-loss/).

## Before the next accident

- **Turn on point-in-time recovery** if your plan allows it. It stretches the hour to seven days, and it has a storage cost.
- **Schedule backups** for anything older than that.
- **Write these commands down** somewhere you can find them in a panic. An hour goes quickly when half of it is spent searching.
