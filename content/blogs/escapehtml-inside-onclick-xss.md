---
title: "Why escapeHtml doesn't protect an onclick"
subtitle: "The browser undoes it before your code runs."
description: "Escaping a value for HTML isn't enough inside an inline event handler. See how the browser decodes it back into live code, and what to write instead."
date: 2026-11-18
topic: Web apps
demo: entity-eater
next: [strict-csp-netlify-static-site, firestore-security-rules-limit-writes]
---

I had an `escapeHtml` function, and I used it everywhere. In a security review of my own app, I still found a hole. The value was escaped, and it was still dangerous.

{{< demo "entity-eater" >}}Click the note, then try the nasty name. You can type your own too; it's only ever shown as text.{{< /demo >}}

## The code

```js
list.innerHTML += `
  <button onclick="openNote('${escapeHtml(note.name)}')">
    ${escapeHtml(note.name)}
  </button>`;
```

Now somebody names a note `x'); alert('hi`. `escapeHtml` turns each quote into `&#39;`, so the page contains:

```html
<button onclick="openNote('x&#39;); alert(&#39;hi')">
```

There's no quote in sight. It looks safe.

## What the browser does with it

An `onclick` goes through **two** readers, one after the other:

1. The **HTML parser** reads the attribute and decodes it. `&#39;` becomes `'` again. That's its job.
2. The **JavaScript engine** then runs the decoded text: `openNote('x'); alert('hi')`.

You protected the value from the first reader. The second one gets the original.

It isn't only an attack, either. A note called `Mum's list` breaks the button with a syntax error. If a user ever told you that "the button doesn't work for some items", look for an apostrophe.

## The fix: keep data out of code

Put the value in a `data-` attribute. It goes through only the HTML parser, so HTML escaping is the right protection there:

```js
list.innerHTML += `
  <button data-click="openNote" data-name="${escapeHtml(note.name)}">
    ${escapeHtml(note.name)}
  </button>`;

list.addEventListener('click', e => {
  const b = e.target.closest('[data-click="openNote"]');
  if (b) openNote(b.dataset.name);
});
```

Or build the element without any HTML string at all, and there's nothing to escape:

```js
const b = document.createElement('button');
b.textContent = note.name;
b.addEventListener('click', () => openNote(note.name));
list.append(b);
```

## Each place needs its own escaping

| Where the value goes | What protects it |
|---|---|
| Between tags | HTML escaping, or `textContent` |
| A quoted attribute | HTML escaping, quotes included |
| Inside `onclick` | Don't. Use `data-` and a listener |
| `href` | Check that it starts with `https:`. Escaping doesn't stop `javascript:` links |
| Inside `<script>` | Don't. Put it in a `data-` attribute |

> [!NOTE] Check your escapeHtml too
> It must replace `&`, `<`, `>`, `"` **and** `'`. Mine had a different gap: one label helper returned unknown values unescaped, because "that can't happen". It could.

## Find them in your code

```bash
grep -rnE 'on(click|change|input|submit)="[^"]*\$\{' src/
```

Every result is a value inside code. Once they're gone, a [strict CSP](/blogs/strict-csp-netlify-static-site/) keeps new ones from working at all.
