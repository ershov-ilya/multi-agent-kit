---
title: single-skill-install
status: implemented
created: 2026-12-28
implementation: engine, manifest, docs and tests done, not released; `skills` CLI checked on a local copy, GitHub install pending
---

# RFC-0006: install one skill with one command — `multi-agent-kit add` and `npx skills`

This document is self-contained: it holds the requirement, the facts it rests on, the decisions, what
changed in the engine and how to check the result.

## 1. Requirement

Trying one skill of multi-agent-kit used to take `init`, an edit of the config and `sync`, and `init`
enables the `core` pack with its orchestrator. Two paths must work, each in one command and in any
project, including an empty folder without `package.json`:

```bash
npx -y multi-agent-kit@1 add seogeo
```

```bash
npx skills add ershov-ilya/multi-agent-kit --skill seogeo
```

| | Own installer `add` | Third-party `npx skills` |
|---|---|---|
| Brings | skills, and also agents, rules, commands, MCP servers and whole packs | skills only |
| Leaves in the project | `multi-agent-kit.json`: the project becomes a kit project, `enable`, `sync --update` and `list` keep working | the skill files and the `skills-lock.json` of that CLI |
| Purpose | turns a trial into an installation of the kit | reach: a familiar command and the skills.sh catalog |

Both paths must coexist in one project (section 6).

## 2. Facts

### 2.1 The kit before this RFC

- `multi-agent-kit` and `create-multi-agent-project` are on npm (1.2.0) and run through npx.
- `init` writes a config with `"packs": ["core"]`.
- `enable <pack|item>` turns on a pack or one item (`include: ["pack/kind/name"]`), then syncs; it took
  exactly one argument.
- `loadConfig` and `editConfig` substitute `packs: ["core"]` when the key is missing, so "nothing but
  what I asked for" needs an explicit `"packs": []`. An explicit empty array was already respected.
- `packs/` holds 15 public skills in six packs. Every folder equals its `name`, descriptions fit in 1024
  characters, and no skill file uses `{{vars.*}}` or `{{mak.*}}`: the sources can be installed without
  rendering.
- Skills link to each other relatively (`../legal/SKILL.md`). Both paths put skills side by side, so a
  link works when the neighbour is installed too. Only `internet-marketing` and
  `social-media-and-personal-brand` have such links.

### 2.2 The `skills` CLI

The `skills` CLI of Vercel Labs (`vercel-labs/skills`, catalog skills.sh). Taken from its README and
`docs/` on 2026-12-28; section 5.1 says which of these statements were then confirmed on the live CLI.

- It looks for `SKILL.md` in the root, `skills/`, `.agents/skills/`, `.claude/skills/` and about twenty
  more tool folders, up to three levels deep. `packs/` is not in that list.
- When the standard places are empty it falls back to a recursive search. Whether that search finds
  `packs/<pack>/skills/<name>/SKILL.md` is not confirmed.
- It reads manifests: `skills.sh.json` in the root (`{ "paths": ["./tools/skills"] }` adds container
  folders; a path starts with `./`) and `.claude-plugin/marketplace.json` / `plugin.json` (a `skills`
  array with paths to single skills).
- Required `SKILL.md` fields: `name`, `description`. `metadata.internal: true` hides a skill from the
  default installation.
- It installs the canonical copy into `.agents/skills/<name>/`; for Claude Code it creates the symbolic
  link `.claude/skills/<name>` (or a copy with `--copy`). It keeps `skills-lock.json`.
- Options: `--skill <names>`, `--list`, `-y`, `-a <agent>`, `--copy`, `-g`.
- For public GitHub repositories it reports repository and skill identifiers. How a repository gets
  into the skills.sh catalog is not confirmed.

## 3. Decisions

