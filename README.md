# multi-agent-kit

A multi-agent workflow for your coding agents: an orchestrator that delegates, subagents for each
zone of the project, and a numbered trail of decisions.

multi-agent-kit sets a project up for work with several AI agents and keeps that setup the same in
every project and every tool. The workflow is made of plain agent skills, subagents, rules, slash
commands and MCP servers. You write them once; `sync` generates the files each tool expects. Single
agent skills can also be installed on their own, without the workflow.

**Works with:** Claude Code, Cursor and Codex by default; GitHub Copilot, OpenCode, Kimi Code,
Hermes and OpenClaw when you turn them on.

## Try it with one command

**One skill, in any folder** (a `package.json` is not needed):

```bash
npx -y multi-agent-kit@2 add exothinking
```

```bash
npx skills add ershov-ilya/multi-agent-kit --skill exothinking
```

The first is the kit's own installer, the second is the third-party `skills` CLI. They differ in
what they leave behind: see [Install one skill](#install-one-skill).

**A new project with the whole workflow** — a monorepo with an orchestrator, zone subagents, QA,
devops and decision records:

```bash
npx create-multi-agent-project@latest my-app
```

**An existing project:**

```bash
npm i -D multi-agent-kit
npx multi-agent-kit init
npx multi-agent-kit sync
```

## What is inside

| Pack | Contents | Language |
|------|----------|----------|
| `core` | the kit workflow for agents, `/do`, `/refresh-context`, `/summary`, the `search` agent, skills `multi-agent-kit` (the guide and the weekly update check) and `design-agent-pack` | English |
| `development` | the decisions process (BRD, TASK, ASK-HUMAN, FEEDBACK, TESTS, RFC, ADR, OPS, optional STRATEGY), `/brd`, `/adr`, `/dev`, `/full-cycle`, `brd-agent`, `design-agent`, `adr-agent`, `security-agent`, `dev-agent`, `full-cycle-agent`, `decision-review`, skills `threat-review`, `mobile-app-from-web`, `android-demo-screencast` and `web-video-publish` | English |
| `thinking` | `exothinking`: a thinking partner for open-ended, strategic and creative questions | English |
| `design` | `design`, a router skill, plus two external skills fetched from their authors' repositories: `design-taste-frontend` ([Taste Skill](https://github.com/Leonxlnx/taste-skill)) and `emil-design-eng` ([Emil Kowalski](https://github.com/emilkowalski/skills)) | English |
| `product` | `jobs-to-be-done`, `nudge`, `octalysis`, `presentation`, `state-transitions`, `user-best-practices-and-habits` | Russian locale only in 2.0 |
| `growth` | `seogeo`, `internet-marketing`, `micro-markup`, `social-media-and-personal-brand` | Russian locale only in 2.0 |
| `safety` | `secure-by-design`, `legal` | Russian locale only in 2.0 |

`product`, `growth` and `safety` are not translated yet. They are installed with the Russian locale
(see [Languages](#languages)); English versions follow pack by pack.

Only `core` is on by default. A project gets exactly the packs it lists.

## The workflow

The project template and the `development` pack give a project three things.

- **An orchestrator.** One agent takes the request, splits it and hands the parts to subagents. In
  the template it lives in the `workspace/` folder next to the project documents.
- **Subagents by zone.** The template has `web-subagent`, `engine-subagent`, `qa` and `devops`. The
  `development` pack adds agents for the stages of a change: `brd-agent` (requirements),
  `design-agent` (a clickable prototype), `adr-agent` (architecture), `security-agent` (threat
  review), `dev-agent` (implementation with regression tests) and `full-cycle-agent`.
- **Decision records.** Numbered documents in one folder, with an index in `ACTIVE.md`:

| Document | Use it for |
|----------|------------|
| BRD | shared business requirements |
| TASK | one change with acceptance checks |
| RFC | a proposal to discuss; an approved RFC can be implemented directly |
| ADR | a lasting architectural choice |
| TESTS | feature scenarios and bug regressions mapped to automated checks |
| OPS | what was learned while rolling a change out |
| ASK-HUMAN | questions and manual steps that wait for a person |
| FEEDBACK | what a check of an implemented feature showed: items by round, each with a decision; keeps the number of the request it is about |

A change usually goes like this:

```
/brd  the idea becomes requirements, a design task and a test plan
/adr  the change is designed from the TASK or RFC: storage, contracts, migrations, regression plan
/dev  Implement TASK-0042: code, tests, updates to TESTS, ADR and OPS
```

Where slash commands are not available, ask the agent by name (`brd-agent`, `adr-agent`,
`dev-agent`). Ask `/adr` which document fits a change, or what still needs a person before release.

The same documents from the command line:

```bash
npx multi-agent-kit decisions create BRD platform returns
npx multi-agent-kit decisions create TASK web refund-button
npx multi-agent-kit decisions create ADR web refunds --from 0042-TASK-web-refunds.md
npx multi-agent-kit decisions create TESTS web refunds --from 0042-TASK-web-refunds.md
npx multi-agent-kit decisions pending
npx multi-agent-kit decisions index
```

`--from` keeps the number of the source document. New ADRs start as `proposed`; add
`--status accepted` for a decision that already exists. `decisions pending` lists open ASK-HUMAN
and FEEDBACK items and changes nothing. `decisions create FEEDBACK web refunds --from 0042-TASK-web-refunds.md`
starts the journal of feedback on an implemented request: it keeps the request's number and name. Details: the
[decision guide](packs/development/context/decisions.md).

## Install one skill

```bash
npx -y multi-agent-kit@2 add exothinking
npx skills add ershov-ilya/multi-agent-kit --skill exothinking
```

| | `multi-agent-kit add` | `npx skills add` |
|---|---|---|
| Brings | skills, and also agents, rules, commands, MCP servers and whole packs | skills only |
| Leaves in the project | `multi-agent-kit.json` with `"packs": []` and what you asked for; `add`, `list` and `sync --update` keep working | the skill files and that CLI's `skills-lock.json` |
| Tools | the ones found in the project (`.claude/`, `.cursor/`, `.codex/`, `AGENTS.md`, …), else Cursor, Claude Code and Codex; `--targets claude,cursor` to choose | the ones that CLI detects or you pass with `-a` |
| Updates | `sync` after a package update, `sync --update` for git kits | `npx skills update` |

`add` without a config writes only the config, the skill for the chosen tools and the kit's
manifests: no orchestrator, no rules, no blocks in `AGENTS.md`. With a config it equals `enable`;
`remove` equals `disable`. Both take several names and sync once.

From a trial to the kit:

```bash
npx -y multi-agent-kit@2 list --long      # everything else that is available
npx -y multi-agent-kit@2 add design       # a whole pack
npx -y multi-agent-kit@2 add core         # the kit workflow: /do, /summary, the search agent
```

A skill that `npx skills` already installed is never overwritten by the kit:
[what to do](docs/reference.md#a-skill-is-already-installed-with-npx-skills).

**All skills of the edition at once**, with the third-party CLI:

```bash
npx skills add ershov-ilya/multi-agent-kit -y        # into the current project
npx skills add ershov-ilya/multi-agent-kit -y -g     # for every project of this user
```

`-y` installs every skill without questions (the same as `--skill '*'`); `-g` puts them into the
home folder (`~/.agents/skills`, `~/.claude/skills`) instead of the project. Among them is the
guide skill `multi-agent-kit`: it tells the agent what the kit is, how to grow a skills-only
install into the full kit, and to check for updates once a week (`npx skills update`, or
`sync --update` where the kit is installed) and say in one line what changed.

## Languages

The kit is in English by default. A Russian edition ships as a locale: the package
`multi-agent-kit-ru`, kept in this repository and released with the kit.

- A project turns it on with `"locale": "ru"` in `multi-agent-kit.json`, or with one command:

  ```bash
  npx multi-agent-kit locale ru
  ```

  In a project with a `package.json`, install the locale package first: `npm i -D multi-agent-kit-ru`.
  In a folder without one, the locale package is also the command: `npx -y multi-agent-kit-ru@2 locale ru`
  (it writes `"cli": "npx -y multi-agent-kit-ru@2"` into the config). `locale en` records English as
  an explicit choice, `locale none` removes the key.
- Usually the agent does this itself: when the user writes in Russian and the config has no
  `locale` key, the agent says the kit can be switched and runs the command. In a shared repository
  it asks first.
- With the locale on, Russian items replace English ones by name. An item that has no Russian
  version stays English.
- `product`, `growth` and `safety` exist only in the Russian locale for now. Without the locale
  `sync` stops with a message that names the command above.
- Team and private kits are not affected: they stay in the language they were written in.

Russian skills one at a time:

```bash
npx -y multi-agent-kit-ru@2 add seogeo
npx skills add ershov-ilya/multi-agent-kit/preset-ru --skill seogeo
npx skills add ershov-ilya/multi-agent-kit/preset-ru -y      # every Russian skill; -g for all projects
```

The Russian README is in [preset-ru/README.md](preset-ru/README.md).

## For teams

What changes when more than one person, or more than one project, uses the same agents.

- **One source, many projects.** Skills live in packs: this package, your team kit, a personal kit.
  Projects list the packs they want. Improve a skill once and every project gets it on its next
  `sync`.
- **Every tool from the same files.** One skill or agent becomes `.claude/`, `.cursor/`, `.codex/`
  and `.agents/` files, and `.github/`, `.opencode/`, `.kimi-code/` ones for the tools you turn on.
- **Private stays private.** Files generated from a source marked `"private": true` are listed in
  `.git/info/exclude`, never in committed manifests, and `check` fails if one of them is tracked. A
  private item may not share a name with a public one. Teammates without access to a source marked
  `"optional": true` get a warning instead of an error.
- **Your own kits.** Team process, internal services and personal notes live in separate
  repositories with the same format: `npx multi-agent-kit new-kit acme-team-kit`, then
  [docs/private-and-team-kits.md](docs/private-and-team-kits.md).
- **CI.** `npx multi-agent-kit check --strict` writes nothing and fails when generated files are
  stale, a private file is tracked, or a skill or agent was added by hand to a tool folder.
- **Ownership.** Every generated file carries a `Generated by multi-agent-kit. Source: …` marker.
  The engine touches only files with that marker and refuses to overwrite anything else.
- **Edits flow back.** `adopt <file>` moves an edit of a generated file to its source;
  `adopt --new` moves a skill an agent created by hand into a layer.
- **Regeneration without remembering.** `"autoSync": ["session", "commit"]` runs `sync` from
  session hooks and git hooks; `watch` regenerates on every change.
  [Details](docs/reference.md#automatic-regeneration).
- **Monorepos.** One config per root, listed under `subprojects` in the top-level config; the root
  collects the items of every subproject for tools started there.
  [Details](docs/reference.md#monorepos).
- **A new laptop or a new teammate:** `npm install`, then `npx multi-agent-kit sync --update`.

## How it works

```
multi-agent-kit.json ──► sources ──► packs ──► local layer ──► .claude/ .cursor/ .codex/ .agents/ … .mcp.json AGENTS.md
                         (package,    (core,    (your own
                          git, path)   design…)  agents, rules)
```

- **Sources** are places with `packs/`: this npm package, a git repository, or a local folder.
- **Packs** are folders with `skills/`, `agents/`, `commands/`, `rules/`, `context/`, `mcp/`.
- **Local layer** is the project's own folder in the same format. It wins over packs.
- Later layers override earlier ones by item name (`skills/nudge`, `agents/qa`, …).
- A **locale** is laid over the packs of its source before the next layer.

### Config

```json
{
  "name": "my-app",
  "targets": ["claude", "cursor", "codex"],
  "sources": [
    "multi-agent-kit",
    { "git": "git@github.com:me/my-private-kit.git", "ref": "main", "path": "~/code/my-private-kit", "private": true, "optional": true }
  ],
  "packs": ["core", "development", "design", "personal"],
  "include": ["thinking/skills/exothinking"],
  "exclude": ["emil-design-eng"],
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
| `locale` | language of the kit's items in this project: absent or `"en"` for English, `"ru"` for the Russian locale |
| `vars` | values for `{{vars.name}}` in pack files (defaults come from `pack.json`) |
| `decisions` | enables the decisions process and `multi-agent-kit decisions` |
| `cli` | how agents in this project should call the tool (default `npx multi-agent-kit`; `npx -y multi-agent-kit-ru@2` for the Russian locale in a folder without `package.json`) |
| `commitPrivate` | commit files from private sources too (default: keep them out of git) |
| `autoAdopt` | `"local"` or `"source:pack"`: move items added by hand into that layer on every `sync` |
| `subprojects` | folders with their own `multi-agent-kit.json`, synced together with this one |
| `autoSync` | any of `"session"`, `"commit"`, `"watch"`: regenerate without running `sync` by hand |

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

- The commit of each skill is pinned in `multi-agent-kit.lock.json` (commit it). `sync` never moves
  it; `sync --update` takes the head of the branch and prints `name: old → new, files changed: N`.
- Third-party text is copied as it is, with the usual ownership marker. The `hooks:` block of its
  frontmatter is removed unless the entry says `"hooks": true`.
- On install and on every update `sync` lists the executable files and scripts the skill brings and
  warns when it is larger than 5 MB or 500 files. `"exclude"` drops files; `"commit": false` keeps
  the skill out of git and `sync` restores it on each machine.
- `adopt` refuses to edit an external skill: override it with your own skill of the same name in
  the local layer.

The bundled pack `design` works this way: `npx multi-agent-kit add design`. Details:
[docs/pack-format.md](docs/pack-format.md#external-skills).

### More

- [Two packages, npx and versions](docs/npx-and-versions.md): what `create-multi-agent-project`
  is, where `npx` gets the code and which version runs.
- [Reference](docs/reference.md): monorepos, what each tool gets, skill files and duplicates,
  automatic regeneration, links between items, MCP servers with local values.
- [Pack format](docs/pack-format.md) and [private and team kits](docs/private-and-team-kits.md).

## Everyday commands

| I want to… | Run |
|------------|-----|
| start a new project | `npx create-multi-agent-project@latest my-app` |
| add the kit to an existing project | `npm i -D multi-agent-kit && npx multi-agent-kit init` |
| install one skill or pack | `npx -y multi-agent-kit@2 add <name>…` (creates a minimal config when there is none) |
| regenerate agent files | `npx multi-agent-kit sync` |
| get fresh team and private kits and external skills | `npx multi-agent-kit sync --update` |
| check in CI | `npx multi-agent-kit check --strict` |
| regenerate automatically | `"autoSync": ["session", "commit"]` in the config, or `npx multi-agent-kit watch` |
| take over hand-copied skills | `npx multi-agent-kit sync --take-over` |
| see what is available | `npx multi-agent-kit list --long` |
| turn a pack or skill on or off | `npx multi-agent-kit enable <name>` / `disable <name>` |
| switch the kit to Russian | `npx multi-agent-kit locale ru` |
| keep an edit made in a generated file | `npx multi-agent-kit adopt <file>` |
| publish a skill created by hand | `npx multi-agent-kit adopt --new [--to source:pack]` |
| remove a skill everywhere | `npx multi-agent-kit delete <name>`, then `--yes` |
| start a team or private kit | `npx multi-agent-kit new-kit acme-team-kit` |
| check packs before publishing | `npx multi-agent-kit lint packs --deny lint-deny.txt` |
| record an accepted decision | `npx multi-agent-kit decisions create ADR platform topic --status accepted` |

Projects created from the template have npm scripts for the common ones: `npm run agents:sync`,
`agents:update`, `agents:check`.

In a folder without `package.json` (notes, an Obsidian vault, a non-JS project) call the tool as
`npx -y multi-agent-kit@2 <command>` and set `"cli": "npx -y multi-agent-kit@2"` in the config, so
agents in that project run the same command.

`delete` shows a plan first. Deleting from a shared kit affects every project that uses it;
read-only sources (the npm package, git caches) get an `exclude` in this project instead.

## All commands

| Command | What it does |
|---------|--------------|
| `sync [--update] [--take-over] [--quiet]` | generate files; `--update` refreshes git sources and external skills first; reports items added by hand; `--quiet` is for hooks |
| `check [--strict]` | CI mode: changes nothing, fails when generated files are stale or private files are tracked; `--strict` also fails on items added by hand |
| `watch` | regenerate on every change of the config, the local layer or a source connected by `path` |
| `hooks install` / `hooks uninstall` | add or remove the kit's block in `.git/hooks` (`pre-commit`, `post-merge`, `post-checkout`) |
| `list [--long] [--enabled] [--json]` | catalog of every source (public, team, private): packs, items and their state here |
| `add <pack\|item>… [--targets a,b] [--locale code]` / `remove <pack\|item>…` | install packs or single items with one command: without a config it creates a minimal one and syncs; with a config they equal `enable` / `disable` |
| `enable <pack\|item>…` / `disable <pack\|item>…` | turn packs or single skills, agents or rules on or off, then sync once |
| `locale <code\|en\|none>` | set the language of the kit's items in this project, then sync |
| `adopt <file>…` | copy hand edits of generated files back to the source |
| `adopt --new [--to local\|source:pack] [--from .claude]` | move skills, agents or rules added by hand into a layer and generate them for every tool |
| `delete <item> [--yes]` | remove an item from writable sources, outputs and hand-made copies (preview without `--yes`) |
| `lint [dir] [--deny file] [--strict-translations]` | validate packs: metadata, links, secrets, denied words, versions of translated skills |
| `decisions pending` | list open and deferred ASK-HUMAN items and unclosed FEEDBACK items without changing files |
| `decisions create TYPE scope topic` / `decisions index` | numbered BRD / TASK / ASK-HUMAN / FEEDBACK / TESTS / RFC / ADR / OPS documents; `FEEDBACK` needs `--from <request file>` and takes its number |
| `init [--locale code]` | create `multi-agent-kit.json` (reuses a legacy `agent-kit/` folder) |
| `create <dir> [--name] [--install] [--no-git] [--locale code]` | start a project from the template (what `create-multi-agent-project` calls) |
| `new-kit <dir> [--id id] [--public] [--no-git] [--locale code]` | start a private or team source of packs |

Commands that work on a project accept `--root <dir>` to run against another folder.

## Upgrading from 1.x

2.0 changes the default language, so read this before updating a project.

- **English is the default.** After the update `sync` regenerates the kit's items in English and
  says so once. A project that should stay Russian adds `"locale": "ru"` to `multi-agent-kit.json`
  (every subproject of a monorepo has its own key; `locale ru` at the root sets them all) and, with
  a `package.json`, installs `multi-agent-kit-ru`. Without a `package.json`, change `cli` to
  `npx -y multi-agent-kit-ru@2`.
- **`product`, `growth` and `safety` need the locale.** A config that lists them without
  `"locale": "ru"` stops `sync` with a message; nothing is dropped silently.
- **Team and private kits are untouched.** They have no locale and generate the same files as
  before.
- **`add` and `remove`** install single items in any folder; `npx skills add` works too. Pin the
  major version in `cli` and in one-off commands: `npx -y multi-agent-kit@2`.
- **External skills** and `multi-agent-kit.lock.json` are new; commit the lock file.
- **Skills carry a version** in their frontmatter (`metadata.version`). `lint` warns when a
  translation is behind its Russian original. It matters only if you write skills for this
  repository.
- **Spanish and French READMEs are gone.** Other languages may return as locales.

## Contributing

New skills and fixes are welcome: see [CONTRIBUTING.md](CONTRIBUTING.md) and the
[pack format](docs/pack-format.md). Skills are written in Russian first and translated to English;
the rules are in [AGENTS.md](AGENTS.md).

## License

[MIT](LICENSE)
