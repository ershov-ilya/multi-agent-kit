# Pack format

A **source** is a directory (npm package, git repository or local folder) with:

```
multi-agent-kit.source.json   { "id": "my-kit", "private": false }
packs/
  <pack>/
    pack.json                 { "description": "…", "vars": { "name": "default" } }   optional
    skills/<name>/SKILL.md    + any reference files
    agents/<name>.md          subagent (Claude Code, Cursor, Codex, Copilot, OpenCode, Kimi Code; a role
                              in the AGENTS.md index for Hermes and OpenClaw)
    agents/<name>.mdc         always-applied agent prompt, emitted as a rule
    commands/<name>.md        slash command (Cursor, OpenCode) and skill (all tools)
    rules/<name>.mdc          Cursor rule; Claude Code gets .claude/rules/<name>.md, Copilot
                              .github/instructions/<name>.instructions.md, the others the AGENTS.md index
    context/<name>.md         project context (.cursor/context/, .agents/context/ for the other tools)
    mcp/<name>.json           { "mcpServers": { … } }, merged across layers
```

When renaming a pack, add its previous names to `aliases` in the new `pack.json`.
For example, `development` declares `"aliases": ["decisions"]`. Both names work in
`packs`, individual includes and CLI selectors. The catalog displays the canonical name.
Aliases are local to a source. Qualify an ambiguous name with its source ID.
The `decisions` CLI command and configuration section retain their names.

A project's **local layer** has the same structure as a single pack.

## Skills

Skills follow the [Agent Skills](https://agentskills.io) format:

```markdown
---
name: my-skill                # must match the folder name
description: >-
  What the skill knows and when to use it. Lists the words and situations that should
  trigger it. At most 1024 characters.
---

# Body: algorithm, maps, checklists. Long material goes to references/*.md.
```

Link sibling skills by relative path (`../other-skill/SKILL.md`): all skills end up side by side
in `skills/`, whatever pack they come from.

## Links

Links between items of the same layer (`../context/x.md`, `../skills/x/SKILL.md`, `../rules/x.mdc`,
`../agents/x.md`) are rewritten by `sync` to where that item is generated for each tool; when a tool
gets no copy of the item (context of a subproject at a monorepo root), the link goes to the source
file. Links to project files start with `{{mak.root}}`: `{{mak.root}}docs/decisions/x.md`. `lint` warns
about a relative link that leaves the layer, `sync` about a generated link that does not resolve.

Rule frontmatter maps to each tool: `alwaysApply` and `globs` become `applyTo` for Copilot and the
"всегда" / "для файлов" notes of the AGENTS.md index; other tools drop keys they do not understand.

Files other than markdown (`scripts/run.py`, images, data) are copied byte for byte: no marker, no
variable substitution, and the executable bit is kept.

## Agents

```markdown
---
name: reviewer
description: What it does. Use when …
model: inherit                # or a model name for Codex
readonly: true                # Codex: sandbox_mode = "read-only"
---

Instructions.
```

Claude Code and Cursor get the file as is. Codex gets TOML; Copilot (`name`, `description`), OpenCode
(`description`, `mode: subagent`) and Kimi Code (`name`, `description`) get only the keys they know.

## MCP

`mcp/<name>.json` holds `{ "mcpServers": { "<name>": { "command", "args", "env" } | { "url", "headers" } } }`.
Each tool gets it in its own format (`.mcp.json`, `.cursor/mcp.json`, `.codex/config.toml`,
`.github/mcp.json`, `mcp.servers` of `.opencode/opencode.json`, `.kimi-code/mcp.json`, snippets for
Hermes and OpenClaw to merge by hand). Values that differ per machine or are secret stay out: write the
name of an environment variable instead.

## Variables

Pack files may use:

| Variable | Value |
|----------|-------|
| `{{mak.project}}` | `name` from the project config |
| `{{mak.local}}` | the local layer path (`<локальный слой>` when the project has none) |
| `{{mak.layers}}` | where the project's own items live, as a phrase: the local layer, or the subproject layers of a monorepo root |
| `{{mak.folders}}` | the tool folders generated for the project's targets (`` `.cursor/`, `.claude/`, … ``) |
| `{{mak.root}}` | the path from each generated file to the root of the project that owns the item, ending in `/` (empty at the root) |
| `{{mak.decisions}}`, `{{mak.scopes}}` | decisions directory and scopes |
| `{{mak.cli}}` | how to run the CLI (`npx multi-agent-kit` by default) |
| `{{vars.<name>}}` | project `vars`, falling back to `pack.json` defaults |

Variables are replaced in markdown and JSON files only. An unknown variable fails `sync`. Never put secrets into `vars`: they end up in committed files.
Reference environment variable names instead.

## Checks

`multi-agent-kit lint` validates frontmatter, description length, relative links, variables without
defaults, and looks for secrets (private keys, tokens, connection strings with passwords). Pass
`--deny <file>` with words or `/regex/` lines that must not appear, for example personal names
and internal hostnames before publishing a pack.
