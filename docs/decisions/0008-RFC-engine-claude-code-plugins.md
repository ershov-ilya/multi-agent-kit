---
title: claude-code-plugins
status: draft
created: 2026-12-28
---

# RFC-0008: packs as Claude Code plugins

This document is self-contained: it holds the requirement, the facts about the plugin format, the
problems, the options, a proposed decision, the files to change and the acceptance criteria. The
decision is a proposal: the RFC is a draft until the owner answers the open questions in section 10.

## 1. Requirement

A pack of this repository can be installed as a Claude Code plugin, without moving any file out of
`packs/`:

```
/plugin marketplace add ershov-ilya/multi-agent-kit
/plugin install growth@multi-agent-kit
```

This is the third way to get the kit's content, next to the two that exist or are being built:

| Channel | Command | Delivers | Leaves in the project |
|---|---|---|---|
| Full | `multi-agent-kit sync` | everything, for every enabled tool | `multi-agent-kit.json`, generated files |
| Single item (RFC-0006) | `multi-agent-kit add <skill>`, `npx skills add …` | one skill, or one pack | config or the third-party lock |
| Plugin (this RFC) | `/plugin install <pack>@multi-agent-kit` | a pack's skills, agents and commands, in Claude Code only | nothing in the project; the plugin lives in the user's cache |

The reason: popular skill repositories offer a plugin install next to `npx skills`, and Claude Code
users expect it. A plugin needs no Node.js and no config file.

## 2. Facts about the plugin format

Taken from the Claude Code documentation (`code.claude.com/docs/en/plugins/…`: marketplace
reference, manifest reference, components, loading, host-marketplace, CLI reference) on 2026-12-28.
Nothing below was run against a real `claude` binary. Items marked *unverified* were not confirmed by
the documentation.

**Marketplace file.** `.claude-plugin/marketplace.json` at the repository root.

- Required: `name`, `owner` (with `name`), `plugins`. Optional: `description`, `version`, `metadata`
  and others.
- A plugin entry requires `name` and `source`. Optional: `description`, `version`, `category`,
  `tags`, `strict` (default `true`), and any `plugin.json` field (`skills`, `agents`, `commands`,
  `hooks`, `mcpServers`).
- `"source": "./packs/growth"` is valid: a relative path resolves from the marketplace root, must
  start with `./` and must not contain `..`. It works for marketplaces added from git or from a local
  path.
- A `plugin.json` inside the plugin folder is not required: the marketplace entry can be the whole
  manifest.
- Reserved names: marketplace names such as `agent-skills` and `claude-plugins-official`; plugin
  names that start with `claude-` or `anthropic-` are rejected.

**What is loaded from a plugin folder.** Default locations: `skills/`, `agents/`, `commands/`,
`hooks/hooks.json`, `.mcp.json`. So a pack folder with `skills/<name>/SKILL.md`,
`agents/<name>.md` and `commands/<name>.md` loads as it is.

- `rules/`, `context/` and `pack.json` are not component types: they are ignored.
- `mcp/<name>.json` is not loaded by default. It loads only when declared through `mcpServers`
  (a path to a `.json` file) in the entry or in `plugin.json`.
- What `claude plugin validate` says about unknown folders: *unverified*.

**Names.** A plugin skill is invoked as `/<plugin>:<skill>` (`/growth:seogeo`), an agent is
`<plugin>:<name>`.

**Files outside the plugin folder.** Only the plugin's own directory is copied into the cache
(`~/.claude/plugins/cache/<marketplace>/<plugin>/<version>/`). A relative link that leaves the
folder breaks after install. A symlink inside the same marketplace is dereferenced and copied.

**Versions.** With `version` set, users get an update only when the string changes. Without it, a
relative-path plugin in a git marketplace is versioned by the commit SHA of its directory: every
commit that touches the pack is an update. Users update with `/plugin marketplace update <name>`;
automatic updates are off by default for third-party marketplaces.

**Local checks.** `claude plugin validate <path>` accepts a plugin or a marketplace directory
(`--strict` turns warnings into failures). `claude plugin marketplace add ./path` adds a local
marketplace for testing.

**Teams.** `claude plugin marketplace add owner/repo --scope project` writes `extraKnownMarketplaces`
into `.claude/settings.json`; `claude plugin install <plugin>@<marketplace> --scope project` writes
`enabledPlugins`. The exact JSON shape of both keys: partially verified.

**Other tools.** No Claude Code document says other tools read this format. Codex has its own
`.agents/plugins/marketplace.json` and may read the Claude file as a legacy-compatible marketplace
in one of its apps; whether the Codex CLI does: *unverified*. Whether the `skills` CLI reads
`.claude-plugin/` manifests: its own docs say so (see RFC-0006), not checked on the live CLI.