| Question | Decision |
|---|---|
| Name of the command | `add`; its pair `remove` is a synonym of `disable` |
| `add` without a config | creates a minimal config with `"packs": []` and installs only what was asked for |
| `add` with a config | the same as `enable`, for every argument |
| Tools in a new config | the ones whose folders are found in the project; the default three when none is found |
| How `npx skills` is supported | `skills.sh.json` in the root; fallbacks in section 5.1 |
| Who maintains the manifest | generated from `packs/`; `lint` and a test check that it is current |
| Promotional line in skill bodies | none: a skill body is an instruction to an agent; links to the kit go to the README |
| `metadata.internal` | not introduced: every public skill is published |
| Links to neighbours that are not installed | left as they are; the README gives commands with sets |

## 4. Part A: `add`

### 4.1 Syntax

```
multi-agent-kit add <pack|item>... [--targets cursor,claude,…]
multi-agent-kit remove <pack|item>...
multi-agent-kit enable <pack|item>...
multi-agent-kit disable <pack|item>...
```

An argument is read as in `enable`: a pack (`growth`, `mak:growth`), an item (`seogeo`) or the full form
(`growth/skills/seogeo`). All four commands take several arguments, apply them to the config and run
one `sync` at the end. When enabling, packs are applied before items, so an item of a pack enabled in
the same call gets no redundant `include`; when disabling, items go first. If any argument cannot be
resolved, the config is restored byte for byte and nothing is synced.

### 4.2 Without `multi-agent-kit.json`

1. `add` writes the config (`src/add.mjs`):
   - `name` as in `init` (from `package.json`, else the folder name; shared code `projectDefaults`);
   - `targets` (section 4.4), always written explicitly;
   - `sources: ["multi-agent-kit"]`;
   - `packs`: only the packs asked for, **an explicit empty array included**;
   - `include`: the single items asked for;
   - `local`: a legacy `workspace/agent-kit` or `agent-kit` folder, picked up as in `init`; unlike
     `init`, `add` does not enable `development` or copy the legacy `decisions` settings;
   - `cli` (section 4.5).
2. It applies the arguments with the code of `enable` and syncs once.
3. It prints what was enabled, the folders the items landed in, and two hints: `list --long` and
   `add <pack>`.

Any failure (unknown name, ambiguous name, unknown `--targets` value, a file in the way) removes the
config this command created. `sync` checks every destination before it writes, so the project stays as
it was.

### 4.3 Minimal footprint

Audit of what `sync` wrote for `"packs": []` with `include: ["growth/skills/seogeo"]` and the default
targets, before this RFC:

- the skill in `.claude/skills/` and `.agents/skills/`, with their manifests: needed;
- `.multi-agent-kit/` (state, ignored by git): needed;
- no `AGENTS.md`: the workflow block exists only with the `core` context, and the rules index is not
  written when it has nothing to list. This already worked and is now covered by a test;
- **`.cursor/.agent-kit-manifest.json` and `.codex/.agent-kit-manifest.json` with an empty file list.**
  These two folders existed only to hold an empty manifest.

Change: a platform folder gets a manifest only when something is generated or merged there
(`activeRoots` in `src/sync.mjs`). `add seogeo` in an empty folder now leaves `multi-agent-kit.json`,
`.claude/`, `.agents/` and `.multi-agent-kit/`.

Compatibility: a project with `core` and the default targets generates exactly the same files (every
folder has content). The only projects that see a difference are those where a target has no file of
its own, for example `hermes` or `openclaw` without MCP servers: their empty
`.hermes/.agent-kit-manifest.json` is reported as stale once and removed by the next `sync`.

### 4.4 Choosing the tools

Without `--targets`, `add` looks for signs of each tool:

| Target | Signs |
|---|---|
| `cursor` | `.cursor/` |
| `claude` | `.claude/`, `CLAUDE.md` |
| `codex` | `.codex/`, `AGENTS.md` |
| `hermes` | `.hermes/`, `.hermes.md` |
| `copilot` | `.github/copilot-instructions.md`, `.github/instructions/`, `.github/agents/` |
| `opencode` | `.opencode/`, `opencode.json`, `opencode.jsonc` |
| `kimi` | `.kimi-code/` |
| `openclaw` | `.openclaw/` |

