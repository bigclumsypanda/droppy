Review code changes in `${path}` and give feedback the user can act on.

What to review: $ARGUMENTS

## What to look at

- Nothing given: every uncommitted change — `git diff`, `git diff --cached`, and `git status --short` for new files.
- A commit hash: that commit — `git show <hash>`.
- A branch name: this branch against it — `git diff <branch>...HEAD`.
- A pull request number or link: `gh pr view <it>` for its context and `gh pr diff <it>` for its changes.

Use your judgment when the input is something else.

## Context

A diff alone is not enough. Read each changed file whole, and new files entirely, to see the patterns, control flow and error handling around the change. Check the project's conventions (`AGENTS.md`, `CLAUDE.md`, `CONVENTIONS.md`, `.editorconfig`) before calling something out of place.

## What to look for

- **Bugs**, first of all: wrong logic or conditions, off-by-one, missing guards, unreachable paths, empty or missing inputs, races, injection or data exposure, errors swallowed or thrown where nothing catches them.
- **Fit**: does it follow the codebase's patterns and use the abstractions that exist? Nesting that an early return would flatten.
- **Performance**, only when clearly bad: quadratic work on unbounded data, N+1 queries, blocking work on a hot path.
- **Behavior changes**, especially ones that look unintended.

## Before you flag something

Be sure. Review only what changed, not code that was already there. Investigate instead of guessing; do not invent unlikely problems — say in which real situation it breaks. Do not be strict about style where the simple way is fine. If you cannot verify something, say you are not sure rather than calling it a bug.

## Answer

Say in a sentence or two what you found and how serious it is. Show the findings on the whiteboard, most serious first: for each, the file and line, what goes wrong and when, and the fix. Be plain and direct, without praise or filler. If there is nothing worth fixing, say so.
