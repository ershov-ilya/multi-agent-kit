# Pack format

A **source** is a directory (npm package, git repository or local folder) with:

```
multi-agent-kit.source.json   { "id": "my-kit", "private": false }
                              optional "locales": other-language editions of this source, see "Locales"
packs/
  <pack>/
    pack.json                 { "description": "…", "vars": { "name": "default" } }   optional;
                              "external": skills taken from other repositories, see below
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
metadata:
  version: "1.0.0"            # optional; required in a source that has locales
---

# Body: algorithm, maps, checklists. Long material goes to references/*.md.
```

Link sibling skills by relative path (`../other-skill/SKILL.md`): all skills end up side by side
in `skills/`, whatever pack they come from.

`metadata.version` is a SemVer string in the standard `metadata` block of Agent Skills, so other
tools read the file as before. `list --long` shows it. In a source with locales it keeps a
translation in step with its original: PATCH for typos and wording, MINOR for a change of content,
MAJOR for a rewrite. Only the frontmatter is compared, never the text.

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

## External skills

A pack may mix its own skills (`skills/<name>/`) with skills that live in somebody else's git
repository. Each one is declared separately in `pack.json`; the kit and its npm package hold the
reference only, never a copy.

```json
{
  "description": "Interface design",
  "external": [
    { "git": "https://github.com/emilkowalski/skills", "skill": "skills/emil-design-eng", "as": "emil-design-eng" },
    { "git": "https://github.com/Leonxlnx/taste-skill", "skill": "skills/taste-skill", "as": "design-taste-frontend", "commit": false }
  ]
}
```

| Field | Required | Meaning |
|-------|----------|---------|
| `git` | yes | repository URL (https or ssh; an absolute path also works) |
| `skill` | yes | folder with `SKILL.md` inside the repository: relative, no `..` |
| `ref` | no | branch or tag; the default branch when omitted |
| `as` | no | name of the skill in the project (kebab-case); the `name` of the external frontmatter when omitted. State it: `lint` and `list` never ask the network, so without `as` they learn the name only after the first `sync` |
| `optional` | no | `true`: an unreachable repository with nothing in the cache is a warning and a skip, not an error |
| `hooks` | no | `true`: keep the top-level `hooks:` block of the `SKILL.md` frontmatter; it is removed by default |
| `exclude` | no | globs relative to the skill folder that are not installed: `["assets/photos/**", "examples"]` (`*` stays in one folder, `**` crosses folders, a folder name covers everything below; `SKILL.md` is always kept) |
| `commit` | no | `false`: the generated files of this skill stay out of the project's git, exactly like files of a private source (`.git/info/exclude`, not listed in committed manifests or the committed lock); `sync` restores them on each machine |

Unknown fields are an error of `lint` and `sync`. The same repository, ref and folder may be listed once
per pack.

**Versions.** `sync` writes the commit of every external skill to `multi-agent-kit.lock.json` in the
project root (commit this file) and afterwards installs exactly that commit: from the cache when it is
there, otherwise by fetching it. `sync --update` moves to the head of `ref`, rewrites the lock and
prints one line per skill that changed: `emil-design-eng: 3ee2f06 → a1b2c3d, files changed: 2` (also
with `--quiet`). Session and git hooks never update. Skills of private sources and skills with
`"commit": false` are pinned in `.multi-agent-kit/lock.json`, which is not committed. With the lock and
a filled cache, `sync`, `check` and `list` do not touch the network. A monorepo root and its
subprojects keep their own lock files.

**How the files are installed.** An external skill is an ordinary `skills/<name>` item of its pack: a
later layer overrides it by name (this is how a project replaces it with its own version), `exclude`
turns it off, `include: ["design/skills/emil-design-eng"]` takes it without the pack, and it is private
when the source of its pack is private. Two skills of one pack may not share a name. The differences:

- no `{{vars.*}}` / `{{mak.*}}` substitution and no link rewriting: third-party text is copied as it is;
- markdown files get the ownership marker with the pack and the first-party source, without the commit:
  `Source: mak:design ← github.com/emilkowalski/skills/skills/emil-design-eng/SKILL.md`; other files
  are copied byte for byte and keep the executable bit;
