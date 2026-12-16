---
title: more-targets-and-auto-sync
status: implemented
created: 2026-12-16
---

# RFC-0005: eight target tools, automatic regeneration, and rules for tools without rule files

This document is self-contained: it holds the requirement, the audit that produced it, what every
tool reads, where the engine has to change and how to check the result. No other session or project
file is needed to start the work.

## 1. Requirement

A project managed by multi-agent-kit must be opened and developed with any of eight tools:

| # | Tool | Kind | Target in 1.2.0 |
|---|------|------|-----------------|
| 1 | Claude Code | CLI, desktop, IDE extension | `claude` |
| 2 | Codex | CLI, IDE extension | `codex` |
| 3 | Cursor | IDE with multi-root workspaces, CLI | `cursor` |
| 4 | Hermes Agent | CLI agent | `hermes` (opt-in since 1.2.0) |
| 5 | GitHub Copilot | VS Code agent mode, Copilot CLI, cloud coding agent | none |
| 6 | OpenCode | CLI / TUI | none |
| 7 | Kimi Code | CLI (Moonshot AI) | none |
| 8 | OpenClaw | personal agent with its own workspace | none |

"Supported" means: the tool, opened on the project without manual setup, gets all five kinds of items
from the single source.

| Kind | Requirement |
|------|-------------|
| Rules | always-on project rules reach the tool: as native rule files, or through an index in `AGENTS.md` |
| Skills | every enabled skill is available by name, exactly one copy per tool |
| Agents (roles) | native subagent format; where the tool has none, a roles index in `AGENTS.md` |
| Commands | native command; where the tool has none, a skill with the command's name |
| MCP | project-level config; where the tool reads only a user-level config, a generated snippet and one line of instruction |

Second requirement: **regeneration is automatic.** After a skill, rule, context file, agent, command or
MCP definition is added or changed in a source, the generated files are updated without anyone
remembering to run `sync`.

Where a tool has no mechanism for a kind, the degradation is written into the support table in README
and `AGENTS.md`, never skipped silently.

## 2. Audit that produced this RFC

Field case, 2026-12-16, multi-agent-kit 1.2.0 through `npx -y multi-agent-kit@1`.

**Layout.** A project root `mcpgram/` with `multi-agent-kit.json` that lists 17 `subprojects`:
`workspace/` (orchestrator, `"scope": false`, packs `core`, `decisions`, `product`, `safety`,
`thinking`, local layer `agent-kit/` with 7 agents, 7 commands, 4 rules, 2 skills, context) and 16
service folders (each its own git repository, `packs: []`, own local layer `agent-kit/`).
`workspace/mcpgram.code-workspace` is the Cursor / VS Code multi-root file listing the same 17 folders.
The root has no `local` layer and no `.git` of its own: the nearest `.git` belongs to a larger parent
repository.

**Targets.** Root: `claude`, `codex`. Every subproject: `cursor`, `claude`, `codex`. `hermes` nowhere.

**State.** `check` at the root: every subproject and the root "up to date", exit code 0.

### 2.1 Findings

| # | Finding | Evidence | Section |
|---|---------|----------|---------|
| F1 | Four of the eight tools have no target | `TARGETS` in `src/config.mjs:6` | 5 |
| F2 | Nothing triggers regeneration | no `watch`, no hook installer, no session hooks in `src/`, `bin/`, `template/`; the only mechanism is the `agent-kit-workflow` rule asking the agent to run `sync` | 7 |
| F3 | Rules never reach Codex | `src/sync.mjs:235-237` emits rules for `cursor`, `claude`, `hermes` only; with `claude` + `codex` the root `AGENTS.md` holds just the workflow block, so rules like "test scenarios must pass `test=1`" or "production deploys only through the devops subagent" are invisible to Codex | 6 |
| F4 | Workflow text is broken without a local layer | `src/sync.mjs:147`: `local: config.local \|\| "(локальный слой не задан в multi-agent-kit.json)"`, and `packs/core/context/agent-kit-workflow.md` uses it inside a path, giving "в локальном слое `(локальный слой не задан в multi-agent-kit.json)/` (skills, …)" in the root `AGENTS.md` and `.claude/rules/agent-kit-workflow.md` | 8.2 |
| F5 | Relative links break | rules in `workspace/agent-kit/rules/*.mdc` link to `../context/adr-rfc.md`, `../../docs/decisions/x.md`, `../../.agents/skills/x/SKILL.md` — valid only from `workspace/.cursor/rules/`. Copied unchanged to the root `.claude/rules/` they point nowhere: 6 broken links in 4 files. Inside `workspace/` itself `../context/` is broken for Claude Code too, because context is generated only under `.cursor/` | 8.3 |
| F6 | `check` passes with hand-made items | 10 subprojects print "found 1 item(s) added by hand: commands/scan-webservice", exit code stays 0 | 8.1 |
| F7 | MCP outside the kit | the project's MCP servers (a local memory server and the platform's own) were hand-written into `workspace/.cursor/mcp.json`, which is git-ignored because it holds values; there is no `agent-kit/mcp/`, so Claude Code and Codex get no MCP although always-on rules tell agents to use that server | 8.4 |
| F8 | Root config is not in git | the root is not a repository; its config and generated folders are untracked files of the parent repository | 8.5 |

