---
title: "The CORS error that was really a Go timeout"
subtitle: "Check the order of your middleware."
description: "A slow request showed up in the browser as a CORS error. The cause was http.TimeoutHandler wrapped around the CORS middleware. How to spot it and fix it."
date: 2026-12-01
topic: Go
demo: raincoat
next: [run-github-actions-only-on-label, write-a-query-language-in-go]
---

A browser test failed with a CORS error. CORS was set up correctly, and every other request worked. I could have spent a day on the CORS settings, and they weren't the problem at all.

{{< demo "raincoat" >}}Send a slow request with each order. Then try a fast one, and see why this hides so well.{{< /demo >}}

## What happened

The Go server was wrapped like this:

```go
handler := withCORS(mux)
srv := &http.Server{
    Handler: http.TimeoutHandler(handler, 10*time.Second, `{"error":"timeout"}`),
}
```

When a request takes too long, `http.TimeoutHandler` replies by itself with a 503. It throws away what the inner handler has prepared so far, and that includes its headers. The CORS headers were set inside. So the 503 went out without them.

The browser then did its job. It got a reply from another origin with no permission to read it, so it hid the reply and reported a CORS error. The real message, "timeout", was there all along, and no code in the page could see it.

## The fix

Put CORS on the outside, so that every reply passes through it:

```go
handler := withCORS(
    withLogging(
        http.TimeoutHandler(mux, 10*time.Second, `{"error":"timeout"}`)))
```

Now a timeout reaches the page as a 503 that it can read, and it's in the logs too.

The rule is simple. **Anything that can answer by itself must sit inside CORS.** That covers timeouts, rate limits, sign-in checks and panic recovery.

## Test it

```go
func TestTimeoutKeepsCORSHeaders(t *testing.T) {
    slow := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
        <-r.Context().Done()
    })
    h := withCORS(http.TimeoutHandler(slow, 10*time.Millisecond, "timeout"))

    req := httptest.NewRequest("GET", "/", nil)
    req.Header.Set("Origin", "https://app.example.com")
    rec := httptest.NewRecorder()
    h.ServeHTTP(rec, req)

    if rec.Code != http.StatusServiceUnavailable {
        t.Fatalf("status = %d, want 503", rec.Code)
    }
    if rec.Header().Get("Access-Control-Allow-Origin") == "" {
        t.Fatal("the timeout reply lost its CORS header")
    }
}
```

## Then fix why it was slow

The timeout was a symptom. When a match with eight players ended, all eight browsers asked the server to record it. Each request ran one database transaction **per player**. That's 64 transactions fighting over the same eight documents.

Two changes fixed it:

- One transaction now records everybody. A request that finds the match already recorded returns at once.
- Requests that arrive together share a single run, using `singleflight`:

```go
_, err, _ := group.Do(matchID, func() (any, error) {
    return nil, store.Record(ctx, match)
})
```

> [!WARNING] A catch with singleflight
> Everyone shares the first caller's `ctx`. If that person closes the tab, the work is cancelled for all of them. Use `context.WithoutCancel(ctx)` with its own timeout inside.

## How to tell a fake CORS error from a real one

1. **Does it fail every time?** A wrong setting always fails. If it fails only sometimes, suspect an error reply without headers.
2. **Look at the status** in the Network tab. A 502, 503 or 504 with a CORS message means the server, or something in front of it, answered early.
3. **Ask with curl**, which doesn't care about CORS: `curl -i -H "Origin: https://app.example.com" https://api.example.com/slow`.

Load balancers and proxies do this too. Their own error pages don't have your headers either.
