---
title: workspace
status: accepted
implementation: done
supersedes: []
---

# ADR-0001: workspace boundaries

## Context

A monorepo with several roots in the IDE is needed: the orchestrator separate from the code, the client separate from the engine,
one git for all roots.

## Decision

1. `workspace/` — orchestrator, qa, devops, ADR/RFC/OPS. There is no client or engine code here.
2. `web/` — the only source of screens and client behaviour.
3. `engine/` — the only source of domain rules. No UI. Do not start an HTTP server here until
   a separate ADR decides otherwise.
4. Open `workspace/{{project.name}}.code-workspace`: the folders `workspace`, `web`, `engine` of one
   repository.
5. The scaffold does not initialise an application: there are no client or engine sources.
6. Agents: `orchestrator`, `web-subagent`, `engine-subagent`, `qa`, `devops`.

## Consequences

The orchestrator does not write code in `web/` and `engine/`. The client does not become a second source of rules. A new
area is added as a sibling folder following `workspace/agent-kit/context/new-subproject.md`, in the same git.
Do not put secrets in git.