### 2.2 What the unsupported tools get today

They read other tools' folders for compatibility, so part of the kit reaches them by accident:

| Tool | Gets | Does not get |
|------|------|--------------|
| GitHub Copilot | `AGENTS.md`, `.claude/skills`, `.agents/skills`; in VS Code also `.claude/agents`; `.mcp.json` if present | glob-scoped rules, commands, agents in CLI and cloud agent |
| OpenCode | `AGENTS.md`, `.claude/skills`, `.agents/skills` | agents, commands, rules, MCP |
| Kimi Code | `AGENTS.md`, `.agents/skills` | agents, rules, MCP |
| OpenClaw | nothing, unless its workspace is the project folder | everything |

This is not support: it is undocumented for multi-root, covers one kind out of five, and gives each
tool up to two copies of every skill.

## 3. How the engine works now

Enough to start without reading the code first.

- `src/config.mjs` — `TARGETS = ["cursor", "claude", "codex", "hermes"]`,
  `DEFAULT_TARGETS = ["cursor", "claude", "codex"]`; unknown targets throw.
- `src/sync.mjs` `plan()` builds the full output set in memory through `emit(path, content, meta)`;
  `sync()` compares it with the disk, refuses unowned files, removes stale ones, writes manifests
  (`<root>/.agent-kit-manifest.json` per platform folder) and the private exclude block.
- `PLATFORM_ROOTS` (`src/sync.mjs:12`) maps a target to the folders it owns; `ALL_ROOTS` is the list
  scanned for stale files of targets that were switched off.
- Item kinds and their outputs today:

| Kind | `cursor` | `claude` | `codex` | `hermes` |
|------|----------|----------|---------|----------|
| skills | `.cursor/skills/` only when neither `codex` nor `hermes` is a target | `.claude/skills/` | `.agents/skills/` | `.agents/skills/` |
| agents | `.cursor/agents/<n>.md` | `.claude/agents/<n>.md` | `.codex/agents/<n>.toml` | `.hermes/agents/<n>.md` + index |
| rules | `.cursor/rules/<n>.mdc` | `.claude/rules/<n>.md` (`paths:` for scoped subprojects) | — | `.hermes/rules/<n>.md` + index |
| commands | `.cursor/commands/<n>.md` | skill `.claude/skills/<n>/` | skill `.agents/skills/<n>/` | skill `.agents/skills/<n>/` |
| context | `.cursor/context/` | — | — | — |
| mcp | `.cursor/mcp.json` | `.mcp.json` (adds `type: "http"` to URL servers) | `.codex/config.toml` | `.hermes/mcp-servers.yaml` for a manual merge |
| workflow | rule | rule | block in `AGENTS.md` | block in `AGENTS.md` |

- `AGENTS.md` is edited through managed blocks (`withManagedBlock`, `<!-- name:start --> … <!-- name:end -->`):
  `agent-kit-workflow` and `agent-kit-hermes` (index of rules and roles; private names go to
  `.hermes/private-index.md`).
- `src/discover.mjs` lists, per target, the folders where hand-made items are looked for
  (`adopt --new`).
- A monorepo root (`subprojects`) aggregates agents, skills, commands, rules and MCP of all
  subprojects; context stays with the subproject (RFC-0001).
- The commit that added `hermes` (`082936c`, "engine: opt-in hermes target") is the model for a new
  target: it touched `src/config.mjs`, `src/sync.mjs`, `src/discover.mjs`, `test/engine.test.mjs`,
  `packs/core/context/agent-kit-workflow.md`, `docs/pack-format.md`, `AGENTS.md`, the four READMEs and
  `package.json` keywords.

