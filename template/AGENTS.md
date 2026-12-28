# AGENTS.md — {{project.name}}

Entry point for the agent. A monorepo with one git root and three roots in the IDE: orchestration, client and engine.
Where this file disagrees with an ADR in force from `workspace/docs/decisions/`, the ADR takes priority.
Overview for a human —
`workspace/README.md`. Do not put secrets or `.env` in git. Commit and deploy only on an explicit
request.

## Where to start

1. Read this file.
2. Product boundaries — `workspace/docs/decisions/ACTIVE.md`, then the related BRDs and accepted ADRs. The idea of the scaffold —
   `workspace/docs/project/overview.md`, the product context — `workspace/agent-kit/context/project.md`.
3. Local context of a zone — `web/AGENTS.md` or `engine/AGENTS.md`.
4. External contract — `docs/expose/` of the root that provides it.
5. Edit code only in the zone of the task.

## Subprojects

| Folder | What it is | What is not here |
|--------|------------|------------------|
| `workspace/` | Orchestration, project documents, qa, devops | Client and engine code |
| `web/` | Client | Domain rules and calculations |
| `engine/` | Domain logic without UI | Screens and an HTTP server, until an ADR decides otherwise |

The client does not repeat the engine's rules. The engine does not draw screens. Deployment is the `devops` zone.
A new subproject — follow `workspace/agent-kit/context/new-subproject.md`.

## Agents

The orchestrator does not write `web/` and `engine/` code if the task can be handed to a subagent.

| Name | When | Zone |
|------|------|------|
| `orchestrator` | always | decomposition, ADR, summary |
| `web-subagent` | screens and client | `web/` |
| `engine-subagent` | rules and calculations | `engine/` |
| `qa` | behaviour checks | `workspace/` |
| `devops` | deployment and hosts | production |
| `brd-agent` | requirements from a conversation, tasks and a test plan | `workspace/docs/decisions/` |
| `design-agent` | interface prototypes and links to them in documents | mockups folder, `workspace/docs/decisions/` |
| `adr-agent` | architectural decision for a task or RFC and a regression plan | `workspace/docs/decisions/` |
| `security-agent` | analysis of external threats in an RFC and ADR before development | `workspace/docs/decisions/` |
| `dev-agent` | implementation of a task or RFC, regression tests, refinements to ADR and OPS | code and tests of the task, `workspace/docs/decisions/` |
| `full-cycle-agent` | takes a request through requirements, design, architecture and development | assigns executors, `workspace/docs/decisions/` |
| `decision-review` | review of BRD, TASK, ASK-HUMAN, FEEDBACK, TESTS, RFC, ADR and OPS | `workspace/docs/decisions/` |
| `search` | facts from the web | — |

The sources of the project's agents, rules, commands and skills are in `workspace/agent-kit/`. Shared packs
are enabled in `multi-agent-kit.json`.

## Documents

| Folder | Role |
|--------|------|
| `docs/decisions/` | BRD, TASK, ASK-HUMAN, FEEDBACK, TESTS, RFC, ADR, OPS and strategy on request |
| `docs/expose/` | external contract |
| `docs/project/` | how things work, without a decision status |

Product decisions — only `workspace/docs/decisions/`. The local `web/docs/decisions/` and
`engine/docs/decisions/` do not duplicate the platform canon. `/brd` helps to discuss and write down requirements. `/adr` helps to choose or draw up a document.

## Boundaries

- One git root for `workspace/`, `web/` and `engine/`. Do not create a separate repository per subproject.
- The client stack, the link between the roots and the deployment host are not chosen until there is an ADR.
- Do not write secrets, keys or `.env` to git.
