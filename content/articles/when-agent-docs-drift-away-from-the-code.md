---
title: "When the Docs Your AI Agent Reads Drift Away from the Code (and a 20-Line Check That Catches It)"
description: AI coding agents follow AGENTS.md and project docs literally. When those files fall behind the code, the agent learns the old architecture. A small CI script finds code names in Markdown that no longer exist, tested on Now in Android.
date: 2026-12-09
series: What Broke in Android - Engineering Notes
issue: 8
tags: [AI Agents, AGENTS.md, Documentation, CI, Navigation 3]
cover: cover.jpg
coverAlt: "Rules drift: the docs an AI agent reads fall behind the code. On the left, AGENTS.md and the docs still mention Navigation 2, NiaNavHost and TopLevelDestination; on the right, the Kotlin code already uses navigation3, NavDisplay and TopLevelNavItem; in the middle, a CI docs drift check reports 5 stale names."
---

**In short:** the files our AI agents read (AGENTS.md, CLAUDE.md, skills, project docs) age faster than the code, and agents trust them more than any human would. I found a clear example in Now in Android, Google's reference app. Below is a 20-line CI script that flags class names mentioned in Markdown that no longer exist in the Kotlin sources, the results when I ran it on Now in Android, and the one team rule that covers what a script cannot.

## Context

More and more of the code in our projects is written with an AI agent in the loop. Before it writes anything, the agent reads the instruction files that live next to the code: `AGENTS.md`, `CLAUDE.md`, a skills folder, the docs in the repo.

A human reads those files once, skims them, and keeps the parts that still make sense. An agent reads them at the start of every session and follows them. If a file says "we use library X", the agent writes code with library X.

That makes stale docs a new kind of bug. Before, an outdated page cost a new colleague an hour of confusion. Now it can cost a pull request full of code in the old style, written with total confidence.

## An example in Now in Android

