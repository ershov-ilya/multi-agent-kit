---
name: team-conventions
description: >-
  How {{vars.team_name}} works: where the tasks are, how to name branches and commits, what to check
  before review and when a task counts as done. Use when the agent takes a task from the tracker,
  creates a branch, prepares a commit or a pull request, or asks "how do we do things here".
metadata:
  version: "1.0.0"
---

# How we work

This is an example of a team skill. Replace the sections with your own rules and delete what you do not need.

## Tasks

- The source of tasks is the tracker: {{vars.tracker_url}}. The task number goes in the branch name and in the PR description.
- An unclear task — one clarifying question to the author, not a guess.

## Branches and commits

- Branch: `<type>/<number>-<short-name>`, for example `feat/123-login-by-code`.
- Commit: `<type>: <what and why>`; the types are `feat`, `fix`, `docs`, `refactor`, `test`, `chore`.

## Before review

1. Tests and the linter pass locally.
2. The PR description says what changed, how to check it, what was left out.
3. A change of a contract or of the architecture comes with an ADR.

## Done when

- The code is in main, CI checks are green.
- Documentation and the contract are updated in the same change.
- The task's author has confirmed the result.
