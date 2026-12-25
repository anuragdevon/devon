---
title: "Write a small query language in Go"
subtitle: "A lexer, a parser and an evaluator, with no libraries."
description: "Turn text like level = error AND status >= 500 into working code. Each part explained in short Go snippets, with a live version you can type into."
date: 2026-12-07
topic: Go
demo: query-tree
next: [kafka-terminal-ui-bubble-tea-go, go-timeouthandler-cors-error]
---

`grep` finds text. It can't easily answer "errors from payments with a status of 500 or more". For that I wrote [logq](https://github.com/anuragdevon/logq), a small command-line tool with its own query language.

A query language sounds like a big project. The core is about 800 lines of Go, and the idea fits in one post.

{{< demo "query-tree" >}}Type a query, and watch the tree and the matching lines change. Then compare the versions with and without brackets.{{< /demo >}}

## Three steps

```text
text  →  tokens  →  tree  →  true or false for each line
      lexer      parser   evaluator
```

## Step 1: the lexer cuts the text into words

It walks through the text once and names each piece:

```go
switch ch := l.input[l.pos]; {
case ch == '=':
    l.emit(EQ, "=")
    l.pos++
case ch == '>' && l.peek() == '=':
    l.emit(GTE, ">=")
    l.pos += 2
case ch == '>':
    l.emit(GT, ">")
    l.pos++
case ch == '"':
    // read until the closing quote
case unicode.IsLetter(rune(ch)):
    // read a word; AND, OR and NOT become keywords
}
```

Check `>=` before `>`. In the other order you'd get `>` followed by a stray `=`.

Keep each token's position as well. You'll want it for error messages.

## Step 2: the parser builds a tree

What does `a OR b AND c` mean? By convention, `AND` holds tighter than `OR`, so it's `a OR (b AND c)`.

You get this by writing **one function for each level**, where each one calls the next tighter level:

```go
func (p *parser) parseOr() (Expr, error) {
    left, err := p.parseAnd()
    if err != nil {
        return nil, err
    }
    for p.current().Type == OR {
        p.next()
        right, err := p.parseAnd()
        if err != nil {
            return nil, err
        }
        left = &OrExpr{left, right}
    }
    return left, nil
}
```

`parseAnd` looks the same and calls `parseNot`. `parseNot` calls `parsePrimary`, which reads `field = value`.

Brackets are the nice part. When `parsePrimary` sees `(`, it calls `parseOr` and starts again from the top:

```go
if p.current().Type == LPAREN {
    p.next()
    inner, err := p.parseOr()
    if err != nil {
        return nil, err
    }
    return inner, p.expect(RPAREN)
}
```

This style is called *recursive descent*. Many real compilers use it.

> [!WARNING] Check that you reached the end
> After parsing, make sure no tokens are left. Otherwise `level = error banana` runs, silently ignores `banana`, and gives a confident wrong answer.

## Step 3: the evaluator walks the tree

```go
func eval(e Expr, line Line) bool {
    switch e := e.(type) {
    case *AndExpr:
        return eval(e.Left, line) && eval(e.Right, line)
    case *OrExpr:
        return eval(e.Left, line) || eval(e.Right, line)
    case *NotExpr:
        return !eval(e.Expr, line)
    case *CompareExpr:
        return compare(line.Field(e.Field), e.Op, e.Value)
    }
    return false
}
```

Go's `&&` and `||` stop early, so your language does too, for free.

## The decisions nobody warns you about

The parser follows a known recipe. These questions don't have one:

- **Is `status > 99` about numbers or text?** As text, `"500"` is smaller than `"99"`. I compare as numbers when both sides look like numbers, and as text otherwise.
- **What if the field is missing?** In logq, `level != debug` is false for a line that has no `level`. The other answer is also reasonable. Pick one and write it down.
- **Does upper case matter?** For logs, `ERROR` and `error` should match.
- **What does the error say?** "Unexpected token at position 14" is fine for you. "I need a value after =" is better for everybody.

## Do you need this?

If your users are programmers, look at [expr](https://github.com/expr-lang/expr) or CEL first. Write your own when the language is tiny and you want full control of the words and the errors, or when you want to finally understand how parsers work. That was my reason, and it was worth it.
