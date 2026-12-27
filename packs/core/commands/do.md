---
description: Move on to implementing the given task or ADR
---

# /do

Move on to implementation. The user names a task, an ADR (Architecture Decision Record — a record of
an architectural decision) or a list of files.

1. Read the project context `{{mak.local}}/context/project.md`, if it exists, and the decisions and
   notes related to the task.
2. If the project has an `orchestrator` agent, act in its role: decompose and delegate to
   subagents, do only the assembly and what cannot be handed off yourself.
3. Commits and deployment — only if the user explicitly asked.
4. Do not write secrets to the repository. Deploy to production through the `devops` agent, if there
   is one, not directly.
5. At the end, briefly: what was done, which files changed, what is left.
