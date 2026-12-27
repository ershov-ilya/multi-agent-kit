# multi-agent-kit

One source of skills, agents, rules, commands and MCP servers for **Claude Code**, **Cursor** and **Codex**, and on request for **GitHub Copilot**, **OpenCode**, **Kimi Code**, **Hermes** and **OpenClaw**. Write a skill once, connect the packs a project needs, and every project gets the same up-to-date files for every tool. Public packs live here; your private and project-specific layers stay in your own repositories.

> The bundled skills are written in Russian. The engine and the pack format are language-agnostic.

## Why

If you work with AI coding agents across several projects, you probably know these problems:

- **Copies drift.** A good skill gets copied from project to project; you improve it in one place and
  the other copies stay old.
- **Three tools, three formats.** Claude Code wants `.claude/skills/`, Cursor wants `.cursor/rules/*.mdc`,
  Codex wants `.agents/skills/` and TOML agents. Keeping them in sync by hand is busywork.
- **Personal and public get mixed.** Some skills are fine to share, others contain your clients, hosts
  or notes. Copy-paste does not know the difference.
- **A new laptop or a new teammate starts from zero.** The skills live only in the projects they were
  copied into.
- **Every new project starts from scratch.** Orchestrator, QA and devops agents, decision records —
  set up again each time.

## What you get

- **One source, many projects.** Skills live in packs (this package, your team kit, your private kit).
  Projects say which packs they want; `sync` generates the files. Improve a skill once — every project
  picks it up on the next `sync`.
- **Every tool at once.** One skill or agent becomes `.claude/`, `.cursor/` and `.codex/` / `.agents/`
  files automatically, and `.github/`, `.opencode/`, `.kimi-code/` ones for the tools you turn on.
- **Regeneration without remembering.** Optional session hooks, git hooks and a watcher run `sync` for
  you when a skill changes.
- **Public and private layers.** Private kits stay out of git in every project that uses them; public
  ones can be shared and improved by anyone.
- **Pick what each project needs.** `list` shows everything available; `enable` / `disable` switch packs
  or single skills.
- **Edit anywhere.** Fixed a skill inside a project, or an agent created a new one in `.claude/skills/`?
  `adopt` moves it back to the source, and from there to every tool and project.
- **Safe by design.** The engine only touches files it generated (they carry a marker) and refuses to
  overwrite anything else. `check` in CI catches stale files and private files that slipped into git.
- **A ready project template.** `create-multi-agent-project` starts a monorepo with an orchestrator,
  zone subagents, QA, devops and an ADR / RFC process.

## Two commands, two jobs

This repository publishes **two npm packages**. They are easy to confuse:

| | `npx create-multi-agent-project my-app` | `npx multi-agent-kit <command>` |
|---|---|---|
| What it is | a one-time project generator (like `create-react-app`) | the tool itself |
| When | once, when a project is born | every day, inside an existing project |
| What it does | creates the `my-app` folder from the template, adds `multi-agent-kit` to `devDependencies`, installs it, generates agent files | `sync`, `check`, `list`, `enable`, `adopt`, `delete`, … |
| Afterwards | not needed any more | stays in the project as a dev dependency |

The generator is a thin wrapper: `npx create-multi-agent-project my-app` does the same as
`npx -y multi-agent-kit create my-app --install`. `npm create multi-agent-project my-app` is another
spelling of the same thing.

### Where npx gets the code, and which version

`npx <package>` looks for the package in this order and runs the first match:

1. the current project's `node_modules` (a dev dependency);
2. a global install (`npm i -g`);
3. npx's own cache (`~/.npm/_npx/`) from earlier runs;
4. the npm registry: it downloads the package into the cache, asking "Ok to proceed?" first.

What this means in practice:

| You write | You get |
|-----------|---------|
| `npx multi-agent-kit sync` in a project with the dev dependency | the version pinned in that project's `package.json` — the same for the whole team |
| `npx -y multi-agent-kit sync` in a folder without `package.json` | whatever npx finds in its cache, or the latest from npm; `-y` skips the question |
| `npx -y multi-agent-kit@latest sync` | always the newest release |
| `npx -y multi-agent-kit@1 sync` | the newest 1.x: fresh fixes, no surprise major upgrade |
| `npx -y github:ershov-ilya/multi-agent-kit#v1.0.0 sync` | straight from GitHub at a tag, no npm involved |