Constraints from `AGENTS.md` that apply to this work: zero runtime dependencies, Node.js 20+,
deterministic generation (a second `sync` gives no diff), the ownership check is never relaxed, every
behaviour change gets an end-to-end test in `test/engine.test.mjs`.

## 4. What each tool reads

Official documentation, read on 2026-12-16 through a summarising fetcher. **Re-check exact field names
and paths against the linked pages before coding.** "Unverified" means the documentation does not say.

### 4.1 Already supported (for reference and duplicate checks)

| | Claude Code | Cursor | Codex | Hermes |
|---|---|---|---|---|
| Instructions | `CLAUDE.md`, `.claude/rules/*.md` (`paths:` for scope) | `.cursor/rules/*.mdc` (`globs`, `alwaysApply`), `AGENTS.md` | `AGENTS.md` from the git root down to the working directory | the first of `.hermes.md` → `AGENTS.md` → `CLAUDE.md` → `.cursorrules`; never generate `.hermes.md` |
| Skills | `.claude/skills/` | `.cursor/skills/`, `.agents/skills/`, also `.claude/skills/`, `.codex/skills/` | `.agents/skills/` | `.agents/skills/` after `hermes skills trust` |
| Subagents | `.claude/agents/*.md`, walking up from the working directory | `.cursor/agents/`, also `.claude/agents/`, `.codex/agents/`; `.cursor/` wins | `.codex/agents/*.toml` | none |
| Commands | skills | `.cursor/commands/*.md` | skills | skills |
| MCP | `.mcp.json` | `.cursor/mcp.json` | `.codex/config.toml` | `~/.hermes/config.yaml` only |
| Session hook | `.claude/settings.json`: `{"hooks":{"SessionStart":[{"matcher":"startup","hooks":[{"type":"command","command":"…"}]}]}}`; matchers `startup`, `resume`, `clear`, `compact` | `.cursor/hooks.json`: `{"version":1,"hooks":{"sessionStart":[{"command":"…"}]}}` — page not confirmed directly, forum reports of bugs | `.codex/hooks.json` or `[hooks]` in `config.toml`, same shape as Claude Code; trusted projects only | unverified |

### 4.2 To be added

