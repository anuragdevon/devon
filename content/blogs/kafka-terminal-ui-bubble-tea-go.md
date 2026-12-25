---
title: "Build a Kafka terminal UI in Go with Bubble Tea"
subtitle: "And the two mistakes I made in mine."
description: "How Bubble Tea's loop works, why slow calls freeze the screen, how to stream Kafka messages into a terminal app, and two bugs from my own first version."
date: 2026-12-10
topic: Go
demo: frozen-terminal
next: [write-a-query-language-in-go, go-timeouthandler-cors-error]
---

To look inside Kafka without opening a web tool, I built [kafkatui](https://github.com/anuragdevon/kafkatui), a terminal app in Go. It uses [Bubble Tea](https://github.com/charmbracelet/bubbletea) for the screen and [franz-go](https://github.com/twmb/franz-go) for Kafka.

One idea explains most of the work, and most of the bugs.

{{< demo "frozen-terminal" >}}Load messages and press ↓ while you wait. Then run the same call in a Cmd.{{< /demo >}}

## The loop

A Bubble Tea app is one value with three methods:

- **`Init`** starts the first work.
- **`Update`** receives a message, such as a key press, and changes the state.
- **`View`** turns the state into text.

`Update` handles **one message at a time**. While it runs, nothing else happens: no keys, no spinner, no redraw. So `Update` must never wait for anything.

## Slow work goes in a command

A command is just a function that returns a message. Bubble Tea runs it in the background and passes the result to `Update`:

```go
type topicsLoaded struct {
    topics []Topic
    err    error
}

func (a *App) loadTopics() tea.Msg {
    topics, err := a.client.ListTopics(a.ctx)
    return topicsLoaded{topics, err}
}

func (a *App) Update(msg tea.Msg) (tea.Model, tea.Cmd) {
    switch msg := msg.(type) {
    case tea.KeyMsg:
        if msg.String() == "r" {
            a.loading = true
            return a, a.loadTopics    // no (), we hand over the function
        }
    case topicsLoaded:
        a.loading = false
        a.topics, a.err = msg.topics, msg.err
    }
    return a, nil
}
```

Change the state only in `Update`, never inside a command. Commands run in parallel, so that would be a data race.

## Mistake 1: a stream that nobody listened to

A command returns **one** message, but a Kafka stream has no end. In my first version, a command started the stream, pushed messages into a channel, and returned. Nothing ever read from that channel, so live messages never appeared on the screen.

The pattern that works is a command that waits for one message, and is started again after each one:

```go
func waitForMessage(ch <-chan Message) tea.Cmd {
    return func() tea.Msg {
        m, ok := <-ch
        if !ok {
            return streamClosed{}
        }
        return newMessage{m}
    }
}

case newMessage:
    a.messages = append(a.messages, msg.Message)
    return a, waitForMessage(a.ch)    // ask for the next one
```

Give each stream its own `context`, and cancel it when the user leaves the view. Otherwise every topic you open leaves a consumer running.

## Mistake 2: waiting for 100 messages in a topic that has 7

To show the latest messages, I started a little before the end of each partition and read until I had 100. On a quiet topic that never happens, and the call waits forever.

Stop when you reach the end offset that you saw at the start. A time limit is the simple safety net:

```go
ctx, cancel := context.WithTimeout(ctx, 3*time.Second)
defer cancel()

for len(messages) < limit {
    fetches := client.PollFetches(ctx)
    if ctx.Err() != nil {
        break    // show what we have
    }
    fetches.EachRecord(func(r *kgo.Record) {
        messages = append(messages, toMessage(r))
    })
}
```

> [!NOTE] Still in the repo
> I found both of these while rereading the code for this post, and kafkatui still has them as I write. If you copy from it, copy the versions above.

## Two Kafka details

- **The end offset isn't the message count.** Old messages get deleted, so use the end offset minus the start offset. Even that is an estimate for compacted topics.
- **Lag is per partition.** Add up the end offset minus the committed offset for each one. The `kadm` package in franz-go has `CalculateGroupLag` for this.

## Start small

Build one list with one command that loads it, and get the loading, error and empty states right. Every other screen is a copy of that shape. If the app ever feels stuck, search `Update` for something that waits.