Your local clone of this repository is **never** used by npx on its own. To work on the kit itself,
either run `node ~/code/multi-agent-kit/bin/multi-agent-kit.mjs <command>`, or `npm link` once in the
clone, or point the source at it in `multi-agent-kit.json`:
`{ "package": "multi-agent-kit", "path": "~/code/multi-agent-kit" }`.

## Getting started

**A new project** — monorepo with `workspace/`, `web/`, `engine/`, an orchestrator and decision records:

```bash
npx create-multi-agent-project@latest my-app
```

Then fill `workspace/agent-kit/context/project.md` and `vars` in `multi-agent-kit.json`.

**An existing Node.js project:**

```bash
npm i -D multi-agent-kit
npx multi-agent-kit init      # writes multi-agent-kit.json (reuses an old agent-kit/ folder if there is one)
npx multi-agent-kit sync      # generates .claude/ .cursor/ .codex/ .agents/
```

**A folder without `package.json`** (notes, an Obsidian vault, a non-JS project) — write
`multi-agent-kit.json` (or run `npx -y multi-agent-kit init`) and use `npx -y multi-agent-kit@1 sync`.
Set `"cli": "npx -y multi-agent-kit@1"` in the config so agents in that project run the same command.

**A project that already has hand-copied skills:** write the config, then

```bash
npx multi-agent-kit sync --take-over
```

Copies identical to their source become managed; the rest are listed so you can decide for each.

**A teammate clones the project, or you get a new laptop:**

```bash
npm install
npx multi-agent-kit sync --update   # also pulls team and private kits from git
```

Projects created from the template have npm scripts for this: `npm run agents:sync`,
`agents:update`, `agents:check`.

## Install one skill

You do not need the whole kit to try one skill. Two commands do it in any folder, including one
without `package.json`:

```bash
npx -y multi-agent-kit@1 add seogeo                              # the kit's own installer
npx skills add ershov-ilya/multi-agent-kit --skill seogeo        # the third-party skills CLI (skills.sh)
```

| | `multi-agent-kit add` | `npx skills add` |
|---|---|---|
| Brings | skills, and also agents, rules, commands, MCP servers and whole packs | skills only |
| Leaves in the project | `multi-agent-kit.json` with `"packs": []` and what you asked for: the project is now a kit project, so `add`, `list` and `sync --update` keep working | the skill files and the `skills-lock.json` of that CLI |
| Tools | the ones found in the project (`.claude/`, `.cursor/`, `.codex/`, `AGENTS.md`, …), else Cursor, Claude Code and Codex; `--targets claude,cursor` to choose | the ones that CLI detects or you pass with `-a` |
| Updates | `sync` after a package update, `sync --update` for git kits | `npx skills update` |

`add` without a config writes only the config, the skill for the chosen tools and the kit's manifests:
no orchestrator, no rules, no blocks in `AGENTS.md`. With a config it equals `enable`. `remove` equals
`disable`. Both take several names and sync once.

