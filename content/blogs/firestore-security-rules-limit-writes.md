---
title: "Firestore security rules: limit what one user can write"
subtitle: "Signed in is not the same as trusted."
description: "Owner-only rules still let a signed-in user store anything, any size, under any name. Patterns that limit fields, types, sizes and document names."
date: 2026-11-08
topic: Firebase
demo: bouncer
next: [test-firestore-security-rules-in-ci, strict-csp-netlify-static-site]
---

Without your own server, your security rules **are** the server. Anyone can open the browser console and send any write they like. The rules are the only thing that says no.

Most guides stop at "users can only write their own documents". That protects other people's data. It doesn't protect your database from the user.

{{< demo "bouncer" >}}Send some writes at the door. Then loosen the rules and send them again.{{< /demo >}}

## The rule that looks finished

```js
match /users/{uid}/months/{month} {
  allow read, write: if request.auth.uid == uid;
}
```

It looks right, and it is a good start. But this user can still:

- create a document called `banana`, and a million more
- add a 900 KB field that your app never uses
- store text where your code expects a number, and crash the page

## Check the shape

List the allowed fields, then check each one's type and size:

```js
function validMonth() {
  let d = request.resource.data;
  return d.keys().hasOnly(['items', 'note'])
    && d.items is list && d.items.size() <= 500
    && d.get('note', '') is string && d.get('note', '').size() <= 200;
}
```

`hasOnly` is the most useful line here. Without it, extra fields pass straight through.

## Check the document's name

This is the one I missed. My expense app keeps one document per month, and the rule accepted four digits, a dash and two digits. That allows `9999-99`, and about a million other names. A pattern for real months closes it:

```js
allow create, update: if request.auth.uid == uid
  && month.matches('20[0-9]{2}-(0[1-9]|1[0-2])')
  && validMonth();
```

Now one user can have at most 1,200 of these documents. Whenever the user chooses a document's name, ask: **how many different names does this rule allow?**

## Check what changed

For shared documents, say which fields may change:

```js
allow update: if isMember(groupId)
  && request.resource.data.diff(resource.data)
       .affectedKeys().hasOnly(['categories']);
```

Members can edit the categories, but they can't add themselves as an owner.

## Check the clock

Never trust a time sent by the client. Require the server's own:

```js
request.resource.data.createdAt == request.time
```

The client must write `serverTimestamp()` for this to pass.

## What rules can't do

- **They can't limit writes per day.** A user can still update the same valid document over and over. On the free plan, the worst case is that the app stops until the daily limit resets. On a paid plan, set budget alerts.
- **They can't check the inside of a list** in a loop. If each item matters, store it as its own document.
- **They can't keep a secret inside a readable document.** Reads are all or nothing, so move private fields to a separate one.

> [!TIP] A quick review
> For every `allow` in your file, imagine a bored user with the console open. Which names, fields, sizes and types can they send? If you don't know, that's the next rule to write.

Then test the refusals, because they are what break without anyone noticing. That's the next post.