## 3. Problems

### 3.1 Raw sources are not rendered

A plugin is a copy of the pack folder. `sync` is not involved, so `{{mak.*}}` and `{{vars.*}}`
stay in the text as placeholders. State of the public packs on 2026-12-28:

| Pack | Kinds | Variables in files a plugin would deliver |
|---|---|---|
| `growth` | skills | none |
| `safety` | skills | none |
| `thinking` | skills | none |
| `product` | skills, rules | none (the rule is not delivered, see 3.3) |
| `core` | skills, agents, commands, context | commands `do`, `refresh-context`, `summary` use `{{mak.local}}`; context uses `{{mak.cli}}`, `{{mak.folders}}`, `{{mak.layers}}` |
| `development` | skills, agents, commands, context | all seven agents and all four commands use `{{mak.project}}`, `{{mak.decisions}}` or `{{mak.cli}}`; all context files too |

No skill file in any public pack contains a variable. So four packs are *plugin-safe* as they are;
`core` and `development` are not.

`core` and `development` have a second problem: their agents and commands describe a process that
needs the project config (`multi-agent-kit.json`, the decisions directory, the CLI). Without the
kit in the project the text points at things that do not exist.

### 3.2 Links between packs

Skills link to siblings by `../<skill>/SKILL.md`. After `sync` all skills sit side by side, so the
link works across packs. In a plugin only the pack's own skills are side by side. Links that leave
the pack today, all from `growth`:

| From | To |
|---|---|
| `growth` | `product`: `jobs-to-be-done`, `nudge`, `octalysis`, `presentation`, `user-best-practices-and-habits` |
| `growth` | `safety`: `legal`, `secure-by-design` |

Links inside one pack keep working.

### 3.3 Rules and context are not delivered

`packs/product/rules/state-transitions.mdc` and every `context/` file are ignored by the plugin
loader. A plugin user gets less than a `sync` user. This must be said in the documentation and is
one more reason to move from a plugin to the full kit.

### 3.4 The same skill installed twice

A project that runs `sync` already has `.claude/skills/seogeo/`. If the user also installs the
`growth` plugin, Claude Code sees `seogeo` and `growth:seogeo`: two copies with the same
description, of possibly different versions. RFC-0002 solved the same class of problem for the
tools that read `.agents/skills/`. The engine cannot see the user's plugin cache reliably, so the
solution here is documentation and, where possible, a warning (section 6).

### 3.5 MCP files

A pack keeps MCP servers in `mcp/<name>.json`, one file per server; the plugin default is a single
`.mcp.json`. No public pack has MCP files today. When one appears (RFC-0009), the marketplace
entry must declare it through `mcpServers`.

## 4. Options

### A. Generated marketplace over the raw pack folders

`.claude-plugin/marketplace.json` is generated from `packs/`. Each entry points at
`./packs/<pack>`. Only plugin-safe packs are listed.

- For: one generated file, no duplicated sources, nothing moves.
- Against: `core` and `development` cannot be published this way; cross-pack links in `growth`
  break unless handled.

### B. Export of rendered packs

A new command, `multi-agent-kit export plugins <dir>`, renders every pack with the defaults of
`pack.json` and neutral values for `{{mak.*}}` into a separate directory, branch or repository, and
writes a marketplace file that points there.

- For: every pack can be published; links can be rewritten during export; rules and context could
  be folded into skills.
- Against: a build artefact to commit and keep fresh; `{{mak.decisions}}` and `{{mak.cli}}` have no
  honest neutral value without a project config; a second place where the content lives.

### C. Symlinks inside the marketplace

Symlinks are dereferenced when the plugin is cached, so a pack could link the skills of other packs
it refers to.

- For: fixes cross-pack links without changing the text.
- Against: symlinks in git are unreliable on Windows and add duplicates of a skill under two
  plugin names; it does not solve rendering.

## 5. Proposed decision

Two phases.

**Phase 1 — option A for the skill packs.**

| Question | Proposal |
|---|---|
| Marketplace name | `multi-agent-kit` |
| Published packs | every pack whose deliverable files (`skills/`, `agents/`, `commands/`) contain no `{{mak.*}}` or `{{vars.*}}`: today `growth`, `product`, `safety`, `thinking` |
| Not published | `core`, `development`: a pack with a variable in a deliverable file is skipped by the generator |
| `plugin.json` in pack folders | none: the marketplace entry is the manifest |
| `version` | not set: the commit SHA of the pack directory is the version |
| Entry fields | `name` (pack name), `source` (`./packs/<pack>`), `description` (from `pack.json`) |
| Who writes the file | a generator; `lint` and a test fail when the committed file differs |
| Cross-pack links | kept as they are; skill authors write such a link with "if installed" wording, and the README lists which plugins go together |
| Opt-out | `"plugin": false` in `pack.json` keeps a plugin-safe pack out of the marketplace |
| Team kits | `kit-template` gets the same generator, so a team or private kit is a marketplace too |

