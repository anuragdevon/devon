---
title: "Human approval for AI agent actions"
subtitle: "Approve the exact change, not the idea."
description: "A yes button isn't enough. An approval has to name one system and one exact change, and the system itself has to check it. Lessons from an agent that fixes outages."
date: 2026-12-25
topic: AI agents
demo: exact-approval
next: [resume-ai-agent-after-crash-sqlite, ai-agent-vs-single-prompt-cost]
---

My outage agent can suggest a fix, but a person must approve it before anything changes. My first version asked "Roll back this service?", waited for a yes, and ran it.

A review showed that this wasn't enough. The yes was real, but it could end up covering something the person never saw.

{{< demo "exact-approval" >}}Approve the fix, ship a new release, then run it. Try both kinds of approval.{{< /demo >}}

## Two ways a yes goes wrong

**The world moves.** You approve "roll back" while version 3.8.0 is broken. Before it runs, a colleague ships 3.9.0 with a proper fix. "Roll back" now means going from 3.9.0 to the broken 3.8.0. The words are the same, and the effect is the opposite.

**The target changes.** You approve a fix for one system. The agent crashes, and somebody restarts it pointed at a different one. The approval is still in the journal, so it runs there too.

## Approve the whole change

An approval should record everything that decides the effect:

```json
{
  "system": "shop-eu",
  "action": "rollback",
  "service": "payments",
  "from": "3.8.0",
  "to": "3.7.3",
  "key": "fix-9c41…"
}
```

Show exactly this to the person: *payments on shop-eu, from 3.8.0 to 3.7.3*. If you can't show the "from" and "to", the person can't really judge it.

## Let the target check it

The agent checking its own approval isn't enough. There's a gap between the check and the action, and things change in that gap.

So send the expected state along, and let the system refuse:

```go
func (s *Shop) Rollback(req Rollback) error {
    s.mu.Lock()
    defer s.mu.Unlock()

    if s.done[req.Key] {
        return nil                      // a repeat, already done
    }
    if s.version != req.From || s.previous != req.To {
        return ErrPlanChanged           // ask the person again
    }
    s.version = req.To
    s.done[req.Key] = true
    return nil
}
```

The check and the change happen under one lock, so nothing can slip between them. The key makes a repeat harmless.

## Keep the list of actions short

My agent can't run a command. It can only pick from a few typed actions, such as "roll back" and "set this config value". Go code checks that the service exists and that the value is really different.

Free text such as `kubectl …` is hard to review, and small differences are easy to miss. A short list of actions is easy to read and easy to refuse.

## "I don't know" is an answer

If the connection drops after the fix is sent, did it run? Maybe. A half-finished change is **unknown**, not "failed".

The agent asks the system whether it knows that key. If nobody can tell, it stops and hands over to a person. Trying again "just in case" is how a small outage grows.

## Don't celebrate too early

At first, two good health checks in a row meant "recovered". But a service that crashes every 25 seconds looks healthy between crashes. A fix that did nothing could pass.

Now the alert must stay clear for 40 seconds. The right number for you is **longer than the cycle of the fault**.

> [!TIP] A checklist for the yes button
> - Does it name one system and one exact change?
> - Does the target check it, at the moment it runs?
> - Is a repeat harmless?
> - What happens if the answer never comes back?
> - How long must things stay good before you call it fixed?

I tested this in a small demo shop that I break on purpose, not on a real company's systems. But the questions are the same for any agent that can press a button.
