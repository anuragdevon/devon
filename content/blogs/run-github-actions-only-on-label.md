---
title: "Run GitHub Actions only when a label is added"
subtitle: "And still block untested merges."
description: "Running full CI on every push wastes minutes. Start it with a label instead, and use a commit status so that nothing merges untested. Copy-paste workflow included."
date: 2026-12-04
topic: CI
demo: sticker-ci
next: [test-firestore-security-rules-in-ci, go-timeouthandler-cors-error]
---

My full test run starts several real browsers and takes minutes. I push small commits often: fix a typo, rename a thing, try again. Running everything on each push used up my free minutes for nothing.

Now CI runs when I add a label called `run-ci`, and nothing can merge without it.

{{< demo "sticker-ci" >}}Push a few commits in each mode and compare the minutes.{{< /demo >}}

## The trigger

```yaml
name: CI
on:
  pull_request:
    types: [labeled]
  push:
    branches: [main]

permissions:
  contents: read

concurrency:
  group: ci-${{ github.event.pull_request.number || github.ref }}-${{ github.event.label.name || 'push' }}
  cancel-in-progress: true

jobs:
  gate:
    if: github.event_name == 'push' || github.event.label.name == 'run-ci'
    runs-on: ubuntu-latest
    permissions: { pull-requests: write, issues: write }
    steps:
      - if: github.event_name == 'pull_request'
        run: gh pr edit "$PR" --remove-label run-ci
        env:
          GH_TOKEN: ${{ github.token }}
          GH_REPO: ${{ github.repository }}
          PR: ${{ github.event.pull_request.number }}

  test:
    needs: gate
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: npm ci && npm test
```

The first job takes the label off again. That way, adding it is like pressing a button, and you can press it again after the next push.

The label's name is part of the `concurrency` group for a reason. Without it, adding a label such as `bug` in the middle of a run would cancel your tests.

## The trap: skipped means passed

You might now make `test` a required check, and think you're done. But GitHub treats a **skipped** job as passing. Add any other label, all the jobs are skipped, and the pull request can merge without a single test.

So don't require the job. Require a **commit status** that only a real, successful run can create:

```yaml
  report:
    if: always() && needs.gate.result == 'success'
    needs: [gate, test]
    runs-on: ubuntu-latest
    permissions: { statuses: write }
    steps:
      - run: |
          if [ "$OK" = true ]; then state=success; else state=failure; fi
          gh api "repos/$GITHUB_REPOSITORY/statuses/$SHA" \
            -f state=$state -f context=ci-passed
          [ "$state" = success ]
        env:
          GH_TOKEN: ${{ github.token }}
          SHA: ${{ github.event.pull_request.head.sha || github.sha }}
          OK: ${{ !contains(needs.*.result, 'failure') && !contains(needs.*.result, 'cancelled') && !contains(needs.*.result, 'skipped') }}
```

Then, in the branch rules for `main`, require the status `ci-passed`.

A status belongs to **one commit**. Push again and the new commit has no status, so the merge is blocked until you test that exact version.

## Good to know

- **Required checks need a paid plan for private repositories.** Without one, the status still shows, but it can't stop you. One of my private repos works like that, and I check it by eye.
- **Pull requests from forks** get a read-only token, so the label can't be removed and the status can't be written. This setup suits your own repos and private teams.
- **`main` still runs on every push.** The label saves minutes on work in progress, and the final result is always tested.
- **Use the pull request's `head.sha`.** In a `pull_request` run, `github.sha` is a temporary merge commit, and a status there does nothing.

## Is it worth it?

If your CI finishes in a minute, no. Run it on every push and enjoy the simplicity. It pays off when a run is slow or costs money, and you commit in small steps.