[Now in Android](https://github.com/android/nowinandroid) is the reference app Google maintains to show modern Android development. It is a great project, and that is exactly why it makes a good example: if docs drift there, they drift everywhere.

The app has moved to Navigation 3. On `main` (commit `2982e63`, 20 October 2026), the version catalog includes `androidx.navigation3`, and `NiaApp` renders the screens with `NavDisplay`.

The docs still describe the old setup:

- `AGENTS.md`, line 14: *"Navigation is handled by Jetpack Navigation 2 for Compose"*.
- `docs/ModularizationLearningJourney.md`, lines 70 and 107: navigation is explained through `NiaNavHost` and `TopLevelDestination`, which no longer exist in the code. Today the same roles belong to `NavDisplay` inside `NiaApp` and to `TopLevelNavItem`.

Someone already noticed the first one: a [pull request that updates AGENTS.md to Navigation 3](https://github.com/android/nowinandroid/pull/2105) was opened in May. I prepared a fix for the learning journey doc too, but when I tried to open it, the repo limited new pull requests and issues to past contributors, a setting many popular projects use when they get more contributions than they can review. So my fix is waiting in my fork.

None of this is a criticism. Keeping docs in sync by hand is hard for any team. The point is that it does not stay in sync on its own, and now an agent is reading it.

## Two kinds of drift

Looking at these examples, I see two different problems:

1. **Name drift.** The doc mentions a class, function or file that was renamed or deleted (`NiaNavHost`). This is mechanical, so a script can find it.
2. **Claim drift.** The doc makes a statement that is no longer true ("we use Navigation 2"). Every word is still valid; only the meaning is wrong. A script will not catch this one reliably.

Name drift is the cheaper one to fix, so let's start there.

## A 20-line check for name drift

The idea: take every name written as code in Markdown (inside backticks or `<code>` tags), keep the ones that look like Kotlin types (`CamelCase` with at least two words, like `NiaNavHost`), and check that each one still appears in some `.kt` or `.kts` file.

```bash
#!/usr/bin/env bash
# Fails when a Markdown file mentions a code symbol that no longer exists in the Kotlin sources.
set -uo pipefail

allowlist=".doc-symbols-allowlist" # one name per line: library classes, build variants, placeholders
missing=0

for doc in $(git ls-files '*.md'); do
  # Take what sits inside `backticks` or <code></code>, keep CamelCase names like NiaNavHost.
  symbols=$(grep -oE '`[^`]+`|<code>[^<]+</code>' "$doc" \
    | grep -oE '\b[A-Z][a-z0-9]+([A-Z][a-z0-9]*)+\b' \
    | sort -u)
  for symbol in $symbols; do
    if [ -f "$allowlist" ] && grep -qx "$symbol" "$allowlist"; then
      continue
    fi
    if ! git grep -qw "$symbol" -- '*.kt' '*.kts'; then
      echo "$doc: '$symbol' is not in any .kt file"
      missing=1
    fi
  done
done

exit $missing
```

A few choices worth explaining:

- **Only names written as code.** Plain prose is ignored, so "Navigation" in a sentence does not count. Only `` `NiaNavHost` `` does.
- **Only names with two or more capitalized words.** Single words like `Hilt` or `Room` are usually libraries, not classes in your repo.
- **An allowlist.** Some names are real but don't live in your Kotlin code: classes from a library, build variants, placeholders in examples. You list them once, one per line.
- **`git grep`.** It only looks at tracked files and is fast. On Now in Android the whole run takes about 0.6 seconds.

Running it on every pull request takes a few lines of GitHub Actions:

```yaml
name: Docs drift
on: pull_request

jobs:
  check:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: ./scripts/check-doc-symbols.sh
```

## What it found in Now in Android

I ran the script on the same commit, without an allowlist. It reported 11 names. Five are real drift:

| File | Name in the docs | What the code has now |
|---|---|---|
| `docs/ModularizationLearningJourney.md` | `NiaNavHost` | `NavDisplay` inside `NiaApp` |
| `docs/ModularizationLearningJourney.md` | `TopLevelDestination` | `TopLevelNavItem` |
| `docs/ModularizationLearningJourney.md` | `TestDispatcherRule` | `MainDispatcherRule` |
| `docs/ArchitectureLearningJourney.md` | `GetUserNewsResourcesUseCase` | the use case is gone; user news resources are built in `CompositeUserNewsResourceRepository` |
| `README.md` | `BaselineProfileGenerator` | several `*BaselineProfile` classes in `benchmarks` |

The other six were not drift: `ComposeTestRule` (a Compose testing class, named in both `AGENTS.md` and `AGENT.md`), `MyTestClass` (a placeholder in an example, also in both files), `DemoDebug` (part of a build variant name) and `NewsFeed` (the docs mean the `NewsFeed.kt` file, whose code uses `newsFeed` and `NewsFeedUiState`, so the exact word never appears). Four lines in the allowlist, and the check reports only the five real ones.

And the `AGENTS.md` line that started all this? The script does not catch it. "Jetpack Navigation 2 for Compose" is plain prose, not a code name. That is claim drift, and it needs something else.

## A rule for claim drift

For claims, the best tool I know is still a habit, written down where everyone sees it:

> If you change the architecture, update the agent docs in the same pull request.

Two cheap ways to make it stick:

- **A checkbox in the pull request template:** "Did this change make any statement in AGENTS.md or docs/ wrong?"
- **The reviewer owns it too.** When a PR touches navigation, DI or the module structure, the review includes a look at the agent docs.

It is the same discipline we already have for tests. Nobody merges a refactor that breaks the tests; the docs your agent reads deserve the same treatment.

## One place for the rules

At DevFest Alps in Turin, Emiliano Pisu gave a talk that went one step further. His point: rules for agents should not be scattered across prompts and per-developer files, because every copy drifts on its own. Keep one rule set in one place, and let every agent read from there.

His project, [rule-mcp](https://github.com/pixu1980/rule-mcp), is an MCP server built around that idea. It routes a request to the right skill, serves that skill's rules and templates, and checks the generated code with guardrails, without calling an LLM for those steps. Whether you use it or not, the idea holds: the fewer copies of your rules exist, the fewer places they can drift.

## What I learned

- The files your agents read are code now. They need review, ownership and checks like any other code.
- Drift is not a sign of a careless team. It happens in the best projects, because nothing forces those files to change when the code does.
- Name drift is cheap to catch automatically. Start there.
- Claim drift needs a team rule, and a PR template is the simplest place to put it.

**TL;DR:** AI agents trust AGENTS.md and project docs more than people do, so stale docs now turn into stale code. A 20-line script that checks code names in Markdown against your Kotlin sources found five real cases of drift in Now in Android in under a second. For statements that a script cannot check, add one rule: whoever changes the architecture updates the agent docs in the same pull request.

## References

- [Now in Android on GitHub](https://github.com/android/nowinandroid)
- [Now in Android pull request #2105: Align agent guidance with Navigation 3](https://github.com/android/nowinandroid/pull/2105)
- [rule-mcp by Emiliano Pisu](https://github.com/pixu1980/rule-mcp)