- the top-level `hooks:` block of `SKILL.md` is cut out unless the entry says `"hooks": true`;
- when the skill folder has no licence or notice file of its own, `LICENSE*` and `NOTICE*` of the
  repository root are copied into the installed folder;
- a folder that differs from `name`, a description over 1024 characters and unknown frontmatter keys
  are warnings; a missing `SKILL.md`, `name` or `description` is an error;
- `adopt` refuses to copy an edit back, and `delete` removes only the entry from `pack.json` (when the
  source is connected by `path`).

**What `sync` tells you.** When an external skill is installed or moves to another commit, `sync`
(and `add` / `enable`) prints once: that hooks were removed, the executable files and launchers the
skill brings (executable bit or `#!`) with a count of other script files, and a size warning when the
skill is over 5 MB or 500 files, with the size per tool folder. Stripping hooks does not stop a skill
from *telling an agent* to run its scripts: read that list before you let it.

`check` in a fresh checkout (CI) does not fetch a `"commit": false` skill: it says the skill is not
installed there and passes. Committed external skills are verified against the lock, which needs the
cache or the network.

## Locales

A source may have editions in other languages. The base source declares them, and each edition is a
folder (or an npm package) with the same `packs/` tree:

```
multi-agent-kit.source.json   { "id": "my-kit", "locales": { "ru": { "package": "my-kit-ru" } } }
packs/<pack>/…                the default language
preset-ru/
  multi-agent-kit.source.json { "id": "my-kit-ru", "localeOf": "my-kit", "locale": "ru" }
  packs/<pack>/…              the same packs and item names in Russian
```

- The folder of an edition is `preset-<code>` by convention. Such a folder with `packs/` and its
  own declaration is found even when the base source does not list it under `locales`; list it to
  name an npm `package`, or a `path` when the folder is called differently.
- `path` is relative to the source folder; `package` is looked up in the project's `node_modules`
  and next to the running engine. A project may point at the edition itself:
  `{ "path": "../my-kit", "locales": { "ru": { "path": "../my-kit-ru" } } }` in `sources`.
- A project turns an edition on with `"locale": "ru"` in `multi-agent-kit.json` or
  `multi-agent-kit locale ru`. A locale source is never listed in `sources` and is not a place to
  select packs from: pack names and selectors stay those of the base source.
- **Overlay.** For each enabled pack the items of the edition replace the base items with the same
  kind and name, with all their files. An item without a translation comes from the base pack. The
  `description` and `vars` of the edition's `pack.json` go over the base ones; project `vars` win
  over both.
- **Locale-only.** A pack or an item that exists only in the edition is available only with the
  locale. Without it, `list` does not show it (one line says how many packs a locale adds), and a
  config that names it fails with the command that turns the locale on.
- **What an edition may not do:** declare `external` (external skills belong to the base pack and
  stay in their author's language), change the kind or the `name` of an item, or have another set
  of files in a translated item.
- **Versions.** With `metadata.version` on both sides, `lint` compares `MAJOR.MINOR` of every pair.
  The edition this repository treats as the original is the locale (`ru`); when its version is
  ahead, `lint` warns `translation is behind (ru 1.3, en 1.2)`, and `--strict-translations` makes
  that an error. PATCH is not compared.
- The generated marker names the edition: `Source: my-kit-ru:<pack>/skills/<name>/SKILL.md`.
  `adopt` writes an edit back to the edition it came from.
- A source without `locales` — a typical private or team kit — is not affected by the `locale` key
  in any way.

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
defaults, the format of `external` and name clashes it can see offline (entries with `as`), and looks for secrets (private keys, tokens, connection strings with passwords). Pass
`--deny <file>` with words or `/regex/` lines that must not appear, for example personal names
and internal hostnames before publishing a pack.

In a source with locales `lint` also checks that every skill has `metadata.version`, compares the
versions of the two editions, and for a locale source (`lint <locale folder>`): no `external`, the
same file list as the original for every translated item, and links with `#fragment` that point at
a real heading (headings are translated, so anchors change). Items without a translation are listed
as information and are not counted. Lint the whole source, not a single pack, to get these checks.
