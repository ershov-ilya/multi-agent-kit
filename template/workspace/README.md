# {{project.name}}

A monorepo with one git root, created by `create-multi-agent-project`. There are three roots in the IDE: orchestration,
client, engine.

The map for the agent — [`../AGENTS.md`](../AGENTS.md). The decisions catalog —
[`docs/decisions/ACTIVE.md`](docs/decisions/ACTIVE.md).

## How to open

In Cursor or VS Code: File → Open Workspace from File → `workspace/{{project.name}}.code-workspace`.
Start Claude Code and Codex from the repository root.

## Agents, skills and rules

They are built from `multi-agent-kit.json` in the root:

- shared packs — from the `multi-agent-kit` package (and private sources, if connected);
- the project's own items — `workspace/agent-kit/` (agents, rules, commands, skills, context, mcp).

```bash
npm run agents:sync     # rebuild .cursor/, .claude/, .codex/, .agents/
npm run agents:check    # CI check: is everything built
npm run agents:update   # pull fresh git sources
```

Do not edit generated files by hand. If an edit was already made in them, move it to the source:
`npx multi-agent-kit adopt <file>`.

## First steps

1. Fill in `workspace/agent-kit/context/project.md`: product, users, boundaries.
2. Set `vars` in `multi-agent-kit.json`: stack, host, domain, deployment directory, database. Only names
   and addresses, no passwords.
3. Record an ADR about the client stack and the boundary between `web/` and `engine/` and only after that
   write code.
