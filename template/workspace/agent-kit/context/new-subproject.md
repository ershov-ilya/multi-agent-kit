# New subproject

A new root (for example, `admin/` or `bot/`) is added in the same git as a sibling folder.

1. An ADR in `workspace/docs/decisions/` about the zone of the new root and its boundary with the others.
2. A `<name>/` folder with `AGENTS.md`, `CLAUDE.md` (`@AGENTS.md`), `.gitignore` and `docs/{decisions,expose,project}/`.
3. A line in `folders` of the `workspace/*.code-workspace` file.
4. The scope `<name>` in `decisions.scopes` of `multi-agent-kit.json`.
5. The agent `<name>-subagent` in `workspace/agent-kit/agents/` and a row in the agents table of the root `AGENTS.md`.
6. `npm run agents:sync`.
