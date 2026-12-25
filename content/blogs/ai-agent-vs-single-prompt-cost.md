---
title: "AI agent or one prompt? I measured both"
subtitle: "The agent didn't win on accuracy."
description: "I built an agent to find the cause of outages, then compared it with one plain prompt. Accuracy was about the same. The cost depended on the size of the system."
date: 2026-12-25
topic: AI agents
demo: big-appetite
next: [resume-ai-agent-after-crash-sqlite, human-approval-for-ai-agent-actions]
---

I built an AI agent that investigates outages step by step. It solved 33 of 36 test runs, and I was pleased. Then I gave the same evidence to the same model in **one plain prompt**. It solved 31 of 36, for a quarter of the price.

{{< demo "big-appetite" >}}Pick a system size and let both look for the cause. The costs and scores are my real results.{{< /demo >}}

## The setup

I made a small demo shop with five services, and 12 ways to break it. Each outage was recorded once, so both sides saw exactly the same data.

- **The agent** gets the alert, then chooses what to read: these logs, that metric, this deploy.
- **The single prompt** gets an overview of everything at once, with the same advice on method.

Both used Claude Haiku. A run counts as solved only if the service, the cause and the evidence are all right. Plain code does the marking, and no model judges another.

## The results

| Services | Agent solved | Agent cost | One prompt solved | One prompt cost |
|---|---|---|---|---|
| 5 | 33 of 36 | $0.016 | 31 of 36 | $0.004 |
| 20 | 11 of 12 | $0.016 | 12 of 12 | $0.010 |
| 35 | 11 of 12 | $0.016 | 10 of 12 | $0.084 |

Costs are estimates for one investigation, from list prices.

**Accuracy:** too close to call at every size. A gap of one or two runs is noise.

**Cost:** the agent's stayed flat, because it reads only what it needs. The single prompt grew with the system, and at 35 services it cost about five times as much as the agent.

Part of that jump is a pricing step. With this model, each token costs five times more once a prompt passes 100,000 tokens. The agent sends many smaller prompts and never crosses that line. With another model, the crossover would be somewhere else.

## So when is an agent worth it?

Start with one good prompt. Move to an agent when:

- what's worth reading **no longer fits cheaply** in one prompt
- the next thing to read **depends on** what you just found
- the task has to **act**, not only answer

If none of these is true, an agent gives you more parts, more waiting and more ways to fail, for the same answer.

## How to run your own comparison

Without the simple version next to it, my 33 of 36 would have looked like a success story. These habits kept me honest:

1. **Build the simple version properly.** Give it the same data and the same hints. A weak rival proves nothing.
2. **Freeze both before the final runs.** Otherwise you keep tuning the one you like.
3. **Write your predictions down first.** I predicted that the single prompt would get worse in bigger systems. The results didn't support that, and I'd have been tempted to forget I said it.
4. **Check the marking.** My answer key rejected some fixes that worked when I tried them.
5. **Compare cost fairly.** My tool added a caching fee to the single prompt that it wouldn't normally pay. Removing it made my agent look worse, and it was right to remove it.

## What this doesn't show

These were 12 staged outages, and they were fairly clear-cut. A simple keyword rule, written afterwards, also finds the cause in all 12. The extra services in the bigger tests were generated, and healthy. Real systems are messier, often with several suspects at once.

So don't read it as "agents solve 9 in 10 outages". Read it as a reason to try the boring version first, and to measure it before you build the exciting one.