A bare `.agents/` or `.github/` selects nothing: several tools share the first and the second belongs
to the project. When nothing is found the targets are `cursor`, `claude`, `codex`.

`--targets a,b` sets the list; an unknown name is an error. The option applies only when the config is
created; with an existing config it is an error that points to the `targets` key.

### 4.5 The `cli` key

- `package.json` lists `multi-agent-kit` in its dependencies: `cli` is not written.
- Otherwise: `"cli": "npx -y multi-agent-kit@<major of the running CLI>"`.

`add` never runs `npm install` and never edits `package.json`. With a `package.json` that lacks the
dependency it prints the hint `npm i -D multi-agent-kit`.

### 4.6 With a config

`add` equals `enable` and `remove` equals `disable`, argument by argument, with one `sync`.

### 4.7 Errors and foreign files

When a destination exists and carries no marker, `sync` refuses as before. `add` then removes the
config it created, repeats the list of files and says what to do: move or delete them and run `add`
again, or create the config first (`init`) and use `sync --take-over` (copies equal to the kit source)
or `adopt --new` (the project's own versions). Both of those need a config, which is why `add` cannot
offer them directly.

## 5. Part B: `npx skills`

### 5.1 Live check (2026-12-28)

Run by the repository owner's session with consent, not by the implementer: `npx -y skills`,
Node v26.11.1, `DISABLE_TELEMETRY=1`, source = a local copy of the repository at HEAD.

| Step | Result |
|---|---|
| `skills add <copy> --list` **without** `skills.sh.json` | "Found 16 skills": the 15 public skills, found by the recursive fallback under `packs/`, **plus `team-conventions` from `kit-template/`**, which must not be offered |
| the same **with** `skills.sh.json` listing the six `./packs/<pack>/skills` folders | "Found 15 skills": exactly the public ones, `team-conventions` gone |
| `skills add <copy> --skill seogeo -a claude-code -y` in a project | `.claude/skills/seogeo/` with `SKILL.md` and all 12 files of `references/`, as a **copy** (no link and no `.agents/` folder in this mode); `skills-lock.json` in the project root |

Conclusion: variant A works. The manifest is not only a hint for discovery: without it the fallback
search also offers the skill of the kit template, so the manifest must list folders under `packs/` and
nothing else (a test asserts the shape of every path).

Not checked: installing from the GitHub address (needs a push), the link layout with several agents
(section 6 is tested against links the tests create themselves), `skills update`.

The fallbacks that were prepared and are not needed: `.claude-plugin/marketplace.json` generated from
`packs/` (variant B), and a generated `skills/` folder in the root, which would duplicate the sources
in git.

### 5.2 The manifest (variant A)

`skills.sh.json` in the root lists `./packs/<pack>/skills` for every pack that has at least one skill,
in alphabetical order, and nothing else.

- It is generated: `npm run skills:manifest` (`scripts/skills-manifest.mjs`, logic in
  `src/skills-manifest.mjs` on top of `indexPacks` and `layerItems` from `src/collect.mjs`).
- `lint` reports an error when the file differs from what the generator would write: a pack is missing,
  a path is extra or does not exist, the order differs. The check runs when `lint` is given a source
  root or its `packs/` folder **and the file exists there**. A kit without the file is not checked, so
  private and team kits keep passing.
- A test asserts that the file of this repository exists, equals the generated one and covers every
  pack with skills. That test, not `lint`, is what catches a deleted manifest.
- The file is not in `files` of `package.json`: `npx skills` reads git, not the npm package.
- Skills that a pack only references (the `external` key of RFC-0007) have no files here and stay out
  of the manifest.

### 5.3 Skills must work as plain files

In a source that has `skills.sh.json`, `lint` warns about every `{{vars.*}}` and `{{mak.*}}` in a
Markdown file of a skill: `npx skills` copies files without rendering, so the skill "will not work when
installed with npx skills". There are no such places today; the warning guards against regressions.

## 6. Both paths in one project

The case: a kit project where somebody ran `npx skills add …`. That CLI creates
`.agents/skills/<name>/` and the link `.claude/skills/<name>`, or, for one agent or with `--copy`, a
plain copy in the folder of that agent (seen in section 5.1).

1. `sync` does not change or delete files without the kit marker, reached directly or through a link.
2. `sync` never writes through a symbolic link. Before writing, every changed output is checked for a
   link on the way from the project root; if there is one, `sync` (and `check`) stops with the link, its
   target, the kit item that needs the path and both ways out. Stale files behind a link are forgotten,
   not deleted.
3. A name that equals a managed skill, without a link (`--copy`), is caught by the ownership check; its
   message now names the kit item and the same two ways out.
4. A name the kit does not manage stays. `list` shows it as added by hand, `check --strict` fails as
   before. `discover` now follows a linked skill folder, so a Claude-only project sees the skill too.
5. `adopt --new` copies the files (not the link) into the layer, removes the link and, when it points
   inside the project, the copy behind it; the next `sync` generates the skill for every tool. The
   `skills-lock.json` of the other CLI is left alone.

The two ways out of a name collision: remove the other installer's copy (`npx skills remove <name>`) to
take the kit version; or keep that copy with `disable <name>` followed by `adopt --new <name>`.
`adopt --new` alone cannot take a skill whose name the kit is about to generate, which is why the
message names `disable` first.

## 7. Documentation

- All four READMEs have a section "Install one skill": both commands and how they differ, the table of
  public skills by pack, sets for the two skills that link to neighbours, the way from a trial to the
  kit, and what to do when a skill is already installed with `npx skills`.
- `AGENTS.md`: `add` / `remove` in "Which command, when", the cheat sheet and the adoption table;
  `skills.sh.json` and the new modules in the repository map; rules for authors (no variables in
  skills, regenerate the manifest for a new pack with skills); the rule about symbolic links.

## 8. Tests

`test/engine.test.mjs`, through the real CLI in temporary folders, without the network and without
`npx skills` (the tests create the links and files that CLI would leave):

- `add` in an empty folder: config with `"packs": []`, the skill in place, nothing of `core`, no folder
  for a tool without files, second `sync` without changes, `check --strict` passes;
- a pack, several arguments mixing packs and items, unknown names, bad `--targets`: nothing left behind;
- target detection, `--targets`, the `cli` key with and without the dependency, an untouched `AGENTS.md`;
- `add core` still writes the full output; a foreign file in the way leaves no config;
- with a config `add` = `enable`, `remove` = `disable`; an ambiguous name restores the config;
- the manifest equals the generator; `lint` fails on a stale manifest, passes on a kit without one, and
  warns about variables in skills;
- the five cases of section 6, including a Claude-only project.

## 9. Acceptance

- `npm run lint && node bin/multi-agent-kit.mjs lint packs --deny <deny file> && npm test` pass.
- From a checkout, `node <path>/bin/multi-agent-kit.mjs add seogeo` in an empty folder gives the skill
  in `.claude/skills/` and `.agents/skills/` and a config.
- Done on 2026-12-28 (section 5.1): `npx skills add <local copy> --list` shows the 15 public skills;
  installing one brings its folder whole.
- **Pending, after a push to GitHub:** `npx skills add ershov-ilya/multi-agent-kit --skill seogeo`.
- **Pending, after a release to npm:** `npx -y multi-agent-kit@1 add …` works for everyone only once a
  version with `add` is published. Until then 1.2.0 answers "Unknown command: add".

## 10. Out of scope

Installing from other sources in one command (`add … --from <git>`); `.claude-plugin/marketplace.json`
as an additional channel (RFC-0008); English versions of skills and descriptions; a manifest for the
private kit; external skills in packs (RFC-0007).

## 11. Open questions

- Does `skills` lay out links as documented when several agents are selected, and does `skills update`
  refresh a skill installed from this repository? (not covered by section 5.1)
- How does a repository appear in the skills.sh catalog: automatically after the first installation, or
  by submission?
- `add` cannot take over foreign copies in one step. An `add --take-over` would close the gap of
  section 4.7; not needed until somebody hits it.
