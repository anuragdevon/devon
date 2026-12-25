---
title: "Resume an AI agent after a crash with SQLite"
subtitle: "Write down each step before you take the next one."
description: "Agents run for minutes and pay for every call. An append-only journal in SQLite lets a new process continue where a killed one stopped. The table, the loop and the limits."
date: 2026-12-24
topic: AI agents
demo: stair-robot
next: [human-approval-for-ai-agent-actions, ai-agent-vs-single-prompt-cost]
---

I'm building an agent that investigates outages. It reads logs, metrics and recent changes one step at a time, and each step is a paid call to a model. If the process dies at step 9, I don't want to pay for steps 1 to 8 again.

So I test it by killing it, with `kill -9`, in the middle of its work.

{{< demo "stair-robot" >}}Start the agent and kill it halfway. Restart it. Then try the same without a journal.{{< /demo >}}

## Save events, not state

The obvious idea is to save the agent's memory after every step. I save a list of **what happened** instead, and never change it:

```sql
CREATE TABLE events (
  run  TEXT    NOT NULL,
  seq  INTEGER NOT NULL,
  at   INTEGER NOT NULL,
  kind TEXT    NOT NULL,   -- started, asked, answered, tool_result, finished
  data TEXT    NOT NULL,   -- JSON
  PRIMARY KEY (run, seq)
) STRICT;

CREATE TRIGGER events_no_update BEFORE UPDATE ON events
  BEGIN SELECT RAISE(ABORT, 'the journal is append-only'); END;
```

To resume, read the events in order and rebuild the state. A fresh run and a resumed run use the same code, so there's no special "recovery" path that only runs on a bad day.

You also get a full history for free: every question, every answer, in order.

## The loop

```go
for {
    state := rebuild(journal.Events(run))
    if state.Done {
        return state.Report
    }

    journal.Append(run, Asked{Step: state.Next})
    answer := model.Call(ctx, state.Prompt())
    journal.Append(run, Answered{answer})

    result := tools.Run(answer.Action)       // read-only
    journal.Append(run, ToolResult{result})
}
```

One line goes in before the work, and one after. If the process dies between them, the journal shows a question without an answer, and the new process asks again.

## Be honest about the promise

If the process dies after the model has answered, but before the answer is saved, that call is repeated. You can't fully avoid this. The model and your database can't commit together.

So the promise is **at least once**, not exactly once. For reading logs, that's fine. It costs one extra call.

For actions that change something, it isn't fine. There, each action needs its own key that stays the same after a restart:

```go
key := sha256(run, action, target, value)
```

The system that receives it remembers the key and ignores a repeat. If that system can't do this, stop and ask a person. Don't guess.

## Two processes, one run

After a crash, you might start the agent twice by accident. A small lease prevents a mess:

- To work on a run, a process claims it for 15 seconds, and keeps renewing the claim.
- Each claim gets a higher number than the last one.
- Every write carries that number, and writes with an old number are refused.

The number matters because a process can freeze, lose its claim, wake up, and carry on as if nothing had happened.

## SQLite settings that matter

```text
journal_mode = WAL     -- readers don't block the writer
synchronous  = FULL    -- a saved step survives a power cut
busy_timeout = 10000   -- wait for a lock, don't fail at once
```

Do you need a workflow engine? If you have many machines and many kinds of jobs, probably. For one agent on one computer, one table was enough, and I can open it with any SQLite viewer.

## Test it with a real kill

A polite shutdown proves nothing, because your cleanup code gets to run. Start the agent as a separate process, send `SIGKILL` at different moments, start it again, and check that it finishes with nothing done twice.

> [!TIP] Laptops sleep
> My runs also failed for a sillier reason: the computer went to sleep, and the time limit ran out. I now add up the time spent on calls, not the time on the wall clock.