| | GitHub Copilot | OpenCode (V2 docs) | Kimi Code | OpenClaw |
|---|---|---|---|---|
| Instructions | `AGENTS.md` (nested ones too; CLI: repository root, working directory, folders on the path of edited files), `.github/copilot-instructions.md`, `.github/instructions/**/*.instructions.md`; CLI also `CLAUDE.md`, `.claude/CLAUDE.md`, `GEMINI.md`. Files are combined, no precedence | `AGENTS.md` from the working directory upward; `CLAUDE.md` only in folders without `AGENTS.md`; subfolder `AGENTS.md` loads when files there are read; `"instructions": [paths, globs, URLs]` in `opencode.json` | `AGENTS.md` or `.kimi-code/AGENTS.md` in the project; user `~/.agents/AGENTS.md`. Merge order, nested files and `CLAUDE.md`: unverified | `AGENTS.md`, `SOUL.md`, `USER.md`, `MEMORY.md` of its workspace (default `~/.openclaw/workspace`, which is also the working directory). Repository-level or nested files: undocumented |
| Glob-scoped rules | yes: frontmatter `applyTo: "glob"`, optional `excludeAgent` | no | no | no |
| Skills | `.github/skills`, `.claude/skills`, `.agents/skills` (GitHub docs, CLI and cloud agent). The VS Code "Copilot harness" lists only `.github/skills`; `.claude/skills` and `.agents/skills` belong to its Claude and Codex harnesses | `.opencode/skills`, `.claude/skills`, `.agents/skills`, searched from the working directory to the filesystem root; gated by the agent's `skill` permission | `.kimi-code/skills`, `.agents/skills` at the project root (nearest `.git`); `.claude/skills` not mentioned | `<workspace>/skills` > `<workspace>/.agents/skills` > `~/.agents/skills` > `~/.openclaw/skills`; gated by `metadata.openclaw` and `skills.entries.<key>.enabled` |
| Subagents | `.github/agents/*.agent.md` (or `*.md`); only `description` required. VS Code also reads `.claude/agents/*.md` | `.opencode/agents/<name>.md`; `mode: primary\|subagent\|all`, default `primary`; body is the prompt. Legacy `agent/` folder still read | `.kimi-code/agents/*.md` or `.agents/agents/*.md`, recursive; `description` required; `name` optional, kebab-case | none as files (`sessions_spawn` tool and config) |
| Commands | `.github/prompts/*.prompt.md`: VS Code only, removal announced for February 2027, docs recommend skills | `.opencode/commands/*.md`; frontmatter `description`, `agent`, `model`, `subagent`; `$ARGUMENTS`, `$1` | none at project level; skills as `/skill:name` | none; user-invocable skills |
| MCP | CLI: `.mcp.json` (working directory up to the repository root) or `.github/mcp.json`: `{"mcpServers":{"x":{"type":"local","command":"npx","args":[]}}}` or `"type":"http","url","headers"`; loads after folder trust. VS Code: workspace-root `.mcp.json`; `.vscode/mcp.json` (`servers`) is the older editor-managed file. Cloud agent: repository settings only | `opencode.json` or `.opencode/opencode.json`: `{"mcp":{"servers":{"x":{"type":"local","command":["npx","-y","pkg"],"environment":{}}}}}`; remote `{"type":"remote","url","headers"}`. V1 put servers directly under `mcp` and is still accepted | `.kimi-code/mcp.json`: `{"mcpServers":{"x":{"command","args"}}}` or `{"url"}`; needs workspace trust (`KIMI_CODE_TRUST_WORKSPACE=1` headless) | user config only: `mcp.servers` with `{command,args,env}` or `{url, transport:"streamable-http"}` |
| Session hook | `.github/hooks/*.json`: `{"version":1,"hooks":{"sessionStart":[{"type":"command","bash":"…","timeoutSec":30}]}}`; VS Code also reads hooks from `.claude/settings.json` | none documented in V2 (`.opencode/plugins/*.ts` has no session-start or shell API; V1 plugins do not run in V2) | user `~/.kimi-code/config.toml` only (`[[hooks]] event="SessionStart"`) | JS/TS handlers under `<workspace>/hooks/`, not shell |
| Multi-root | undocumented. Only: `chat.useCustomizationsInParentRepositories` (off by default) walks up from each workspace folder to the first `.git` | no multi-root concept; config and skills of parent folders are merged | project root is the nearest `.git`; a parent folder of several repositories: undocumented | not applicable |
| Reads other tools' folders | `.claude/skills`, `.agents/skills`, `CLAUDE.md`, `.claude/agents`, `.claude/rules`, hooks in `.claude/settings.json` | `CLAUDE.md`, `.claude/skills`, `.agents/skills` (off with `OPENCODE_DISABLE_CLAUDE_CODE=1`) | `.agents/` only | only through explicitly installed bundles |

Other unverified points: the OpenCode V2 release status; whether the Kimi documentation found
(`MoonshotAI/kimi-code`, folder `.kimi-code/`) replaces the older `MoonshotAI/kimi-cli` (`.kimi/`).

## 5. Proposal A: targets `copilot`, `opencode`, `kimi`, `openclaw`

All four are opt-in, like `hermes`; `DEFAULT_TARGETS` does not change.

**Skills are written once.** Every new target reads `.agents/skills/`, so the `agentsSkills` condition
(`src/sync.mjs:169`) becomes true for `codex`, `hermes`, `copilot`, `opencode`, `kimi`, `openclaw`.
No `.github/skills`, `.opencode/skills` or `.kimi-code/skills` copies (RFC-0002: one copy per tool).
Known cost: Copilot and OpenCode also read `.claude/skills/`, so with `claude` among the targets they
see two identical copies. The same accepted trade-off as Cursor in RFC-0002; document it.

| Kind | `copilot` | `opencode` | `kimi` | `openclaw` |
|------|-----------|------------|--------|------------|
| Skills | `.agents/skills/` | `.agents/skills/` | `.agents/skills/` | `.agents/skills/` |
| Rules | `.github/instructions/<n>.instructions.md`; `globs` → `applyTo`, always-on → `applyTo: "**"`; a scoped subproject → `applyTo: "<subproject>/**"` | `.opencode/rules/<n>.md`, listed in `instructions` of `.opencode/opencode.json` | rules index in `AGENTS.md` (section 6) | rules index in `AGENTS.md` (section 6) |
| Agents | `.github/agents/<n>.agent.md` (`description`, body) | `.opencode/agents/<n>.md` with `mode: subagent` | `.kimi-code/agents/<n>.md` | roles index in `AGENTS.md` (section 6) |
| Commands | skill (prompt files are being removed) | `.opencode/commands/<n>.md` | skill | skill |
| MCP | `.mcp.json`, shared with `claude` | `mcp.servers` in `.opencode/opencode.json` | `.kimi-code/mcp.json` | `.openclaw/mcp-servers.json5` for a manual merge, like Hermes |
| Workflow | `AGENTS.md` block | `AGENTS.md` block | `AGENTS.md` block | `AGENTS.md` block |

