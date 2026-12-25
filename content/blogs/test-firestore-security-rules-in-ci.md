---
title: "Test Firestore security rules in CI"
subtitle: "Test what must be refused, too."
description: "Run your Firestore rules against the emulator on every pull request, with no extra npm packages. Includes a GitHub Actions job you can copy."
date: 2026-11-12
topic: Firebase
demo: rules-lab
next: [firestore-security-rules-limit-writes, run-github-actions-only-on-label]
---

A mistake in security rules is quiet. If you make them too strict, a feature breaks and somebody tells you. If you make them too open, everything works, and nobody tells you.

So rules need tests, and the most valuable tests check that something is **refused**.

{{< demo "rules-lab" >}}Pick a set of rules and run the tests. Look at which tests catch which mistake.{{< /demo >}}

## The setup

You need the Firebase CLI, Java for the emulator, and Node. Google has a helper library, `@firebase/rules-unit-testing`, and it's a good choice. I use the emulator's web API directly, because it needs no packages at all.

```json
{
  "scripts": {
    "test:rules": "firebase emulators:exec --only firestore --project demo-app 'node --test tests/rules.test.js'"
  }
}
```

A project name that starts with `demo-` tells the tools that it isn't real, so a test can never touch your live data.

## Pretend to be a user

The emulator accepts unsigned tokens, so you can be anybody:

```js
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');

function token(uid) {
  const now = Math.floor(Date.now() / 1000);
  return b64({ alg: 'none', typ: 'JWT' }) + '.' + b64({
    iss: 'https://securetoken.google.com/demo-app', aud: 'demo-app',
    sub: uid, user_id: uid, iat: now, exp: now + 3600, auth_time: now,
    firebase: { sign_in_provider: 'google.com', identities: {} },
  }) + '.';
}
```

The token `owner` is special. It skips the rules, which is handy for putting test data in place.

## Write the tests in pairs

```js
const DOCS = 'projects/demo-app/databases/(default)/documents';
const URL = `http://${process.env.FIRESTORE_EMULATOR_HOST}/v1/${DOCS}`;

async function read(uid, path) {
  const res = await fetch(`${URL}/${path}`, {
    headers: { Authorization: `Bearer ${uid === 'owner' ? uid : token(uid)}` },
  });
  return res.status;
}

test('only the owner can read a profile', async () => {
  await seed('users/asha', { name: 'Asha' });   // your helper: writes as "owner"
  assert.equal(await read('asha', 'users/asha'), 200);
  assert.equal(await read('ravi', 'users/asha'), 403);
});
```

Each rule gets at least two checks: one person who should get in, and one who shouldn't. My usual list of people to refuse:

- a stranger who is signed in
- somebody who isn't signed in
- the owner, sending an extra field
- the owner, changing a field they shouldn't, such as `members`
- somebody who used to be a member

## Run it on every pull request

```yaml
rules:
  runs-on: ubuntu-latest
  timeout-minutes: 5
  steps:
    - uses: actions/checkout@v4
    - uses: actions/setup-node@v4
      with: { node-version: 24 }
    - uses: actions/setup-java@v4
      with: { distribution: temurin, java-version: 21 }
    - run: npx firebase-tools@latest emulators:exec --only firestore --project demo-app 'node --test tests/rules.test.js'
```

Pin the versions once it works, so that a new release can't surprise you.

## Check that the tests can fail

Change one rule to `allow read, write: if true;` and run the tests. If they stay green, they aren't testing much. It takes a minute, and it's worth doing once for each new collection.

> [!WARNING] What the emulator doesn't tell you
> It doesn't check for missing indexes. It also tests the rules **file**, not the rules that are live. If you publish by hand, compare the two now and then.