Public skills (the texts are mostly in Russian; agents answer in the user's language):

| Pack | Skill | What it is for |
|------|-------|----------------|
| `core` | `design-agent-pack` | designing, building and reviewing packs of Agent Skills and MCP servers |
| `design` | `design` | which design skill to use and in what order: direction and taste, build, motion, critique |
| `development` | `threat-review` | reading an RFC, ADR, TASK or BRD as an attacker would, before development |
| `growth` | `seogeo` | SEO and GEO: Google, Yandex, Bing and visibility in AI search |
| `growth` | `internet-marketing` | internet marketing for digital products, sites and landing pages |
| `growth` | `micro-markup` | Open Graph, Twitter Cards and Schema.org JSON-LD: audit and authoring |
| `growth` | `social-media-and-personal-brand` | social media and personal brand for a founder, expert, startup or SaaS |
| `product` | `jobs-to-be-done` | Jobs To Be Done for digital products, sites and landing pages |
| `product` | `nudge` | behavioural economics, cognitive biases and nudging in interfaces |
| `product` | `octalysis` | the Octalysis gamification framework: 8 core drives and game techniques |
| `product` | `presentation` | preparing talks and slide decks of TED level |
| `product` | `state-transitions` | what a person sees between a click and the result |
| `product` | `user-best-practices-and-habits` | how people really use digital services in 2025–2026 |
| `safety` | `legal` | legal requirements for digital services |
| `safety` | `secure-by-design` | security in the design and development of digital services |
| `thinking` | `exothinking` | a thinking partner for open-ended, strategic and creative questions |

Most skills stand alone. Two of them link to neighbours (`../legal/SKILL.md`); a link works when the
neighbour is installed too, so take them as a set:

```bash
# a site launch: search, share previews, legal pages
npx -y multi-agent-kit@1 add seogeo micro-markup legal
npx skills add ershov-ilya/multi-agent-kit --skill seogeo micro-markup legal

# internet-marketing with everything it refers to
npx -y multi-agent-kit@1 add internet-marketing seogeo micro-markup social-media-and-personal-brand \
  jobs-to-be-done nudge octalysis user-best-practices-and-habits legal secure-by-design

# social-media-and-personal-brand with everything it refers to
npx -y multi-agent-kit@1 add social-media-and-personal-brand internet-marketing seogeo micro-markup \
  jobs-to-be-done nudge presentation legal
```

**From a trial to the kit.** After `add` the project already has `multi-agent-kit.json`:

```bash
npx -y multi-agent-kit@1 list --long      # everything else that is available
npx -y multi-agent-kit@1 add growth       # a whole pack
npx -y multi-agent-kit@1 add core         # the kit workflow: /do, /summary, the search agent
```

**A skill is already installed with `npx skills`.** That CLI keeps its copy in `.agents/skills/<name>/`
and links `.claude/skills/<name>` to it, or copies the skill straight into one tool's folder. The kit never changes files it did not generate and never
writes through a link:

- a skill the kit does not manage stays as it is; `list` shows it as added by hand and `check --strict`
  fails until you move it into a layer with `npx multi-agent-kit adopt --new` (the files are copied,
  the link and the other CLI's copy are removed, and every tool gets the skill);
- a skill with the same name as one the kit has to generate stops `sync` with the path that is in the
  way. Remove the other copy (`npx skills remove <name>`) to take the kit version, or keep it:
  `npx multi-agent-kit disable <name>` and then `adopt --new <name>`.

## Everyday examples

```bash
npx multi-agent-kit sync               # regenerate files from the sources you already have
npx multi-agent-kit sync --update      # first pull fresh versions of git kits (team, private), then regenerate
npx multi-agent-kit check              # change nothing, fail if files are stale — for CI and pre-commit
npx multi-agent-kit check --strict     # … and also fail on skills or agents added by hand to tool folders
npx multi-agent-kit watch              # regenerate on every change of the config, the local layer or a path source
```

`sync` uses what is on disk and in the git cache; `sync --update` fetches git sources first. `check`
never writes anything.

```bash
npx multi-agent-kit list --long        # everything available: [x] enabled packs, on / ex / ovr per item
npx multi-agent-kit enable growth      # turn on a whole pack
npx multi-agent-kit enable seogeo      # turn on one skill, the rest of its pack stays off
npx multi-agent-kit disable octalysis  # turn one skill off
```

`enable` / `disable` edit `packs`, `include` and `exclude` in `multi-agent-kit.json` and run `sync`.

```bash
npx multi-agent-kit adopt .claude/skills/nudge/SKILL.md    # you edited a generated file: move the edit to its source
npx multi-agent-kit adopt --new                            # a skill was created by hand in .claude/skills/: move it to the local layer
npx multi-agent-kit adopt --new --to acme-kit:team         # … or into a team kit, so other projects get it too
```

`adopt <file>` is for **changes** to existing items; `adopt --new` is for **new** items that no source
has yet. Set `"autoAdopt": "local"` in the config to adopt new items on every `sync`.

```bash
npx multi-agent-kit delete old-skill        # preview: what would be removed and where
npx multi-agent-kit delete old-skill --yes  # remove from writable sources, generated files and hand-made copies
```

Deleting from a shared kit affects every project that uses it; read-only sources (the npm package, git
caches) get an `exclude` in this project instead.

## Cheat sheet

| I want to… | Run |
|------------|-----|
| start a new project | `npx create-multi-agent-project@latest my-app` |
| add the kit to an existing project | `npm i -D multi-agent-kit && npx multi-agent-kit init` |
| regenerate agent files | `npx multi-agent-kit sync` (`npm run agents:sync`) |
| get fresh team / private kits | `npx multi-agent-kit sync --update` (`npm run agents:update`) |
| check in CI | `npx multi-agent-kit check --strict` (`npm run agents:check`) |
| regenerate automatically | `"autoSync": ["session", "commit"]` in the config, or `npx multi-agent-kit watch` |
| take over hand-copied skills | `npx multi-agent-kit sync --take-over` |
| see what is available | `npx multi-agent-kit list --long` |
| install one skill or pack with one command | `npx -y multi-agent-kit@1 add <name>…` (creates a minimal config when there is none) |
| turn a pack or skill on / off | `npx multi-agent-kit enable <name>` / `disable <name>` |
| keep an edit made in a generated file | `npx multi-agent-kit adopt <file>` |
| publish a skill created by hand | `npx multi-agent-kit adopt --new [--to source:pack]` |
| remove a skill everywhere | `npx multi-agent-kit delete <name>` → `--yes` |
| start a team or private kit | `npx multi-agent-kit new-kit acme-team-kit` |
| check packs before publishing | `npx multi-agent-kit lint packs --deny lint-deny.txt` |
| record an accepted decision | `npx multi-agent-kit decisions create ADR platform topic --status accepted` |
| use the newest kit once | `npx -y multi-agent-kit@latest <command>` |

## How it works

```
multi-agent-kit.json ──► sources ──► packs ──► local layer ──► .claude/ .cursor/ .codex/ .agents/ … .mcp.json AGENTS.md
                         (package,    (core,    (your own
                          git, path)   product…) agents, rules)
```

- **Sources** are places with `packs/`: this npm package, a git repository, or a local folder.
- **Packs** are folders with `skills/`, `agents/`, `commands/`, `rules/`, `context/`, `mcp/`.
- **Local layer** is the project's own folder in the same format. It wins over packs.
- Later layers override earlier ones by item name (`skills/nudge`, `agents/qa`, …).
- Generated files carry a `Generated by multi-agent-kit. Source: …` marker. The engine only
  touches files with that marker and refuses to overwrite anything else.
- Nothing is on by default except the `core` pack: a project gets exactly the packs it lists.

### Config

```json
{
  "name": "my-app",
  "targets": ["claude", "cursor", "codex"],
  "sources": [
    "multi-agent-kit",
    { "git": "git@github.com:me/my-private-kit.git", "ref": "main", "path": "~/code/my-private-kit", "private": true, "optional": true }
  ],
  "packs": ["core", "development", "product", "safety", "personal"],
  "include": ["growth/skills/seogeo"],
  "exclude": ["octalysis"],
  "local": "workspace/agent-kit",
  "vars": { "prod_host": "app-1", "domain": "example.com" },
  "decisions": { "directory": "workspace/docs/decisions", "scopes": ["platform", "web", "engine"] }
}
```

| Key | Meaning |
|-----|---------|
| `targets` | which tools to generate for: `claude`, `cursor`, `codex`, `copilot`, `opencode`, `kimi`, `hermes`, `openclaw` (default: the first three) |
| `sources` | `"package-name"`, `{ "package" }`, `{ "git", "ref" }` or `{ "path" }`; `path` wins when it exists |
| `packs` | packs to enable; write `source-id:pack` when two sources have the same pack name |
| `include` / `exclude` | single items from other packs / items to drop |
| `local` | the project's own layer |
| `vars` | values for `{{vars.name}}` in pack files (defaults come from `pack.json`) |
| `decisions` | enables the BRD / TASK / ASK-HUMAN / TESTS / RFC / ADR / OPS workflow and `multi-agent-kit decisions` |
| `cli` | how agents in this project should call the tool (default `npx multi-agent-kit`) |
| `commitPrivate` | commit files from private sources too (default: keep them out of git) |
| `autoAdopt` | `"local"` or `"source:pack"`: move items added by hand into that layer on every `sync` |
| `subprojects` | folders with their own `multi-agent-kit.json`, synced together with this one (see below) |
| `autoSync` | any of `"session"`, `"commit"`, `"watch"`: regenerate without running `sync` by hand (see below) |

### Monorepos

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

### Skill files and duplicates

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

### What each tool gets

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

### Automatic regeneration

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

### Links between items

Write links between kit items as relative paths inside the layer: `../context/adr.md`,
`../skills/tool/SKILL.md`. `sync` rewrites them for each tool to where that item is generated. Start a
link to a project file with `{{mak.root}}` (`{{mak.root}}docs/decisions/0001-ADR.md`): it becomes the
path from the generated file to the project root, also when a monorepo root aggregates the item.
`lint` warns about links that leave the layer, and `sync` warns about generated links that do not
resolve.

### MCP servers with local values

MCP definitions in a layer are committed, so they hold names of environment variables, never values;
`lint` rejects secrets. Each machine supplies the values through its environment, in the variable
syntax of each tool's MCP documentation (for example `${VAR}` in Claude Code's `.mcp.json`). A hand-written `.cursor/mcp.json` or `.mcp.json` is never overwritten: `sync` stops
and asks you to move its servers into `mcp/<name>.json` of the local layer.

### Public and private layers

Mark a source `"private": true` (or put `"private": true` into its `multi-agent-kit.source.json`).
Files generated from it are listed in `.git/info/exclude`, never in committed manifests, and
`multi-agent-kit check` fails if one of them is tracked. A private item may not share a name with a
public one, so the same path is never public in one checkout and private in another. Teammates without
access to a source marked `"optional": true` get a warning instead of an error.

### External skills

A pack may list single skills that live in somebody else's git repository. The kit stores only the
reference; `sync` fetches the files and installs them next to the pack's own skills:

```json
{
  "description": "…",
  "external": [
    { "git": "https://github.com/emilkowalski/skills", "skill": "skills/emil-design-eng", "as": "emil-design-eng" },
    { "git": "https://github.com/Leonxlnx/taste-skill", "skill": "skills/taste-skill", "as": "design-taste-frontend", "commit": false }
  ]
}
```

- The commit of each skill is pinned in `multi-agent-kit.lock.json` (commit it). `sync` never moves it;
  `sync --update` takes the head of the branch and prints `name: old → new, files changed: N`.
- Third-party text is copied as it is (no variables, no link rewriting) with the usual ownership marker.
  The `hooks:` block of its frontmatter is removed unless the entry says `"hooks": true`.
- On install and on every update `sync` lists executable files and scripts the skill brings and warns
  when it is larger than 5 MB or 500 files. `"exclude": ["assets/photos/**"]` drops files;
  `"commit": false` keeps the skill out of git (like private files: restored by `sync` on each machine).
- `enable`, `disable`, `exclude`, `include` and `list` treat an external skill like any other;
  `adopt` refuses to edit it: override it with your own skill of the same name in the local layer.

The bundled pack `design` works this way: `npx multi-agent-kit add design`. Details:
[docs/pack-format.md](docs/pack-format.md#external-skills).

### Your own kits

Team process, internal services and personal notes live in kits: separate (usually private)
repositories with the same format. Start one with `npx multi-agent-kit new-kit acme-team-kit` and
follow [docs/private-and-team-kits.md](docs/private-and-team-kits.md).

## All commands

| Command | What it does |
|---------|--------------|
| `sync [--update] [--take-over] [--quiet]` | generate files; `--update` refreshes git sources first; reports items added by hand; `--quiet` is for hooks |
| `check [--strict]` | CI mode: changes nothing, fails when generated files are stale or private files are tracked; `--strict` also fails on items added by hand |
| `watch` | regenerate on every change of the config, the local layer or a source connected by `path` |
| `hooks install` / `hooks uninstall` | add or remove the kit's block in `.git/hooks` (`pre-commit`, `post-merge`, `post-checkout`) |
| `list [--long] [--enabled] [--json]` | catalog of every source (public, team, private): packs, items and their state here |
| `add <pack\|item>… [--targets a,b]` / `remove <pack\|item>…` | install packs or single items with one command: without a config it creates a minimal one (`"packs": []`, tools found in the project) and syncs; with a config they equal `enable` / `disable` |
| `enable <pack\|item>…` / `disable <pack\|item>…` | turn packs or single skills/agents/rules on or off, then sync once |
| `adopt <file>…` | copy hand edits of generated files back to the source |
| `adopt --new [--to local\|source:pack] [--from .claude]` | move skills/agents/rules added by hand into a layer and generate them for every tool |
| `delete <item> [--yes]` | remove an item from writable sources, outputs and hand-made copies (preview without `--yes`) |
| `lint [dir] [--deny file]` | validate packs: metadata, links, secrets, denied words |
| `decisions pending` | list open and deferred ASK-HUMAN items without changing files |
| `decisions create TYPE scope topic` / `decisions index` | numbered BRD / TASK / ASK-HUMAN / TESTS / RFC / ADR / OPS documents |
| `init` | create `multi-agent-kit.json` (reuses a legacy `agent-kit/` folder) |
| `create <dir> [--name] [--install] [--no-git]` | start a project from the template (what `create-multi-agent-project` calls) |
| `new-kit <dir> [--public]` | start a private or team source of packs |

Commands that work on a project accept `--root <dir>` to run against another folder.

### Choosing a project document

Ask `/adr` which document fits your change. Questions are answered without writing files.
Use BRD for shared business requirements and TASK for a specific change with acceptance checks.
Use TESTS to map feature scenarios and bug regressions to automated checks and their run commands.
For each bug, verify that the same check fails before the fix and passes afterwards.
You can implement an approved RFC directly. An ADR records a lasting architectural choice.

```bash
npx multi-agent-kit decisions create BRD platform returns
npx multi-agent-kit decisions create TASK web refund-button
npx multi-agent-kit decisions create TESTS web refunds
npx multi-agent-kit decisions index
```

New ADRs default to `proposed`. Add `--status accepted` for an existing decision.
After editing a document, rebuild the index. It groups business requirements, test coverage, open tasks
and closed tasks separately. See the [decision guide](packs/development/context/decisions.md) (Russian).

## Packs in this package

Use `/brd` where slash commands are available, or ask `brd-agent` to turn a feature idea into requirements. For example, “Write a BRD, a design task and a test plan for the new view.” Ask `design-agent` to build a clickable prototype for a document, for example “Design TASK-0010”; it adds relative links to the prototype to the matching BRD, TASK and RFC. Existing `decisions` and `mak:decisions` pack names still work. Keep the `decisions` configuration key and CLI command.

Ask `adr-agent` or use `/adr` to design a change from a TASK or RFC. The agent reviews the code and design, specifies storage, migrations, contracts and compatibility constraints, then updates the regression plan. Use `--from` with the exact source filename in the configured decisions directory to keep its number. Reuse an existing TESTS plan for the feature.

```bash
npx multi-agent-kit decisions create ADR web refunds --from 0042-TASK-web-refunds.md
npx multi-agent-kit decisions create TESTS web refunds --from 0042-TASK-web-refunds.md
npx multi-agent-kit decisions create OPS web refunds --from 0042-TASK-web-refunds.md
npx multi-agent-kit decisions create ASK-HUMAN web refunds --from 0042-TASK-web-refunds.md
npx multi-agent-kit decisions pending
```

Ask `/adr` what still needs human attention before release. One ASK-HUMAN journal per request
keeps questions, manual steps, production impact and dated responses alongside the chat.
`decisions pending` reads item headings in the configured directory and its subdirectories,
including journals for completed tasks.

In a fresh chat, try `/dev Implement TASKS-0042` or ask [`dev-agent`](packs/development/agents/dev-agent.md) by name. It reads the project rules, implements the change with regression tests, updates TESTS and records architectural clarifications in ADR and practical lessons in OPS. New ADR and OPS files keep the task or RFC number. OPS can be created before an ADR exists.

| Pack | Contents |
|------|----------|
| `core` | agent-kit workflow, `/do`, `/refresh-context`, `/summary`, `search` agent |
| `development` | BRD / TASK / ASK-HUMAN / TESTS / RFC / ADR / OPS and optional STRATEGY, `/adr`, `/brd`, `/dev`, `/full-cycle`, `brd-agent`, `design-agent`, `adr-agent`, `security-agent`, `dev-agent`, `full-cycle-agent`, `decision-review` agent, skill `threat-review` |
| `thinking` | `exothinking` — thinking partner for open-ended problems |
| `product` | `jobs-to-be-done`, `octalysis`, `nudge`, `user-best-practices-and-habits`, `presentation`, `state-transitions` |
| `growth` | `seogeo`, `internet-marketing`, `micro-markup` (Open Graph, JSON-LD) |
| `safety` | `secure-by-design`, `legal` (Russian and international law for digital products) |
| `design` | `design` (router skill) plus two external skills fetched from their authors' repositories: `design-taste-frontend` ([Taste Skill](https://github.com/Leonxlnx/taste-skill)) and `emil-design-eng` ([Emil Kowalski](https://github.com/emilkowalski/skills)) |

## Contributing

New skills and fixes are welcome: see [CONTRIBUTING.md](CONTRIBUTING.md) and the
[pack format](docs/pack-format.md).

## License

[MIT](LICENSE)