Details:

- **`.opencode/opencode.json`** is generated whole (marker through `generatedJson`). A project's own
  `opencode.json` at the root is never touched; OpenCode merges both.
- **`.mcp.json` for `claude` and `copilot`.** Claude Code names a local server `stdio` (or omits the
  type), Copilot CLI documents `local`. If one file cannot serve both, `copilot` writes
  `.github/mcp.json` and leaves `.mcp.json` to `claude`. Decide after a test with both CLIs.
- **`.github/` is user territory.** Only `instructions/`, `agents/`, `hooks/` and `mcp.json` are ever
  managed, and only files with the marker or listed in the manifest. Never `workflows/`. The stale-file
  scan for `.github` must be limited to those subfolders — `ALL_ROOTS` cannot simply gain `.github`.
- **Subagent frontmatter.** Source agents carry `name`, `description` and tool-specific keys
  (`model`, `tools`). Each new format needs an explicit mapping; unknown keys are dropped, not passed
  through.
- **`discover.mjs`** gets the new folders so that `adopt --new` sees hand-made items there.
- **Workflow text** (`packs/core/context/agent-kit-workflow.md`) lists the generated folders by name;
  build that list from the active targets instead of hard-coding it.
- **OpenClaw** is a personal agent, not a repository tool. The target makes the project usable when
  its workspace points at the project folder (then `<workspace>/.agents/skills` and `AGENTS.md` are
  the project's). README says this plainly and gives the config line.
- **Monorepos.** Tools started at the root (`copilot` CLI, `opencode`, `kimi`, `hermes`, `openclaw`)
  need the root's aggregation, as `claude` and `codex` have now. Tools opened through a multi-root
  workspace (VS Code Copilot) need per-folder files, as `cursor` has. So `copilot` is expected in both
  the root and the subprojects; check that this does not duplicate (open question 1).

## 6. Proposal B: rules and roles index in `AGENTS.md`

Generalise the Hermes mechanism to every target without native rule files: `codex`, `hermes`, `kimi`,
`openclaw`.

- One managed block `agent-kit-rules` in `AGENTS.md`: for each rule, its name, one-line description,
  scope (`globs` or the subproject folder) and path; then the same for roles, for targets without
  native subagents (`hermes`, `openclaw`).
- Bodies are written once: `.agents/rules/<n>.md` and `.agents/roles/<n>.md`.
- Migration for existing `hermes` projects: `.hermes/rules/`, `.hermes/agents/` and the block
  `agent-kit-hermes` are removed on the first `sync`; the private index moves from
  `.hermes/private-index.md` to `.agents/private-index.md`.
- Always-on rules are marked as such in the index ("read before any work"), scoped ones carry their
  globs. Bodies are not inlined: `AGENTS.md` would grow with every rule.

This closes F3: Codex reads `AGENTS.md` and follows the index.

## 7. Proposal C: automatic regeneration

Three independent levels. A project turns them on in the config:
`"autoSync": ["watch", "session", "commit"]`. Default is none, so existing projects do not change.

**7.1 `multi-agent-kit watch`.** Watches the config, the local layer and every source connected by
`path` — in a monorepo, of every subproject — with `fs.watch`, debounces (about 300 ms) and runs the
same code as `sync` for the affected project and the root. No dependencies. Prints one line per
regeneration, stays silent otherwise. Recursive `fs.watch` is not available on Linux in Node.js 20:
walk the tree and watch each folder there.

**7.2 Session hooks (`session`).** `sync` writes, per target, a hook that runs `<cli> sync --quiet`,
where `<cli>` is exactly the `cli` key of the config:

| Target | File | Event |
|--------|------|-------|
| `claude` | `.claude/settings.json` | `SessionStart`, matcher `startup`; plus `PostToolUse` on `Write\|Edit` for paths under the local layer |
| `codex` | `.codex/hooks.json` | `SessionStart` |
| `cursor` | `.cursor/hooks.json` | `sessionStart`; plus `afterFileEdit` if confirmed |
| `copilot` | `.github/hooks/agent-kit.json` | `sessionStart` |
| `opencode`, `kimi`, `hermes`, `openclaw` | — | no project-level shell hook: these rely on `watch` and `commit` |

`.claude/settings.json`, `.codex/hooks.json` and `.cursor/hooks.json` may already exist and belong to
the user. They are merged, never rewritten: the engine adds one entry it can recognise (by its exact
command string), leaves every other key alone, and removes only that entry when the level is turned
off. A user edit of that entry is kept and reported. This is a new ownership mode next to "whole file
with a marker" and "managed block in `AGENTS.md`"; it needs its own tests.

The `PostToolUse` / `afterFileEdit` hook covers the main real case: an agent creates a skill in the
local layer and it must exist for every tool in the same session.

**7.3 Git hooks (`commit`).** `multi-agent-kit hooks install` adds `check --strict` to `pre-commit` and
`sync --quiet` to `post-merge` and `post-checkout` in `.git/hooks`. An existing hook is chained, not
replaced: the kit appends a marked block and `hooks uninstall` removes only that block. In a monorepo
the command installs into the repository of every subproject. `core.hooksPath` (husky and the like)
is respected: print the line to add instead of writing.

**7.4 `sync --quiet`.** Prints nothing when nothing changed and one line otherwise. Never fetches git
sources (no network at session start). Never blocks the session: errors go to stderr with exit code 0.
Takes a lock per project so that `watch`, a session hook and a git hook running at once do not write
the same files concurrently (`decisions.mjs` already uses a lock folder).

**7.5 What stays manual.** An item created by hand inside a tool's folder is not moved automatically:
the layer has to be chosen. `sync --quiet` reports it in its single line with the `adopt --new` hint.

## 8. Proposal D: fixes

**8.1 `check --strict`** exits 1 when hand-made items exist (F6). Plain `check` keeps its behaviour.
The `commit` hook and the README section about CI use `--strict`.

**8.2 Workflow text without a local layer** (F4). For a root with `subprojects` and no `local`, render
"change items in the subproject that owns them" with the list of subproject layers
(`workspace/agent-kit/`, `web/agent-kit/`, …) instead of a placeholder inside a path. Add
`{{mak.layers}}` or branch in the renderer; a test asserts that no generated file contains the
placeholder sentence. The same placeholder exists for `mak.decisions`.

**8.3 Links** (F5).

- Links between kit items — `../context/x.md`, `../skills/x/SKILL.md`, `../rules/x.mdc`,
  `../agents/x.md` — are rewritten per target to where that item is generated for that target. When the
  target has no such kind (context outside Cursor), the link goes to the source file in the layer.
- Links to project files use a new variable `{{mak.root}}`: the relative path from the generated file
  to the project root. `{{mak.root}}docs/decisions/x.md` then resolves from `.cursor/rules/`, from
  `.claude/rules/` and from a monorepo root that aggregates the rule from a subproject.
- `lint` warns about a relative link that leaves the item's own folder without `{{mak.root}}`;
  `sync` warns once per item when a generated link does not resolve.
- Context for targets other than Cursor is a related gap: `claude` gets no `.claude/context/`. Emit
  context once to `.agents/context/` for every target that is not `cursor`, and point rewritten links
  there.

**8.4 MCP with local values** (F7). Documentation, plus one engine change: MCP definitions in the
layer hold names of environment variables, never values; `lint` already rejects secrets. Add to
`docs/pack-format.md` how a per-machine value is supplied for each tool, and make `sync` refuse to
overwrite an unowned `.cursor/mcp.json` with a message that names `adopt` for MCP files (currently
`adopt --new` does not cover `mcp`).

**8.5 A root that is not a repository** (F8). Document in README, "Monorepos": the root config may live
in a folder that is not a git repository; then nothing excludes private files there and git hooks have
nowhere to install. `hooks install` reports this instead of failing.

## 9. Options considered

- **Rely on compatibility folders instead of new targets.** Free and partly working, but gives no
  agents, commands, rules or MCP, and rests on behaviour the tools do not document for multi-root.
  Rejected as the end state; it is the reason skills are written only once.
- **Inline all rule bodies into `AGENTS.md`.** Works everywhere, but always-on text grows with every
  rule and scoped rules lose their scope. Rejected in favour of the index.
- **Only a watcher.** Needs a process the user must start; does nothing in a cloud session. Kept as
  one level of three.
- **Only an instruction to the agent** (today). Fails silently when the agent forgets, and tools that
  never received the rule (F3) cannot follow it.
- **A separate target per Copilot surface** (`copilot-vscode`, `copilot-cli`). More precise, but users
  think of one tool. One target; split only if open question 1 forces it.

## 10. Compatibility

- New targets and `autoSync` are opt-in.
- Section 6 changes generated files of existing `hermes` projects and adds a block to `AGENTS.md` of
  `codex` projects on the first `sync` after the upgrade. Section 8.3 changes link text in generated
  rules. Release as a minor version with a note; `check` will report "stale" until `sync` runs.
- `check --strict` is new; plain `check` is unchanged.
- Hooks are written only when `autoSync` asks for them, and only by merging.

## 11. Acceptance

For a monorepo fixture (root + two subprojects, one scoped) with all eight targets:

1. Each tool's folder holds the files of sections 5 and 6; a second `sync` gives no diff; `check`
   passes.
2. A skill, a rule, an agent, a command and an MCP definition added to a subproject's local layer
   appear for all eight targets after one `sync`, and without any manual command when `watch` runs.
3. With `codex` alone, `AGENTS.md` lists every rule.
4. No generated file contains "не задан в multi-agent-kit.json".
5. Every relative link in generated rules, agents and skills resolves, at the root and in subprojects.
6. `check --strict` fails while a hand-made item exists and passes after `adopt --new`.
7. Turning a target off removes its files and its hook entry and nothing else; user keys in
   `.claude/settings.json` survive a full on/off cycle.
8. Private items never appear in committed files of the new targets, including the index and hooks.

Tests to add in `test/engine.test.mjs`, one each: `copilot`, `opencode`, `kimi`, `openclaw`; rules
index with `codex` alone; `hermes` migration to the shared index; session-hook merge; `hooks install`
chaining an existing hook; `watch` regenerating after a file is added; `check --strict`;
`{{mak.root}}` and link rewriting at a monorepo root; root without a local layer.

Manual check in the field project after release: enable all eight targets at the root, open the
project in each tool and confirm that a named skill is listed, an always-on rule is followed, a named
subagent can be called and the MCP server answers.

## 12. Open questions

1. VS Code Copilot in a multi-root workspace: which folder's `.github/` is read, and does its default
   harness scan `.agents/skills`? If not, `copilot` needs `.github/skills` for projects opened in
   VS Code.
2. Kimi Code takes the nearest `.git` as the project root. When the monorepo root is a subfolder of a
   larger repository (the field case), does Kimi read `.kimi-code/` from the working directory?
3. Does Claude Code pick up skills written by a `SessionStart` hook in the same session, or only at
   the next start? This decides how much `session` is worth without `watch`.
4. Cursor `sessionStart` reliability and the exact shape of `.cursor/hooks.json`.
5. OpenCode V2: is there any supported way to run a command at session start?
6. One `.mcp.json` for both Claude Code and Copilot CLI, or two files?
7. Should `hermes` join the default targets once the index is shared?
8. Is `.agents/rules/` and `.agents/roles/` a safe place, or does some tool treat unknown folders under
   `.agents/` as its own (Kimi reads `.agents/agents/`)?

## 13. Order of work

1. **Fixes and index, no new targets:** 8.1, 8.2, 8.3, section 6. Closes F3–F6. Minor release.
2. **Automatic regeneration:** `sync --quiet` and the lock, `watch`, `hooks install`, then session
   hooks for `claude`, `codex`, `cursor`. Closes F2.
3. **Targets:** `opencode` and `copilot` first (best documented, most kinds), then `kimi`, then
   `openclaw`. Each with its test, README rows in four languages, `AGENTS.md` table,
   `docs/pack-format.md`, workflow text. Closes F1.
4. 8.4 and 8.5 alongside, as documentation.

## 14. Implementation notes (2026-12-16)

Implemented in the working tree after 1.2.0 (sections 5–8, tests of section 11). Formats were re-checked
against the documentation listed in section 15 on the same day. Where the code differs from the text
above:

- **OpenCode rules** do not get `.opencode/rules/`: OpenCode is an index target like Codex, and always-on
  rules of the whole project are also listed in `instructions` of `.opencode/opencode.json`, pointing to
  `.agents/rules/` (relative `instructions` entries are searched from the workspace up to the project
  root). OpenCode has no rule scoping, so scoped rules stay in the index only.
- **OpenCode MCP** uses the current shape `mcp.servers.<name>`; the config schema has
  `additionalProperties: false`, so `.opencode/opencode.json`, `.github/mcp.json` and `.kimi-code/mcp.json`
  carry no `_agentKit` key: the manifest is what makes them ours.
- **Copilot MCP** goes to `.github/mcp.json` (`type: "local"` / `"http"`, `tools: ["*"]`), and `.mcp.json`
  stays with `claude` (open question 6): one file cannot carry both type conventions.
- **Cursor** session hooks: `sessionStart` and `afterFileEdit` (documented); both run `sync --quiet`, the
  second with `--from-hook`, which skips edits outside the layers.
- **Hook entries** merged into user files are recorded under `merged` in the manifest of their platform
  folder and recognised by exact JSON equality; an entry edited by hand is kept and reported.
- **Git hooks**: the block goes right after the shebang, so an `exit 0` at the end of an existing hook
  cannot skip it. `sync` installs them when `autoSync` has `"commit"` and never removes them; removal is
  `hooks uninstall`. `"watch"` in `autoSync` documents the intent only: the watcher is a process.
- **Variables**: `{{mak.layers}}` and `{{mak.folders}}` were added for the workflow text; without a local
  layer `{{mak.local}}` renders `<локальный слой>` and `{{mak.decisions}}` `<каталог decisions>`.
- **Context** goes to `.agents/context/` whenever a target other than `cursor` is on.
- **Empty platform folders** of a target that was switched off (for example `.hermes/`) are left in place,
  as before.

Still open: questions 1–5, 7 and 8 of section 12 need a manual check in the tools; the field check of
section 11 is pending.

## 15. Sources

Copilot:
https://docs.github.com/en/copilot/reference/custom-instructions-support ·
https://docs.github.com/en/copilot/how-tos/copilot-cli/customize-copilot/add-custom-instructions ·
https://docs.github.com/en/copilot/concepts/agents/about-agent-skills ·
https://docs.github.com/en/copilot/how-tos/copilot-cli/customize-copilot/add-skills ·
https://docs.github.com/en/copilot/reference/custom-agents-configuration ·
https://docs.github.com/en/copilot/how-tos/copilot-cli/customize-copilot/add-mcp-servers ·
https://docs.github.com/en/copilot/how-tos/use-copilot-agents/cloud-agent/extend-cloud-agent-with-mcp ·
https://docs.github.com/en/copilot/reference/hooks-configuration ·
https://docs.github.com/en/copilot/reference/customization-cheat-sheet ·
https://code.visualstudio.com/docs/copilot/customization/custom-instructions ·
https://code.visualstudio.com/docs/copilot/customization/prompt-files ·
https://code.visualstudio.com/docs/copilot/customization/hooks ·
https://code.visualstudio.com/docs/agent-customization/overview

OpenCode:
https://opencode.ai/docs/rules/ · https://opencode.ai/docs/skills/ · https://opencode.ai/docs/agents/ ·
https://opencode.ai/docs/commands/ · https://opencode.ai/docs/mcp-servers/ ·
https://opencode.ai/docs/config/ · https://opencode.ai/docs/plugins/ · https://opencode.ai/docs/migrate-v1/

Kimi Code:
https://github.com/MoonshotAI/kimi-code ·
https://www.kimi.com/code/docs/en/kimi-code-cli/customization/skills.html ·
https://www.kimi.com/code/docs/en/kimi-code-cli/customization/agents ·
https://www.kimi.com/code/docs/en/kimi-code-cli/customization/mcp.html ·
https://www.kimi.com/code/docs/en/kimi-code-cli/customization/hooks.html ·
https://moonshotai.github.io/kimi-code/en/configuration/config-files

OpenClaw:
https://docs.openclaw.ai/tools/skills · https://docs.openclaw.ai/concepts/agent-workspace ·
https://docs.openclaw.ai/tools/mcp · https://docs.openclaw.ai/tools/subagents ·
https://docs.openclaw.ai/tools/slash-commands · https://docs.openclaw.ai/automation/hooks ·
https://docs.openclaw.ai/plugins/bundles

Hooks and existing targets:
https://code.claude.com/docs/en/hooks · https://cursor.com/docs/hooks ·
https://cursor.com/docs/agent/subagents · https://cursor.com/docs/context/skills ·
https://code.claude.com/docs/en/sub-agents.md · https://code.claude.com/docs/en/skills.md