The generator and the check follow the pattern RFC-0006 sets for `skills.sh.json`: the file is
derived from `packs/`, never edited by hand, and `lint` fails on drift.

**Phase 2 — option B for `core` and `development`.** A separate decision after phase 1 is in use.
It needs an answer to "what do these packs mean without the kit in the project" before any code.

Option C is not used.

## 6. What to change

| File | Change |
|---|---|
| `scripts/plugins-manifest.mjs` | new: builds `.claude-plugin/marketplace.json` from `packs/`, using the pack walk of `src/collect.mjs`; npm script `plugins:manifest` |
| `.claude-plugin/marketplace.json` | new, generated, committed |
| `src/lint.mjs` | on a source root: fail when the marketplace file is missing a plugin-safe pack, lists a pack that is not plugin-safe or does not exist, or differs from the generated one; no failure for kits that have no marketplace file; warn about a cross-pack link in a published pack |
| `src/collect.mjs` | `packMeta`: accept and validate `"plugin": false` |
| `src/create.mjs`, `kit-template/` | the kit template gets the generator script, the npm script and an empty-pack-safe marketplace file |
| `package.json` | `files` stays as it is: the marketplace is read from git, not from the npm package |
| `docs/pack-format.md` | section "Packs as Claude Code plugins": what is delivered, what is not, the plugin-safe rule |
| `README` (all four), `AGENTS.md` | the three channels and when to use which; the double-install warning; which plugins go together |

Double install (3.4): `sync` prints a one-line note when the project targets `claude` and
`.claude/settings.json` lists a plugin of the `multi-agent-kit` marketplace in `enabledPlugins`.
The check reads one project file and never the user's home directory. If the shape of
`enabledPlugins` cannot be confirmed (section 2), this part is dropped and the README warning stays.

Engine limits stay: zero runtime dependencies, Node.js 20+, deterministic generation.

## 7. Tests

In `test/engine.test.mjs`, without network and without running `claude`.

1. The committed marketplace file equals the generated one.
2. Every listed pack exists, every `source` path exists and starts with `./packs/`.
3. Every pack without variables in `skills/`, `agents/`, `commands/` is listed; `core` and
   `development` are not.
4. A fixture pack with `{{vars.x}}` in an agent is skipped by the generator.
5. `"plugin": false` removes a plugin-safe pack from the output; a non-boolean value is a `lint`
   error.
6. `lint` fails on a stale marketplace file and passes on a kit without one.
7. `lint` warns about a cross-pack link in a published pack.
8. `new-kit` produces a kit whose generator runs and whose `lint` passes.
9. Names: the marketplace name and plugin names are not reserved ones.

## 8. Acceptance

- `npm test` and `npm run lint` pass.
- By hand, with Claude Code installed: `claude plugin validate .` in the repository reports no
  errors; `claude plugin marketplace add ./` followed by `claude plugin install growth@multi-agent-kit`
  makes the `growth` skills available as `/growth:<skill>`; a skill with references opens them.
- After the change is pushed (a separate action by the owner):
  `/plugin marketplace add ershov-ilya/multi-agent-kit` works from GitHub.
- The README states what a plugin does not deliver (rules, context, MCP, other tools) and how to
  move to the full kit.
- The implementer's report says what `claude plugin validate` printed about `rules/`, `pack.json`
  and other non-component files.

## 9. Out of scope

- Publishing `core` and `development` as plugins (phase 2).
- Hooks and MCP servers in plugins; the `mcpgram` pack of RFC-0009 as a plugin.
- The Codex plugin format and submission to any official marketplace.
- Changing pack layout or skill text to suit plugins, beyond the "if installed" wording for new
  cross-pack links.
- npm publish and version bump.

## 10. Open questions

1. Should `core` and `development` be published as plugins at all, given that their process needs
   the kit in the project?
2. Cross-pack links from `growth`: leave them, or declare plugin `dependencies` on `product` and
   `safety` in the marketplace entry? (The field exists; its behaviour was not studied.)
3. Is a Codex marketplace file (`.agents/plugins/marketplace.json`) wanted next to the Claude one?
4. How do we explain three channels without confusing a newcomer: one table at the top of the
   README, or one recommended channel and the others below?
5. Should a plugin-safe pack be published by default (proposed), or only when `pack.json` says
   `"plugin": true`?
6. Skills are written in Russian: say so in each plugin `description`, or only in the README?
