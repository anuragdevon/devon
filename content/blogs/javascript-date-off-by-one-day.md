---
title: "JavaScript date is off by one day: stop using toISOString()"
subtitle: "It answers for London, not for your user."
description: "toISOString().slice(0, 10) gives the UTC date, which is yesterday for part of the day in India. The fix, the month-end version of the bug, and a test that catches both."
date: 2026-11-26
topic: Web apps
demo: two-calendars
next: [drive-headless-chrome-without-puppeteer, onsnapshot-overwrites-local-edits]
---

In my expense app, anything added just after midnight was filed under the day before. On the 1st, it even landed in the previous month. In the daytime everything was right, and that's when I test.

{{< demo "two-calendars" >}}Drag the time, or play the whole day, and watch the two calendars.{{< /demo >}}

## The line that causes it

```js
const today = new Date().toISOString().slice(0, 10);
```

It's short, it's in many answers online, and it gives the date in **UTC**. India is five and a half hours ahead of UTC. So from midnight until 05:30, it returns yesterday.

West of London it's the other way round. In New York, it returns tomorrow for the last few hours of the evening.

## The fix

Ask for the parts in the user's own time zone:

```js
function localDate(d = new Date()) {
  const pad = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
```

If you need the date in one fixed place, such as an office, name the zone:

```js
new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
```

The `en-CA` format happens to be `YYYY-MM-DD`.

## The same bug when you read a date

```js
new Date('2026-10-01');        // midnight in UTC
new Date('2026-10-01T00:00');  // midnight where the user is
```

The first form becomes 30 September for anyone west of London. If you store a plain date, build it from its parts:

```js
const [y, m, d] = '2026-10-01'.split('-').map(Number);
const date = new Date(y, m - 1, d);
```

## Its cousin: the 31st of a short month

My routines app had a different date bug. "Every month on the 31st" skipped every month with 30 days:

```js
new Date(2026, 10, 31);   // November has 30 days, so this is 1 December
```

JavaScript doesn't complain. It rolls over into the next month. Work out the last day first, and stay inside it:

```js
function monthDate(year, month, day) {
  const last = new Date(year, month + 1, 0).getDate();   // day 0 = last day of the month before
  return new Date(year, month, Math.min(day, last));
}
```

The same function handles 29 February in a normal year.

> [!TIP] Which one do I store?
> For something that happened at a moment, such as a message, store the timestamp. For something that belongs to a day, such as an expense or a birthday, store the text `2026-10-01`, and never turn it into a timestamp.

## A test that catches it

Your computer's time zone hides this bug, and so does CI, which usually runs in UTC. Set the zone before you create any date, and pass the time in:

```js
process.env.TZ = 'Asia/Kolkata';

test('just after midnight in India, today is the new day', () => {
  const at = new Date('2026-09-30T19:30:00Z');   // 01:00 on 1 October in India
  assert.equal(localDate(at), '2026-10-01');
});
```

Run the same file again with `America/Los_Angeles`. If your functions accept the time as an argument, as `localDate` does, tests like this take a minute to write.
