# Reference: monorepos, tool outputs, automatic regeneration

Moved here from the README in 2.0.0; the text is unchanged except for heading levels.

## Monorepos

A repository with several Cursor roots (`workspace/`, `web/`, `api/`, …) keeps one config per root and
lists the roots in the top-level config:

```json
{
  "name": "my-app",
  "targets": ["claude", "codex"],
  "subprojects": [{ "path": "workspace", "scope": false }, "web", { "path": "api", "optional": true }]
}
```

- Each subproject generates its own files (usually `"targets": ["cursor"]`) from its own `local` layer.
- The root collects the agents, skills, commands, rules and MCP servers of every subproject, so Claude
  Code and Codex started at the repository root see them all. Context stays in the subproject.
- Rules of a subproject get `paths: ["<subproject>/**"]` in `.claude/rules/` and apply only to its
  files; `"scope": false` keeps them global (for the orchestrator's folder).
- The same item name in two subprojects is an error; the root's own local layer may override it.
- `sync` and `check` at the root run every subproject first, then the root. `optional: true` skips a
  subproject without a config (for example an uninitialised git submodule).
- `adopt <file>` takes paths relative to the current folder and finds the right project;
  `adopt --new --to <subproject>` moves a hand-made item into that subproject's layer.
- Each project gets its own private block in the shared `.git/info/exclude`.
- Tools started at the root (Claude Code, Codex, Copilot CLI, OpenCode, Kimi Code, Hermes) need the
  root's targets; tools opened through a multi-root workspace (Cursor, VS Code with Copilot) need the
  subprojects' targets.
- The root config may live in a folder that is not a git repository (for example a folder that holds
  several repositories). Then nothing excludes private files there, and `hooks install` has nowhere to
  install: it says so and does nothing.

## Skill files and duplicates

Files of a skill other than markdown (scripts, assets) are copied byte for byte and keep the executable
bit; they get no marker and no `{{…}}` substitution.

Each tool also reads the folders of the others: Cursor reads `.claude/` and `.codex/` agents and
`.claude/skills/` and `.agents/skills/`. To keep the number of copies down:

- with `cursor` and any target other than `claude`, skills go only to `.agents/skills/`, which all of them read;
- Copilot and OpenCode also read `.claude/skills/`: with `claude` among the targets they see two identical
  copies of each skill (the same accepted trade-off as for Cursor);
- for subagents Cursor prefers its own `.cursor/agents/` over the other copies;
- in a monorepo, do not add the repository root as one more folder of a Cursor multi-root workspace,
  or Cursor sees the root's aggregated `.claude/` copies next to each subproject's `.cursor/` files.

The `AGENTS.md` workflow block is written when a target that loads `AGENTS.md` is on (everything except
`cursor` and `claude`); Cursor and Claude Code get the same text as the `agent-kit-workflow` rule.

## What each tool gets

`cursor`, `claude` and `codex` are the default targets; the others are opt-in. Skills and commands of
every target except Cursor and Claude Code go to one shared `.agents/skills/`.

| | Rules | Subagents | Commands | MCP servers |
|---|---|---|---|---|
| `claude` | `.claude/rules/` (`paths:` for subprojects) | `.claude/agents/` | skills | `.mcp.json` |
| `cursor` | `.cursor/rules/*.mdc` | `.cursor/agents/` | `.cursor/commands/` | `.cursor/mcp.json` |
| `codex` | index in `AGENTS.md` | `.codex/agents/*.toml` | skills | `.codex/config.toml` |
| `copilot` | `.github/instructions/*.instructions.md` (`applyTo` from `globs`, `alwaysApply`, subproject) | `.github/agents/*.agent.md` | skills | `.github/mcp.json` |
| `opencode` | index in `AGENTS.md`; always-on rules also in `instructions` of `.opencode/opencode.json` | `.opencode/agents/` (`mode: subagent`) | `.opencode/commands/` | `.opencode/opencode.json` |
| `kimi` | index in `AGENTS.md` | `.kimi-code/agents/` | skills | `.kimi-code/mcp.json` |
| `hermes` | index in `AGENTS.md` | roles in the index; text passed to `delegate_task` | skills | `.hermes/mcp-servers.yaml`, merge into `~/.hermes/config.yaml` by hand |
| `openclaw` | index in `AGENTS.md` | roles in the index; text passed to `sessions_spawn` | skills | `.openclaw/mcp-servers.json5`, merge into `~/.openclaw/openclaw.json` by hand |

- **The index** is the `agent-kit-rules` block of `AGENTS.md`: name, description, scope and path of every
  rule (bodies in `.agents/rules/`) and, for Hermes and OpenClaw, every role (`.agents/roles/`). Private
  rules and roles are listed in the private `.agents/private-index.md`, never in `AGENTS.md`.
- **Context** files go to `.cursor/context/` for Cursor and to `.agents/context/` for every other tool.
- **`.github/`** belongs to your project: only `instructions/`, `agents/`, `hooks/agent-kit.json` and
  `mcp.json` are ever written or removed there, never `workflows/`.
- **OpenCode** gets `.opencode/opencode.json`; your own `opencode.json` at the root is never touched.
- **OpenClaw** is a personal agent with its own workspace. It sees the project only when its workspace
  points at the project folder (`agents.defaults.workspace` in `~/.openclaw/openclaw.json`).
- **Hermes** loads only `AGENTS.md`: do not keep a `.hermes.md` in the project, Hermes would load it
  instead. Recent versions load `.agents/skills/` after `hermes skills trust` in the project.
- Projects synced by 1.2.0 with `hermes` move from `.hermes/rules/`, `.hermes/agents/` and the
  `agent-kit-hermes` block to the shared index on the first `sync`.

## Automatic regeneration

`sync` is fast and idempotent, so it can run whenever something might have changed. Turn levels on with
`"autoSync"` in the config:

| Level | What runs `sync` | Where |
|-------|------------------|-------|
| `"session"` | the tool itself, when a session starts, and in Claude Code and Cursor after a file edit under a layer | `.claude/settings.json`, `.codex/hooks.json`, `.cursor/hooks.json`, `.github/hooks/agent-kit.json` |
| `"commit"` | git: `check --strict` before a commit, `sync --quiet` after a merge or checkout | `.git/hooks/` (also `npx multi-agent-kit hooks install`) |
| `"watch"` | `npx multi-agent-kit watch`, a process you start: regenerates on every change | your terminal |

- Hooks call `<cli> sync --quiet`: it prints one line only when something changed, never fetches git
  sources and never fails a session (errors go to stderr, exit code 0).
- `.claude/settings.json`, `.codex/hooks.json` and `.cursor/hooks.json` may hold your own settings: the
  kit adds and removes only its own entries and keeps every other key.
- Existing git hooks are chained: the kit inserts a marked block after the shebang, and `hooks uninstall`
  removes only that block. With `core.hooksPath` (husky and similar) it prints the lines to add.
- OpenCode, Kimi Code, Hermes and OpenClaw have no project-level shell hook: use `commit` or `watch`.
- Codex runs project hooks only in trusted projects, after you approve them in `/hooks`.

## Links between items

Write links between kit items as relative paths inside the layer: `../context/adr.md`,
`../skills/tool/SKILL.md`. `sync` rewrites them for each tool to where that item is generated. Start a
link to a project file with `{{mak.root}}` (`{{mak.root}}docs/decisions/0001-ADR.md`): it becomes the
path from the generated file to the project root, also when a monorepo root aggregates the item.
`lint` warns about links that leave the layer, and `sync` warns about generated links that do not
resolve.

## MCP servers with local values

MCP definitions in a layer are committed, so they hold names of environment variables, never values;
`lint` rejects secrets. Each machine supplies the values through its environment, in the variable
syntax of each tool's MCP documentation (for example `${VAR}` in Claude Code's `.mcp.json`). A hand-written `.cursor/mcp.json` or `.mcp.json` is never overwritten: `sync` stops
and asks you to move its servers into `mcp/<name>.json` of the local layer.

Headers of a URL server reach every tool. In Codex's `.codex/config.toml` they take the keys Codex
has for them: `Authorization: Bearer ${NAME}` becomes `bearer_token_env_var = "NAME"`, a header
whose whole value is `${NAME}` goes to `env_http_headers`, any other header to `http_headers`.

## A skill is already installed with `npx skills`

That CLI keeps its copy in `.agents/skills/<name>/`
and links `.claude/skills/<name>` to it, or copies the skill straight into one tool's folder. The kit never changes files it did not generate and never
writes through a link:

- a skill the kit does not manage stays as it is; `list` shows it as added by hand and `check --strict`
  fails until you move it into a layer with `npx multi-agent-kit adopt --new` (the files are copied,
  the link and the other CLI's copy are removed, and every tool gets the skill);
- a skill with the same name as one the kit has to generate stops `sync` with the path that is in the
  way. Remove the other copy (`npx skills remove <name>`) to take the kit version, or keep it:
  `npx multi-agent-kit disable <name>` and then `adopt --new <name>`.
